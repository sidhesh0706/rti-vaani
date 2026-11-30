import { chromium } from 'playwright';
import { fields } from './input.js';
import { trackingPattern } from './store.js';

export async function portal_automator(values, evidenceFile, config) {
  const browser = await chromium.launch({
    headless: config.headless,
    slowMo: config.headless ? 0 : 350,
    channel: config.browserChannel
  });
  try {
    const page = await browser.newPage();
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === config.portalOrigin ? route.continue() : route.abort();
    });
    await page.goto(config.portalOrigin + '/mock-portal?job=' + encodeURIComponent(values.request_id), {
      waitUntil: 'domcontentloaded', timeout: 20000
    });
    for (const key of fields) {
      const input = page.locator('[name="' + key + '"]');
      if (key === 'submission_type') await input.selectOption(values[key], { timeout: 7000 });
      else await input.fill(values[key], { timeout: 7000 });
    }
    if (evidenceFile) await page.locator('[name="evidence_upload"]').setInputFiles(evidenceFile, { timeout: 7000 });
    await page.getByRole('button', { name: 'Submit to mock portal' }).click({ timeout: 7000 });
    const id = (await page.getByTestId('tracking-id').textContent({ timeout: 15000 })).trim();
    if (!trackingPattern.test(id)) throw new Error('Unexpected mock tracking ID.');
    if (!config.headless) await page.waitForTimeout(1800);
    return id;
  } finally {
    await browser.close();
  }
}
