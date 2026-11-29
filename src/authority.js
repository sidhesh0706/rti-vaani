/**
 * Rule-based authority suggester.
 *
 * Returns { dept, basis, confidence } where:
 *   dept       — suggested department name (English)
 *   basis      — short reason shown to user
 *   confidence — 'likely' | 'possible'
 *
 * No external API. Pure pattern matching on issue text + road context.
 * The user must verify before filing — this is a starting point, not a ruling.
 */

const rules = [
  // National highways → NHAI
  {
    pattern: /\bnational\s*highway\b|\bNH[-\s]?\d|\bNHAI\b/iu,
    dept: 'National Highways Authority of India (NHAI)',
    basis: 'national highway',
    confidence: 'likely'
  },
  // State highways → PWD / State Highway Authority
  {
    pattern: /\bstate\s*highway\b|\bSH[-\s]?\d|\bPWD\b|\bpublic\s*works\s*dep/iu,
    dept: 'Public Works Department (PWD)',
    basis: 'state highway / PWD',
    confidence: 'likely'
  },
  // Urban roads, municipality, ward → Municipal Corporation / ULB
  {
    pattern: /\bmunicip|\bward\b|\bcorporation\b|\btown\s*panchayat|\bnagar\s*palika|\bnagar\s*panchayat|\bBBMP\b|\bBMC\b|\burban\b/iu,
    dept: 'Municipal Corporation / Urban Local Body',
    basis: 'urban / municipal area',
    confidence: 'likely'
  },
  // Hospital, health centre, PHC, medicine, doctor → District Health Officer
  {
    pattern: /\bhospital\b|\bhealth\s*cent|\bPHC\b|\bCHC\b|\bdispensary\b|\bmedicin|\bdoctor\b|\bANM\b|\bASHA\b|\bnutrition\b|\bvaccin|\bmalnutri/iu,
    dept: 'District Health Officer (DHO) / Chief Medical Officer',
    basis: 'health / medical facility',
    confidence: 'likely'
  },
  // School, teacher, mid-day meal, education → District Education Officer
  {
    pattern: /\bschool\b|\bteacher\b|\bstudent\b|\beducation\b|\bmid.?day\s*meal\b|\bMDM\b|\banganwadi\b|\bprimary\s*school|\bgovernment\s*school/iu,
    dept: 'District Education Officer (DEO)',
    basis: 'school / education',
    confidence: 'likely'
  },
  // Ration, PDS, fair price shop → Food & Civil Supplies
  {
    pattern: /\bration\b|\bPDS\b|\bfair\s*price\s*shop|\bfood\s*grain|\bkerosene\b|\bwheat\b|\brice\b.*\bgovernment|\bsupply\s*dep/iu,
    dept: 'Food & Civil Supplies Department',
    basis: 'ration / PDS',
    confidence: 'likely'
  },
  // Water supply, pipeline, borewell, Jal Jeevan → Jal Jeevan / PHED
  {
    pattern: /\bwater\s*supply|\bdrinking\s*water|\bpipeline\b|\bborewell\b|\bhand\s*pump|\bjal\s*jeevan|\bPHED\b|\birrigation\b/iu,
    dept: 'Public Health Engineering Department (PHED) / Jal Jeevan Mission',
    basis: 'water supply',
    confidence: 'likely'
  },
  // Electricity, power, DISCOM, streetlight → Electricity Distribution Company
  {
    pattern: /\belectricit|\bpower\s*supply|\bstreet\s*light|\btransformer\b|\bDISCOM\b|\bBESCOM\b|\bMSEB\b|\bload\s*shedd/iu,
    dept: 'State Electricity Distribution Company (DISCOM)',
    basis: 'electricity / power',
    confidence: 'likely'
  },
  // MNREGA, employment guarantee, job card → District Programme Coordinator
  {
    pattern: /\bMNREGA\b|\bNREGA\b|\bjob\s*card|\bemployment\s*guarantee|\bwage\s*payment/iu,
    dept: 'District Programme Coordinator (MGNREGA)',
    basis: 'employment guarantee scheme',
    confidence: 'likely'
  },
  // PM Awas, housing scheme, Pradhan Mantri → respective ministry / district collector
  {
    pattern: /\bPM\s*Awas|\bhousing\s*scheme|\bPMAY\b|\bIAY\b|\bindira\s*awas/iu,
    dept: 'District Collector / PM Awas Yojana nodal officer',
    basis: 'housing scheme',
    confidence: 'likely'
  },
  // Village road, gram panchayat, panchayat road → Gram Panchayat / PMGSY
  {
    pattern: /\bvillage\s*road|\bgravel\s*road|\bpanchayat\s*road|\bPMGSY\b|\bgram\s*panchayat|\bGP\b|\bpanchayat\b/iu,
    dept: 'Gram Panchayat / PMGSY (Pradhan Mantri Gram Sadak Yojana)',
    basis: 'village / panchayat road',
    confidence: 'likely'
  },
  // Generic road fallback when no specific type detected
  {
    pattern: /\broad\b|\bstreet\b|\bpath\b|\bbridge\b|\bkulcha\b|\bpothole\b/iu,
    dept: 'Gram Panchayat or PWD',
    basis: 'road — depends on road classification',
    confidence: 'possible'
  }
];

// Multilingual aliases → normalize to English for matching
const normalize = text =>
  text
    // Hindi road terms
    .replace(/सड़क|मार्ग|रोड/gu, 'road')
    .replace(/ग्राम\s*पंचायत|पंचायत/gu, 'gram panchayat')
    .replace(/अस्पताल|स्वास्थ्य\s*केंद्र/gu, 'hospital')
    .replace(/स्कूल|विद्यालय/gu, 'school')
    .replace(/राशन|सार्वजनिक\s*वितरण/gu, 'ration PDS')
    .replace(/बिजली|विद्युत/gu, 'electricity')
    .replace(/पानी|जल\s*आपूर्ति/gu, 'water supply')
    // Kannada road terms
    .replace(/ರಸ್ತೆ|ಮಾರ್ಗ/gu, 'road')
    .replace(/ಗ್ರಾಮ\s*ಪಂಚಾಯತ|ಪಂಚಾಯತ/gu, 'gram panchayat')
    .replace(/ಆಸ್ಪತ್ರೆ|ಆರೋಗ್ಯ\s*ಕೇಂದ್ರ/gu, 'hospital')
    .replace(/ಶಾಲೆ|ವಿದ್ಯಾಲಯ/gu, 'school')
    .replace(/ರೇಷನ್|ಸಾರ್ವಜನಿಕ\s*ವಿತರಣ/gu, 'ration PDS')
    .replace(/ವಿದ್ಯುತ್|ಕರೆಂಟ್/gu, 'electricity')
    .replace(/ನೀರು|ಜಲ\s*ಸರಬರಾಜು/gu, 'water supply');

/**
 * @param {string} issue   - full issue text the user described
 * @param {string} road    - road/landmark field (may be empty)
 * @param {string} district - district name (used to personalize the suggestion)
 * @returns {{ dept: string, basis: string, confidence: string } | null}
 */
export function suggestAuthority(issue, road = '', district = '') {
  const combined = normalize([issue, road].filter(Boolean).join(' '));
  for (const rule of rules) {
    if (rule.pattern.test(combined)) {
      const dept = district ? rule.dept + ', ' + district : rule.dept;
      return { dept, basis: rule.basis, confidence: rule.confidence };
    }
  }
  return null;
}
