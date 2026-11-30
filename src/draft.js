import { getText } from './i18n.js';

const recordPatterns = [
  /\bsanction\w*|\bapprov\w*|मंज[़ूु]र|मंज़ूरी|स्वीकृत|ಮಂಜೂರ|ಅನುಮೋದ/iu,
  /\bspen[dt]\w*|\bexpenditure\b|\bbills?\b|\bpayment\w*|ख[़र]र्च|खर्च|भुगतान|ವೆಚ್ಚ|ಖರ್ಚ|ಪಾವತಿ/iu,
  /\bwork order\b|\bcontract\w*|कार्य आदेश|ठेका|ಕೆಲಸದ ಆದೇಶ|ಗುತ್ತಿಗೆ/iu,
  /\b(?:repair|work|completion|progress|project) status\b|\bprogress\b|\bcompletion\b|\bnot (?:been )?repaired\b|\bhasn.t been repaired\b|प्रगति|स्थिति|ठीक नहीं|ಪೂರ್ಣಗೊಂಡ|ಪ್ರಗತಿ|ಸ್ಥಿತಿ|ದುರಸ್ತಿಯಾಗಿಲ್ಲ/iu
];

export const questions = ['village', 'district', 'road', 'period', 'records', 'contact', 'authority', 'bpl'];
const skippable = new Set(['village', 'district', 'road', 'period', 'authority']);
const unknown = /^(?:i (?:do not|don.t) know|unknown|not sure|unsure|skip|don.t know|ಗೊತ್ತಿಲ್ಲ|ಖಚಿತವಿಲ್ಲ|पता नहीं|नहीं पता)[.!।]?$/iu;

export function emptyCase() {
  return {
    issue: '', village: '', district: '', road: '', period: '', contact: '', authority: '',
    bpl: '', records: [], authorityAsked: false, unknownFields: {}, assisted: false, sample: false
  };
}

export function sampleCase(language) {
  const text = getText(language);
  const [village, district, road, period, contact] = text.sampleFields;
  return {
    ...emptyCase(), issue: text.sampleIssue, village, district, road, period, contact,
    bpl: 'unsure', authorityAsked: true, sample: true, records: [{ kind: 0 }, { kind: 1 }, { kind: 3 }]
  };
}

export function matchRecords(value) {
  return recordPatterns.flatMap((pattern, kind) => pattern.test(value) ? [{ kind }] : []);
}

export function parseRecord(value) {
  const content = value.trim().replace(/^[\s:–—-]+|[\s.।]+$/gu, '');
  if (!content || unknown.test(content) || /[?？]/u.test(content) ||
      /^(?:why\b|क्यों(?:\s|$)|ಏಕೆ(?:\s|$)|ಯಾಕೆ(?:\s|$))/iu.test(content)) return null;
  return { custom: content };
}

export function setIssue(data, value) {
  data.issue = value.trim();
  data.records = matchRecords(data.issue);
  data.period = data.issue.match(/\b((?:19|20)\d{2}\s*(?:to|through|[-–—])\s*(?:19|20)\d{2})\b/iu)?.[1] ?? '';
  if (data.period && data.unknownFields) delete data.unknownFields.period;
}

export function nextQuestion(data) {
  return questions.find((key) => key === 'authority' ? !data.authorityAsked :
    key === 'records' ? !data.records.length :
      !data[key] && !data.unknownFields?.[key]);
}

export function answerQuestion(data, key, value) {
  const result = value.trim();
  data.unknownFields ??= {};
  if (!result && key !== 'authority') return 'missing';
  const unknownAnswer = unknown.test(result);
  if (unknownAnswer && skippable.has(key)) {
    data[key] = '';
    data.unknownFields[key] = true;
    if (key === 'authority') data.authorityAsked = true;
    return null;
  }
  if (unknownAnswer && key === 'contact') return 'missing';
  if (key === 'bpl') {
    if (unknownAnswer) data.bpl = 'unsure';
    else if (/^(?:yes\b|ಹೌದು|हाँ|हां|जी हाँ)/iu.test(result)) data.bpl = 'yes';
    else if (/^(?:no\b|ಇಲ್ಲ|नहीं|नही|जी नहीं)/iu.test(result)) data.bpl = 'no';
    else return 'missing';
  } else if (key === 'authority') {
    data.authority = result;
    data.authorityAsked = true;
  } else if (key === 'records') {
    const matched = matchRecords(result);
    const custom = parseRecord(result);
    if (!matched.length && !custom) return 'invalidRecord';
    data.records = matched.length ? matched : [custom];
  } else {
    data[key] = result;
  }
  delete data.unknownFields[key];
  return null;
}

export function describeRecord(record, text) {
  if ('kind' in record) {
    return { title: text.recordTitles[record.kind], request: text.requests[record.kind], why: text.reasons[record.kind] };
  }
  return { title: record.custom, request: record.custom, why: text.customReason };
}

function displayDetail(data, key, text) {
  return data.unknownFields?.[key] ? text.notProvided : data[key];
}

export function location(data, text = getText('en')) {
  return ['road', 'village', 'district'].map(key => displayDetail(data, key, text)).filter(Boolean).join(', ');
}

export function feeText(data, text) {
  return data.bpl === 'yes' ? text.feeYes : data.bpl === 'no' ? text.feeNo : text.feeUnsure;
}

export function reviewFields(data, text) {
  return [
    { value: data.issue, keys: ['issue'] },
    { value: data.authority || text.needs, keys: ['authority'] },
    { value: location(data, text), keys: ['village', 'district', 'road'] },
    { value: displayDetail(data, 'period', text), keys: ['period'] },
    { value: data.records.map(record => describeRecord(record, text).title).join(', '), keys: ['records'] },
    { value: [data.contact, feeText(data, text)].join(' · '), keys: ['contact', 'bpl'] }
  ];
}

export function draftText(data, text) {
  const letter = text.letter;
  return [
    letter[0],
    data.authority || letter[1],
    '',
    letter[2],
    letter[3],
    '',
    letter[4] + ': ' + location(data, text),
    letter[5] + ': ' + displayDetail(data, 'period', text),
    '',
    letter[6],
    ...data.records.map((record, index) => (index + 1) + '. ' + describeRecord(record, text).request),
    '',
    letter[7] + ': ' + data.contact,
    ...(data.bpl === 'yes' ? ['', letter[8]] : [])
  ].join('\n');
}

const confirmation = /^(?:yes[,.! ]*(?:that.s correct|it.s correct|that is correct)?|confirm|correct|yes[,.! ]*(?:finalize|ready)|ಹೌದು(?:[,， ]*ಸರಿಯಾಗಿದೆ)?|ಸರಿಯಾಗಿದೆ|हाँ(?:[, ]*सही है)?|हां(?:[, ]*सही है)?|सही है)[.!।]?$/iu;

export function isConfirmation(value) {
  return confirmation.test(value.trim());
}

export function reviewCommand(value) {
  const commands = [
    ['village', /^(?:change (?:the )?village(?: name)? to|ಊರನ್ನು|(?:गाँव|गांव)(?: का नाम)?)\s+(.+?)(?:\s+(?:ಬದಲಿಸಿ|कर दें|कर दो))?[.!।]?$/iu],
    ['district', /^(?:change (?:the )?|set )district to\s+(.+?)[.!]?$/iu],
    ['road', /^(?:change (?:the )?|set )road to\s+(.+?)[.!]?$/iu],
    ['period', /^(?:change (?:the )?|set )(?:period|time period) to\s+(.+?)[.!]?$/iu],
    ['authority', /^(?:change (?:the )?|set )(?:authority|department) to\s+(.+?)[.!]?$/iu],
    ['contact', /^change (?:the )?(?:applicant details|contact|address) to\s+(.+?)[.!]?$/iu],
    ['bpl', /^(?:change (?:the )?bpl(?: status)?|mark bpl as|set bpl to)\s+(.+?)[.!]?$/iu]
  ];
  for (const [key, expression] of commands) {
    const answer = value.trim().match(expression)?.[1];
    if (answer) return { key, answer: key === 'village' ? answer.replace(/(?:ಗೆ|ಕ್ಕೆ)$/u, '') : answer };
  }
  return null;
}

const voiceCommandStart = /(?:change|set|mark|add|remove|delete|explain|why)\b|(?:ಊರನ್ನು|ಬದಲಿಸಿ|ಸೇರಿಸಿ|ತೆಗೆದುಹಾಕಿ|ವಿವರಿಸಿ)|(?:गाँव|गांव|बदलें|जोड़ें|हटाएँ|समझाएँ)/iu;

export function splitVoiceCommands(input) {
  const value = input.trim();
  if (!value) return [];
  return value
    .split(/\s+(?:and|also|then)\s+(?=change|set|mark|add|remove|delete|explain|why)\b|,\s*(?=(?:change|set|mark|add|remove|delete|explain|why)\b)/iu)
    .map(command => command.trim().replace(/^[,;]+|[,;]+$/gu, ''))
    .filter(Boolean);
}

export function voiceCommand(input) {
  const value = input.trim();
  return reviewCommand(value) ?? editCommand(value);
}

export function isVoiceCommand(value) {
  return voiceCommandStart.test(value.trim());
}

const numbers = [
  /(?:\bone\b|\bfirst\b|पहली|पहला|पहले|पहली|ಮೊದಲ|[1१೧])/iu,
  /(?:\btwo\b|\bsecond\b|दूसर[ीेा]|ಎರಡ|[2२೨])/iu,
  /(?:\bthree\b|\bthird\b|तीसर[ीेा]|ಮೂರ|[3३೩])/iu,
  /(?:\bfour\b|\bfourth\b|चौथ[ीेा]|ನಾಲ್ಕ|[4४೪])/iu,
  /(?:\bfive\b|\bfifth\b|पाँचव[ीेा]|ಐದ|[5५೫])/iu
];

export function editCommand(input) {
  const value = input.trim();
  if (/^(?:read (?:it|the draft)?\s*(?:again|aloud)|(?:ಮತ್ತೆ ಓದಿ)|(?:फिर से पढ़ें))[.!।]?$/iu.test(value)) return { action: 'read' };
  if (isConfirmation(value)) return { action: 'confirm' };
  const digits = value.match(/(?<![\p{L}\p{N}])[0-9०-९೦-೯]+(?![\p{L}\p{N}])/u)?.[0];
  const index = digits ? Number(digits.replace(/[०-९೦-೯]/gu, digit => String(digit.charCodeAt(0) % 16 - 6))) - 1 :
    numbers.findIndex(pattern => pattern.test(value));
  if (/^(?:explain|why\b)|ವಿವರಿಸಿ|समझाएँ|क्यों/iu.test(value)) return { action: 'explain', index };
  if (/^(?:remove|delete)\b|ತೆಗೆದುಹಾಕಿ|हटाएँ|हटा दें/iu.test(value)) return { action: 'remove', index };
  if (/^(?:add\b)|ಸೇರಿಸಿ|जोड़ें/iu.test(value)) {
    return { action: 'add', answer: value.match(/^add\s+(?:a request for\s+)?(?:for\s+)?(.+)/iu)?.[1]?.replace(/^(?:another|a) request[.!]?$/iu, '') };
  }
  if (/^(?:change|edit)\b|ಬದಲಿಸಿ|बदलें/iu.test(value)) {
    return { action: 'change', index, answer: value.match(/\s+to\s+(.+)$/iu)?.[1] };
  }
  return null;
}
