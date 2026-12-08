import { describe, expect, it } from 'vitest';
import { checklistKeys, messages, verdictKey } from '../src/i18n/strings';

describe('i18n resources', () => {
  it('has exactly the same keys in English and Hindi', () => {
    expect(Object.keys(messages.hi).sort()).toEqual(Object.keys(messages.en).sort());
  });

  it('has no empty translation strings', () => {
    for (const language of ['en', 'hi'] as const) {
      for (const [key, value] of Object.entries(messages[language])) {
        expect(value.length, `${language}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('translates all verdict labels in both languages', () => {
    for (const verdict of ['likely-safe', 'be-careful', 'likely-scam'] as const) {
      const key = verdictKey(verdict);
      expect(messages.en[key]).toBeTruthy();
      expect(messages.hi[key]).toBeTruthy();
      expect(messages.hi[key]).not.toBe(messages.en[key]);
    }
  });

  it('translates the complete five-item verification checklist', () => {
    const keys = checklistKeys();
    expect(keys).toHaveLength(5);
    for (const key of keys) {
      expect(messages.en[key]).toBeTruthy();
      expect(messages.hi[key]).toBeTruthy();
    }
  });
});

describe('Hindi localisation of engine-generated text', () => {
  it('translates every rule (red and green) in Hindi', async () => {
    const { RULES } = await import('../src/analysis/rules');
    const { RULE_TEXT_HI } = await import('../src/i18n/hi');
    for (const rule of RULES) {
      const text = RULE_TEXT_HI[rule.id];
      expect(text, `missing Hindi text for rule ${rule.id}`).toBeDefined();
      for (const part of [text.title, text.explanation, text.simple, text.advice]) {
        expect(/\p{Script=Devanagari}/u.test(part), `${rule.id}: ${part}`).toBe(true);
      }
    }
  });

  it('translates every rule category and severity', async () => {
    const { RULES } = await import('../src/analysis/rules');
    const { CATEGORY_HI, SEVERITY_HI } = await import('../src/i18n/hi');
    for (const rule of RULES) expect(CATEGORY_HI[rule.category], rule.category).toBeDefined();
    for (const severity of ['low', 'medium', 'high', 'critical']) expect(SEVERITY_HI[severity]).toBeDefined();
  });

  it('writes the Hindi UI strings in Devanagari (brand and technical tokens aside)', () => {
    const allowedLatin = new Set(['appTitle', 'language']);
    for (const [key, value] of Object.entries(messages.hi)) {
      if (allowedLatin.has(key)) continue;
      expect(/\p{Script=Devanagari}/u.test(value), `hi.${key}: ${value}`).toBe(true);
    }
  });

  it('localises every Why-this-score row to Devanagari', async () => {
    const { analyzeText } = await import('../src/analysis/analyze');
    const { localizeContribution } = await import('../src/i18n/hi');
    const ml = {
      zeroShot: [
        { label: 'asks the candidate to pay money', score: 0.9 },
        { label: 'requests personal identity documents', score: 0.7 },
        { label: 'is a genuine job offer with a clear interview process', score: 0.6 },
      ],
      patternMatches: [{ id: 'registration-fee', description: 'x', similarity: 0.7 }],
      models: { zeroShot: 'a', embeddings: 'b' },
    };
    const text = 'Please pay the registration fee within 24 hours by UPI. The interview process includes two rounds and a careers portal link, application ID ABC-1234. Share your Aadhaar.';
    for (const result of [analyzeText(text), analyzeText(text, ml), analyzeText('hello there friend, how are you doing today my dear', ml), analyzeText('Pay fee now', ml)]) {
      for (const item of result.assessment.contributions) {
        const hi = localizeContribution(item, 'hi');
        expect(/\p{Script=Devanagari}/u.test(hi.label), `label for ${item.key}: ${hi.label}`).toBe(true);
        expect(/\p{Script=Devanagari}/u.test(hi.details), `details for ${item.key}: ${hi.details}`).toBe(true);
        expect(localizeContribution(item, 'en').label).toBe(item.label);
      }
    }
  });

  it('localises every confidence reason', async () => {
    const { confidenceExplanationHi } = await import('../src/i18n/hi');
    for (const reason of ['no-evidence', 'strong-agreement', 'mixed-evidence', 'limited-evidence']) {
      expect(/\p{Script=Devanagari}/u.test(confidenceExplanationHi(reason, 'संभवतः सुरक्षित'))).toBe(true);
    }
  });

  it('provides a Hindi safe-reply template that keeps the same five requests', async () => {
    const { SAFE_REPLY_TEMPLATE_HI } = await import('../src/i18n/hi');
    expect(/\p{Script=Devanagari}/u.test(SAFE_REPLY_TEMPLATE_HI)).toBe(true);
    expect(SAFE_REPLY_TEMPLATE_HI).toMatch(/^5\. /m);
  });
});
