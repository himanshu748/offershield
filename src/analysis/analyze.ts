import { extractEntities } from './entities';
import { fuseSignals } from './fusion';
import { analyzeRules } from './rules';
import type { AnalysisResult, MLSignals } from './types';

function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;
}

export function analyzeText(text: string, ml: MLSignals | null = null): AnalysisResult {
  const flags = analyzeRules(text);
  const entities = extractEntities(text);
  return {
    text,
    flags,
    entities,
    assessment: fuseSignals(flags, ml, { wordCount: wordCount(text) }),
    analyzedAt: new Date().toISOString(),
  };
}

export function refineWithMl(result: AnalysisResult, ml: MLSignals | null): AnalysisResult {
  return {
    ...result,
    assessment: fuseSignals(result.flags, ml, { wordCount: wordCount(result.text) }),
    analyzedAt: new Date().toISOString(),
  };
}
