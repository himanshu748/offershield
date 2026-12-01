import { describe, expect, it } from 'vitest';
import { analyzeRules, GREEN_RULE_COUNT, RED_RULE_COUNT } from '../src/analysis/rules';

function ids(text: string): string[] {
  return analyzeRules(text).map((flag) => flag.ruleId);
}

function expectRule(text: string, id: string): void {
  expect(ids(text), `expected ${id} in: ${text}`).toContain(id);
}

describe('rule corpus', () => {
  it('contains at least 25 red-flag rules', () => {
    expect(RED_RULE_COUNT).toBeGreaterThanOrEqual(25);
  });

  it('contains several green-flag rules', () => {
    expect(GREEN_RULE_COUNT).toBeGreaterThanOrEqual(5);
  });
});

describe('red-flag rules', () => {
  it.each([
    ['Please pay the registration fee before joining.', 'registration-fee'],
    ['A refundable security deposit is required to confirm your seat.', 'refundable-deposit'],
    ['Training fee and joining kit charges must be paid today.', 'training-kit-fee'],
    ['Pay ₹999 now to activate your offer.', 'upfront-payment'],
    ['Send the amount to our UPI ID or scan the QR code.', 'upi-payment'],
    ['You must deposit the amount in USDT using a crypto wallet.', 'crypto-investment'],
    ['Deposit money to unlock tasks and withdraw your commission.', 'prepaid-unlock'],
    ['Pay the laptop delivery fee before we courier your equipment.', 'equipment-courier-fee'],
    ['Internship with no experience required. Salary ₹80,000 per month.', 'salary-too-good'],
    ['This is a guaranteed income opportunity with assured selection.', 'guaranteed-income'],
    ['Share your Aadhaar and PAN card immediately.', 'government-id-request'],
    ['Send your bank details, account number and IFSC for verification.', 'bank-details-request'],
    ['Kindly share the OTP sent to your phone.', 'otp-request'],
    ['All further discussion will happen on Telegram.', 'move-to-telegram'],
    ['Contact on WhatsApp for instant joining.', 'whatsapp-only-channel'],
    ['Write to our HR at hr.team.recruit@gmail.com for the job offer.', 'free-email-recruiter'],
    ['Complete joining at bit.ly/abc123 today.', 'shortened-link'],
    ['This is urgent: respond within 24 hours because limited slots remain.', 'urgency-pressure'],
    ['You are selected directly and no interview is required.', 'no-interview-direct-selection'],
    ['Congratulations, you have been selected for this role.', 'unsolicited-selection'],
    ['You will receive a daily payout after completing work.', 'daily-payout'],
    ['Work from home and earn easy income daily.', 'easy-money-language'],
    ['Do not tell anyone about this private offer.', 'secrecy-pressure'],
    ['Your work is to like and subscribe YouTube videos as a task.', 'task-scam'],
    ['Simple task copy paste work, no experience, earn daily.', 'vague-low-skill-job'],
    ['Pay the registration fee within 24 hours.', 'fee-plus-deadline'],
    ['No targets, work only 2 hours a day and receive an instant joining bonus.', 'impossible-perks'],
    ['Dear candidate, kindly revert with your details.', 'unprofessional-recruitment-language'],
  ])('detects %s', (text, id) => {
    expectRule(text, id);
  });

  it('returns exact valid spans for highlighting', () => {
    const text = 'Please pay the registration fee today.';
    const flag = analyzeRules(text).find((item) => item.ruleId === 'registration-fee');
    expect(flag).toBeDefined();
    expect(flag!.matches.length).toBeGreaterThan(0);
    for (const match of flag!.matches) {
      expect(text.slice(match.start, match.end)).toBe(match.text);
      expect(match.start).toBeGreaterThanOrEqual(0);
      expect(match.end).toBeLessThanOrEqual(text.length);
    }
  });

  it('does not count negated registration fees as a payment red flag', () => {
    expect(ids('No registration fee is required at any stage.')).not.toContain('registration-fee');
  });

  it('does not count negated deposits as a deposit red flag', () => {
    expect(ids('You never need to pay a refundable deposit.')).not.toContain('refundable-deposit');
  });

  it('does not treat free-of-charge participation as an upfront payment', () => {
    expect(ids('Participation is free of charge and no payment is required.')).not.toContain('upfront-payment');
  });

  it('does not treat a warning never to share OTPs as an OTP request', () => {
    expect(ids('For your safety, never share the OTP with anyone.')).not.toContain('otp-request');
  });

  it('does not treat a statement that identity documents are not needed as harvesting', () => {
    expect(ids('You do not need to share your Aadhaar for this interview round.')).not.toContain('government-id-request');
  });

  it('treats one critical payment signal as at least caution-worthy in fusion', async () => {
    const { fuseSignals } = await import('../src/analysis/fusion');
    const result = fuseSignals(analyzeRules('Please pay the registration fee.'));
    expect(result.score).toBeGreaterThanOrEqual(30);
    expect(result.verdict).toBe('be-careful');
  });
});

describe('green-flag rules', () => {
  it.each([
    ['Please reply to careers@example-company.org for interview scheduling.', 'official-domain-email'],
    ['Your first technical interview with Priya Sharma is tomorrow.', 'named-interviewer'],
    ['The interview process includes two interview rounds.', 'interview-rounds'],
    ['The offer letter on company letterhead includes our registered office.', 'formal-offer-documentation'],
    ['No payment is required at any stage of recruitment.', 'no-payment-requested'],
    ['Your application ID ABC-123 is visible in the careers portal.', 'traceable-application-process'],
  ])('detects green signal %s', (text, id) => {
    expectRule(text, id);
  });

  it('marks positive signals as green kind', () => {
    const flag = analyzeRules('No payment is required.').find((item) => item.ruleId === 'no-payment-requested');
    expect(flag?.kind).toBe('green');
  });
});
