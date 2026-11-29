import { getText } from './i18n.js';
import { suggestAuthority } from './authority.js';

const recordPatterns = [
  /\bsanction\w*|\bapprov\w*|मंज[़ूु]र|मंज़ूरी|स्वीकृत|ಮಂಜೂರ|ಅನುಮೋದ/iu,
  /\bspen[dt]\w*|\bexpenditure\b|\bbills?\b|\bpayment\w*|ख[़र]र्च|खर्च|भुगतान|ವೆಚ್ಚ|ಖರ್ಚ|ಪಾವತಿ/iu,
  /\bwork order\b|\bcontract\w*|कार्य आदेश|ठेका|ಕೆಲಸದ ಆದೇಶ|ಗುತ್ತಿಗೆ/iu,
  /\b(?:repair|work|completion|progress|project) status\b|\bprogress\b|\bcompletion\b|\bnot (?:been )?repaired\b|\bhasn.t been repaired\b|प्रगति|स्थिति|ठीक नहीं|ಪೂರ್ಣಗೊಂಡ|ಪ್ರಗತಿ|ಸ್ಥಿತಿ|ದುರಸ್ತಿಯಾಗಿಲ್ಲ/iu
];

export const questions = ['village', 'district', 'road', 'period', 'records', 'contact', 'authority', 'bpl'];
const unknown = /^(?:i (?:do not|don.t) know|unknown|not sure|unsure|skip|don.t know|ಗೊತ್ತಿಲ್ಲ|ಖಚಿತವಿಲ್ಲ|पता नहीं|नहीं पता)[.!।]?$/iu;

export function emptyCase() {
  return {
    issue: '', village: '', district: '', road: '', period: '', contact: '', authority: '',
    bpl: '', records: [], authorityAsked: false, sample: false, suggestedAuthority: null, category: 'general'
  };
}

export function sampleCase(language) {
  const text = getText(language);
  const [village, district, road, period, contact] = text.sampleFields;
  const data = {
    ...emptyCase(), issue: text.sampleIssue, village, district, road, period, contact,
    bpl: 'unsure', authorityAsked: true, sample: true, category: 'road',
    records: [{ kind: 0 }, { kind: 1 }, { kind: 3 }]
  };
  data.suggestedAuthority = suggestAuthority(data.issue, data.road, data.district);
  return data;
}

/**
 * Detect the broad category of the issue so questions and labels can adapt.
 * Returns one of: 'road' | 'health' | 'education' | 'ration' | 'water' | 'electricity' | 'housing' | 'employment' | 'general'
 */
export function detectCategory(issue) {
  const t = issue.toLowerCase();
  if (/hospital|health\s*cent|phc|chc|dispensary|medicin|doctor|nurse|asha|anm|vaccin|malnutri|ambu|maternity|सरकारी\s*अस्पताल|अस्पताल|स्वास्थ्य|ಆಸ್ಪತ್ರೆ|ಆರೋಗ್ಯ/.test(t)) return 'health';
  if (/school|teacher|student|educati|mid.?day\s*meal|mdm|anganwadi|vidyalay|शाला|स्कूल|विद्यालय|ಶಾಲೆ|ಶಿಕ್ಷಣ/.test(t)) return 'education';
  if (/ration|pds|fair\s*price|food\s*grain|kerosene|राशन|खाद्य|ರೇಷನ್|ಆಹಾರ/.test(t)) return 'ration';
  if (/water\s*supply|drinking\s*water|pipeline|borewell|hand\s*pump|jal\s*jeevan|पानी|जल|ನೀರು|ಕುಡಿಯುವ/.test(t)) return 'water';
  if (/electric|power\s*supply|street\s*light|transformer|discom|load\s*shed|बिजली|विद्युत|ವಿದ್ಯುತ್|ಕರೆಂಟ್/.test(t)) return 'electricity';
  if (/mnrega|nrega|job\s*card|employment\s*guarant|wage|मनरेगा|नरेगा|मजदूरी|ಮನರೇಗಾ/.test(t)) return 'employment';
  if (/pm\s*awas|housing|pmay|iay|indira\s*awas|आवास|घर|ಆವಾಸ|ಮನೆ/.test(t)) return 'housing';
  if (/road|street|path|bridge|pothole|सड़क|मार्ग|रोड|ರಸ್ತೆ|ಮಾರ್ಗ/.test(t)) return 'road';
  return 'general';
}

export function matchRecords(value) {
  return recordPatterns.flatMap((pattern, kind) => pattern.test(value) ? [{ kind }] : []);
}

export function parseRecord(value) {
  const content = value.trim().replace(/^[\s:–—-]+|[\s.।]+$/gu, '');
  if (!content || /[?？]/u.test(content) || /^(?:why\b|क्यों(?:\s|$)|ಏಕೆ(?:\s|$)|ಯಾಕೆ(?:\s|$))/iu.test(content)) return null;
  return { custom: content };
}

export function setIssue(data, value) {
  data.issue = value.trim();
  data.category = detectCategory(data.issue);
  data.records = matchRecords(data.issue);
  data.period = data.issue.match(/\b((?:19|20)\d{2}\s*(?:to|through|[-–—])\s*(?:19|20)\d{2})\b/iu)?.[1] ?? '';
  // Clear road if category changed away from road
  if (data.category !== 'road') data.road = '';
  data.suggestedAuthority = suggestAuthority(data.issue, data.road, data.district);
}

export function refreshSuggestion(data) {
  data.suggestedAuthority = suggestAuthority(data.issue, data.road, data.district);
}

export function nextQuestion(data) {
  return questions.find((key) => {
    if (key === 'authority') return !data.authorityAsked;
    if (key === 'records') return !data.records.length;
    if (key === 'road') return data.category === 'road' && !data.road;
    return !data[key];
  });
}

export function answerQuestion(data, key, value) {
  const result = value.trim();
  if (!result && key !== 'authority') return 'missing';
  if (key === 'bpl') {
    if (unknown.test(result)) data.bpl = 'unsure';
    else if (/^(?:yes\b|ಹೌದು|हाँ|हां|जी हाँ)/iu.test(result)) data.bpl = 'yes';
    else if (/^(?:no\b|ಇಲ್ಲ|नहीं|नही|जी नहीं)/iu.test(result)) data.bpl = 'no';
    else return 'missing';
  } else if (key === 'authority') {
    data.authority = unknown.test(result) ? '' : result;
    data.authorityAsked = true;
  } else if (key === 'records') {
    const matched = matchRecords(result);
    const custom = parseRecord(result);
    if (!matched.length && !custom) return 'invalidRecord';
    data.records = matched.length ? matched : [custom];
  } else {
    data[key] = result;
    if (key === 'district' || key === 'road') refreshSuggestion(data);
  }
  return null;
}

export function describeRecord(record, text) {
  if ('kind' in record) {
    return { title: text.recordTitles[record.kind], request: text.requests[record.kind], why: text.reasons[record.kind] };
  }
  return { title: record.custom, request: record.custom, why: text.customReason };
}

export function location(data) {
  return [data.road, data.village, data.district].filter(Boolean).join(', ');
}

export function feeText(data, text) {
  return data.bpl === 'yes' ? text.feeYes : data.bpl === 'no' ? text.feeNo : text.feeUnsure;
}

export function reviewFields(data, text) {
  return [
    { value: data.issue, keys: ['issue'] },
    { value: data.authority || text.needs, keys: ['authority'] },
    { value: location(data), keys: ['village', 'district', 'road'] },
    { value: data.period, keys: ['period'] },
    { value: data.records.map(record => describeRecord(record, text).title).join(', '), keys: ['records'] },
    { value: [data.contact, feeText(data, text)].join(' · '), keys: ['contact', 'bpl'] }
  ];
}

export function draftText(data, text) {
  const letter = text.letter;
  const subject = data.issue ? letter[3].replace(/:.+/, '') + ': ' + data.issue : letter[3];
  const locationLabel = data.category === 'road' ? letter[4] : letter[8 + 1] ?? letter[4].replace(/Road and /i, '').replace(/ರಸ್ತೆ ಮತ್ತು /, '').replace(/सड़क और /, '');
  const recordsLabel = data.category === 'road' ? letter[6] : letter[6].replace(/ for the road and period above/, '').replace(/ ರಸ್ತೆ ಮತ್ತು ಅವಧಿಗೆ ಸಂಬಂಧಿಸಿದ/, '').replace(/ सड़क और अवधि के लिए/, '');
  return [
    letter[0],
    data.authority || letter[1],
    '',
    letter[2],
    subject,
    '',
    locationLabel + ': ' + location(data),
    letter[5] + ': ' + data.period,
    '',
    recordsLabel,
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
    ['district', /^change (?:the )?district to\s+(.+?)[.!]?$/iu],
    ['road', /^change (?:the )?road to\s+(.+?)[.!]?$/iu],
    ['period', /^change (?:the )?(?:period|time period) to\s+(.+?)[.!]?$/iu],
    ['authority', /^change (?:the )?(?:authority|department) to\s+(.+?)[.!]?$/iu],
    ['contact', /^change (?:the )?(?:applicant details|contact|address) to\s+(.+?)[.!]?$/iu],
    ['bpl', /^change (?:the )?bpl(?: status)? to\s+(.+?)[.!]?$/iu]
  ];
  for (const [key, expression] of commands) {
    const answer = value.trim().match(expression)?.[1];
    if (answer) return { key, answer: key === 'village' ? answer.replace(/(?:ಗೆ|ಕ್ಕೆ)$/u, '') : answer };
  }
  return null;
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
