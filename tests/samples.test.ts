import { describe, expect, it } from 'vitest';
import { analyzeText } from '../src/analysis/analyze';
import { SAMPLE_MESSAGES } from '../src/data/samples';

describe('fictional sample corpus', () => {
  it('contains exactly six samples', () => {
    expect(SAMPLE_MESSAGES).toHaveLength(6);
  });

  it('contains three scam-like and three legitimate-looking samples', () => {
    expect(SAMPLE_MESSAGES.filter((sample) => sample.expectedVerdict === 'likely-scam')).toHaveLength(3);
    expect(SAMPLE_MESSAGES.filter((sample) => sample.expectedVerdict === 'likely-safe')).toHaveLength(3);
  });

  it('uses fictional company labels ending in (sample)', () => {
    for (const sample of SAMPLE_MESSAGES) {
      expect(sample.text).toMatch(/\(sample\)/i);
    }
  });

  it.each(SAMPLE_MESSAGES.map((sample) => [sample.id, sample] as const))('%s has the expected rules-only verdict', (_id, sample) => {
    const result = analyzeText(sample.text);
    expect(result.assessment.verdict).toBe(sample.expectedVerdict);
  });

  it.each(SAMPLE_MESSAGES.map((sample) => [sample.id, sample] as const))('%s produces explainable contributions', (_id, sample) => {
    const result = analyzeText(sample.text);
    expect(result.assessment.contributions.length).toBeGreaterThan(1);
    expect(result.flags.length).toBeGreaterThan(0);
  });
});
