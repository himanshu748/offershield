import { describe, expect, it } from 'vitest';
import { analyzeRules } from '../src/analysis/rules';
import { devanagariShare, isMostlyDevanagari, isNegatedMultilingual, mentionsInterviewProcess } from '../src/analysis/multilingual';

function ids(text: string): string[] {
  return analyzeRules(text).map((flag) => flag.ruleId);
}

describe('Hindi (Devanagari) red-flag rules', () => {
  it.each([
    ['रजिस्ट्रेशन फीस ₹999 आज ही जमा करें।', 'registration-fee'],
    ['पंजीकरण शुल्क देना होगा।', 'registration-fee'],
    ['यह सिक्योरिटी डिपॉजिट रिफंडेबल है।', 'refundable-deposit'],
    ['ट्रेनिंग फीस ₹1200 अभी भेजें।', 'training-kit-fee'],
    ['पहले ₹500 जमा करने होंगे।', 'upfront-payment'],
    ['फोन पे से भुगतान करें या क्यूआर कोड स्कैन करें।', 'upi-payment'],
    ['क्रिप्टो वॉलेट में USDT भेजें।', 'crypto-investment'],
    ['काम शुरू करने के लिए पहले पैसे जमा करें।', 'prepaid-unlock'],
    ['लैपटॉप के लिए कूरियर शुल्क जमा करें।', 'equipment-courier-fee'],
    ['आपकी नौकरी पक्की है, ₹40000 की गारंटी।', 'guaranteed-income'],
    ['अपना आधार कार्ड भेजें।', 'government-id-request'],
    ['अपना पैन कार्ड और बैंक डिटेल्स भेजें।', 'bank-details-request'],
    ['आपके फोन पर एक ओटीपी आया होगा, उसे हमें बता दें।', 'otp-request'],
    ['अब टेलीग्राम पर जुड़ें।', 'move-to-telegram'],
    ['व्हाट्सएप पर संपर्क करें।', 'whatsapp-only-channel'],
    ['तुरंत जवाब दें, सीमित सीटें हैं।', 'urgency-pressure'],
    ['आपका इंटरव्यू नहीं होगा, सीधा सिलेक्शन।', 'no-interview-direct-selection'],
    ['बधाई हो! आपको चुना गया है।', 'unsolicited-selection'],
    ['घर बैठे रोज़ कमाएं।', 'easy-money-language'],
    ['यह बात किसी को न बताएं।', 'secrecy-pressure'],
    ['यूट्यूब वीडियो लाइक करने हैं।', 'task-scam'],
    ['ट्रेनिंग फीस अभी भेजें, आज ही।', 'fee-plus-deadline'],
  ])('detects %s as %s', (text, id) => {
    expect(ids(text)).toContain(id);
  });

  it('gives exact spans for highlighting Devanagari text', () => {
    const text = 'बधाई! रजिस्ट्रेशन फीस ₹999 UPI से भेजें।';
    const flag = analyzeRules(text).find((item) => item.ruleId === 'registration-fee');
    expect(flag).toBeDefined();
    for (const match of flag!.matches) expect(text.slice(match.start, match.end)).toBe(match.text);
  });

  it('the scam from the audit report is no longer rated safe by rules alone', async () => {
    const { fuseSignals } = await import('../src/analysis/fusion');
    const text = 'बधाई हो! आपको इंटर्नशिप मिल गई है। रजिस्ट्रेशन फीस ₹999 UPI से भेजें और अपना आधार कार्ड भेजें।';
    const result = fuseSignals(analyzeRules(text));
    expect(result.verdict).not.toBe('likely-safe');
  });
});

describe('Hindi and Hinglish negation', () => {
  it.each([
    ['इस प्रक्रिया में कोई शुल्क नहीं लगता।', 'registration-fee'],
    ['किसी भी प्रकार का रजिस्ट्रेशन शुल्क नहीं लिया जाएगा।', 'registration-fee'],
    ['कभी भी ओटीपी किसी को साझा न करें, ओटीपी बताना मना है।', 'otp-request'],
    ['बिना किसी शुल्क के आप जॉइन कर सकते हैं, पंजीकरण शुल्क जमा करने की ज़रूरत नहीं है।', 'registration-fee'],
    ['Koi registration fee nahi lagti hai, ye process free hai.', 'registration-fee'],
    ['Kisi bhi tarah ki fee nahi leni hai, training fee bhi nahi.', 'training-kit-fee'],
    ['Bina kisi joining fee ke aap join kar sakte ho.', 'registration-fee'],
  ])('does not flag the negated statement %s', (text, id) => {
    expect(ids(text)).not.toContain(id);
  });

  it('does not treat "fee do, nahi to seat cancel" (otherwise) as a negation', () => {
    expect(ids('Registration fee abhi bhejo, nahi to seat cancel ho jayegi.')).toContain('registration-fee');
    expect(isNegatedMultilingual('फीस भेजें, नहीं तो ऑफर रद्द हो जाएगा।', 0, 3)).toBe(false);
  });

  it('keeps the no-payment statement as a positive signal in Hindi and Hinglish', () => {
    expect(ids('इस प्रक्रिया में कोई शुल्क नहीं लगता।')).toContain('no-payment-requested');
    expect(ids('Koi fee nahi lagti, ye process free hai.')).toContain('no-payment-requested');
    expect(ids('हैकथॉन का पंजीकरण निःशुल्क है।')).toContain('no-payment-requested');
  });
});

describe('Hinglish rules', () => {
  it.each([
    ['Joining ke liye Rs 999 registration fee UPI se bhej do.', 'registration-fee'],
    ['Ghar baithe daily 2000 kamao.', 'easy-money-language'],
    ['OTP aaya hoga, wo humein bata do.', 'otp-request'],
    ['Apna Aadhaar aur PAN card bhejo.', 'government-id-request'],
    ['Aapka interview nahi hoga, direct selection hai.', 'no-interview-direct-selection'],
    ['Kisi ko mat batana.', 'secrecy-pressure'],
  ])('detects %s as %s', (text, id) => {
    expect(ids(text)).toContain(id);
  });
});

describe('widened English phrasing', () => {
  it.each([
    ['Please tell us the code so we can complete your onboarding.', 'otp-request'],
    ['Reply with your Aadhaar and PAN photo to get the letter.', 'government-id-request'],
    ['Do not discuss this with your college or family until joining.', 'secrecy-pressure'],
    ['Message us on WhatsApp for details.', 'whatsapp-only-channel'],
    ['Please send a small amount for the background check; it will be adjusted in your first salary.', 'upfront-payment'],
    ['Deposit 100 USDT to start receiving commission.', 'upfront-payment'],
    ['Earn Rs 3000 per day by rating products.', 'task-scam'],
    ['You are selected, no interview, salary per month.', 'no-interview-direct-selection'],
  ])('detects %s as %s', (text, id) => {
    expect(ids(text)).toContain(id);
  });
});

describe('unexplained-selection false positive (audit finding)', () => {
  it('does not flag a congratulation that comes with a scheduled interview and no-fee wording', () => {
    const text = 'Congratulations! You have been selected for the Software Engineering Intern role. There is no registration fee and you will never be asked to pay anything. Your interview is scheduled with our engineering manager.';
    expect(ids(text)).not.toContain('unsolicited-selection');
  });

  it('still flags an instant selection with no process', () => {
    expect(ids('Congratulations! You have been selected. Reply today to confirm.')).toContain('unsolicited-selection');
  });

  it('detects interview-process wording', () => {
    expect(mentionsInterviewProcess('Your interview is scheduled for Monday.')).toBe(true);
    expect(mentionsInterviewProcess('There will be two interview rounds.')).toBe(true);
    expect(mentionsInterviewProcess('आपका इंटरव्यू कल 11 बजे है।')).toBe(true);
    expect(mentionsInterviewProcess('Pay the fee today.')).toBe(false);
  });
});

describe('script detection', () => {
  it('measures the Devanagari share of letters', () => {
    expect(devanagariShare('hello world')).toBe(0);
    expect(devanagariShare('')).toBe(0);
    expect(devanagariShare('नमस्ते दोस्त')).toBe(1);
    expect(isMostlyDevanagari('फीस ₹999 UPI से भेजें और अपना आधार कार्ड भेजें')).toBe(true);
    expect(isMostlyDevanagari('Pay the registration fee via UPI today')).toBe(false);
    expect(isMostlyDevanagari('Aapka selection ho gaya hai')).toBe(false);
  });
});
