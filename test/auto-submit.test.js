import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { test } from 'node:test';
import { chromium } from 'playwright';
import twilio from 'twilio';
import { validatedTwilioRequest } from '../services/auto_submit/whatsapp_loop.js';

test('Playwright submits evidence, PDF is protected, and mock WhatsApp replies with persisted status', { timeout: 60000 }, async () => {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const folder = await mkdtemp(join(tmpdir(), 'rti-auto-test-'));
  const mockToken = randomUUID();
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(port), AUTO_SUBMIT_HEADLESS: 'true', AUTO_SUBMIT_DATA_DIR: folder,
      WHATSAPP_MODE: 'mock', WHATSAPP_MOCK_WEBHOOK_TOKEN: mockToken },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const stopped = once(server, 'exit');
  let logs = '';
  server.stderr.on('data', chunk => { logs += chunk; });
  const base = 'http://127.0.0.1:' + port;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 50 && !ready; attempt++) {
      ready = await fetch(base + '/mock-portal').then(response => response.ok, () => false);
      if (!ready) await wait(100);
    }
    assert.ok(ready, logs);

    const form = new FormData();
    const phone = '+919876543210';
    const argumentsForCase = {
      citizen_name: 'Ananya Fictional', phone_number: phone, ward: 'Kallur, Mandya',
      submission_type: 'RTI', department: 'Needs verification',
      description: 'Request copies of sanction and expenditure records. ಕನ್ನಡ / हिन्दी',
      legal_citations: 'Section 6(1), Right to Information Act, 2005',
      request_id: randomUUID(), whatsapp_consent: 'yes'
    };
    for (const [key, value] of Object.entries(argumentsForCase)) form.set(key, value);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO8ZfyoAAAAASUVORK5CYII=', 'base64');
    form.set('evidence_upload', new Blob([png], { type: 'image/png' }), 'test.png');

    const submit = () => fetch(base + '/api/auto-submissions', { method: 'POST', body: form });
    const response = await submit();
    assert.equal(response.status, 201, logs);
    const receipt = await response.json();
    assert.match(receipt.trackingId, /^RTI-\d{4}-[A-F0-9]{8}$/u);
    assert.equal(receipt.status, 'Submitted');
    assert.equal(receipt.whatsapp.state, 'simulated');
    assert.match(receipt.whatsapp.preview, /30-day RTI follow-up reminder/);
    assert.equal((await (await submit()).json()).trackingId, receipt.trackingId);
    const rows = JSON.parse(await readFile(join(folder, 'submissions.json'), 'utf8'));
    assert.equal(rows.length, 1);
    const row = rows[0];
    assert.equal(row.evidence_saved, true);
    assert.deepEqual(await readFile(join(folder, 'evidence', row.tracking_id + '.png')), png);
    const elapsed = (Date.parse(row.rti_escalation_date) - Date.parse(row.created_at.slice(0, 10))) / 86400000;
    assert.equal(elapsed, 30);

    const pdf = await fetch(base + receipt.pdfUrl);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    assert.equal((await fetch(base + receipt.pdfUrl.split('?')[0])).status, 404);

    async function status(values) {
      const result = await fetch(base + '/webhooks/whatsapp', { method: 'POST',
        headers: { 'x-rti-demo-token': mockToken }, body: new URLSearchParams(values) });
      assert.equal(result.status, 200);
      return result.text();
    }
    const text = await status({ From: 'whatsapp:' + phone, Body: 'Status ' + receipt.trackingId });
    assert.ok(text.includes(receipt.trackingId));
    assert.match(text, /days remaining/);
    const mismatched = await status({ From: 'whatsapp:+919876543211', Body: receipt.trackingId });
    assert.match(mismatched, /No mock submission/);
    assert.ok(!mismatched.includes(receipt.trackingId));
    const voice = await status({
      From: 'whatsapp:' + phone, Body: '', MediaUrl0: 'https://example.invalid/voice', MediaContentType0: 'audio/ogg'
    });
    assert.ok(voice.includes(receipt.trackingId));
    assert.match(voice, /Voice transcription is unavailable/);
    assert.equal((await fetch(base + '/webhooks/whatsapp', { method: 'POST' })).status, 403);

    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await page.goto(base);
      await page.locator('[data-action="sample"]').click();
      await page.locator('[data-action="confirm-review"]').click();
      await page.getByRole('heading', { name: 'Why these records?' }).waitFor();
      await page.getByRole('button', { name: 'Edit draft' }).click();
      await page.getByText('Automated submission demo', { exact: true }).click();
      const queue = page.locator('[data-auto-submit="prepare"]');
      await queue.locator('[name="queue"]').check();
      await queue.getByLabel('Citizen name').fill('Ananya Fictional');
      await queue.getByLabel('WhatsApp phone number').fill(phone);
      await queue.locator('[name="whatsapp_consent"]').check();
      await page.locator('#answer').fill('Yes, that’s correct');
      await page.locator('.answer-form button[type="submit"]').click();
      await page.getByRole('heading', { name: 'Your application is ready' }).waitFor();
      await page.getByRole('heading', { name: 'Mock submission recorded' }).waitFor();
      await page.getByText('This application has not been filed with a government authority.', { exact: true }).waitFor();
      await page.getByText('WhatsApp preview. No message was sent.', { exact: true }).waitFor();
      const link = await page.getByRole('link', { name: 'Open application PDF' }).getAttribute('href');
      assert.equal((await fetch(base + link)).status, 200);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), true);

      await page.goto(base);
      await page.getByRole('button', { name: 'I’m helping someone else' }).click();
      await page.getByText('Assisted draft · Confirm the resident’s details before filing.', { exact: true }).waitFor();
      for (const value of [
        'Our village road hasn’t been repaired. Was money sanctioned and where was it spent?',
        'Kallur', 'Mandya', 'School gate to bus stop', '2023–2026', 'Fictional resident, Example Lane'
      ]) {
        await page.locator('#answer').fill(value);
        await page.locator('.answer-form button[type="submit"]').click();
      }
      await page.getByRole('button', { name: 'I don’t know', exact: true }).click();
      await page.getByRole('button', { name: 'Unsure', exact: true }).click();
      await page.locator('[data-action="confirm-review"]').click();
      await page.getByRole('button', { name: 'Edit draft', exact: true }).click();
      await page.locator('[data-action="finish"]').click();
      await page.getByText('This draft was prepared with assistance. Confirm the resident’s details and consent before filing.', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Save on this device' }).click();
      await page.reload();
      await page.getByRole('button', { name: 'Open saved draft' }).click();
      await page.getByText('Assisted draft · Confirm the resident’s details before filing.', { exact: true }).waitFor();
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
    await stopped;
    await rm(folder, { recursive: true, force: true });
  }
});

test('live WhatsApp authentication checks the signed URL and fields', () => {
  const config = { token: 'fictional-test-token', publicBase: 'https://demo.example' };
  const values = { From: 'whatsapp:+919876543210', Body: 'Status' };
  const url = '/webhooks/whatsapp';
  const signature = twilio.getExpectedTwilioSignature(config.token, config.publicBase + url, values);
  const request = { url, headers: { 'x-twilio-signature': signature } };
  assert.equal(validatedTwilioRequest(request, values, config), true);
  assert.equal(validatedTwilioRequest(request, { ...values, Body: 'Altered' }, config), false);
});
