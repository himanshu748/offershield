/**
 * Hindi (Devanagari), romanized Hinglish and a few widened English phrasings for the
 * transparent rule engine.
 *
 * Why a separate file: JavaScript's `\b` only understands ASCII word characters, so a
 * regex such as /\bफीस\b/ never matches Devanagari text. The helper `dv()` below builds
 * regexes whose word boundaries use Unicode letter/mark classes instead (Devanagari vowel
 * signs are combining marks, \p{M}, so both classes are needed).
 *
 * Patterns are keyed by the id of the rule they extend, so the rule keeps its title,
 * weight, severity and explanation. No pattern here is a statistical model; each one is a
 * plain phrase list a reviewer can read.
 */

const START = '(?<![\\p{L}\\p{M}])';
/** End-of-word marker; written into sources as `§` to keep patterns readable. */
const END = '(?![\\p{L}\\p{M}])';

/** Devanagari-aware pattern: start boundary is automatic, `§` marks an end boundary. */
function dv(source: string): RegExp {
  return new RegExp(`${START}(?:${source.replace(/§/g, END)})`, 'giu');
}

/** ASCII (Hinglish / English) pattern with ordinary word boundaries. */
function lt(source: string): RegExp {
  return new RegExp(`\\b(?:${source})\\b`, 'giu');
}

const S = '[^.!?।\\n]'; // "same sentence" character class (includes the danda)
const MONEY_DV = '(?:₹|रु\\.?\\s*|Rs\\.?\\s*)\\s*\\d[\\d,]*';
const SEND_DV = '(?:भेजें|भेजिए|भेजो|भेज\\s+दें|भेजना|जमा|ट्रांसफर|पे\\s+करें|चुकाएं|चुकाना|देना\\s+होगा|देने\\s+होंगे)';
const SEND_LT = '(?:bhejo|bhej\\s+do|bhejna|bhejni|jama\\s+kar(?:o|na|wao)|transfer\\s+kar(?:o|na)|dena\\s+hoga|dena\\s+padega|karna\\s+padega|bharna)';
const SHARE_DV = '(?:भेजें|भेजिए|भेजो|भेज\\s+दें|भेजना|शेयर|साझा|दें|देना|अपलोड|बता|बताएं|बताइए|बताओ|चाहिए|जरूरी|ज़रूरी)';
const SHARE_LT = '(?:bhejo|bhej\\s+do|bhejna|share\\s+kar(?:o|na)|batao|bata\\s+do|bata\\s+dena|dedo|de\\s+do|dena|chahiye|upload\\s+kar(?:o|na))';

export const EXTRA_PATTERNS: Record<string, RegExp[]> = {
  // ---------------------------------------------------------------- payment demand
  'registration-fee': [
    dv(`(?:रजिस्ट्रेशन|पंजीकरण|पंजीयन|एनरोलमेंट|एप्लीकेशन|आवेदन|प्रोसेसिंग|जॉइनिंग|ज्वाइनिंग|जॉयनिंग)\\s+(?:फ\u093C?ीस|शुल्क|चार्ज|राशि|रकम)§`),
    lt('(?:registration|joining|application|processing)\\s+(?:fee|fees|charges?)\\s+(?:bhej|jama|bharna|dena|pay)\\w*'),
  ],
  'refundable-deposit': [
    dv(`(?:सिक्योरिटी|सुरक्षा|कॉशन|जॉइनिंग|ट्रेनिंग)\\s+(?:डिपॉजिट|डिपोजिट|मनी|जमा\\s+राशि)§`),
    dv(`रिफंडेबल\\s+(?:फ\u093C?ीस|शुल्क|राशि|डिपॉजिट|रकम)§`),
    dv(`रिफंडेबल\\s+है${S}{0,40}वापस`),
    lt('(?:security|caution|refundable)\\s+(?:amount|deposit)\\s+(?:jama|bhej|dena|pay)\\w*'),
    lt('refundable\\s+hai\\b[^.!?\\n]{0,40}\\bwapas\\b'),
    // "it will be adjusted in your first salary" is the usual cover story for an upfront payment
    lt('(?:will|shall)\\s+be\\s+(?:adjusted|refunded|deducted|returned)\\s+(?:in|from|with)\\s+(?:your\\s+)?(?:first\\s+)?(?:salary|stipend)'),
    lt('salary\\s+me\\s+(?:wapas|adjust)\\b'),
  ],
  'training-kit-fee': [
    dv(`(?:ट्रेनिंग|प्रशिक्षण|जॉइनिंग\\s+किट|किट|दस्तावेज़|डॉक्यूमेंट|ऑनबोर्डिंग|वेरिफिकेशन|सत्यापन)\\s+(?:फ\u093C?ीस|शुल्क|चार्ज|खर्च)§`),
    lt('(?:training|kit|onboarding|verification|document(?:ation)?)\\s+(?:fee|fees|charges?)\\s+(?:\\d|rs|rupaye|bhej|jama)\\w*'),
  ],
  'upfront-payment': [
    dv(`${MONEY_DV}${S}{0,40}${SEND_DV}`),
    dv(`(?:फ\u093C?ीस|शुल्क|राशि|रकम|पैसे|पैसा)${S}{0,30}${SEND_DV}`),
    dv(`पहले${S}{0,25}जमा\\s+(?:करने|करना|करें|कर\\s+दें|करवाने)`),
    lt(`(?:rs\\.?|₹|rupaye|rupees)\\s*\\d[\\d,]*${'[^.!?\\n]'}{0,40}${SEND_LT}`),
    lt(`(?:fee|amount|paisa|paise|deposit)\\b[^.!?\\n]{0,30}${SEND_LT}`),
    lt('pehle\\b[^.!?\\n]{0,25}\\bjama\\s+kar'),
    // Paying in crypto is an upfront payment too: "deposit 100 USDT", "USDT bhejo", "USDT जमा करें"
    lt('(?:deposit|send|transfer|pay)\\s+(?:\\d[\\d,]*\\s*)?(?:usdt|btc|bitcoin|crypto(?:currency)?)'),
    lt(`(?:usdt|bitcoin|btc|crypto)\\b[^.!?\\n]{0,30}\\b${SEND_LT}`),
    dv(`(?:USDT|यूएसडीटी|क्रिप्टो|बिटकॉइन)§${S}{0,30}${SEND_DV}`),
    // English: "send a small amount for the background check" style requests
    lt('(?:send|pay|transfer|deposit)\\s+(?:us\\s+)?(?:a\\s+)?(?:small\\s+|token\\s+|nominal\\s+)?(?:amount|sum)\\b[^.!?\\n]{0,50}\\b(?:background\\s+check|verification|processing|booking|confirm\\w*|seat|dispatch\\w*)'),
  ],
  'equipment-courier-fee': [
    dv(`(?:कूरियर|लैपटॉप\\s+डिलीवरी|उपकरण|इक्विपमेंट|कस्टम|आईडी\\s+कार्ड\\s+प्रिंटिंग)\\s+(?:फ\u093C?ीस|शुल्क|चार्ज|खर्च)§`),
    lt('(?:courier|laptop|equipment|delivery)\\s+charges?\\s+(?:rs|\\d|paytm|gpay|phonepe)\\w*'),
    // "courier and insurance charge", "delivery and customs fee"
    lt('(?:courier|laptop\\s+delivery|equipment|customs|insurance|delivery)\\s+(?:and|&)\\s+(?:courier|insurance|customs|delivery|equipment|handling)\\s+(?:fee|fees|charge|charges|cost)'),
  ],
  'upi-payment': [
    dv(`(?:यूपीआई|गूगल\\s+पे|जीपे|फोन\\s*पे|पेटीएम|क्यूआर\\s+कोड|क्यू\\s*आर\\s+कोड)§`),
  ],
  'crypto-investment': [
    dv(`(?:क्रिप्टो(?:करेंसी)?|यूएसडीटी|बिटकॉइन|बाइनेंस|ट्रेडिंग\\s+वॉलेट)§`),
  ],
  'prepaid-unlock': [
    dv(`(?:टास्क|काम)\\s+(?:शुरू|अनलॉक)${S}{0,40}(?:जमा|भेजें|पैसे|${MONEY_DV})`),
    dv(`(?:जमा|निवेश|रिचार्ज)${S}{0,45}(?:टास्क|अनलॉक|निकासी|कमीशन)`),
    lt('(?:task|tasks|kaam)\\s+(?:unlock|shuru)\\b[^.!?\\n]{0,40}\\b(?:jama|deposit|paise|rs)\\w*'),
    lt('(?:deposit|jama|invest)\\b[^.!?\\n]{0,70}\\b(?:unlock|withdraw|commission|tasks?)\\b'),
  ],
  'guaranteed-income': [
    dv(`(?:नौकरी|जॉब)\\s+(?:पक्की|की\\s+गारंटी)§`),
    dv(`(?:आय|कमाई|इनकम|सैलरी|वेतन)\\s+की\\s+गारंटी`),
    dv(`${MONEY_DV}\\s+की\\s+गारंटी`),
    dv(`गारंटीड\\s+(?:इनकम|आय|कमाई|नौकरी|जॉब)§`),
    lt('(?:job|naukri)\\s+pakki\\b'),
    lt('guaranteed\\s+(?:income|job|naukri|kamai)'),
  ],

  // ---------------------------------------------------------------- sensitive data
  'government-id-request': [
    dv(`(?:आधार(?:\\s+कार्ड)?|पैन(?:\\s+कार्ड)?|पासपोर्ट)§${S}{0,40}${SHARE_DV}`),
    lt(`(?:aadhaar|aadhar|pan\\s+card|pan)\\b[^.!?\\n]{0,40}\\b${SHARE_LT}`),
    lt('(?:apna|apni|aapka|aapki)\\s+(?:aadhaar|aadhar|pan)'),
    // English: "reply with your Aadhaar and PAN photo", "attach a copy of your PAN"
    lt('(?:reply\\s+with|attach|forward|email|whatsapp|photo\\s+of)\\s+(?:us\\s+)?(?:a\\s+)?(?:copy\\s+of\\s+)?(?:your\\s+)?(?:aadhaar|aadhar|pan\\b|passport)'),
  ],
  'bank-details-request': [
    dv(`(?:बैंक\\s+(?:डिटेल्स?|विवरण|खाता|अकाउंट)|खाता\\s+नंबर|अकाउंट\\s+नंबर|आईएफएससी|सीवीवी|डेबिट\\s+कार्ड|क्रेडिट\\s+कार्ड|कार्ड\\s+नंबर)§${S}{0,40}${SHARE_DV}`),
    lt(`(?:bank\\s+details?|account\\s+number|ifsc|cvv|card\\s+number)\\b[^.!?\\n]{0,40}\\b${SHARE_LT}`),
    lt('(?:apni|apna|aapki|aapka)\\s+bank\\s+details?'),
  ],
  'otp-request': [
    dv(`(?:ओटीपी|वन\\s*टाइम\\s+पासवर्ड|वेरिफिकेशन\\s+कोड|सत्यापन\\s+कोड)§${S}{0,45}(?:बता|भेज|शेयर|साझा|दें|देना|बोल|पढ़)`),
    dv(`(?:बता(?:एं|इए|ओ)?|भेजें|शेयर\\s+करें|साझा\\s+करें)${S}{0,15}(?:ओटीपी|कोड)§`),
    lt('otp\\b[^.!?\\n]{0,45}\\b(?:bata|batao|bhej|share|de\\s+do|dena|bol|dedo)\\w*'),
    // English without the literal word OTP: "tell us the code", "6 digit code ... send it"
    lt('(?:tell|share|send|read\\s+out|give|forward|reply\\s+with)\\s+(?:us\\s+|me\\s+|them\\s+)?(?:the|that|this)\\s+(?:\\d{4,8}|\\d[-\\s]?digit|six[-\\s]?digit|four[-\\s]?digit)?\\s*(?:code|pin|passcode)'),
    lt('(?:\\d|six|four)[-\\s]?digit\\s+(?:code|pin|passcode)\\b[^.!?\\n]{0,80}\\b(?:tell|share|send|read|give|forward|reply)\\b'),
  ],

  // ---------------------------------------------------------------- channels and pressure
  'move-to-telegram': [dv('टेलीग्राम§')],
  'whatsapp-only-channel': [
    dv(`(?:व्हाट्सएप|व्हाट्सऐप|वाट्सएप|व्हाट्सअप|व्हाट्सएप्प)\\s+(?:पर|से)\\s+(?:संपर्क|मैसेज|जुड़ें|बात|कॉल|भेजें)`),
    lt('whatsapp\\s+(?:karo|kare|pe|par)\\b'),
    lt('(?:contact|message|msg|text|dm)\\s+us\\s+(?:on|through|via|at)\\s+whatsapp'),
  ],
  'urgency-pressure': [
    dv(`(?:तुरंत|फौरन|जल्दी\\s+(?:करें|कीजिए|करो)|सीमित\\s+(?:सीटें|सीटों|स्थान)|(?:ऑफर|मौका)\\s+आज\\s+ही\\s+(?:खत्म|समाप्त)|अंतिम\\s+तारीख\\s+(?:है\\s+)?आज|आज\\s+अंतिम\\s+तारीख|\\d+\\s+घंटे\\s+(?:के\\s+)?(?:अंदर|में))§`),
    lt('(?:jaldi\\s+kar(?:o|e|iye)|turant|abhi\\s+(?:bhejo|karo|jama)|limited\\s+seats?|last\\s+date\\s+aaj|warna\\s+(?:offer|seat)|\\d+\\s+ghante\\s+(?:me|ke\\s+andar))'),
    lt('(?:last\\s+date\\s+(?:is\\s+)?today|only\\s+(?:the\\s+)?first\\s+\\d+\\s+(?:candidates|applicants|students)|seats?\\s+fill\\s+(?:up\\s+)?fast|today\\s+only|before\\s+tonight|confirm\\s+by\\s+\\d{1,2}\\s*(?:am|pm)\\s+today)'),
  ],
  'no-interview-direct-selection': [
    dv(`(?:इंटरव्यू\\s+(?:नहीं|नही)\\s+(?:होगा|होगी|लिया\\s+जाएगा|देना)|बिना\\s+(?:किसी\\s+)?इंटरव्यू|सीधा\\s+(?:सिलेक्शन|चयन)|सीधे\\s+(?:सिलेक्शन|चयन|जॉइनिंग)|डायरेक्ट\\s+सिलेक्शन)`),
    lt('(?:interview\\s+(?:nahi|nahin|nhi)\\s+(?:hoga|hogi|dena|lena)|bina\\s+interview|direct\\s+selection|seedha\\s+selection)'),
    lt('no\\s+interview'),
  ],
  'unsolicited-selection': [
    dv(`(?:बधाई${S}{0,60}(?:चुना\\s+गया|चयन|सिलेक्ट)|आपका\\s+(?:सिलेक्शन|चयन)\\s+(?:हो\\s+गया|कन्फर्म)|आपको${S}{0,40}चुना\\s+गया\\s+है)`),
    lt('(?:aapka|aapki)\\s+selection\\s+ho\\s+gaya|congratulations\\b[^.!?\\n]{0,60}\\bselection\\b'),
    lt('your\\s+(?:resume|cv|profile|application)\\s+(?:was|has\\s+been)\\s+(?:selected|shortlisted)'),
  ],
  'daily-payout': [
    dv(`(?:रोज़ाना|रोजाना|दैनिक|हर\\s+दिन)\\s+(?:भुगतान|पेमेंट|कमाई|कमीशन)§`),
    dv(`रोज\u093C?\\s+(?:पेमेंट|भुगतान|कमीशन)§`),
    lt('(?:roz|rozana|daily)\\s+(?:payment|commission|payout|kamao|kamai)'),
  ],
  'easy-money-language': [
    dv(`घर\\s+बैठे${S}{0,40}(?:कमा|कमाई|इनकम)`),
    dv(`आसान\\s+(?:कमाई|पैसा|काम)§`),
    dv(`बिना\\s+(?:किसी\\s+)?अनुभव${S}{0,40}(?:कमा|कमाई|सैलरी|आय)`),
    lt('ghar\\s+baithe\\b[^.!?\\n]{0,50}\\b(?:kamao|kamai|earn|income)\\b'),
    lt('(?:daily|roz|rozana)\\s+\\d[\\d,]*\\s+(?:se\\s+\\d[\\d,]*\\s+)?(?:kamao|kamai|rupaye|rs)'),
  ],
  'secrecy-pressure': [
    dv(`(?:किसी\\s+को|घर\\s+वालों\\s+को|परिवार\\s+को)\\s+(?:मत|न)\\s+(?:बताएं|बताना|बताइए|बताओ)`),
    dv(`गोपनीय\\s+रखें`),
    lt('(?:kisi\\s+ko|ghar\\s+walon\\s+ko)\\s+(?:mat|na)\\s+(?:batana|batao|bataye|bolna)'),
    lt('(?:do\\s+not|don\'?t)\\s+(?:tell|discuss|share|mention)\\b[^.!?\\n]{0,40}\\b(?:anyone|others|family|friends|college|parents)'),
  ],
  'task-scam': [
    dv(`(?:यूट्यूब\\s+(?:वीडियो|टास्क)${S}{0,30}लाइक|लाइक\\s+(?:और|एवं)\\s+सब्सक्राइब|(?:रिव्यू|रेटिंग)\\s+टास्क|वीडियो\\s+लाइक\\s+करने)`),
    lt('(?:videos?\\s+like\\s+karne|rating\\s+tasks?)'),
    // English: "earn Rs 3000 per day by rating products"
    lt('(?:earn|paid|payment)\\b[^.!?\\n]{0,50}\\b(?:rat(?:e|ing)|review(?:ing)?)\\s+(?:products?|items?|hotels?|movies?|apps?)'),
    lt('(?:rat(?:e|ing)|review(?:ing)?)\\s+(?:products?|items?|hotels?|movies?|apps?)\\b[^.!?\\n]{0,50}\\b(?:earn|per\\s+day|daily|paid|payment)'),
  ],

  // ---------------------------------------------------------------- positive signals
  'no-payment-requested': [
    dv(`(?:कोई|किसी\\s+भी\\s+प्रकार\\s+का)\\s+(?:फ\u093C?ीस|शुल्क|चार्ज)\\s+(?:नहीं|नही)`),
    dv(`निःशुल्क§`),
    dv(`बिना\\s+(?:किसी\\s+)?(?:फ\u093C?ीस|शुल्क)`),
    lt('(?:koi\\s+)?(?:fee|charge|paisa)\\s+(?:nahi|nahin|nhi)\\s+(?:lagti|lagegi|lagega|leni|lete|lena|hai|dena)'),
  ],
  'interview-rounds': [
    dv(`(?:तकनीकी|एचआर|फाइनल|पहला|दूसरा)\\s+इंटरव्यू§`),
    dv(`(?:दो|तीन|\\d+)\\s+इंटरव्यू\\s+राउंड`),
    dv(`इंटरव्यू\\s+प्रक्रिया`),
    lt('(?:do|teen|\\d+)\\s+interview\\s+rounds?'),
  ],
  'traceable-application-process': [
    dv(`करियर\\s+(?:पोर्टल|पेज|साइट)`),
    dv(`(?:आवेदन|एप्लीकेशन)\\s+(?:आईडी|नंबर)\\s*(?:है\\s*)?[:#]?\\s*[A-Za-z0-9-]{4,}`),
  ],
  'named-interviewer': [
    dv(`इंटरव्यूअर\\s+[\\p{L}\\p{M}]+\\s+[\\p{L}\\p{M}]+`),
    new RegExp('\\binterviewer\\s+[A-Z][a-z]+\\s+[A-Z][a-z]+\\b', 'gu'),
  ],
};

/** Words that show a real, scheduled hiring process; used to suppress "unexplained selection". */
const INTERVIEW_PROCESS = [
  /\binterview\s+(?:is\s+|has\s+been\s+)?(?:scheduled|on\s+\d|with\s+[A-Z])/iu,
  /\b(?:two|three|\d+)\s+(?:interview\s+)?rounds?\b/iu,
  /\b(?:technical|hr|panel|first|second|final)\s+(?:interview|round)\b/iu,
  /\bfollowing\s+your\s+(?:technical\s+)?interview\b/iu,
  /\bapplication\s+(?:id|number)\b/iu,
  new RegExp(`${START}इंटरव्यू${END}[^.!?।\\n]{0,40}(?:कल|आज|बजे|राउंड|तारीख)`, 'u'),
  new RegExp(`${START}(?:तकनीकी|एचआर)\\s+इंटरव्यू${END}`, 'u'),
];

export function mentionsInterviewProcess(text: string): boolean {
  return INTERVIEW_PROCESS.some((pattern) => pattern.test(text));
}

/**
 * Negation that Hindi / Hinglish put AFTER the noun ("कोई फीस नहीं", "fee nahi lagti") or
 * express with a prefix ("बिना शुल्क", "bina fee"). English negation is handled in rules.ts.
 */
const HINDI_NEGATION_BEFORE = new RegExp(`${START}(?:बिना|बगैर|कभी\\s+न|कभी\\s+नहीं)${END}[^.!?।\\n]{0,40}$`, 'u');
const HINDI_NEGATION_AFTER = new RegExp(`^[^.!?।\\n]{0,30}?${START}(?:नहीं|नही|न|मत|मना)${END}(?!\\s+तो${END})`, 'u');
const HINGLISH_NEGATION_BEFORE = /\b(?:bina|bina\s+kisi|kabhi\s+nahi|never)\b[^.!?\n]{0,40}$/iu;
const HINGLISH_NEGATION_AFTER = /^[^.!?\n]{0,25}?\b(?:nahi|nahin|nhi|mat|mana)\b(?!\s+to\b)/iu;

export function isNegatedMultilingual(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 60), start);
  const after = text.slice(end, end + 60);
  return (
    HINDI_NEGATION_BEFORE.test(before)
    || HINDI_NEGATION_AFTER.test(after)
    || HINGLISH_NEGATION_BEFORE.test(before)
    || HINGLISH_NEGATION_AFTER.test(after)
  );
}

/** Share of letters in Devanagari; the bundled English-only models are skipped above a threshold. */
export function devanagariShare(text: string): number {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return 0;
  const deva = letters.filter((ch) => /\p{Script=Devanagari}/u.test(ch)).length;
  return deva / letters.length;
}

export function isMostlyDevanagari(text: string, threshold = 0.3): boolean {
  return devanagariShare(text) >= threshold;
}
