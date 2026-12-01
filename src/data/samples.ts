import type { Verdict } from '../analysis/types';

export interface SampleMessage {
  id: string;
  label: string;
  channel: string;
  expectedVerdict: Verdict;
  expectationNote: string;
  text: string;
}

export const SAMPLE_MESSAGES: SampleMessage[] = [
  {
    id: 'scam-internship-fee',
    label: 'Internship with “refundable” joining fee',
    channel: 'Email — fictional scam-like sample',
    expectedVerdict: 'likely-scam',
    expectationNote: 'Payment demand, direct selection, free webmail, Telegram, identity documents, deadline',
    text: `Subject: Congratulations! Internship offer at BrightWave Technologies (sample)

Dear Candidate,

You have been selected directly for a Remote Marketing Intern position. No interview is required. Monthly stipend is ₹65,000 and training is fully online.

To confirm your joining kit and offer letter, kindly pay a refundable registration fee of ₹999 to UPI brightwavehr@okhdfcbank within 24 hours. Scan the QR code sent on Telegram for faster confirmation.

Before joining, share your Aadhaar, PAN card and bank details for verification. This offer expires soon because limited slots remain.

Ritu Sharma
HR Department
brightwave.recruitment@gmail.com
Join HR on Telegram: https://t.me/brightwave_join
Apply here: bit.ly/brightwave-join`,
  },
  {
    id: 'scam-task-crypto',
    label: 'Task scam with prepaid orders and USDT',
    channel: 'WhatsApp — fictional scam-like sample',
    expectedVerdict: 'likely-scam',
    expectationNote: 'Task scam, prepaid deposit, crypto, daily payout, easy work',
    text: `Hi dear! Work from home and earn ₹4,000-₹8,000 daily with simple tasks. No experience needed.

We are hiring part-time workers for SkyMall Digital (sample). Tasks are only to like and subscribe YouTube videos and complete prepaid merchant orders. Training is free, but first deposit ₹2,000 in USDT to unlock tasks and withdraw your commission.

Payment daily. Many college students are already earning guaranteed income. Contact on WhatsApp only: +91 98765 43210. Act fast, limited slots today!`,
  },
  {
    id: 'scam-campus-otp',
    label: 'Campus placement deposit and OTP theft',
    channel: 'SMS — fictional scam-like sample',
    expectedVerdict: 'likely-scam',
    expectationNote: 'Security deposit, OTP, bank details, urgency, shortened link',
    text: `URGENT campus placement update from Horizon Career Services (sample): You have been selected for a data entry job, no interview required. Earn ₹3,500 daily working only 2 hours a day.

Pay security deposit Rs 7,500 today to reserve your seat. Send bank details and account number for salary setup. Our officer will call you; kindly share the OTP or verification code you receive so we can activate your employee profile.

Complete verification here immediately: tinyurl.com/horizon-verify`,
  },
  {
    id: 'legit-interview-invite',
    label: 'Interview invitation with clear process',
    channel: 'Email — fictional legitimate-looking sample',
    expectedVerdict: 'likely-safe',
    expectationNote: 'Official-style domain, named interviewer, interview rounds, no payment',
    text: `Subject: Interview invitation — Software Intern, Nivalis Systems (sample)

Dear Aarav,

Thank you for applying through the careers portal for the Software Intern role, application ID NV-INT-2041.

We would like to invite you to a first technical interview with Neha Kulkarni, Engineering Manager, on 12 January 2026 at 3:00 PM IST. The interview process includes two rounds: a technical discussion and a final HR round.

No fee or payment is required at any stage of recruitment. Please confirm your availability by replying to careers@nivalis-systems.example.

Regards,
Talent Acquisition Team
Nivalis Systems (sample)`,
  },
  {
    id: 'legit-offer-letter',
    label: 'Written internship offer after interviews',
    channel: 'Email — fictional legitimate-looking sample',
    expectedVerdict: 'likely-safe',
    expectationNote: 'Interview process, written offer on letterhead, CIN, no payment',
    text: `Subject: Internship offer letter — BlueRiver Analytics (sample)

Dear Meera,

Following your technical interview and HR round, we are pleased to offer you the Data Analyst Intern position at BlueRiver Analytics (sample). The attached offer letter is on company letterhead and includes the role, mentor, stipend, start date, and registered office details.

Corporate Identity Number (CIN): U72900KA2018PTC112233. Your requisition number is BR-DA-118.

You are not required to pay any deposit, training charge, equipment fee, or other amount. Please review the document carefully and contact Priya Raman, People Operations, at people@blueriver-analytics.example if you have questions.

Warm regards,
People Operations
BlueRiver Analytics (sample)`,
  },
  {
    id: 'legit-campus-placement',
    label: 'Campus placement verification request',
    channel: 'Email — fictional legitimate-looking sample',
    expectedVerdict: 'likely-safe',
    expectationNote: 'Application reference, panel interview, formal documentation, no payment',
    text: `Subject: Campus placement next steps — TerraGrid Energy (sample)

Hello Students,

TerraGrid Energy (sample) will conduct its campus placement process through the placement cell. Students who applied using job reference TG-CP-88 will receive a written schedule. The process includes an online assessment, a panel interview with Rohan Mehta, and a final HR interview.

All communication will come from placements@terragrid-energy.example. Every offer letter is issued on letterhead after the interview process is complete. Participation is free of charge and the company does not ask candidates for deposits or payments.

Please verify your slot with the placement cell before attending.

Placement Coordination Team
TerraGrid Energy (sample)`,
  },
];
