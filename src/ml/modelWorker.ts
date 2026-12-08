import { pipeline, env } from '@xenova/transformers';
import { PATTERN_EMBEDDING_TEXT, SCAM_PATTERNS } from '../analysis/scamPatterns';
import { rowsFromTensor, splitIntoSemanticChunks, truncateForModel } from './similarity';
import { EMBEDDING_MODEL, ZERO_SHOT_MODEL, runZeroShot, topPatternMatches, type ZeroShotClassifier } from './signals';
import type { MLSignals } from '../analysis/types';

interface AnalyzeRequest {
  type: 'analyze';
  id: number;
  text: string;
}

interface WorkerProgress {
  type: 'progress';
  id: number;
  stage: 'zero-shot' | 'embeddings';
  percent: number | null;
  message: string;
}

interface WorkerResult {
  type: 'result';
  id: number;
  signals: MLSignals;
}

interface WorkerError {
  type: 'error';
  id: number;
  error: string;
}

type WorkerResponse = WorkerProgress | WorkerResult | WorkerError;

type Embedder = (
  texts: string | string[],
  options: { pooling: 'mean'; normalize: true },
) => Promise<{ dims: number[]; data: ArrayLike<number> }>;

type ProgressEvent = {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
};

const scope = self as unknown as {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<AnalyzeRequest>) => void) | null;
};

env.allowLocalModels = false;

let zeroShotPromise: Promise<ZeroShotClassifier> | null = null;
let embedderPromise: Promise<Embedder> | null = null;
let patternEmbeddingsPromise: Promise<number[][]> | null = null;

function clampPercent(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function postProgress(id: number, stage: WorkerProgress['stage'], event: ProgressEvent): void {
  const percent = clampPercent(event.progress);
  const file = event.file ? ` ${event.file}` : '';
  const status = event.status ?? 'loading';
  scope.postMessage({
    type: 'progress',
    id,
    stage,
    percent,
    message: `${stage}: ${status}${file}`,
  });
}

function explicitProgress(id: number, stage: WorkerProgress['stage'], percent: number | null, message: string): void {
  scope.postMessage({ type: 'progress', id, stage, percent, message });
}

async function loadZeroShot(id: number): Promise<ZeroShotClassifier> {
  zeroShotPromise ??= pipeline('zero-shot-classification', ZERO_SHOT_MODEL, {
    quantized: true,
    progress_callback: (event: ProgressEvent) => postProgress(id, 'zero-shot', event),
  }) as Promise<ZeroShotClassifier>;
  try {
    return await zeroShotPromise;
  } catch (error) {
    zeroShotPromise = null;
    throw error;
  }
}

async function loadEmbedder(id: number): Promise<Embedder> {
  embedderPromise ??= pipeline('feature-extraction', EMBEDDING_MODEL, {
    quantized: true,
    progress_callback: (event: ProgressEvent) => postProgress(id, 'embeddings', event),
  }) as Promise<Embedder>;
  try {
    return await embedderPromise;
  } catch (error) {
    embedderPromise = null;
    throw error;
  }
}

async function getPatternEmbeddings(embedder: Embedder): Promise<number[][]> {
  patternEmbeddingsPromise ??= (async () => {
    const tensor = await embedder(SCAM_PATTERNS.map((pattern) => PATTERN_EMBEDDING_TEXT[pattern.id] ?? pattern.description), { pooling: 'mean', normalize: true });
    return rowsFromTensor(tensor);
  })();
  try {
    return await patternEmbeddingsPromise;
  } catch (error) {
    patternEmbeddingsPromise = null;
    throw error;
  }
}

async function analyze(id: number, text: string): Promise<void> {
  explicitProgress(id, 'zero-shot', null, 'zero-shot: preparing classifier');
  const classifier = await loadZeroShot(id);
  const modelText = truncateForModel(text);
  const zeroShot = await runZeroShot(classifier, text);
  explicitProgress(id, 'zero-shot', 100, 'zero-shot: classification complete');

  explicitProgress(id, 'embeddings', null, 'embeddings: preparing sentence model');
  const embedder = await loadEmbedder(id);
  const chunks = splitIntoSemanticChunks(modelText);
  const inputVectors = rowsFromTensor(await embedder(chunks, { pooling: 'mean', normalize: true }));
  const patternVectors = await getPatternEmbeddings(embedder);
  const patternMatches = topPatternMatches(inputVectors, patternVectors);
  explicitProgress(id, 'embeddings', 100, 'embeddings: similarity complete');

  scope.postMessage({
    type: 'result',
    id,
    signals: {
      zeroShot,
      patternMatches,
      models: {
        zeroShot: ZERO_SHOT_MODEL,
        embeddings: EMBEDDING_MODEL,
      },
    },
  });
}

scope.onmessage = (event: MessageEvent<AnalyzeRequest>) => {
  if (event.data.type !== 'analyze') return;
  const { id, text } = event.data;
  analyze(id, text).catch((error: unknown) => {
    scope.postMessage({
      type: 'error',
      id,
      error: error instanceof Error ? error.message : String(error),
    });
  });
};
