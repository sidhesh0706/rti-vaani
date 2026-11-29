import { getText, locales } from './i18n.js';
import {
  answerQuestion, describeRecord, detectCategory, draftText, editCommand, emptyCase, feeText, isConfirmation,
  location, nextQuestion, parseRecord, refreshSuggestion, reviewCommand, reviewFields, sampleCase, setIssue
} from './draft.js';

const root = document.querySelector('#app');
const storageKey = 'rti-vaani-final-v1';
const adapterUrl = './voice/browser.js';
let voice = null;

fetch(new URL(adapterUrl, import.meta.url), { method: 'HEAD' })
  .then(response => response.ok ? import(adapterUrl) : null)
  .then(module => { voice = module; })
  .catch(() => {});

const state = {
  language: 'en', stage: 0, data: emptyCase(), status: '', statusText: '', field: '',
  pending: null, removed: null, handoff: false, recognized: '', confidence: null, editingIssue: false
};

let recognition;
let voiceSequence = 0;
let canResume = false;
try { canResume = Boolean(localStorage.getItem(storageKey)); } catch { /* Storage may be disabled. */ }

const safe = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const sound = '<span class="sound" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
const text = () => getText(state.language);
const control = () => root.querySelector('#answer');
const button = (action, label, variant = 'quiet', attributes = '') =>
  '<button type="button" data-action="' + action + '" class="button ' + variant + '" ' + attributes + '>' + label + '</button>';

function questionPrompt(key, t, data) {
  if (key === 'authority') return t.authorityQuestion?.[data.category] ?? t.authorityQuestion?.general ?? t.authority;
  if (key === 'road' && data.category !== 'road') return t.place;
  return t[key];
}

function stagePrompt(t) {
  switch (state.stage) {
    case 1: return t.issue;
    case 2: return questionPrompt(nextQuestion(state.data), t, state.data);
    case 3: return state.field ? fieldLabel(state.field, t) : t.review;
    case 4: return draftText(state.data, t);
    case 5: return state.pending ? t.material : t.finalize;
    case 6: return draftText(state.data, t);
    default: return t.intro;
  }
}

function fieldLabel(key, t) {
  const titles = { village: t.changeVillage, district: t.changeDistrict, road: t.changeRoad };
  if (key === 'road' && state.data.category !== 'road') return t.place ?? t.changePrompt;
  return titles[key] ?? t[key] ?? t.changePrompt;
}

function announce(key, detail = '') {
  state.status = key;
  state.statusText = detail;
  const node = root.querySelector('#status');
  if (node) node.textContent = key ? text()[key] + (detail ? ' ' + detail : '') : detail;
}

function cancelRecognition() {
  const instance = recognition;
  recognition = null;
  instance?.cancel();
}

function stopSpeech() {
  voiceSequence++;
  voice?.stopSpeaking?.();
  window.speechSynthesis?.cancel();
}

async function read(value) {
  if (recognition) {
    cancelRecognition();
    const mic = root.querySelector('[data-action="mic"]');
    if (mic) {
      mic.setAttribute('aria-pressed', 'false');
      mic.textContent = text().listen;
    }
  }
  stopSpeech();
  const token = voiceSequence;
  const locale = locales[state.language];
  if (voice?.speak) {
    try {
      if (await voice.speak(value, locale)) return;
    } catch { /* The current device may reject speech playback. */ }
    if (token === voiceSequence) announce('missingVoice');
    return;
  }
  const synthesis = window.speechSynthesis;
  const installedVoice = synthesis?.getVoices().find(item => item.lang.toLowerCase() === locale.toLowerCase()) ??
    synthesis?.getVoices().find(item => item.lang.toLowerCase().startsWith(locale.slice(0, 2)));
  if (!installedVoice) {
    announce('missingVoice');
    return;
  }
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = locale;
  utterance.voice = installedVoice;
  utterance.onerror = () => { if (token === voiceSequence) announce('missingVoice'); };
  synthesis.speak(utterance);
}

function readCurrent() {
  const t = text();
  if (state.stage === 3 && !state.field) {
    const fields = reviewFields(state.data, t).map(({ value }, index) => t.fields[index] + '. ' + value);
    return read([...fields, t.review].join('. '));
  }
  return read(stagePrompt(t));
}

function startMic() {
  if (recognition) {
    recognition.stop();
    return;
  }
  if (!voice?.createRecognition) {
    announce('micMissing');
    control()?.focus();
    return;
  }
  stopSpeech();
  const field = control();
  const mic = root.querySelector('[data-action="mic"]');
  const recognized = root.querySelector('#recognized');
  const options = {
    locale: locales[state.language],
    onInterim(value) {
      recognized.textContent = value;
    },
    onFinal({ text: spoken, confidence }) {
      field.value = [field.value.trim(), spoken].filter(Boolean).join(' ');
      field.focus();
      if (Number.isFinite(confidence) && confidence > 0 && confidence < 0.65) {
        state.recognized = spoken;
        state.confidence = confidence;
        recognized.textContent = text().lowConfidence + ' ' + spoken;
        recognized.classList.add('uncertain');
      } else if (!state.recognized) {
        recognized.textContent = '';
      }
    },
    onError() {
      announce('micError');
    },
    onEnd() {
      recognition = null;
      mic.setAttribute('aria-pressed', 'false');
      mic.textContent = text().listen;
      if (!state.recognized) recognized.textContent = '';
    }
  };
  try {
    recognition = voice.createRecognition(options);
    if (!recognition) throw new Error('No recognizer');
    mic.setAttribute('aria-pressed', 'true');
    mic.textContent = text().stop;
    recognition.start();
  } catch {
    recognition = null;
    mic.setAttribute('aria-pressed', 'false');
    mic.textContent = text().listen;
    announce('micMissing');
  }
}

function input(t, label, value = '') {
  return '<form class="answer-form" novalidate>' +
    '<label for="answer">' + safe(label) + '</label>' +
    '<p class="field-help" id="input-help">' + safe(t.flow) + '</p>' +
    '<textarea id="answer" name="answer" rows="3" style="resize: none" aria-describedby="input-help recognized status" placeholder="' +
    safe(t.placeholder) + '">' + safe(value) + '</textarea>' +
    '<p id="recognized" class="recognition' + (state.recognized ? ' uncertain' : '') + '" aria-live="polite">' +
    (state.recognized ? safe(t.lowConfidence + ' ' + state.recognized) : '') + '</p>' +
    '<div class="actions">' + button('mic', safe(t.listen), 'outline', 'aria-pressed="false"') +
    '<button class="button primary" type="submit">' + safe(t.continue) + '</button></div></form>';
}

function choiceButtons(t, entries, action) {
  return '<div class="choices">' + entries.map(value =>
    button(action, safe(t[value]), 'outline', 'data-value="' + value + '"')).join('') + '</div>';
}

function progress(t) {
  return '<nav class="steps" aria-label="' + safe(t.step) + '"><ol>' + t.progress.map((title, index) =>
    '<li class="' + (index + 1 < state.stage ? 'done' : '') + '"' +
    (index + 1 === state.stage ? ' aria-current="step"' : '') + '><span>' + (index + 1) +
    '</span><span>' + safe(title) + '</span></li>').join('') + '</ol></nav>';
}

function welcome(t) {
  return '<section class="welcome"><div class="welcome-copy"><h1>' + safe(t.title) + '</h1><p>' +
    safe(t.intro) + '</p><div class="welcome-actions">' +
    button('start', sound + safe(t.begin), 'primary') +
    button('sample', safe(t.sample), 'outline') +
    (canResume ? button('resume', safe(t.resume), 'quiet') : '') +
    '</div></div><aside class="example" aria-label="' + safe(t.sampleLabel) + '">' +
    '<div class="example-label">' + sound + '<span>' + safe(t.sampleLabel) + '</span></div>' +
    '<blockquote>' + safe(t.sampleIssue) + '</blockquote>' +
    '<p class="sample-result">' + safe(t.sampleResult) + '</p></aside></section>';
}

function review(t) {
  const fields = reviewFields(state.data, t);
  const suggestion = state.data.suggestedAuthority;
  const rows = fields.map(({ value, keys }, index) => {
    let extra = '';
    if (keys.includes('authority') && !state.data.authority && suggestion) {
      extra = '<p class="suggestion">' +
        safe(t.suggestedAuthority) + ' <strong>' + safe(suggestion.dept) + '</strong>' +
        ' <span class="suggestion-basis">(' + safe(suggestion.basis) + ')</span>' +
        (suggestion.confidence === 'possible' ? ' <span class="suggestion-unsure">·  ' + safe(t.verifyAuthority) + '</span>' : '') +
        ' ' + button('use-suggestion', safe(t.useSuggestion), 'quiet') + '</p>';
    }
    return '<div class="review-row"><dt>' + safe(t.fields[index]) + '</dt><dd>' + safe(value) +
      extra +
      '<div class="row-actions">' + keys.map(key =>
        button('edit-field', safe(keys.length === 1 ? t.change : fieldLabel(key, t)), 'quiet', 'data-value="' + key + '"')).join('') +
      '</div></dd></div>';
  }).join('');
  const choices = state.field === 'bpl' ? choiceButtons(t, ['yes', 'no', 'unsure'], 'choice') :
    state.field === 'authority' ? choiceButtons(t, ['skip'], 'choice') : '';
  const activeForm = state.field
    ? input(t, fieldLabel(state.field, t), ['bpl', 'records'].includes(state.field) ? '' : state.data[state.field])
    : input(t, t.reviewCommand);
  return '<h1>' + safe(t.review) + '</h1><p class="lead">' + safe(t.reviewHint) + '</p>' +
    '<dl class="review-grid">' + rows + '</dl>' + choices + activeForm +
    '<div class="actions">' + (state.field ? button('cancel-field', safe(t.back), 'quiet') :
      button('confirm-review', safe(t.confirm), 'primary')) + '</div>';
}

function draft(t) {
  const editing = state.stage === 5;
  return '<h1>' + safe(editing ? t.editPrompt : t.startDraft) + '</h1><p class="lead">' +
    safe(editing ? t.editHint : t.draftHint) + '</p>' +
    (editing ? input(t, state.pending ? t.material : t.editPrompt) : '') +
    '<ol class="requests">' + state.data.records.map((record, index) => {
      const item = describeRecord(record, t);
      return '<li><h2>' + safe(item.title) + '</h2><p>' + safe(item.request) + '</p>' +
        '<p class="reason">' + safe(item.why) + '</p><div class="row-actions">' +
        button('why', safe(t.why), 'quiet', 'data-index="' + index + '"') +
        (editing ? button('edit-record', safe(t.change), 'quiet', 'data-index="' + index + '"') : '') + '</div></li>';
    }).join('') + '</ol>' +
    '<div class="letter" tabindex="0">' + safe(draftText(state.data, t)) + '</div>' +
    '<div class="actions draft-actions">' +
    (editing ? button('add-record', safe(t.add), 'outline') : button('edit-draft', safe(t.editDraft), 'outline')) +
    (editing && state.removed ? button('restore', safe(t.restore), 'outline') : '') +
    button(editing ? 'finish' : 'edit-draft', safe(editing ? t.confirm : t.continue), 'primary') + '</div>' +
    (editing ? '<p class="lead final-prompt">' + safe(t.finalize) + '</p>' : '');
}

function final(t) {
  const suggestion = state.data.suggestedAuthority;
  const authorityDisplay = state.data.authority || t.needs;
  const authorityNote = state.data.authority
    ? '<br><span class="muted-note">' + safe(t.suggested) + '</span>'
    : suggestion
      ? '<br><span class="suggestion">' + safe(t.suggestedAuthority) + ' <strong>' + safe(suggestion.dept) + '</strong> <span class="suggestion-basis">(' + safe(suggestion.basis) + ')</span></span>'
      : '<br><span class="muted-note">' + safe(t.needs) + '</span>';
  return '<h1>' + safe(t.finish) + '</h1><p class="lead">' + safe(t.finishHint) + '</p>' +
    '<div class="final-meta"><p><strong>' + safe(t.fields[1]) + '</strong><br>' +
    safe(authorityDisplay) + authorityNote +
    '</p><p>' + safe(feeText(state.data, t)) + '</p></div>' +
    '<div class="letter" tabindex="0">' + safe(draftText(state.data, t)) + '</div>' +
    '<div class="actions draft-actions">' + button('save', safe(t.save), 'outline') +
    button('download', safe(t.download), 'primary') + button('handoff', safe(t.filing), 'outline') +
    '</div>' + (state.handoff ? '<section class="handoff" tabindex="-1"><h2>' + safe(t.simulated) +
    '</h2><p>' + safe(t.handoff) + '</p><p><a href="https://rtionline.gov.in" target="_blank" rel="noopener noreferrer">rtionline.gov.in</a> — ' + safe(t.filingPortal) + '</p></section>' : '');
}

function render({ focus = false, preserve } = {}) {
  const t = text();
  document.documentElement.lang = locales[state.language];
  const selectors = Object.keys(locales).map(key =>
    '<option value="' + key + '"' + (key === state.language ? ' selected' : '') + '>' +
    ({ en: 'English', kn: 'ಕನ್ನಡ', hi: 'हिन्दी' })[key] + '</option>').join('');
  const header = '<header class="site-header"><div class="header-inner"><div class="brand">' + sound +
    '<span>RTI‑Vaani</span></div><label class="language">' + safe(t.language) +
    '<select id="language">' + selectors + '</select></label></div></header>';
  let body;
  if (state.stage === 0) body = welcome(t);
  if (state.stage === 1) body = '<h1>' + safe(t.issue) + '</h1>' + input(t, t.progress[0], state.data.issue);
  if (state.stage === 2) {
    const key = nextQuestion(state.data);
    const prompt = questionPrompt(key, t, state.data);
    body = '<h1>' + safe(prompt) + '</h1>' +
      (key === 'bpl' ? choiceButtons(t, ['yes', 'no', 'unsure'], 'choice') :
        key === 'authority' ? choiceButtons(t, ['skip'], 'choice') : '') + input(t, t.progress[1]);
  }
  if (state.stage === 3) body = review(t);
  if (state.stage === 4 || state.stage === 5) body = draft(t);
  if (state.stage === 6) body = final(t);
  root.innerHTML = header + '<main id="main">' + (state.stage ? progress(t) + '<section class="workspace">' +
    '<div class="workspace-top">' + button('back', safe(t.back)) + button('read', safe(t.replay), 'outline') +
    '</div>' + (state.data.sample ? '<p class="sample-flag">' + safe(t.sampleBanner) + '</p>' : '') +
    body + '<p id="status" class="status" role="status">' +
    safe(state.status ? t[state.status] + (state.statusText ? ' ' + state.statusText : '') : state.statusText) +
    '</p></section>' : body) + '</main>';
  if (preserve !== undefined && control()) control().value = preserve;
  if (focus) (control() ?? root.querySelector('h1'))?.setAttribute('tabindex', control() ? '0' : '-1');
  if (focus) (control() ?? root.querySelector('h1'))?.focus({ preventScroll: true });
}

function transition(stage, { speak = true } = {}) {
  cancelRecognition();
  stopSpeech();
  Object.assign(state, { stage, status: '', statusText: '', recognized: '', confidence: null, field: '', pending: null });
  render({ focus: true });
  window.scrollTo(0, 0);
  if (speak) readCurrent();
}

function reportError(key) {
  announce(key);
  control()?.setAttribute('aria-invalid', 'true');
  control()?.focus();
}

function finishDraft() {
  if (state.pending) {
    reportError('invalidRecord');
    return;
  }
  transition(6, { speak: false });
}

function submitReview(value) {
  if (!state.field && isConfirmation(value)) {
    transition(4);
    return;
  }
  const command = state.field ? { key: state.field, answer: value } : reviewCommand(value);
  if (!command) return reportError('unclearReview');
  const error = answerQuestion(state.data, command.key, command.answer);
  if (error) return reportError(error);
  state.field = '';
  state.status = 'updated';
  state.statusText = command.key === 'bpl' ? feeText(state.data, text()) :
    state.data[command.key] || (command.key === 'authority' ? text().needs : text().updated);
  render({ focus: true });
  read(state.statusText);
}

function submitEdit(value) {
  const command = state.pending ? { ...state.pending, answer: value } : editCommand(value);
  if (!command) return reportError('unclearEdit');
  if (command.action === 'confirm') return finishDraft();
  if (command.action === 'read') return read(draftText(state.data, text()));
  const { records } = state.data;
  const index = command.index;
  if (command.action !== 'add' && !records[index]) return reportError('unclearEdit');
  if (command.action === 'explain') {
    const explanation = describeRecord(records[index], text()).why;
    announce('', explanation);
    return read(explanation);
  }
  if (command.action === 'remove') {
    if (records.length === 1) return reportError('lastRequest');
    state.removed = { index, record: records.splice(index, 1)[0] };
  } else {
    if (!command.answer) {
      state.pending = { action: command.action, index };
      render({ focus: true });
      return read(text().material);
    }
    const record = parseRecord(command.answer);
    if (!record) return reportError('invalidRecord');
    if (command.action === 'add') records.push(record);
    else records[index] = record;
  }
  state.pending = null;
  announce('updated');
  render({ focus: true });
}

function submit(value) {
  cancelRecognition();
  const mic = root.querySelector('[data-action="mic"]');
  if (mic) { mic.setAttribute('aria-pressed', 'false'); mic.textContent = text().listen; }
  control()?.removeAttribute('aria-invalid');
  const recognized = root.querySelector('#recognized');
  if (recognized) { recognized.textContent = ''; recognized.classList.remove('uncertain'); }
  state.recognized = '';
  state.confidence = null;
  if (!value.trim() && !(state.stage === 3 && state.field === 'authority')) return reportError('missing');
  if (state.stage === 1) {
    if (state.editingIssue) {
      state.data.issue = value.trim();
      state.editingIssue = false;
      return transition(3);
    }
    if (state.data.issue !== value.trim()) setIssue(state.data, value);
    return transition(nextQuestion(state.data) ? 2 : 3);
  }
  if (state.stage === 2) {
    const error = answerQuestion(state.data, nextQuestion(state.data), value);
    if (error) return reportError(error);
    return transition(nextQuestion(state.data) ? 2 : 3);
  }
  if (state.stage === 3) return submitReview(value);
  if (state.stage === 5) return submitEdit(value);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ language: state.language, data: state.data }));
    canResume = true;
    announce('saved');
  } catch {
    announce('saveError');
  }
}

function resume() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved?.data?.records?.length || !locales[saved.language]) throw new Error('Invalid draft');
    state.data = saved.data;
    state.language = saved.language;
    transition(6, { speak: false });
  } catch {
    canResume = false;
    render();
  }
}

function download() {
  const url = URL.createObjectURL(new Blob([draftText(state.data, text())], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'rti-vaani-application.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

root.addEventListener('submit', event => {
  if (!event.target.matches('.answer-form')) return;
  event.preventDefault();
  submit(control().value);
});

root.addEventListener('change', event => {
  if (event.target.id !== 'language') return;
  const preserve = control()?.value;
  cancelRecognition();
  stopSpeech();
  state.language = event.target.value;
  render({ preserve });
  root.querySelector('#language').focus();
});

root.addEventListener('click', event => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const { action, value, index } = trigger.dataset;
  switch (action) {
    case 'start': transition(1); break;
    case 'sample': state.data = sampleCase(state.language); transition(3); break;
    case 'resume': resume(); break;
    case 'back': {
      if (state.stage === 1 || (state.stage === 3 && state.data.sample)) {
        state.data = emptyCase();
        state.editingIssue = false;
        transition(0, { speak: false });
      } else if (state.stage === 2 || state.stage === 3) {
        state.editingIssue = state.stage === 3;
        transition(1);
      } else transition(state.stage - 1);
      break;
    }
    case 'read': readCurrent(); break;
    case 'mic': startMic(); break;
    case 'choice': submit(({ skip: text().skip, unsure: text().unsure })[value] ?? value); break;
    case 'edit-field': state.field = value; render({ focus: true }); readCurrent(); break;
    case 'cancel-field': state.field = ''; render({ focus: true }); break;
    case 'use-suggestion': {
      const s = state.data.suggestedAuthority;
      if (s) {
        state.data.authority = s.dept;
        state.data.authorityAsked = true;
        state.status = 'updated';
        state.statusText = s.dept;
        render({ focus: true });
        read(s.dept);
      }
      break;
    }
    case 'confirm-review': transition(4); break;
    case 'edit-draft': transition(5); break;
    case 'why': {
      const info = describeRecord(state.data.records[Number(index)], text()).why;
      announce('', info);
      read(info);
      break;
    }
    case 'edit-record': state.pending = { action: 'change', index: Number(index) }; render({ focus: true }); readCurrent(); break;
    case 'add-record': state.pending = { action: 'add' }; render({ focus: true }); readCurrent(); break;
    case 'restore':
      state.data.records.splice(state.removed.index, 0, state.removed.record);
      state.removed = null;
      announce('updated');
      render({ focus: true });
      break;
    case 'finish': finishDraft(); break;
    case 'save': save(); break;
    case 'download': download(); break;
    case 'handoff':
      state.handoff = true;
      render();
      root.querySelector('.handoff').focus();
      read(text().handoff);
      break;
  }
});

render();
