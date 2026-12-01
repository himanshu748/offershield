import type { AnalysisResult } from '../analysis/types';

const STORAGE_KEY = 'offershield.history.v1';
const MAX_HISTORY_ITEMS = 10;

export interface StoredAnalysis {
  id: string;
  createdAt: string;
  text: string;
  excerpt: string;
  score: number;
  verdict: AnalysisResult['assessment']['verdict'];
  mode: AnalysisResult['assessment']['mode'];
}

function isStoredAnalysis(value: unknown): value is StoredAnalysis {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<StoredAnalysis>;
  return typeof item.id === 'string'
    && typeof item.createdAt === 'string'
    && typeof item.text === 'string'
    && typeof item.excerpt === 'string'
    && typeof item.score === 'number'
    && typeof item.verdict === 'string'
    && typeof item.mode === 'string';
}

export function loadHistory(storage: Pick<Storage, 'getItem'> = localStorage): StoredAnalysis[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStoredAnalysis).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function writeHistory(items: StoredAnalysis[], storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
}

export function saveAnalysisToHistory(result: AnalysisResult, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): StoredAnalysis[] {
  const current = loadHistory(storage);
  const item: StoredAnalysis = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: result.analyzedAt,
    text: result.text,
    excerpt: result.text.replace(/\s+/g, ' ').trim().slice(0, 120),
    score: result.assessment.score,
    verdict: result.assessment.verdict,
    mode: result.assessment.mode,
  };
  const next = [item, ...current].slice(0, MAX_HISTORY_ITEMS);
  writeHistory(next, storage);
  return next;
}

export function clearHistory(storage: Pick<Storage, 'setItem'> = localStorage): void {
  writeHistory([], storage);
}

export function removeHistoryItem(id: string, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): StoredAnalysis[] {
  const next = loadHistory(storage).filter((item) => item.id !== id);
  writeHistory(next, storage);
  return next;
}
