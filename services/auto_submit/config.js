import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { phoneNumber } from './input.js';

export function settings(env = process.env) {
  const port = Number(env.PORT ?? 3000);
  const display = Boolean(env.DISPLAY || env.WAYLAND_DISPLAY || ['win32', 'darwin'].includes(process.platform));
  const mode = env.WHATSAPP_MODE === 'twilio' ? 'twilio' : 'mock';
  const publicBase = env.PUBLIC_BASE_URL?.trim().replace(/\/$/u, '') || '';
  if (mode === 'twilio' && ![env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN,
    env.TWILIO_WHATSAPP_NUMBER, publicBase].every(Boolean)) {
    throw new Error('Live WhatsApp mode needs Twilio credentials, a sender and PUBLIC_BASE_URL.');
  }
  if (mode === 'twilio' && (!publicBase.startsWith('https://') || new URL(publicBase).origin !== publicBase ||
      !phoneNumber(env.TWILIO_WHATSAPP_NUMBER))) {
    throw new Error('Live WhatsApp mode needs an HTTPS origin and a valid WhatsApp sender.');
  }
  return {
    port,
    // Automation only targets this application's mock page. It never uses forwarded host input.
    portalOrigin: 'http://127.0.0.1:' + port,
    dataDir: resolve(env.AUTO_SUBMIT_DATA_DIR || '.auto-submit-data'),
    headless: env.AUTO_SUBMIT_HEADLESS === undefined ? !display : env.AUTO_SUBMIT_HEADLESS !== 'false',
    browserChannel: env.AUTO_SUBMIT_BROWSER_CHANNEL || undefined,
    mode, publicBase,
    mockWebhookToken: env.WHATSAPP_MOCK_WEBHOOK_TOKEN,
    allowedRecipients: (env.TWILIO_ALLOWED_RECIPIENTS ?? '').split(',').map(phoneNumber).filter(Boolean),
    secret: env.PDF_LINK_SECRET || env.TWILIO_AUTH_TOKEN || randomBytes(32),
    sid: env.TWILIO_ACCOUNT_SID,
    token: env.TWILIO_AUTH_TOKEN,
    sender: env.TWILIO_WHATSAPP_NUMBER,
    template: env.TWILIO_WHATSAPP_TEMPLATE_SID,
    sttUrl: env.WHATSAPP_STT_URL,
    sttToken: env.WHATSAPP_STT_TOKEN,
    sttModel: env.WHATSAPP_STT_MODEL || 'whisper-1'
  };
}
