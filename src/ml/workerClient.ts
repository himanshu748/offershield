import type { MLSignals } from '../analysis/types';

export interface MLProgress {
  stage: 'zero-shot' | 'embeddings';
  percent: number | null;
  message: string;
}

type PendingResolution = {
  resolve: (signals: MLSignals) => void;
  reject: (error: Error) => void;
  onProgress?: (progress: MLProgress) => void;
  timeout: number;
};

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, PendingResolution>();

function clearPending(error: Error): void {
  for (const item of pending.values()) {
    window.clearTimeout(item.timeout);
    item.reject(error);
  }
  pending.clear();
}

function destroyWorker(): void {
  worker?.terminate();
  worker = null;
}

function ensureWorker(): Worker {
  if (worker) return worker;
  if (typeof Worker === 'undefined') {
    throw new Error('Web Workers are not supported in this browser.');
  }

  worker = new Worker(new URL('./modelWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent) => {
    const message = event.data as {
      type: 'progress' | 'result' | 'error';
      id: number;
      stage?: MLProgress['stage'];
      percent?: number | null;
      message?: string;
      signals?: MLSignals;
      error?: string;
    };
    const item = pending.get(message.id);
    if (!item) return;

    if (message.type === 'progress') {
      item.onProgress?.({
        stage: message.stage ?? 'zero-shot',
        percent: message.percent ?? null,
        message: message.message ?? 'Loading model…',
      });
      return;
    }

    window.clearTimeout(item.timeout);
    pending.delete(message.id);
    if (message.type === 'result' && message.signals) {
      item.resolve(message.signals);
    } else {
      const error = new Error(message.error || 'The on-device model could not complete analysis.');
      item.reject(error);
      destroyWorker();
    }
  };
  worker.onerror = () => {
    clearPending(new Error('The on-device AI worker stopped unexpectedly.'));
    destroyWorker();
  };
  return worker;
}

export function analyzeWithOnDeviceML(text: string, onProgress?: (progress: MLProgress) => void): Promise<MLSignals> {
  return new Promise((resolve, reject) => {
    let instance: Worker;
    try {
      instance = ensureWorker();
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
      return;
    }

    const id = nextId;
    nextId += 1;
    const timeout = window.setTimeout(() => {
      pending.delete(id);
      destroyWorker();
      reject(new Error('The on-device AI model timed out. You can still use the rules-only result.'));
    }, 90_000);

    pending.set(id, { resolve, reject, onProgress, timeout });
    instance.postMessage({ type: 'analyze', id, text });
  });
}
