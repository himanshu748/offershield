import { extractEmails, extractMoney } from './entities';
import { EXTRA_PATTERNS, isNegatedMultilingual, mentionsInterviewProcess } from './multilingual';
import type { Flag, FlagKind, RuleMatch, Severity, TextSpan } from './types';

interface RuleDefinition {
  id: string;
  kind: FlagKind;
  severity: Severity;
  category: string;
  title: string;
  weight: number;
  explanation: string;
  simpleExplanation: string;
  advice: string;
  patterns?: RegExp[];
  matcher?: (text: string) => TextSpan[];
  ignoreNegated?: boolean;
  /** When it returns true the whole rule is skipped for this text. */
  suppressIf?: (text: string) => boolean;
}

const PAYMENT_ADVICE = 'Never pay a registration, training, deposit, equipment, or verification charge to receive a job. Legitimate employers do not ask candidates to pay to join.';
const VERIFY_ADVICE = 'Pause and verify the sender, company registration, official website, and interview process before replying or sharing anything.';
const IDENTITY_ADVICE = 'Do not share identity or financial information until the employer and written offer are independently verified. Never share an OTP.';

function isNegated(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 60), start);
  return /\b(?:no|never|not|without|zero|free\s+of|do\s+not|does\s+not|don'?t)\b[^.!?\n]{0,50}$/iu.test(before)
    || isNegatedMultilingual(text, start, end);
}

function spansFromRegex(text: string, regex: RegExp): TextSpan[] {
  if (!regex.global) {
    throw new Error(`Rule regex must be global: ${regex.source}`);
  }
  regex.lastIndex = 0;
  return [...text.matchAll(regex)]
    .filter((match) => match[0].length > 0)
    .map((match) => ({
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
    }));
}

function contextAround(text: string, index: number, radius = 100): string {
  return text.slice(Math.max(0, index - radius), Math.min(text.length, index + radius));
}

function salaryTooGoodMatcher(text: string): TextSpan[] {
  const juniorContext = /\b(?:intern(?:ship)?|fresher|trainee|student|entry[-\s]?level|no\s+experience)\b/iu.test(text);
  const easyContext = /\b(?:no\s+experience|work\s+from\s+home|simple\s+task|easy\s+work|few\s+hours)\b/iu.test(text);
  const spans: TextSpan[] = [];

  for (const money of extractMoney(text)) {
    const [currency, rawAmount] = String(money.normalized ?? '').split(':');
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount)) continue;
    const context = contextAround(text, money.start, 110);
    const monthlyContext = /\b(?:per\s+month|monthly|a\s+month|\/\s*month|stipend|salary|pm)\b/iu.test(context);
    const thresholdExceeded = currency === 'INR' ? amount > 50_000 : currency === 'USD' && amount > 600;
    if (monthlyContext && thresholdExceeded && (juniorContext || easyContext)) {
      spans.push({ start: money.start, end: money.end });
    }
  }
  return spans;
}

const FREE_MAIL_PROVIDERS = new Set(['gmail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com', 'rediffmail.com', 'proton.me', 'protonmail.com']);

function freeEmailRecruiterMatcher(text: string): TextSpan[] {
  const spans: TextSpan[] = [];
  for (const email of extractEmails(text)) {
    const domain = email.value.split('@')[1]?.toLowerCase() ?? '';
    if (!FREE_MAIL_PROVIDERS.has(domain)) continue;
    const context = contextAround(text, email.start, 90);
    if (/\b(?:hr|recruit(?:er|ment)?|career|placement|hiring|job|internship|offer|human\s+resources?)\b/iu.test(context)) {
      spans.push({ start: email.start, end: email.end });
    }
  }
  return spans;
}

function officialDomainEmailMatcher(text: string): TextSpan[] {
  const spans: TextSpan[] = [];
  for (const email of extractEmails(text)) {
    const domain = email.value.split('@')[1]?.toLowerCase() ?? '';
    if (!domain || FREE_MAIL_PROVIDERS.has(domain)) continue;
    spans.push({ start: email.start, end: email.end });
  }
  return spans;
}

function feePlusDeadlineMatcher(text: string): TextSpan[] {
  const feeRe = /\b(?:registration|joining|training|processing|verification|application)?\s*(?:fee|fees|charge|charges|deposit|payment|amount)\b|(?:pay|transfer|send)\s+(?:₹|rs\.?|inr|\$)/giu;
  const urgencyRe = /\b(?:within\s+\d+\s+(?:hours?|days?)|today|immediately|urgent(?:ly)?|last\s+date|act\s+fast|limited\s+(?:slots?|seats?)|before\s+tonight)\b/giu;
  // Devanagari and romanized-Hindi equivalents (\b does not work for Devanagari, so use letter/mark lookarounds).
  const feeDeva = /(?<![\p{L}\p{M}])(?:फ\u093C?ीस|शुल्क|डिपॉजिट|जमा\s+(?:करें|करना|कर\s+दें))(?![\p{L}\p{M}])/gu;
  const urgencyDeva = /(?<![\p{L}\p{M}])(?:आज|तुरंत|जल्दी|अभी|\d+\s+घंटे|सीमित\s+सीटें)(?![\p{L}\p{M}])/gu;
  const urgencyHinglish = /\b(?:aaj|abhi|turant|jaldi|\d+\s+ghante)\b/giu;
  const fees = [...spansFromRegex(text, feeRe), ...spansFromRegex(text, feeDeva)];
  const deadlines = [...spansFromRegex(text, urgencyRe), ...spansFromRegex(text, urgencyDeva), ...spansFromRegex(text, urgencyHinglish)];
  const spans: TextSpan[] = [];

  for (const fee of fees) {
    for (const deadline of deadlines) {
      const distance = Math.abs(fee.start - deadline.start);
      if (distance <= 180) {
        spans.push({
          start: Math.min(fee.start, deadline.start),
          end: Math.max(fee.end, deadline.end),
        });
        break;
      }
    }
  }
  return spans.slice(0, 3);
}

const RED_RULES: RuleDefinition[] = [
  {
    id: 'registration-fee',
    kind: 'red',
    severity: 'critical',
    category: 'Payment demand',
    title: 'Registration or application fee requested',
    weight: 25,
    explanation: 'The message asks for a registration, enrolment, application, joining, or processing fee. Payment-before-employment is one of the strongest job-scam signals.',
    simpleExplanation: 'It asks you to pay money just to register or apply.',
    advice: PAYMENT_ADVICE,
    ignoreNegated: true,
    patterns: [
      /\b(?:registration|enrol(?:l)?ment|application|processing|joining)\s+(?:fee|fees|charge|charges|amount)\b/giu,
      /\b(?:registration|joining)\b[^.!?\n]{0,35}\b(?:shulk|paisa|paise)\b/giu,
    ],
  },
  {
    id: 'refundable-deposit',
    kind: 'red',
    severity: 'critical',
    category: 'Payment demand',
    title: 'Refundable or security deposit requested',
    weight: 25,
    explanation: '“Refundable deposit” language is commonly used to make an upfront payment sound safe. Once paid, the money is often impossible to recover.',
    simpleExplanation: 'It says you must deposit money and promises you will get it back.',
    advice: PAYMENT_ADVICE,
    ignoreNegated: true,
    patterns: [
      /\b(?:refundable|security|training|joining|caution)\s+(?:deposit|amount)\b/giu,
      /\bdeposit\b[^.!?\n]{0,40}\brefundable\b/giu,
      /\brefundable\b[^.!?\n]{0,35}\b(?:fee|fees|amount|payment)\b/giu,
    ],
  },
  {
    id: 'training-kit-fee',
    kind: 'red',
    severity: 'high',
    category: 'Payment demand',
    title: 'Training, kit, or onboarding charges',
    weight: 8,
    explanation: 'The sender connects joining with paid training, a joining kit, documentation, verification, or onboarding charges. Real employers normally provide these at their own cost.',
    simpleExplanation: 'It asks you to pay for training, a kit, or joining paperwork.',
    advice: PAYMENT_ADVICE,
    ignoreNegated: true,
    patterns: [
      /\b(?:training|joining\s+kit|kit|documentation|onboarding|verification)\s+(?:fee|fees|charge|charges|cost)\b/giu,
      /\bjoining\s+kit\s+charges\b/giu,
    ],
  },
  {
    id: 'upfront-payment',
    kind: 'red',
    severity: 'critical',
    category: 'Payment demand',
    title: 'Upfront payment instruction',
    weight: 25,
    explanation: 'The text directly tells the candidate to pay, transfer, or send money before employment is verified. Any upfront payment instruction should be treated as high risk.',
    simpleExplanation: 'It directly tells you to send money first.',
    advice: PAYMENT_ADVICE,
    ignoreNegated: true,
    patterns: [
      /\b(?:pay|payment|transfer|send)\s+(?:of\s+)?(?:₹|rs\.?|inr|\$)\s*\d/giu,
      /\bpay\s+(?:a|the)?\s*(?:small|one[-\s]?time|token)?\s*(?:fee|amount|deposit)\b/giu,
      /\b(?:paisa|paise|shulk)\b[^.!?\n]{0,35}\b(?:bharna|bharna\s+hai|jama|bhejna|bhejo)\b/giu,
    ],
  },
  {
    id: 'upi-payment',
    kind: 'red',
    severity: 'high',
    category: 'Payment rail',
    title: 'UPI, QR-code, or wallet payment route',
    weight: 7,
    explanation: 'The sender routes payment through UPI, a QR code, or a wallet handle. Scammers prefer these rails because transfers are fast and difficult to reverse.',
    simpleExplanation: 'It wants money through UPI, QR code, or a wallet app.',
    advice: 'Do not scan unknown QR codes or send money to personal UPI handles for employment. Verify the organisation independently.',
    ignoreNegated: true,
    patterns: [/\b(?:upi(?:\s+id)?|gpay|google\s+pay|phonepe|paytm|scan\s+(?:the\s+)?qr|qr\s+code)\b/giu],
  },
  {
    id: 'crypto-investment',
    kind: 'red',
    severity: 'high',
    category: 'Payment rail',
    title: 'Cryptocurrency or trading-wallet involvement',
    weight: 8,
    explanation: 'Crypto, USDT, or trading-wallet instructions are not part of a normal hiring process and are strongly associated with task and investment scams.',
    simpleExplanation: 'It mixes a job offer with crypto or trading money.',
    advice: 'Do not buy, deposit, or transfer cryptocurrency for a job or earning scheme.',
    patterns: [/\b(?:crypto(?:currency)?|usdt|bitcoin|btc|binance|trading\s+wallet|crypto\s+wallet)\b/giu],
  },
  {
    id: 'prepaid-unlock',
    kind: 'red',
    severity: 'high',
    category: 'Payment demand',
    title: 'Prepaid deposit required to unlock work',
    weight: 9,
    explanation: 'Requiring a deposit, recharge, or investment to unlock tasks or withdraw earnings is the core mechanism of many task scams.',
    simpleExplanation: 'It says you must put in money before you can earn or withdraw money.',
    advice: 'Never deposit money to unlock work, tasks, salary, or withdrawals. Stop communicating and preserve evidence.',
    ignoreNegated: true,
    patterns: [
      /\b(?:prepaid|recharge)\s+(?:task|tasks|order|orders)\b/giu,
      /\b(?:deposit|invest|add\s+money|recharge)\b[^.!?\n]{0,45}\b(?:unlock|withdraw|earn|tasks?|commission)\b/giu,
      /\bunlock\s+(?:tasks?|earnings?|commission)\b/giu,
    ],
  },
  {
    id: 'equipment-courier-fee',
    kind: 'red',
    severity: 'medium',
    category: 'Payment demand',
    title: 'Courier, equipment, or ID-card charge',
    weight: 6,
    explanation: 'Some fake employers ask for courier, laptop-delivery, equipment, customs, or ID-card printing charges before sending company property.',
    simpleExplanation: 'It asks you to pay so they can send a laptop, ID card, or equipment.',
    advice: PAYMENT_ADVICE,
    ignoreNegated: true,
    patterns: [/\b(?:courier|laptop\s+delivery|equipment|customs|id\s+card\s+printing)\s+(?:fee|fees|charge|charges|cost)\b/giu],
  },
  {
    id: 'salary-too-good',
    kind: 'red',
    severity: 'high',
    category: 'Unrealistic compensation',
    title: 'Suspiciously high pay for junior or easy work',
    weight: 7,
    explanation: 'The pay appears unusually high for an internship, fresher role, or low-effort work. Very high pay is often used as bait; this is a heuristic, not proof by itself.',
    simpleExplanation: 'The promised pay looks too high for the experience or work described.',
    advice: 'Compare the pay with normal entry-level compensation and verify the role on the employer’s official careers page.',
    matcher: salaryTooGoodMatcher,
  },
  {
    id: 'guaranteed-income',
    kind: 'red',
    severity: 'medium',
    category: 'Unrealistic compensation',
    title: 'Guaranteed income or guaranteed job claim',
    weight: 5,
    explanation: 'Legitimate hiring does not guarantee selection, income, or returns before a real assessment and employment process.',
    simpleExplanation: 'It promises guaranteed money or a guaranteed job.',
    advice: 'Treat guarantees of income or selection as a warning sign and verify the process independently.',
    patterns: [/\b(?:guaranteed|assured)\s+(?:income|job|returns?|selection|earnings?)\b/giu, /\b100\s*%\s+(?:job|income|selection)\b/giu],
  },
  {
    id: 'government-id-request',
    kind: 'red',
    severity: 'high',
    category: 'Sensitive data',
    title: 'Government identity document requested',
    weight: 8,
    explanation: 'Aadhaar, PAN, or passport details can be misused for identity theft. Asking for them early in an unverified recruitment conversation is risky.',
    simpleExplanation: 'It asks for Aadhaar, PAN, passport, or similar ID too early.',
    advice: IDENTITY_ADVICE,
    ignoreNegated: true,
    patterns: [
      /\b(?:share|send|provide|upload|submit)\s+(?:your\s+)?(?:aadhaar|aadhar|pan\s+card|\bpan\b|passport\s+copy|passport\s+details)\b/giu,
      /\b(?:aadhaar|aadhar|pan\s+card|\bpan\b|passport\s+copy|passport\s+details)\b[^.!?\n]{0,35}\b(?:required|needed|verification)\b/giu,
    ],
  },
  {
    id: 'bank-details-request',
    kind: 'red',
    severity: 'high',
    category: 'Sensitive data',
    title: 'Bank or card details requested',
    weight: 8,
    explanation: 'Requests for bank account details, card numbers, CVV, or IFSC before verification can expose the candidate to financial fraud.',
    simpleExplanation: 'It asks for bank or card information before you can trust the sender.',
    advice: IDENTITY_ADVICE,
    ignoreNegated: true,
    patterns: [
      /\b(?:share|send|provide|upload|submit)\s+(?:your\s+)?(?:bank\s+details?|account\s+(?:number|details?)|ifsc|cvv|debit\s+card|credit\s+card)\b/giu,
      /\b(?:bank\s+details?|account\s+(?:number|details?)|ifsc|cvv)\b[^.!?\n]{0,35}\b(?:required|needed|verification|salary\s+setup)\b/giu,
    ],
  },
  {
    id: 'otp-request',
    kind: 'red',
    severity: 'critical',
    category: 'Sensitive data',
    title: 'OTP or verification code requested',
    weight: 25,
    explanation: 'An OTP or verification code is a secret credential. No genuine employer needs a candidate to share one with a recruiter.',
    simpleExplanation: 'It asks you to share an OTP or secret verification code.',
    advice: 'Never share an OTP or verification code with anyone, including someone claiming to be HR.',
    ignoreNegated: true,
    patterns: [
      /\b(?:share|send|provide|tell|enter)\s+(?:the\s+|your\s+|me\s+)?(?:otp|one[-\s]?time\s+password|verification\s+code)\b/giu,
      /\b(?:otp|one[-\s]?time\s+password|verification\s+code)\b[^.!?\n]{0,35}\b(?:share|send|provide)\b/giu,
    ],
  },
  {
    id: 'move-to-telegram',
    kind: 'red',
    severity: 'high',
    category: 'Channel switching',
    title: 'Conversation moved to Telegram',
    weight: 7,
    explanation: 'Moving recruitment to Telegram makes the sender harder to trace and is a common feature of task and payment scams.',
    simpleExplanation: 'It pushes you to continue on Telegram.',
    advice: VERIFY_ADVICE,
    patterns: [/\btelegram\b/giu],
  },
  {
    id: 'whatsapp-only-channel',
    kind: 'red',
    severity: 'medium',
    category: 'Channel switching',
    title: 'WhatsApp-only or personal-chat recruitment',
    weight: 5,
    explanation: 'Recruitment conducted only through WhatsApp or personal chat, without official email or a verifiable careers process, is easier to abuse.',
    simpleExplanation: 'It uses WhatsApp or personal chat instead of a company channel.',
    advice: VERIFY_ADVICE,
    patterns: [/\bwhatsapp\s+only\b/giu, /\b(?:contact|message|join|apply|reply)\s+(?:on|through|via)?\s*whatsapp\b/giu],
  },
  {
    id: 'free-email-recruiter',
    kind: 'red',
    severity: 'high',
    category: 'Sender authenticity',
    title: 'Recruiter uses free webmail',
    weight: 7,
    explanation: 'A person claiming to be HR or a recruiter is using Gmail, Yahoo, Outlook, or another free mailbox rather than a company domain.',
    simpleExplanation: 'The “HR” email is a free Gmail/Yahoo/Outlook-style address.',
    advice: 'Verify the sender through the company’s official website. Do not rely on the email address alone.',
    matcher: freeEmailRecruiterMatcher,
  },
  {
    id: 'shortened-link',
    kind: 'red',
    severity: 'medium',
    category: 'Links',
    title: 'Shortened or obscured link',
    weight: 5,
    explanation: 'Shortened links hide the destination and are frequently used for phishing, payment pages, and malware.',
    simpleExplanation: 'It uses a short link, so you cannot see where it really goes.',
    advice: 'Do not open shortened links in job messages. Type the employer’s official website address yourself instead.',
    patterns: [/\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rebrand\.ly|is\.gd|tiny\.cc)\/[^\s<>"']+/giu],
  },
  {
    id: 'urgency-pressure',
    kind: 'red',
    severity: 'medium',
    category: 'Pressure',
    title: 'Urgency or very short deadline',
    weight: 5,
    explanation: 'Urgent deadlines are used to stop people from checking the company, asking family or mentors, or noticing inconsistencies.',
    simpleExplanation: 'It pressures you to act very quickly.',
    advice: 'Slow down. A genuine employer will allow reasonable time to review a written offer.',
    patterns: [/\b(?:urgent(?:ly)?|immediately|within\s+\d+\s+hours?|within\s+\d+\s+days?|last\s+date\s+today|limited\s+(?:slots?|seats?)|act\s+fast|offer\s+expires?)\b/giu],
  },
  {
    id: 'no-interview-direct-selection',
    kind: 'red',
    severity: 'high',
    category: 'Process bypass',
    title: 'No interview or direct selection',
    weight: 8,
    explanation: 'Direct selection without interviews or assessments is unusual for real internships and jobs, especially when paired with payments or personal-chat channels.',
    simpleExplanation: 'It says you are selected without any interview.',
    advice: VERIFY_ADVICE,
    patterns: [/\b(?:no\s+interview(?:\s+is)?\s+(?:required|needed)|without\s+(?:an?\s+)?interview|selected\s+directly|direct\s+joining|immediate\s+joining\s+without\s+interview)\b/giu],
  },
  {
    id: 'unsolicited-selection',
    kind: 'red',
    severity: 'medium',
    category: 'Process bypass',
    title: 'Unexplained selection or congratulation',
    weight: 4,
    // A selection that follows a described interview process is normal hiring, not an "unexplained" one.
    suppressIf: mentionsInterviewProcess,
    explanation: 'Being congratulated for selection without a clear application, interview, or requisition trail is a common lure.',
    simpleExplanation: 'It congratulates you for selection you cannot trace to a real application.',
    advice: 'Ask for the requisition number, interview record, and official written offer before proceeding.',
    patterns: [/\byou\s+(?:are|have\s+been)\s+selected\b/giu, /\bcongratulations\b[^.!?\n]{0,60}\bselected\b/giu, /\bshortlisted\s+automatically\b/giu],
  },
  {
    id: 'daily-payout',
    kind: 'red',
    severity: 'medium',
    category: 'Unrealistic compensation',
    title: 'Daily payout or instant-income framing',
    weight: 5,
    explanation: 'Daily payout and instant-income language is often used in task scams instead of a normal salary or stipend process.',
    simpleExplanation: 'It focuses on daily cash or instant earnings.',
    advice: 'Look for a normal written compensation structure, payroll process, and employment terms.',
    patterns: [/\b(?:daily\s+payout|payment\s+daily|earn\s+daily|daily\s+payment|instant\s+income)\b/giu],
  },
  {
    id: 'easy-money-language',
    kind: 'red',
    severity: 'medium',
    category: 'Unrealistic compensation',
    title: 'Easy money for little or no-skilled work',
    weight: 6,
    explanation: 'The message emphasizes earning money easily, from home, or without experience while giving little credible detail about the actual job.',
    simpleExplanation: 'It makes earning money sound very easy.',
    advice: 'Check whether the responsibilities, manager, team, and hiring process are specific and verifiable.',
    patterns: [
      /\bwork\s+from\s+home\b[^.!?\n]{0,80}\bearn\b/giu,
      /\bearn\b[^.!?\n]{0,50}\b(?:per\s+day|daily|a\s+day)\b/giu,
      /\bno\s+experience\b[^.!?\n]{0,65}\b(?:earn|income|salary)\b/giu,
      /\beasy\s+(?:money|income|earnings?)\b/giu,
    ],
  },
  {
    id: 'secrecy-pressure',
    kind: 'red',
    severity: 'medium',
    category: 'Pressure',
    title: 'Secrecy or isolation pressure',
    weight: 4,
    explanation: 'Instructions to keep the opportunity secret or avoid consulting others are manipulation tactics.',
    simpleExplanation: 'It tells you not to discuss the offer with others.',
    advice: 'Discuss unexpected job offers with a trusted mentor, placement cell, or family member before acting.',
    patterns: [/\b(?:don'?t|do\s+not)\s+(?:tell|discuss\s+with)\s+(?:anyone|others|family)\b/giu, /\bkeep\s+(?:this|it)\s+confidential\b/giu],
  },
  {
    id: 'task-scam',
    kind: 'red',
    severity: 'high',
    category: 'Task scam',
    title: 'Like, subscribe, review, or merchant-task scheme',
    weight: 9,
    explanation: 'Paid liking, subscribing, reviewing, boosting, or merchant-order tasks are strongly associated with deposit-and-withdrawal scams.',
    simpleExplanation: 'It offers money for tiny online tasks like liking or subscribing.',
    advice: 'Do not deposit money for task work, and do not trust screenshots of other people’s earnings.',
    patterns: [
      /\blike\s+and\s+subscribe\b/giu,
      /\b(?:youtube|instagram|social\s+media)\s+tasks?\b/giu,
      /\b(?:merchant|prepaid)\s+orders?\b/giu,
      /\b(?:review|boosting|completion)\s+tasks?\b/giu,
    ],
  },
  {
    id: 'vague-low-skill-job',
    kind: 'red',
    severity: 'low',
    category: 'Vague role',
    title: 'Vague copy-paste or data-entry role',
    weight: 3,
    explanation: 'Vague “simple task”, copy-paste, or data-entry work with income claims but little role detail is a recurring scam pattern.',
    simpleExplanation: 'The work is described vaguely, but the income is emphasized.',
    advice: 'Ask for a written role description, manager name, official contract, and verifiable company details.',
    patterns: [
      /\bcopy\s*[-]?\s*paste\b[^.!?\n]{0,60}\b(?:earn|income|daily|no\s+experience)\b/giu,
      /\bsimple\s+tasks?\b[^.!?\n]{0,60}\b(?:earn|income|daily|no\s+experience)\b/giu,
      /\bdata\s+entry\b[^.!?\n]{0,60}\b(?:earn|income|daily|no\s+experience)\b/giu,
    ],
  },
  {
    id: 'fee-plus-deadline',
    kind: 'red',
    severity: 'high',
    category: 'Pressure',
    title: 'Payment combined with a deadline',
    weight: 6,
    explanation: 'A payment demand paired with a short deadline is a strong social-engineering combination: it pressures the victim to pay before verifying.',
    simpleExplanation: 'It asks for money and says you must hurry.',
    advice: 'Do not pay under time pressure. Independently verify the employer and report suspicious demands.',
    ignoreNegated: true,
    matcher: feePlusDeadlineMatcher,
  },
  {
    id: 'impossible-perks',
    kind: 'red',
    severity: 'low',
    category: 'Unrealistic compensation',
    title: 'Unrealistically effortless working conditions',
    weight: 3,
    explanation: 'Claims such as no targets, only one or two hours of work, instant bonuses, and complete flexibility can be bait when not supported by a real job description.',
    simpleExplanation: 'It promises very easy working conditions that sound too good.',
    advice: 'Ask for detailed responsibilities, reporting structure, and written employment terms.',
    patterns: [/\b(?:no\s+targets?|work\s+(?:only\s+)?(?:1|one|2|two)\s+hours?\s+(?:a|per)\s+day|instant\s+joining\s+bonus|choose\s+your\s+own\s+hours?)\b/giu],
  },
  {
    id: 'unprofessional-recruitment-language',
    kind: 'red',
    severity: 'low',
    category: 'Language quality',
    title: 'Formulaic or high-pressure recruitment wording',
    weight: 2,
    explanation: 'Phrases such as “kindly revert” are not proof of a scam, but they often appear in templated fraudulent recruitment messages when combined with stronger signals.',
    simpleExplanation: 'The wording sounds like a mass-sent template.',
    advice: 'Treat this as weak evidence only. Look for stronger signs such as payment requests or missing process.',
    patterns: [/\bkindly\s+(?:revert|confirm|share|pay|reply)\b/giu],
  },
];

const GREEN_RULES: RuleDefinition[] = [
  {
    id: 'official-domain-email',
    kind: 'green',
    severity: 'low',
    category: 'Sender authenticity',
    title: 'Email uses a non-webmail domain',
    weight: 8,
    explanation: 'The sender appears to use an organisation-specific email domain rather than free webmail. This is only a weak positive because domains can still be spoofed or lookalike.',
    simpleExplanation: 'The email looks like it belongs to an organisation, not free webmail.',
    advice: 'Still verify the domain carefully by typing the official website address yourself.',
    matcher: officialDomainEmailMatcher,
  },
  {
    id: 'named-interviewer',
    kind: 'green',
    severity: 'low',
    category: 'Hiring process',
    title: 'Named interviewer or hiring contact',
    weight: 4,
    explanation: 'A named interviewer or hiring contact makes the process easier to verify, although the name still needs independent confirmation.',
    simpleExplanation: 'It names a real person you can try to verify.',
    advice: 'Check the person’s role through the organisation’s official website or professional profile before relying on it.',
    patterns: [/\b(?:interview|discussion|call)\s+with\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}\b/gu],
  },
  {
    id: 'interview-rounds',
    kind: 'green',
    severity: 'low',
    category: 'Hiring process',
    title: 'Interview rounds or assessment process described',
    weight: 6,
    explanation: 'The message describes interviews, assessments, or rounds, which is more consistent with a genuine hiring process than instant selection.',
    simpleExplanation: 'It describes a normal interview process.',
    advice: 'Confirm the interview invitation through the official careers channel before joining any meeting.',
    patterns: [/\b(?:technical|hr|panel|first|second|final)\s+(?:interview|round)\b/giu, /\b(?:two|three|\d+)\s+(?:interview\s+)?rounds?\b/giu, /\binterview\s+process\b/giu],
  },
  {
    id: 'formal-offer-documentation',
    kind: 'green',
    severity: 'low',
    category: 'Documentation',
    title: 'Formal offer documentation or company identifiers',
    weight: 6,
    explanation: 'References to a written offer on letterhead, a registered office, or a corporate identification number provide artefacts that can be independently checked.',
    simpleExplanation: 'It mentions documents or company registration details you can verify.',
    advice: 'Verify registration details using official public sources; do not assume a document is genuine merely because it looks formal.',
    patterns: [/\boffer\s+letter\b[^.!?\n]{0,60}\bletterhead\b/giu, /\bletterhead\b/giu, /\b(?:cin|corporate\s+identity\s+number)\s*[:#]?\s*[A-Z0-9]{10,25}\b/giu, /\bregistered\s+office\b/giu],
  },
  {
    id: 'no-payment-requested',
    kind: 'green',
    severity: 'low',
    category: 'Payment safety',
    title: 'Explicitly says no payment is required',
    weight: 8,
    explanation: 'The message explicitly says candidates are not required to pay fees or deposits. That is positive, though scammers can copy this language too.',
    simpleExplanation: 'It clearly says you do not have to pay money.',
    advice: 'Remain cautious if the message later introduces any payment, deposit, or investment requirement.',
    patterns: [/\bno\s+(?:fee|fees|payment|deposit|charges?)\s+(?:is|are)?\s*(?:required|needed)\b/giu, /\bnever\s+ask\b[^.!?\n]{0,40}\b(?:payment|fee|deposit)\b/giu, /\b(?:not\s+required|do\s+not\s+need)\s+to\s+pay\b/giu, /\bfree\s+of\s+(?:cost|charge)\b/giu],
  },
  {
    id: 'traceable-application-process',
    kind: 'green',
    severity: 'low',
    category: 'Hiring process',
    title: 'Traceable application or requisition process',
    weight: 4,
    explanation: 'A careers portal, application identifier, or requisition number creates a traceable hiring trail that can be verified.',
    simpleExplanation: 'It gives an application or job reference you can check.',
    advice: 'Use the official careers website, not links in the message, to confirm the reference.',
    patterns: [/\bcareers?\s+(?:portal|page|site)\b/giu, /\b(?:application|requisition|job)\s+(?:id|number|reference)\s*[:#]?\s*[A-Z0-9-]{4,}\b/giu],
  },
];

export const RULES: RuleDefinition[] = [...RED_RULES, ...GREEN_RULES];
export const RED_RULE_COUNT = RED_RULES.length;
export const GREEN_RULE_COUNT = GREEN_RULES.length;

function executeRule(text: string, rule: RuleDefinition): RuleMatch[] {
  if (rule.suppressIf?.(text)) return [];
  const patterns = [...(rule.patterns ?? []), ...(EXTRA_PATTERNS[rule.id] ?? [])];
  const spans = rule.matcher ? rule.matcher(text) : patterns.flatMap((pattern) => spansFromRegex(text, pattern));
  const unique = new Map<string, RuleMatch>();

  for (const span of spans) {
    if (span.start < 0 || span.end <= span.start || span.end > text.length) continue;
    if (rule.ignoreNegated && isNegated(text, span.start, span.end)) continue;
    const key = `${span.start}:${span.end}`;
    if (!unique.has(key)) {
      unique.set(key, {
        ...span,
        text: text.slice(span.start, span.end),
      });
    }
  }

  return [...unique.values()].sort((a, b) => a.start - b.start).slice(0, 30);
}

export function analyzeRules(text: string): Flag[] {
  const flags: Flag[] = [];
  for (const rule of RULES) {
    const matches = executeRule(text, rule);
    if (matches.length === 0) continue;
    flags.push({
      ruleId: rule.id,
      kind: rule.kind,
      severity: rule.severity,
      category: rule.category,
      title: rule.title,
      weight: rule.weight,
      explanation: rule.explanation,
      simpleExplanation: rule.simpleExplanation,
      advice: rule.advice,
      matches,
    });
  }
  return flags.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'red' ? -1 : 1;
    return b.weight - a.weight;
  });
}

export function getRuleById(id: string): RuleDefinition | undefined {
  return RULES.find((rule) => rule.id === id);
}
