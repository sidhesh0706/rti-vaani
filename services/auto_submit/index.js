import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { settings } from './config.js';
import { fields, InputError, phoneNumber, readBody, readEvidence, readForm, submissionData } from './input.js';
import { portalPage, portalReceipt } from './mock_portal.js';
import { pdf_builder } from './pdf_builder.js';
import { hasPdfAccess, pdfLink } from './pdf_links.js';
import { portal_automator } from './portal_automator.js';
import { createStore, trackingPattern } from './store.js';
import { replyToWhatsApp, sendConfirmation, toTwiml, validatedTwilioRequest } from './whatsapp_loop.js';

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function respond(response, status, body, type = 'application/json') {
  response.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(type === 'application/json' ? JSON.stringify(body) : body);
}

function checkOrigin(request, config) {
  const origin = request.headers.origin;
  const sameHost = ['http://' + request.headers.host, 'https://' + request.headers.host, config.publicBase];
  if (origin && !sameHost.includes(origin)) throw new InputError('Use the form from this application.', 403);
}

function createCoordinator(config, store) {
  const running = new Map();

  async function run(values, evidenceFile, consent) {
    let row = await store.byJob(values.request_id);
    if (row && fields.some(key => row[key] !== values[key])) {
      throw new InputError('This submission key was already used for a different case.', 409);
    }
    if (!row) {
      const id = await portal_automator(values, evidenceFile, config);
      row = await store.get(id);
      if (!row) throw new Error('Mock portal did not persist its receipt.');
    }
    await pdf_builder(row, store.directory);
    const pdfUrl = pdfLink(row.tracking_id, config.secret);
    if (!row.whatsapp) {
      const allowed = !config.allowedRecipients.length || config.allowedRecipients.includes(row.phone_number);
      if (consent && allowed && config.mode === 'twilio') {
        // Record the attempt before sending. A restart must not send the same document twice.
        await store.delivery(row.tracking_id, { state: 'unconfirmed' });
      }
      const result = consent && allowed ? await sendConfirmation(row, pdfUrl, config) : { state: 'not-requested' };
      row = await store.delivery(row.tracking_id, result);
    }
    return {
      trackingId: row.tracking_id, status: row.status, department: row.department,
      ward: row.ward, reminderDate: row.rti_escalation_date, pdfUrl, whatsapp: row.whatsapp
    };
  }

  return async function trigger_automated_submission(grievance_data, user_phone, evidence_file_path, consent) {
    const phone = phoneNumber(user_phone);
    if (!phone) throw new InputError('A valid WhatsApp number is required.');
    const job = grievance_data.request_id;
    const existing = running.get(job);
    if (existing) {
      if (fields.some(key => existing.values[key] !== grievance_data[key])) {
        throw new InputError('This submission is already in progress.', 409);
      }
      return existing.promise;
    }
    if (running.size >= 2) throw new InputError('The mock portal is busy. Try again shortly.', 429);
    const values = { ...grievance_data, phone_number: phone };
    const promise = run(values, evidence_file_path, consent);
    running.set(job, { values, promise });
    try {
      return await promise;
    } finally {
      running.delete(job);
    }
  };
}

export function createAutoSubmitRoutes(config = settings()) {
  const store = createStore(config.dataDir);
  const trigger_automated_submission = createCoordinator(config, store);

  return async function route(request, response, url) {
    const { pathname, searchParams } = url;
    const pdfRequest = pathname.match(/^\/generated-pdfs\/([^/]+)\.pdf$/u);
    if (!['/mock-portal', '/api/auto-submissions', '/webhooks/whatsapp', '/auto-submit-client.js'].includes(pathname) && !pdfRequest) return false;
    try {
      if (pathname === '/auto-submit-client.js') {
        if (request.method !== 'GET') throw new InputError('Use GET.', 405);
        respond(response, 200, await readFile(new URL('./client.js', import.meta.url), 'utf8'), 'text/javascript');
      } else if (pathname === '/mock-portal') {
        if (request.method === 'GET') {
          respond(response, 200, portalPage(searchParams.get('job') ?? ''), 'text/html');
        } else if (request.method === 'POST') {
          checkOrigin(request, config);
          const form = await readForm(request);
          const row = await store.create(submissionData(key => form.get(key)), await readEvidence(form.get('evidence_upload')));
          respond(response, 201, portalReceipt(row), 'text/html');
        } else respond(response, 405, { error: 'Use GET or POST.' });
      } else if (pathname === '/api/auto-submissions') {
        if (request.method !== 'POST') throw new InputError('Use POST.', 405);
        checkOrigin(request, config);
        const form = await readForm(request);
        const values = submissionData(key => form.get(key));
        values.request_id ||= randomUUID();
        const evidence = await readEvidence(form.get('evidence_upload'));
        let directory;
        try {
          if (evidence) directory = await mkdtemp(join(tmpdir(), 'rti-evidence-'));
          const evidencePath = evidence ? join(directory, 'evidence' + evidence.extension) : undefined;
          if (evidencePath) await writeFile(evidencePath, evidence.bytes, { mode: 0o600 });
          const result = await trigger_automated_submission(values, values.phone_number, evidencePath, form.get('whatsapp_consent') === 'yes');
          respond(response, 201, result);
        } finally {
          if (directory) await rm(directory, { force: true, recursive: true }).catch(() => {});
        }
      } else if (pathname === '/webhooks/whatsapp') {
        if (request.method !== 'POST') throw new InputError('Use POST.', 405);
        if (config.mode === 'mock' && (!loopback.has(request.socket.remoteAddress) || !config.mockWebhookToken ||
            request.headers['x-rti-demo-token'] !== config.mockWebhookToken)) {
          throw new InputError('Mock webhook requires a local test token.', 403);
        }
        if (!(request.headers['content-type'] ?? '').startsWith('application/x-www-form-urlencoded')) {
          throw new InputError('Webhook expects URL-encoded fields.', 415);
        }
        const raw = await readBody(request, 32 * 1024);
        const fields = new URLSearchParams(raw.toString('utf8'));
        const values = Object.fromEntries(fields);
        if (fields.size !== Object.keys(values).length) throw new InputError('Duplicate webhook fields.', 400);
        if (config.mode === 'twilio' && !validatedTwilioRequest(request, values, config)) {
          throw new InputError('Invalid webhook signature.', 403);
        }
        respond(response, 200, toTwiml(await replyToWhatsApp(values, store, config)), 'application/xml');
      } else {
        if (!['GET', 'HEAD'].includes(request.method)) throw new InputError('Use GET or HEAD.', 405);
        const id = pdfRequest[1];
        if (!trackingPattern.test(id) || !hasPdfAccess(id, searchParams, config.secret)) throw new InputError('PDF link is invalid or expired.', 404);
        const filename = join(store.directory, 'pdfs', id + '.pdf');
        const info = await stat(filename).catch(() => null);
        if (!info?.isFile()) throw new InputError('PDF was not found.', 404);
        response.writeHead(200, {
          'Content-Type': 'application/pdf', 'Content-Length': info.size,
          'Content-Disposition': 'inline; filename="' + id + '.pdf"',
          'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer'
        });
        if (request.method === 'HEAD') response.end();
        else await pipeline(createReadStream(filename), response);
      }
    } catch (error) {
      if (response.headersSent) return true;
      if (!(error instanceof InputError)) console.error('RTI-Vaani add-on failure:', error.name, error.code ?? '');
      const message = error instanceof InputError ? error.message : 'The mock portal could not finish. Retry to recover the same case.';
      respond(response, error instanceof InputError ? error.status : 502, { error: message });
    }
    return true;
  };
}
