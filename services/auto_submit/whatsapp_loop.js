import twilio from 'twilio';
import { phoneNumber } from './input.js';

const whatsapp = number => 'whatsapp:' + number;

function summary(row) {
  return [
    'RTI-Vaani mock portal submission recorded. No government filing was made.',
    'Tracking ID: ' + row.tracking_id,
    'Department: ' + row.department,
    'Ward/locality: ' + row.ward,
    '30-day RTI follow-up reminder: ' + row.rti_escalation_date
  ].join('\n');
}

export async function sendConfirmation(row, pdfPath, config) {
  const body = summary(row);
  if (config.mode === 'mock') return { state: 'simulated', preview: body };
  const client = twilio(config.sid, config.token, { timeout: 10000 });
  const to = whatsapp(row.phone_number);
  const from = whatsapp(phoneNumber(config.sender));
  const mediaUrl = config.publicBase + pdfPath;
  try {
    if (config.template) {
      const message = await client.messages.create({
        to, from, contentSid: config.template,
        contentVariables: JSON.stringify({
          1: row.tracking_id, 2: row.department.replace(/\s+/gu, ' '), 3: row.ward.replace(/\s+/gu, ' '),
          4: row.rti_escalation_date, 5: pdfPath.replace(/^\/generated-pdfs\//u, '')
        })
      });
      return { state: 'queued', messageIds: [message.sid] };
    }
    const text = await client.messages.create({ to, from, body });
    try {
      const media = await client.messages.create({ to, from, mediaUrl: [mediaUrl] });
      return { state: 'queued', messageIds: [text.sid, media.sid] };
    } catch {
      return { state: 'partial', messageIds: [text.sid] };
    }
  } catch {
    return { state: 'failed' };
  }
}

export function validatedTwilioRequest(request, values, config) {
  return twilio.validateRequest(
    config.token, request.headers['x-twilio-signature'] || '',
    config.publicBase + request.url, values
  );
}

async function readAudio(response) {
  const limit = 5 * 1024 * 1024;
  if (!response.ok || Number(response.headers.get('content-length')) > limit || !response.body) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function transcribe(values, config) {
  if (config.mode !== 'twilio' || !config.sttUrl) return '';
  try {
    const uri = new URL(values.MediaUrl0);
    const ownMedia = '/2010-04-01/Accounts/' + config.sid + '/Messages/';
    if (uri.origin !== 'https://api.twilio.com' || !uri.pathname.startsWith(ownMedia) ||
        !/\/Media\/ME[a-f0-9]+$/iu.test(uri.pathname)) return '';
    const response = await fetch(uri, {
      headers: { Authorization: 'Basic ' + Buffer.from(config.sid + ':' + config.token).toString('base64') },
      signal: AbortSignal.timeout(5000)
    });
    const bytes = await readAudio(response);
    if (!bytes?.length) return '';
    const type = String(values.MediaContentType0).split(';')[0];
    const extension = ({ 'audio/ogg': 'ogg', 'audio/opus': 'opus', 'audio/mpeg': 'mp3',
      'audio/mp4': 'm4a', 'audio/wav': 'wav', 'audio/webm': 'webm' })[type];
    if (!extension) return '';
    const form = new FormData();
    form.set('file', new Blob([bytes], { type }), 'whatsapp.' + extension);
    form.set('model', config.sttModel);
    const result = await fetch(config.sttUrl, {
      method: 'POST', body: form, redirect: 'error',
      headers: config.sttToken ? { Authorization: 'Bearer ' + config.sttToken } : {},
      signal: AbortSignal.timeout(5000)
    });
    if (!result.ok) return '';
    const payload = await result.json();
    return typeof payload.text === 'string' ? payload.text.slice(0, 1000) : '';
  } catch {
    return '';
  }
}

export async function replyToWhatsApp(values, store, config) {
  const phone = phoneNumber(values.From);
  if (!phone || !String(values.From).startsWith('whatsapp:')) return 'Use a WhatsApp number to check case status.';
  const voiceNote = String(values.MediaContentType0 ?? '').startsWith('audio/') && Boolean(values.MediaUrl0);
  const transcript = voiceNote ? await transcribe(values, config) : '';
  const query = ((values.Body ?? '') + ' ' + transcript).toUpperCase();
  const id = query.match(/\b(?:GRV|RTI)-\d{4}-[A-F0-9]{8}\b/u)?.[0];
  const row = await store.byPhone(phone, id);
  const note = voiceNote && !transcript
    ? '\nVoice transcription is unavailable. To check a specific case, send its tracking ID as text.'
    : '';
  if (!row) return 'No mock submission was found for this phone and tracking ID.' + note;
  const days = Math.max(0, Math.ceil((Date.parse(row.rti_escalation_date + 'T00:00:00Z') - Date.now()) / 86400000));
  return [
    'Tracking ID: ' + row.tracking_id,
    'Status: ' + row.status + ' to mock portal',
    'Department: ' + row.department,
    'Ward/locality: ' + row.ward,
    'Follow-up reminder: ' + row.rti_escalation_date + ' (' + days + ' days remaining).',
    'This is a simulation. Nothing was filed or escalated with a public authority.'
  ].join('\n') + note;
}

export function toTwiml(reply) {
  const response = new twilio.twiml.MessagingResponse();
  response.message(reply);
  return response.toString();
}
