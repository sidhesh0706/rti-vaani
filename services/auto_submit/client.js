const labels = {
  en: {
    title: 'Automated submission demo', intro: 'Watch RTI‑Vaani fill the mock portal and generate a receipt. No government filing occurs.',
    queue: 'Run the mock submission after I confirm this draft',
    name: 'Citizen name', phone: 'WhatsApp phone number', ward: 'Ward or locality',
    department: 'Public authority or department', type: 'Submission type', rti: 'RTI', grievance: 'Grievance',
    evidence: 'Evidence (optional PDF, PNG or JPEG, up to 5 MB)', consent: 'Send this receipt and PDF by WhatsApp when enabled',
    submit: 'Run mock submission', pending: 'The browser is filling the mock portal…',
    ready: 'Mock submission recorded', tracking: 'Tracking ID', reminder: '30-day follow-up reminder',
    pdf: 'Open application PDF', retry: 'Retry this submission',
    simulated: 'WhatsApp preview. No message was sent.', queued: 'WhatsApp messages queued by Twilio.',
    partial: 'Confirmation queued; the PDF message could not be queued.', failed: 'WhatsApp delivery could not be queued.',
    unconfirmed: 'WhatsApp delivery could not be confirmed.',
    'not-requested': 'WhatsApp delivery was skipped.', invalid: 'Enter a citizen name and a valid phone number.',
    unavailable: 'The mock submission could not finish. Try again to recover the same case.'
  },
  kn: {
    title: 'ಸ್ವಯಂಚಾಲಿತ ಸಲ್ಲಿಕೆಯ ಮಾದರಿ', intro: 'ಆ್ಯಪ್ ಮಾದರಿ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಅರ್ಜಿಯನ್ನು ತುಂಬಿ ರಸೀದಿ ತಯಾರಿಸುವುದನ್ನು ನೋಡಿ. ಇದು ಸರ್ಕಾರಿ ಸಲ್ಲಿಕೆಯಲ್ಲ.',
    queue: 'ಕರಡು ಖಚಿತಪಡಿಸಿದ ನಂತರ ಮಾದರಿ ಸಲ್ಲಿಕೆಯನ್ನು ಚಲಾಯಿಸಿ',
    name: 'ಅರ್ಜಿದಾರರ ಹೆಸರು', phone: 'WhatsApp ಫೋನ್ ಸಂಖ್ಯೆ', ward: 'ವಾರ್ಡ್ ಅಥವಾ ಪ್ರದೇಶ',
    department: 'ಸಾರ್ವಜನಿಕ ಪ್ರಾಧಿಕಾರ ಅಥವಾ ಇಲಾಖೆ', type: 'ಅರ್ಜಿಯ ವಿಧ', rti: 'ಮಾಹಿತಿ ಹಕ್ಕು', grievance: 'ದೂರು',
    evidence: 'ಪುರಾವೆ (ಐಚ್ಛಿಕ PDF, PNG ಅಥವಾ JPEG, 5 MB ವರೆಗೆ)', consent: 'ಸಕ್ರಿಯವಾಗಿದ್ದರೆ WhatsApp ಮೂಲಕ ರಸೀದಿ ಮತ್ತು PDF ಕಳುಹಿಸಿ',
    submit: 'ಮಾದರಿ ಸಲ್ಲಿಕೆ ಚಲಾಯಿಸಿ', pending: 'ಬ್ರೌಸರ್ ಮಾದರಿ ಪೋರ್ಟಲ್ ತುಂಬುತ್ತಿದೆ…',
    ready: 'ಮಾದರಿ ಸಲ್ಲಿಕೆ ದಾಖಲಾಗಿದೆ', tracking: 'ಅರ್ಜಿ ಸಂಖ್ಯೆ', reminder: '30 ದಿನಗಳ ವಿಚಾರಣೆ ದಿನಾಂಕ',
    pdf: 'ಅರ್ಜಿ PDF ತೆರೆಯಿರಿ', retry: 'ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ',
    simulated: 'WhatsApp ಮುನ್ನೋಟ. ಸಂದೇಶ ಕಳುಹಿಸಲಾಗಿಲ್ಲ.', queued: 'WhatsApp ಸಂದೇಶ ಕಳುಹಿಸಲು ಸಾಲಿನಲ್ಲಿದೆ.',
    partial: 'ದೃಢೀಕರಣ ಸಾಲಿನಲ್ಲಿದೆ. PDF ಕಳುಹಿಸಲಾಗಿಲ್ಲ.', failed: 'WhatsApp ಸಂದೇಶ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
    unconfirmed: 'WhatsApp ವಿತರಣೆಯನ್ನು ಖಚಿತಪಡಿಸಲಾಗಲಿಲ್ಲ.',
    'not-requested': 'WhatsApp ಸಂದೇಶ ಆಯ್ಕೆ ಮಾಡಿಲ್ಲ.', invalid: 'ಅರ್ಜಿದಾರರ ಹೆಸರು ಮತ್ತು ಸರಿಯಾದ ಫೋನ್ ಸಂಖ್ಯೆ ನೀಡಿ.',
    unavailable: 'ಮಾದರಿ ಸಲ್ಲಿಕೆ ಮುಗಿದಿಲ್ಲ. ಅದೇ ಅರ್ಜಿಗಾಗಿ ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.'
  },
  hi: {
    title: 'स्वचालित आवेदन का नमूना', intro: 'देखें कि ऐप नमूना पोर्टल भरकर रसीद कैसे बनाता है। यह सरकारी आवेदन नहीं है।',
    queue: 'मसौदा पक्का करने के बाद नमूना आवेदन चलाएँ',
    name: 'आवेदक का नाम', phone: 'WhatsApp फ़ोन नंबर', ward: 'वार्ड या इलाका',
    department: 'लोक प्राधिकरण या विभाग', type: 'आवेदन की श्रेणी', rti: 'आरटीआई', grievance: 'शिकायत',
    evidence: 'सबूत (वैकल्पिक PDF, PNG या JPEG, 5 MB तक)', consent: 'सुविधा चालू हो तो रसीद और PDF WhatsApp पर भेजें',
    submit: 'नमूना आवेदन चलाएँ', pending: 'ब्राउज़र नमूना पोर्टल भर रहा है…',
    ready: 'नमूना आवेदन दर्ज हुआ', tracking: 'ट्रैकिंग आईडी', reminder: '30 दिन बाद पूछताछ की तारीख',
    pdf: 'आवेदन की PDF खोलें', retry: 'इस आवेदन को दोबारा चलाएँ',
    simulated: 'WhatsApp का पूर्वावलोकन। संदेश नहीं भेजा गया।', queued: 'WhatsApp संदेश कतार में हैं।',
    partial: 'पुष्टि कतार में है। PDF कतार में नहीं जा सकी।', failed: 'WhatsApp संदेश कतार में नहीं जा सका।',
    unconfirmed: 'WhatsApp संदेश पहुँचने की पुष्टि नहीं हो सकी।',
    'not-requested': 'WhatsApp संदेश नहीं चुना गया।', invalid: 'आवेदक का नाम और सही फ़ोन नंबर दें।',
    unavailable: 'नमूना आवेदन पूरा नहीं हुआ। उसी आवेदन के लिए फिर कोशिश करें।'
  }
};
const copy = language => labels[language] ?? labels.en;

export function autoSubmitForm(language, mode, data, escape) {
  const t = copy(language);
  const form = '<form data-auto-submit="' + mode + '" class="auto-fields" novalidate>' +
    (mode === 'prepare' ? '<label class="auto-check"><input type="checkbox" name="queue"> ' + t.queue + '</label>' : '') +
    '<div class="auto-field-grid">' +
    '<label>' + t.name + '<input name="citizen_name" autocomplete="name" maxlength="160"></label>' +
    '<label>' + t.phone + '<input name="phone_number" type="tel" inputmode="tel" autocomplete="tel" placeholder="+91" maxlength="40"></label>' +
    '<label>' + t.ward + '<input name="ward" value="' + escape([data.village, data.district].filter(Boolean).join(', ')) + '" maxlength="220"></label>' +
    '<label>' + t.department + '<input name="department" value="' + escape(data.authority) + '" maxlength="240"></label>' +
    '<label>' + t.type + '<select name="submission_type"><option value="RTI">' + t.rti +
    '</option><option value="Grievance">' + t.grievance + '</option></select></label></div>' +
    '<label>' + t.evidence + '<input name="evidence_upload" type="file" accept="application/pdf,image/png,image/jpeg"></label>' +
    '<label class="auto-check"><input type="checkbox" name="whatsapp_consent" value="yes"> ' + t.consent + '</label>' +
    '<p data-auto-error role="status"></p>' +
    (mode === 'final' ? '<button class="button primary" type="submit">' + t.submit + '</button>' : '') + '</form>';
  return mode === 'prepare'
    ? '<details class="auto-panel"><summary>' + t.title + '</summary><p class="lead">' + t.intro + '</p>' + form + '</details>'
    : '<h3>' + t.title + '</h3><p class="lead">' + t.intro + '</p>' + form;
}

export function readAutoForm(form, language, draft, issue) {
  if (!form) return null;
  const values = new FormData(form);
  if (form.dataset.autoSubmit === 'prepare' && !values.has('queue')) return null;
  const info = Object.fromEntries(['citizen_name', 'ward', 'department', 'submission_type'].map(key => [key, values.get(key).trim()]));
  const phone = values.get('phone_number').trim();
  const compact = phone.replace(/[\s()-]/gu, '');
  if (!info.citizen_name || !/^(?:\+[1-9]\d{7,14}|[6-9]\d{9})$/u.test(compact)) {
    form.querySelector('[data-auto-error]').textContent = copy(language).invalid;
    form.querySelector(info.citizen_name ? '[name="phone_number"]' : '[name="citizen_name"]').focus();
    return { invalid: true };
  }
  const isRti = info.submission_type === 'RTI';
  return {
    payload: {
      ...info, description: isRti ? draft : issue,
      legal_citations: isRti ? 'Section 6(1), Right to Information Act, 2005' : '',
      whatsapp_consent: values.has('whatsapp_consent') ? 'yes' : 'no', request_id: globalThis.crypto?.randomUUID?.()
    },
    phone, evidence: values.get('evidence_upload')
  };
}

export async function trigger_automated_submission(grievance_data, user_phone, evidence_file_path) {
  const form = new FormData();
  for (const [key, value] of Object.entries(grievance_data)) if (value !== undefined) form.set(key, value);
  form.set('phone_number', user_phone);
  if (evidence_file_path?.size) form.set('evidence_upload', evidence_file_path);
  const response = await fetch('/api/auto-submissions', { method: 'POST', body: form });
  if (!response.ok) throw new Error('Mock submission failed');
  return response.json();
}

export function automationStatus(language, state, escape) {
  const t = copy(language);
  if (state.pending) return '<section class="auto-panel" aria-live="polite"><p>' + t.pending + '</p></section>';
  if (state.failed) return '<section class="auto-panel" aria-live="polite"><p>' + t.unavailable +
    '</p><button type="button" class="button outline" data-action="retry-auto">' + t.retry + '</button></section>';
  if (!state.result) return '';
  const row = state.result;
  return '<section class="auto-panel" aria-live="polite"><p class="auto-badge">Mock portal</p><h2>' + t.ready +
    '</h2><dl class="auto-receipt"><dt>' + t.tracking + '</dt><dd>' + escape(row.trackingId) +
    '</dd><dt>' + t.department + '</dt><dd>' + escape(row.department) + '</dd><dt>' + t.ward + '</dt><dd>' +
    escape(row.ward) + '</dd><dt>' + t.reminder + '</dt><dd>' + escape(row.reminderDate) + '</dd></dl>' +
    '<a class="button primary" href="' + escape(row.pdfUrl) + '" target="_blank" rel="noopener noreferrer">' + t.pdf +
    '</a><p class="lead">' + (t[row.whatsapp.state] ?? '') + '</p>' +
    (row.whatsapp.preview ? '<pre class="auto-preview">' + escape(row.whatsapp.preview) + '</pre>' : '') + '</section>';
}
