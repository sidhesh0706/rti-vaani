const labels = [
  ['citizen_name', 'Citizen name', 'text', true],
  ['phone_number', 'WhatsApp number', 'tel', true],
  ['ward', 'Ward or locality', 'text', false],
  ['submission_type', 'Submission type', 'select', true],
  ['department', 'Public authority or department', 'text', false],
  ['description', 'Description / records requested', 'textarea', true],
  ['legal_citations', 'Legal citations', 'text', false],
  ['evidence_upload', 'Evidence (PDF, PNG or JPEG)', 'file', false]
];

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/gu, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

function shell(content) {
  return '<!doctype html><html lang="en-IN"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>RTI‑Vaani Mock Portal</title>' +
    '<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/auto-submit.css">' +
    '<header class="site-header"><div class="header-inner"><strong class="brand">RTI‑Vaani Mock Portal</strong></div></header>' +
    '<main class="workflow"><section class="workspace">' + content + '</section></main></html>';
}

function fieldMarkup([name, label, type, required]) {
  const attributes = ' id="' + name + '" name="' + name + '"' + (required ? ' required' : '');
  let control;
  if (type === 'select') control = '<select' + attributes + '><option>RTI</option><option>Grievance</option></select>';
  else if (type === 'textarea') control = '<textarea' + attributes + ' rows="6"></textarea>';
  else control = '<input' + attributes + ' type="' + type + '"' +
    (type === 'file' ? ' accept="application/pdf,image/png,image/jpeg"' : '') + '>';
  return '<div><label for="' + name + '">' + label + '</label>' + control + '</div>';
}

export function portalPage(job = '') {
  return shell('<p class="auto-badge">Simulation</p><h1>Submit a civic case</h1>' +
    '<p class="lead">This demonstration portal creates a local receipt. It does not file with a public authority.</p>' +
    '<form class="auto-fields" method="post" action="/mock-portal" enctype="multipart/form-data">' +
    '<input type="hidden" name="request_id" value="' + escapeHtml(job) + '">' +
    labels.map(fieldMarkup).join('') + '<button class="button primary" type="submit">Submit to mock portal</button></form>');
}

export function portalReceipt(row) {
  return shell('<p class="auto-badge">Simulation</p><h1>Submission recorded</h1>' +
    '<dl class="auto-receipt"><dt>Tracking ID</dt><dd data-testid="tracking-id">' + escapeHtml(row.tracking_id) +
    '</dd><dt>Status</dt><dd>Submitted to mock portal</dd><dt>Follow-up reminder</dt><dd>' +
    escapeHtml(row.rti_escalation_date) + '</dd></dl><a href="/mock-portal">Open a new case</a>');
}
