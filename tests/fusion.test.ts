import { describe, expect, it } from 'vitest';
import { fuseSignals, verdictForScore, FUSION_CONSTANTS } from '../src/analysis/fusion';
import { analyzeRules } from '../src/analysis/rules';
import type { MLSignals } from '../src/analysis/types';

function flagsFor(text: string) {
  return analyzeRules(text);
}

describe('score fusion', () => {
  it('uses baseline uncertainty for an empty-evidence message', () => {
    const result = fuseSignals([]);
    expect(result.score).toBe(FUSION_CONSTANTS.baseline);
    expect(result.verdict).toBe('likely-safe');
    expect(result.confidence).toBe('low');
  });

  it('adds red-rule weights to the baseline', () => {
    const flags = flagsFor('Please share the OTP.');
    const result = fuseSignals(flags);
    expect(result.score).toBe(FUSION_CONSTANTS.baseline + 25);
    expect(result.contributions.some((item) => item.label === 'OTP or verification code requested' && item.points === 25)).toBe(true);
  });

  it('subtracts green evidence from the score', () => {
    const flags = flagsFor('No payment is required.');
    const result = fuseSignals(flags);
    expect(result.score).toBeLessThan(FUSION_CONSTANTS.baseline);
  });

  it('caps total green credit so copied reassurance cannot erase risk', () => {
    const flags = flagsFor('No payment is required. The interview process includes two rounds. The offer letter on letterhead has a registered office. Application ID ABC-123 is in the careers portal. Contact hr@company.example and interview with Priya Sharma.');
    const result = fuseSignals(flags);
    const greenPoints = result.contributions.filter((item) => item.source === 'green').reduce((sum, item) => sum + item.points, 0);
    expect(greenPoints).toBeGreaterThanOrEqual(-FUSION_CONSTANTS.greenCreditCap);
    expect(result.contributions.some((item) => item.label === 'Positive-signal cap')).toBe(true);
  });

  it('classifies score boundaries deterministically', () => {
    expect(verdictForScore(0)).toBe('likely-safe');
    expect(verdictForScore(FUSION_CONSTANTS.safeThreshold - 1)).toBe('likely-safe');
    expect(verdictForScore(FUSION_CONSTANTS.safeThreshold)).toBe('be-careful');
    expect(verdictForScore(FUSION_CONSTANTS.scamThreshold - 1)).toBe('be-careful');
    expect(verdictForScore(FUSION_CONSTANTS.scamThreshold)).toBe('likely-scam');
    expect(verdictForScore(100)).toBe('likely-scam');
  });

  it('clamps very large scores to 100', () => {
    const result = fuseSignals(flagsFor('Pay registration fee. refundable deposit. OTP. Telegram. no interview. bank details. within 24 hours.'));
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('never returns negative scores', () => {
    const result = fuseSignals(flagsFor('No payment is required. Interview process. careers portal. Contact hr@company.example.'));
    expect(result.score).toBeGreaterThanOrEqual(0);
  });

  it('counts each rule only once even if it matches repeatedly', () => {
    const once = fuseSignals(flagsFor('Share OTP.'));
    const twice = fuseSignals(flagsFor('Share OTP. OTP again. OTP once more.'));
    expect(twice.score).toBe(once.score);
    expect(twice.redEvidenceCount).toBe(once.redEvidenceCount);
  });

  it('incorporates zero-shot ML signals and labels them as AI contributions', () => {
    const flags = flagsFor('Please share the OTP.');
    const ml: MLSignals = {
      zeroShot: [
        { label: 'asks the candidate to pay money', score: 0.2 },
        { label: 'requests personal identity documents', score: 0.6 },
        { label: 'pressures the recipient with urgency', score: 0.1 },
        { label: 'moves the conversation to a messaging app', score: 0.05 },
        { label: 'is a genuine job offer with a clear interview process', score: 0.05 },
      ],
      patternMatches: [],
      models: { zeroShot: 'test-zero-shot', embeddings: 'test-embeddings' },
    };
    const result = fuseSignals(flags, ml);
    expect(result.mode).toBe('rules+ml');
    expect(result.contributions.some((item) => item.source === 'ml-zero-shot')).toBe(true);
    expect(result.score).not.toBe(fuseSignals(flags).score);
  });

  it('incorporates scam-pattern embedding similarity above threshold', () => {
    const ml: MLSignals = {
      zeroShot: [],
      patternMatches: [{ id: 'otp-theft', description: 'OTP theft description', similarity: 0.8 }],
      models: { zeroShot: 'test-zero-shot', embeddings: 'test-embeddings' },
    };
    const result = fuseSignals(flagsFor('Please share the OTP.'), ml);
    expect(result.contributions.find((item) => item.source === 'ml-pattern')?.points).toBeGreaterThan(10);
  });

  it('gives zero pattern points below the similarity threshold', () => {
    const ml: MLSignals = {
      zeroShot: [],
      patternMatches: [{ id: 'weak', description: 'Weak similarity', similarity: 0.2 }],
      models: { zeroShot: 'test-zero-shot', embeddings: 'test-embeddings' },
    };
    const result = fuseSignals([], ml);
    expect(result.contributions.find((item) => item.source === 'ml-pattern')?.points).toBe(0);
  });

  it('does not add embedding points without corroborating red flags', () => {
    const ml: MLSignals = {
      zeroShot: [],
      patternMatches: [{ id: 'otp-theft', description: 'OTP theft description', similarity: 0.9 }],
      models: { zeroShot: 'test-zero-shot', embeddings: 'test-embeddings' },
    };
    const result = fuseSignals([], ml);
    expect(result.contributions.find((item) => item.source === 'ml-pattern')?.points).toBe(0);
  });

  it('keeps a small residual-risk floor because text cannot prove safety', () => {
    const flags = flagsFor('No payment is required. Interview process. careers portal. Contact hr@company.example.');
    const result = fuseSignals(flags);
    expect(result.score).toBeGreaterThanOrEqual(FUSION_CONSTANTS.residualRiskFloor);
  });

  it('caps overlapping payment-demand rules as one category of evidence', () => {
    const flags = flagsFor('Kindly pay a refundable registration fee of ₹999.');
    const result = fuseSignals(flags);
    const paymentPoints = result.contributions
      .filter((item) => item.source === 'rule' && /fee|deposit|payment|charge/i.test(item.label))
      .reduce((sum, item) => sum + item.points, 0);
    expect(paymentPoints).toBeLessThanOrEqual(FUSION_CONSTANTS.paymentDemandCategoryCap + 0.2);
    expect(result.contributions.some((item) => item.details.includes('proportionally capped'))).toBe(true);
  });

  it('keeps rules-only mode when ML is absent', () => {
    expect(fuseSignals([]).mode).toBe('rules-only');
  });
});

describe('AI corroboration gating (audit finding)', () => {
  const NEUTRAL_ML: MLSignals = {
    zeroShot: [
      { label: 'asks the candidate to pay money', score: 0.9 },
      { label: 'requests personal identity documents', score: 0.8 },
      { label: 'pressures the recipient with urgency', score: 0.7 },
      { label: 'moves the conversation to a messaging app', score: 0.6 },
      { label: 'is a genuine job offer with a clear interview process', score: 0.9 },
    ],
    patternMatches: [],
    models: { zeroShot: 'test-zero-shot', embeddings: 'test-embeddings' },
  };

  it('adds no points when no transparent rule backs the zero-shot labels', () => {
    const withoutAi = fuseSignals([]);
    const withAi = fuseSignals([], NEUTRAL_ML, { wordCount: 30 });
    expect(withAi.score).toBe(withoutAi.score);
    expect(withAi.mode).toBe('rules+ml');
    const note = withAi.contributions.find((item) => item.key === 'ai-uncounted');
    expect(note?.points).toBe(0);
    expect(note?.details).toContain('no transparent rule backed that up');
  });

  it('counts a zero-shot label only when a rule in a matching category fired', () => {
    const flags = flagsFor('Please pay the registration fee.');
    const result = fuseSignals(flags, NEUTRAL_ML, { wordCount: 30 });
    const aiLabels = result.contributions.filter((item) => item.source === 'ml-zero-shot' && item.points !== 0).map((item) => item.key);
    expect(aiLabels).toContain('ai-zero-shot:asks the candidate to pay money');
    expect(aiLabels).not.toContain('ai-zero-shot:requests personal identity documents');
    expect(aiLabels).not.toContain('ai-zero-shot:pressures the recipient with urgency');
    expect(aiLabels).not.toContain('ai-zero-shot:moves the conversation to a messaging app');
  });

  it('does not give genuine-offer credit while a critical red flag is present', () => {
    const flags = flagsFor('Please pay the registration fee. The interview process includes two rounds.');
    const result = fuseSignals(flags, NEUTRAL_ML, { wordCount: 30 });
    expect(result.contributions.some((item) => item.key === 'ai-zero-shot:is a genuine job offer with a clear interview process' && item.points !== 0)).toBe(false);
  });

  it('gives bounded genuine-offer credit when positive rules exist and nothing critical fired', () => {
    const flags = flagsFor('The interview process includes two rounds and a careers portal application ID ABC-1234.');
    const result = fuseSignals(flags, NEUTRAL_ML, { wordCount: 30 });
    const credit = result.contributions.find((item) => item.key === 'ai-zero-shot:is a genuine job offer with a clear interview process');
    expect(credit).toBeDefined();
    expect(credit!.points).toBeLessThan(0);
    expect(credit!.points).toBeGreaterThanOrEqual(-FUSION_CONSTANTS.zeroShotGenuineCreditCap);
  });

  it('ignores AI signals for very short messages', () => {
    const flags = flagsFor('Please share the OTP.');
    const result = fuseSignals(flags, NEUTRAL_ML, { wordCount: 4 });
    expect(result.score).toBe(fuseSignals(flags).score);
    expect(result.contributions.find((item) => item.key === 'ai-short')?.points).toBe(0);
  });

  it('uses independent (multi-label) zero-shot scores', async () => {
    const { ZERO_SHOT_OPTIONS } = await import('../src/ml/signals');
    expect(ZERO_SHOT_OPTIONS.multi_label).toBe(true);
  });

  it('exposes a stable confidence reason for localisation', () => {
    expect(fuseSignals([]).confidenceReason).toBe('no-evidence');
  });
});
