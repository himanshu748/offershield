import type { Assessment, Confidence, Flag, MLSignals, ScoreContribution, Verdict } from './types';

const BASELINE_POINTS = 12;
const RESIDUAL_RISK_FLOOR = 3;
const GREEN_CREDIT_CAP = 18;
const ZERO_SHOT_POSITIVE_CAP = 18;
const PAYMENT_DEMAND_CATEGORY_CAP = 40;
const ZERO_SHOT_GENUINE_CREDIT_CAP = 8;
const SAFE_THRESHOLD = 30;
const SCAM_THRESHOLD = 65;

const ZERO_SHOT_WEIGHTS: Record<string, number> = {
  'asks the candidate to pay money': 14,
  'requests personal identity documents': 11,
  'pressures the recipient with urgency': 7,
  'moves the conversation to a messaging app': 8,
  'is a genuine job offer with a clear interview process': -10,
};

function clampScore(score: number): number {
  return Math.max(RESIDUAL_RISK_FLOOR, Math.min(100, Math.round(score)));
}

export function verdictForScore(score: number): Verdict {
  if (score >= SCAM_THRESHOLD) return 'likely-scam';
  if (score >= SAFE_THRESHOLD) return 'be-careful';
  return 'likely-safe';
}

function patternPoints(similarity: number): number {
  if (similarity < 0.4) return 0;
  return 5 + ((similarity - 0.4) / 0.6) * 10;
}

function confidenceFor(score: number, redCount: number, greenCount: number, hasMl: boolean): { confidence: Confidence; explanation: string } {
  const evidenceCount = redCount + greenCount;
  const distanceToBoundary = score >= SCAM_THRESHOLD
    ? score - SCAM_THRESHOLD
    : score >= SAFE_THRESHOLD
      ? Math.min(score - SAFE_THRESHOLD, SCAM_THRESHOLD - score)
      : SAFE_THRESHOLD - score;
  const adjustedMargin = distanceToBoundary + (hasMl ? 3 : 0) + (evidenceCount >= 3 ? 4 : 0);

  if (evidenceCount === 0) {
    return {
      confidence: 'low',
      explanation: 'There is little evidence either way, so this is a low-confidence assessment rather than proof of safety.',
    };
  }
  if (adjustedMargin >= 20 && evidenceCount >= 3) {
    return {
      confidence: 'high',
      explanation: `Several independent signals point the same way and the score is well inside the '${verdictForScore(score)}' range.`,
    };
  }
  if (adjustedMargin >= 8 || evidenceCount >= 2) {
    return {
      confidence: 'medium',
      explanation: 'There is meaningful evidence, but the result is close enough to a boundary or mixed enough that manual verification remains important.',
    };
  }
  return {
    confidence: 'low',
    explanation: 'The evidence is limited or close to a verdict boundary, so treat the score as a prompt to verify rather than a conclusion.',
  };
}

function roundPoints(points: number): number {
  return Math.round(points * 10) / 10;
}

const PATTERN_RULE_ALIGNMENT: Record<string, string[]> = {
  'registration-fee': ['registration-fee'],
  'refundable-deposit': ['refundable-deposit'],
  'training-kit-fee': ['training-kit-fee'],
  'upi-payment': ['upi-payment', 'upfront-payment'],
  'task-scam': ['task-scam'],
  'prepaid-unlock': ['prepaid-unlock'],
  'crypto-investment': ['crypto-investment'],
  'high-pay-low-work': ['salary-too-good', 'easy-money-language'],
  'no-interview': ['no-interview-direct-selection'],
  'urgent-deadline': ['urgency-pressure'],
  'identity-harvesting': ['government-id-request'],
  'bank-detail-harvesting': ['bank-details-request'],
  'otp-theft': ['otp-request'],
  'move-to-telegram': ['move-to-telegram'],
  'whatsapp-only': ['whatsapp-only-channel'],
  'free-email-recruiter': ['free-email-recruiter'],
  'shortened-link': ['shortened-link'],
  'daily-payout': ['daily-payout'],
  'unsolicited-selection': ['unsolicited-selection'],
  'secrecy-pressure': ['secrecy-pressure'],
  'equipment-courier-fee': ['equipment-courier-fee'],
  'vague-role': ['vague-low-skill-job'],
};

function patternCorroborationFactor(patternId: string, flags: Flag[]): { factor: number; directlyCorroborated: boolean } {
  const redRuleIds = new Set(flags.filter((flag) => flag.kind === 'red').map((flag) => flag.ruleId));
  const aligned = PATTERN_RULE_ALIGNMENT[patternId] ?? [patternId];
  const directlyCorroborated = aligned.some((ruleId) => redRuleIds.has(ruleId));
  if (directlyCorroborated) return { factor: 1, directlyCorroborated: true };
  if (redRuleIds.size > 0) return { factor: 0.35, directlyCorroborated: false };
  return { factor: 0, directlyCorroborated: false };
}

export function fuseSignals(flags: Flag[], ml: MLSignals | null = null): Assessment {
  const contributions: ScoreContribution[] = [
    {
      source: 'baseline',
      label: 'Baseline uncertainty',
      points: BASELINE_POINTS,
      details: 'Text alone can never prove an offer is genuine, so every assessment starts with a small baseline risk and keeps a small residual-risk floor.',
    },
  ];

  let rulePoints = 0;
  let greenRaw = 0;
  let redEvidenceCount = 0;
  let greenEvidenceCount = 0;

  const paymentDemandWeight = flags
    .filter((flag) => flag.kind === 'red' && flag.category === 'Payment demand')
    .reduce((sum, flag) => sum + flag.weight, 0);
  const paymentDemandScale = paymentDemandWeight > PAYMENT_DEMAND_CATEGORY_CAP
    ? PAYMENT_DEMAND_CATEGORY_CAP / paymentDemandWeight
    : 1;

  for (const flag of flags) {
    if (flag.kind === 'red') {
      redEvidenceCount += 1;
      const scaled = flag.category === 'Payment demand' && paymentDemandScale < 1;
      const points = roundPoints(flag.weight * (scaled ? paymentDemandScale : 1));
      rulePoints += points;
      contributions.push({
        source: 'rule',
        label: flag.title,
        points,
        details: `${flag.explanation} Matched ${flag.matches.length} time${flag.matches.length === 1 ? '' : 's'}.${scaled ? ` Payment-demand evidence is proportionally capped at ${PAYMENT_DEMAND_CATEGORY_CAP} points so several overlapping ways of asking for the same money are not treated as independent crimes.` : ''}`,
      });
    } else {
      greenEvidenceCount += 1;
      greenRaw += flag.weight;
    }
  }

  let remainingGreenCredit = GREEN_CREDIT_CAP;
  let greenCredit = 0;
  for (const flag of flags.filter((item) => item.kind === 'green').sort((a, b) => b.weight - a.weight)) {
    if (remainingGreenCredit <= 0) break;
    const credit = Math.min(flag.weight, remainingGreenCredit);
    remainingGreenCredit -= credit;
    greenCredit += credit;
    contributions.push({
      source: 'green',
      label: flag.title,
      points: -credit,
      details: `${flag.explanation} Positive evidence credit is capped at ${GREEN_CREDIT_CAP} points in total.`,
    });
  }
  if (greenRaw > GREEN_CREDIT_CAP) {
    contributions.push({
      source: 'green',
      label: 'Positive-signal cap',
      points: 0,
      details: `${greenRaw} points of positive evidence were found, but only ${GREEN_CREDIT_CAP} points are credited so copied reassurance language cannot overwhelm serious red flags.`,
    });
  }

  let mlPoints = 0;
  if (ml) {
    let remainingPositiveMl = ZERO_SHOT_POSITIVE_CAP;
    for (const labelScore of ml.zeroShot) {
      const weight = ZERO_SHOT_WEIGHTS[labelScore.label];
      if (!weight) continue;
      const rawPoints = roundPoints(labelScore.score * weight);
      if (Math.abs(rawPoints) < 0.1) continue;
      let points = rawPoints;
      if (rawPoints > 0) {
        points = roundPoints(Math.min(rawPoints, remainingPositiveMl));
        remainingPositiveMl = Math.max(0, remainingPositiveMl - points);
      } else {
        points = Math.max(rawPoints, -ZERO_SHOT_GENUINE_CREDIT_CAP);
      }
      if (Math.abs(points) < 0.1) continue;
      mlPoints += points;
      contributions.push({
        source: 'ml-zero-shot',
        label: `AI: ${labelScore.label}`,
        points,
        details: `The on-device zero-shot model assigned ${(labelScore.score * 100).toFixed(0)}% relevance to this label.${points !== rawPoints ? ' Its contribution was capped so independent labels cannot dominate the transparent rules.' : ''}`,
      });
    }

    const bestPattern = [...ml.patternMatches].sort((a, b) => b.similarity - a.similarity)[0];
    if (bestPattern) {
      const rawPoints = patternPoints(bestPattern.similarity);
      const corroboration = patternCorroborationFactor(bestPattern.id, flags);
      const points = roundPoints(rawPoints * corroboration.factor);
      mlPoints += points;
      const similarityText = `The closest built-in scam-pattern description is “${bestPattern.description}” with ${(bestPattern.similarity * 100).toFixed(0)}% embedding similarity.`;
      const corroborationText = corroboration.directlyCorroborated
        ? 'A matching transparent rule also fired, so the embedding signal is counted as corroborating evidence.'
        : corroboration.factor > 0
          ? 'No directly aligned rule fired, but other red flags are present, so only a reduced share of this noisy similarity signal is counted.'
          : 'Because sentence embeddings can confuse negated or merely related wording, similarity is explanatory only and adds no points unless corroborated by a red-flag rule.';
      contributions.push({
        source: 'ml-pattern',
        label: 'AI: similarity to known scam patterns',
        points,
        details: points > 0 ? `${similarityText} ${corroborationText}` : `No countable scam-pattern similarity was found; closest similarity was ${(bestPattern.similarity * 100).toFixed(0)}%. ${corroborationText}`,
      });
    }
  }

  const rawScore = BASELINE_POINTS + rulePoints - greenCredit + mlPoints;
  const score = clampScore(rawScore);
  if (Math.round(rawScore) !== score) {
    contributions.push({
      source: 'baseline',
      label: 'Score range adjustment',
      points: 0,
      details: `The unclamped evidence total was ${roundPoints(rawScore)}, but the displayed risk score is constrained to the 0–100 scale with a small residual-risk floor. This adjustment does not add or remove evidence.`,
    });
  }
  const verdict = verdictForScore(score);
  const confidence = confidenceFor(score, redEvidenceCount, greenEvidenceCount, Boolean(ml));

  return {
    score,
    verdict,
    confidence: confidence.confidence,
    confidenceExplanation: confidence.explanation,
    mode: ml ? 'rules+ml' : 'rules-only',
    contributions,
    redEvidenceCount,
    greenEvidenceCount,
  };
}

export const FUSION_CONSTANTS = {
  baseline: BASELINE_POINTS,
  residualRiskFloor: RESIDUAL_RISK_FLOOR,
  greenCreditCap: GREEN_CREDIT_CAP,
  zeroShotPositiveCap: ZERO_SHOT_POSITIVE_CAP,
  paymentDemandCategoryCap: PAYMENT_DEMAND_CATEGORY_CAP,
  zeroShotGenuineCreditCap: ZERO_SHOT_GENUINE_CREDIT_CAP,
  safeThreshold: SAFE_THRESHOLD,
  scamThreshold: SCAM_THRESHOLD,
};
