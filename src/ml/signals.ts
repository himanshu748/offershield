import { SCAM_PATTERNS } from '../analysis/scamPatterns';
import type { PatternSimilarity, ZeroShotScore } from '../analysis/types';
import { cosineSimilarity, truncateForModel } from './similarity';

/**
 * Pure helpers shared by the browser Web Worker (src/ml/modelWorker.ts) and the
 * Node evaluation script (scripts/eval.ts), so the evaluation exercises the same
 * label set, hypothesis template and similarity maths as production.
 */

export const ZERO_SHOT_MODEL = 'Xenova/mobilebert-uncased-mnli';
export const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';

export const CANDIDATE_LABELS = [
  'asks the candidate to pay money',
  'requests personal identity documents',
  'pressures the recipient with urgency',
  'moves the conversation to a messaging app',
  'is a genuine job offer with a clear interview process',
] as const;

/**
 * multi_label: true scores every label independently (entailment vs contradiction). With the former
 * single-label softmax the five scores always summed to 1, so even a message that matched none of the
 * labels pushed its probability mass onto one of them and received AI risk points.
 */
export const ZERO_SHOT_OPTIONS = {
  hypothesis_template: 'This job message {}.',
  multi_label: true,
};

export type ZeroShotClassifier = (
  text: string,
  labels: string[],
  options: { hypothesis_template: string; multi_label: boolean },
) => Promise<{ labels: string[]; scores: number[] }>;

export async function runZeroShot(classifier: ZeroShotClassifier, text: string): Promise<ZeroShotScore[]> {
  const classification = await classifier(truncateForModel(text), [...CANDIDATE_LABELS], { ...ZERO_SHOT_OPTIONS });
  return classification.labels.map((label, index) => ({
    label,
    score: classification.scores[index] ?? 0,
  }));
}

export function topPatternMatches(inputVectors: number[][], patternVectors: number[][]): PatternSimilarity[] {
  return SCAM_PATTERNS.map((pattern, patternIndex) => {
    const patternVector = patternVectors[patternIndex] ?? [];
    const similarity = inputVectors.reduce((best, inputVector) => Math.max(best, cosineSimilarity(inputVector, patternVector)), 0);
    return {
      id: pattern.id,
      description: pattern.description,
      similarity,
    };
  }).sort((a, b) => b.similarity - a.similarity).slice(0, 5);
}
