export type FlagKind = 'red' | 'green';
export type Severity = 'low' | 'medium' | 'high' | 'critical';

export interface TextSpan {
  start: number;
  end: number;
}

export interface RuleMatch extends TextSpan {
  text: string;
}

export interface Flag {
  ruleId: string;
  kind: FlagKind;
  severity: Severity;
  category: string;
  title: string;
  weight: number;
  explanation: string;
  simpleExplanation: string;
  advice: string;
  matches: RuleMatch[];
}

export type EntityKind = 'email' | 'domain' | 'phone' | 'url' | 'money' | 'deadline';

export interface EntityMatch extends TextSpan {
  kind: EntityKind;
  value: string;
  normalized?: string | number;
}

export interface ExtractedEntities {
  emails: EntityMatch[];
  domains: EntityMatch[];
  phones: EntityMatch[];
  urls: EntityMatch[];
  money: EntityMatch[];
  deadlines: EntityMatch[];
}

export interface ZeroShotScore {
  label: string;
  score: number;
}

export interface PatternSimilarity {
  id: string;
  description: string;
  similarity: number;
}

export interface MLSignals {
  zeroShot: ZeroShotScore[];
  patternMatches: PatternSimilarity[];
  models: {
    zeroShot: string;
    embeddings: string;
  };
}

export type Verdict = 'likely-safe' | 'be-careful' | 'likely-scam';
export type Confidence = 'low' | 'medium' | 'high';
export type ConfidenceReason = 'no-evidence' | 'strong-agreement' | 'mixed-evidence' | 'limited-evidence';
export type AnalysisMode = 'rules-only' | 'rules+ml';

export interface ScoreContribution {
  source: 'baseline' | 'rule' | 'green' | 'ml-zero-shot' | 'ml-pattern';
  label: string;
  points: number;
  details: string;
  /**
   * Stable machine key (for example `baseline`, `rule:registration-fee`, `ai-zero-shot:<label>`)
   * so the UI can show the same contribution in another language without parsing English text.
   */
  key: string;
  /** Numbers the localized text needs (match counts, percentages, caps...). */
  params?: Record<string, number | string>;
}

export interface Assessment {
  score: number;
  verdict: Verdict;
  confidence: Confidence;
  confidenceExplanation: string;
  confidenceReason: ConfidenceReason;
  mode: AnalysisMode;
  contributions: ScoreContribution[];
  redEvidenceCount: number;
  greenEvidenceCount: number;
}

export interface AnalysisResult {
  text: string;
  flags: Flag[];
  entities: ExtractedEntities;
  assessment: Assessment;
  analyzedAt: string;
}
