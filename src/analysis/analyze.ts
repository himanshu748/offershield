import { extractEntities } from './entities';
import { fuseSignals } from './fusion';
import { analyzeRules } from './rules';
import type { AnalysisResult, MLSignals } from './types';

export function analyzeText(text: string, ml: MLSignals | null = null): AnalysisResult {
  const flags = analyzeRules(text);
  const entities = extractEntities(text);
  return {
    text,
    flags,
    entities,
    assessment: fuseSignals(flags, ml),
    analyzedAt: new Date().toISOString(),
  };
}

export function refineWithMl(result: AnalysisResult, ml: MLSignals | null): AnalysisResult {
  return {
    ...result,
    assessment: fuseSignals(result.flags, ml),
    analyzedAt: new Date().toISOString(),
  };
}
