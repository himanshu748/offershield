export interface ScamPattern {
  id: string;
  description: string;
}

export const SCAM_PATTERNS: ScamPattern[] = [
  {
    id: 'registration-fee',
    description: 'A job or internship offer that asks the applicant to pay a registration, application, enrolment, or processing fee before joining.',
  },
  {
    id: 'refundable-deposit',
    description: 'A recruiter claims a refundable security deposit or caution amount is needed to confirm employment, training, equipment, or an offer letter.',
  },
  {
    id: 'training-kit-fee',
    description: 'The candidate is told to pay for a joining kit, training material, document verification, onboarding, or an identity card before starting work.',
  },
  {
    id: 'upi-payment',
    description: 'The sender asks for money through UPI, a QR code, a wallet transfer, or a personal payment handle instead of using a verifiable company process.',
  },
  {
    id: 'task-scam',
    description: 'A work-from-home scheme promises payment for simple tasks such as liking videos, subscribing, reviewing products, boosting orders, or completing merchant tasks.',
  },
  {
    id: 'prepaid-unlock',
    description: 'The worker must first deposit, recharge, invest, or prepay money to unlock tasks, withdraw earnings, or receive a higher-paying level.',
  },
  {
    id: 'crypto-investment',
    description: 'The supposed employer asks the candidate to use cryptocurrency, USDT, a trading wallet, or an investment deposit as part of a job or earning scheme.',
  },
  {
    id: 'high-pay-low-work',
    description: 'An internship or entry-level job promises unusually high pay for very little work, no experience, or only a few minutes of simple daily activity.',
  },
  {
    id: 'no-interview',
    description: 'The candidate is selected directly or offered immediate joining without an interview, assessment, reference check, or meaningful hiring process.',
  },
  {
    id: 'urgent-deadline',
    description: 'The message pressures the recipient to act immediately, within a few hours, or before a very short deadline so there is no time to verify the offer.',
  },
  {
    id: 'identity-harvesting',
    description: 'The sender asks for government identity documents such as Aadhaar, PAN, passport copies, or sensitive personal information unusually early in the hiring conversation.',
  },
  {
    id: 'bank-detail-harvesting',
    description: 'The sender requests bank account details, card numbers, IFSC, CVV, or other financial information before a verified employment relationship exists.',
  },
  {
    id: 'otp-theft',
    description: 'The sender asks the recipient to share an OTP, one-time password, verification code, or authentication code with the recruiter or employer.',
  },
  {
    id: 'move-to-telegram',
    description: 'The recruiter tries to move the discussion away from a traceable channel and insists on continuing only through Telegram or another private messaging app.',
  },
  {
    id: 'whatsapp-only',
    description: 'The supposed employer avoids official email or a company careers channel and communicates only through WhatsApp or personal chat.',
  },
  {
    id: 'free-email-recruiter',
    description: 'A person claiming to represent a company uses a free webmail address rather than an official company domain for recruitment communication.',
  },
  {
    id: 'shortened-link',
    description: 'The message uses a shortened or obscured link for joining, verification, payment, or documents so the real destination is difficult to inspect.',
  },
  {
    id: 'daily-payout',
    description: 'The offer emphasizes daily payouts, instant income, or guaranteed earnings rather than describing a normal salary, stipend, or payroll process.',
  },
  {
    id: 'unsolicited-selection',
    description: 'The recipient is congratulated for being selected or shortlisted even though they never applied or never completed a credible interview process.',
  },
  {
    id: 'secrecy-pressure',
    description: 'The sender tells the candidate to keep the opportunity secret, avoid discussing it with family or college staff, or act before consulting anyone.',
  },
  {
    id: 'equipment-courier-fee',
    description: 'The candidate is told to pay courier, laptop delivery, equipment, customs, or ID-card printing charges before a company asset can be sent.',
  },
  {
    id: 'vague-role',
    description: 'The message gives vague descriptions such as simple copy-paste work or easy data entry while focusing on income rather than responsibilities, manager, team, or location.',
  },
];

export const PATTERN_EMBEDDING_TEXT: Record<string, string> = {
  'registration-fee': 'job offer asks candidate to pay a registration application enrolment or processing fee before joining',
  'refundable-deposit': 'job demands a refundable security deposit or caution amount before employment training or equipment',
  'training-kit-fee': 'candidate must pay for joining kit training material verification onboarding or identity card',
  'upi-payment': 'sender asks for money through UPI QR code wallet transfer or personal payment handle',
  'task-scam': 'paid task scam asks worker to like videos subscribe review products boost orders or complete merchant tasks',
  'prepaid-unlock': 'worker must deposit recharge invest or prepay money to unlock tasks withdraw earnings or receive commission',
  'crypto-investment': 'job or earning scheme asks for cryptocurrency USDT trading wallet or investment deposit',
  'high-pay-low-work': 'entry level internship promises unusually high pay for little work no experience or a few minutes daily',
  'no-interview': 'candidate is selected directly or offered joining without interview assessment or hiring process',
  'urgent-deadline': 'message pressures recipient to act immediately within hours or before a very short deadline',
  'identity-harvesting': 'sender asks for Aadhaar PAN passport or government identity documents unusually early',
  'bank-detail-harvesting': 'sender asks for bank account details card number IFSC CVV or financial information before verification',
  'otp-theft': 'sender asks recipient to share OTP one time password or verification code',
  'move-to-telegram': 'recruiter moves conversation to Telegram or insists on private messaging app',
  'whatsapp-only': 'employer communicates only through WhatsApp or personal chat instead of official channel',
  'free-email-recruiter': 'recruiter claiming to represent company uses free webmail instead of company domain',
  'shortened-link': 'message uses shortened obscured link for joining verification payment or documents',
  'daily-payout': 'offer emphasizes daily payout instant income or guaranteed earnings instead of normal payroll',
  'unsolicited-selection': 'recipient congratulated for selection or shortlisting without applying or interviewing',
  'secrecy-pressure': 'sender tells candidate to keep opportunity secret or avoid consulting family college staff or mentors',
  'equipment-courier-fee': 'candidate must pay courier laptop delivery equipment customs or ID card printing charges',
  'vague-role': 'vague simple copy paste data entry work emphasizes easy income but no real responsibilities',
};
