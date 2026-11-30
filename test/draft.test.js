import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  answerQuestion, describeRecord, draftText, editCommand, emptyCase, nextQuestion,
  reviewCommand, reviewFields, sampleCase, setIssue, splitVoiceCommands, voiceCommand
} from '../src/draft.js';
import { getText } from '../src/i18n.js';

test('road case produces a corrected draft with a request removed and explanations excluded', () => {
  const data = emptyCase();
  const text = getText('en');
  setIssue(data, text.sampleIssue);
  for (const [key, answer] of Object.entries({
    village: 'Nandihalli', district: 'Mandya', road: 'School to bus stop', period: '2023–2026',
    contact: 'Fictional applicant, Example Lane', authority: 'unknown', bpl: 'unsure'
  })) {
    assert.equal(nextQuestion(data), key);
    assert.equal(answerQuestion(data, key, answer), null);
  }
  assert.equal(nextQuestion(data), undefined);
  assert.equal(reviewFields(data, text).length, 6);
  const { key, answer } = reviewCommand('Change the village to Kallur');
  const beforeCorrection = structuredClone(data);
  assert.equal(answerQuestion(data, key, answer), null);
  assert.deepEqual(data, { ...beforeCorrection, village: 'Kallur' });

  const explanation = editCommand('Why are you asking for request two?');
  assert.equal(explanation.action, 'explain');
  const spending = describeRecord(data.records[explanation.index], text);
  assert.match(spending.why, /where the money was spent/);
  const removal = editCommand('Remove request three');
  assert.equal(removal.action, 'remove');
  const removed = describeRecord(data.records.splice(removal.index, 1)[0], text);
  const application = draftText(data, text);
  assert.match(application, /Section 6\(1\)/);
  assert.match(application, /School to bus stop, Kallur, Mandya/);
  assert.ok(application.includes(spending.request));
  assert.ok(!application.includes(spending.why));
  assert.ok(!application.includes(removed.request));
  assert.match(application, /Confirm the responsible authority before filing/);
});

test('Kannada and Hindi samples support localized corrections and mixed input', () => {
  for (const language of ['kn', 'hi']) {
    const data = sampleCase(language);
    assert.equal(nextQuestion(data), undefined);
    assert.ok(draftText(data, getText(language)).includes(getText(language).requests[0]));
  }
  assert.deepEqual(reviewCommand('ಊರನ್ನು ಕಲ್ಲೂರಿಗೆ ಬದಲಿಸಿ'), { key: 'village', answer: 'ಕಲ್ಲೂರಿ' });
  assert.deepEqual(reviewCommand('गाँव कल्लूर कर दें'), { key: 'village', answer: 'कल्लूर' });
  assert.deepEqual(editCommand('माँग २ हटाएँ'), { action: 'remove', index: 1 });
  assert.deepEqual(editCommand('ಕೋರಿಕೆ ೩ ತೆಗೆದುಹಾಕಿ'), { action: 'remove', index: 2 });
  assert.deepEqual(editCommand('Remove that'), { action: 'remove', index: -1 });
  const mixed = emptyCase();
  setIssue(mixed, 'ರಸ್ತೆಗೆ money sanctioned ಮತ್ತು ಎಲ್ಲಿ ಖರ್ಚಾಯಿತು?');
  assert.deepEqual(mixed.records, [{ kind: 0 }, { kind: 1 }]);
});

test('fee exemption appears only when claimed and a provided authority is kept as entered', () => {
  const data = sampleCase('en');
  const text = getText('en');
  assert.ok(!draftText(data, text).includes(text.letter[8]));
  assert.equal(answerQuestion(data, 'bpl', 'yes'), null);
  assert.equal(answerQuestion(data, 'authority', 'Example Gram Panchayat'), null);
  assert.ok(draftText(data, text).includes(text.letter[8]));
  assert.ok(draftText(data, text).includes('Example Gram Panchayat'));
});

test('voice commands split safe multi-clause review edits', () => {
  const commands = splitVoiceCommands('Change village to Kallur, set district to Tumkur, and add a request for contractor bills');
  assert.deepEqual(commands, ['Change village to Kallur', 'set district to Tumkur', 'add a request for contractor bills']);
  assert.deepEqual(voiceCommand(commands[0]), { key: 'village', answer: 'Kallur' });
  assert.deepEqual(voiceCommand(commands[1]), { key: 'district', answer: 'Tumkur' });
  assert.deepEqual(voiceCommand(commands[2]), { action: 'add', answer: 'contractor bills' });
  assert.deepEqual(voiceCommand('mark BPL as yes'), { key: 'bpl', answer: 'yes' });
  assert.deepEqual(voiceCommand('set authority to Gram Panchayat'), { key: 'authority', answer: 'Gram Panchayat' });
  assert.deepEqual(splitVoiceCommands('Change road to temple road and district to Tumkur'), ['Change road to temple road and district to Tumkur']);
});

test('unknown location and period details remain explicit instead of becoming guesses', () => {
  const data = emptyCase();
  const text = getText('en');
  setIssue(data, 'The village road was not repaired.');
  for (const [key, answer] of Object.entries({
    village: 'I do not know', district: 'unknown', road: 'not sure', period: 'skip',
    contact: 'Fictional applicant, Example Lane', authority: 'I do not know', bpl: 'unsure'
  })) {
    assert.equal(nextQuestion(data), key);
    assert.equal(answerQuestion(data, key, answer), null);
  }
  assert.equal(nextQuestion(data), undefined);
  assert.equal(data.village, '');
  assert.equal(data.authority, '');
  assert.match(reviewFields(data, text)[2].value, /Not provided/);
  assert.match(draftText(data, text), /Not provided/);
});

test('correcting an unknown detail clears its placeholder in review and export', () => {
  const data = sampleCase('en');
  const text = getText('en');
  assert.equal(answerQuestion(data, 'village', 'not sure'), null);
  assert.equal(answerQuestion(data, 'period', 'unknown'), null);
  assert.equal(answerQuestion(data, 'village', 'Kallur'), null);
  setIssue(data, 'Show the repair spending records for 2023–2025.');
  assert.match(reviewFields(data, text)[2].value, /Kallur/);
  assert.match(draftText(data, text), /2023–2025/);
  assert.doesNotMatch(draftText(data, text), /Not provided/);
});

test('unknown answers cannot stand in for a record or applicant contact', () => {
  const data = emptyCase();
  assert.equal(answerQuestion(data, 'records', 'skip'), 'invalidRecord');
  assert.equal(answerQuestion(data, 'contact', 'I don’t know'), 'missing');
  assert.equal(data.records.length, 0);
  assert.equal(data.contact, '');
});
