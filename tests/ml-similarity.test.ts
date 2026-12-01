import { describe, expect, it } from 'vitest';
import { cosineSimilarity, rowsFromTensor, truncateForModel } from '../src/ml/similarity';

describe('ML vector utilities', () => {
  it('leaves short text unchanged', () => {
    expect(truncateForModel('short text', 100)).toBe('short text');
  });

  it('truncates long text while preserving beginning and end', () => {
    const text = `${'a'.repeat(80)}${'m'.repeat(80)}${'z'.repeat(80)}`;
    const result = truncateForModel(text, 100);
    expect(result.length).toBeLessThanOrEqual(104);
    expect(result.startsWith('a'.repeat(20))).toBe(true);
    expect(result.endsWith('z'.repeat(20))).toBe(true);
    expect(result).toContain('…');
  });

  it('converts a one-dimensional tensor to one vector', () => {
    expect(rowsFromTensor({ dims: [3], data: [1, 2, 3] })).toEqual([[1, 2, 3]]);
  });

  it('converts a batched two-dimensional tensor to rows', () => {
    expect(rowsFromTensor({ dims: [2, 3], data: [1, 2, 3, 4, 5, 6] })).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ]);
  });

  it('rejects unexpected tensor dimensions', () => {
    expect(() => rowsFromTensor({ dims: [1, 2, 3], data: [1, 2, 3, 4, 5, 6] })).toThrow(/Unexpected embedding dimensions/);
  });

  it('computes cosine similarity for identical normalized vectors', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
  });

  it('computes cosine similarity for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  it('handles zero vectors safely', () => {
    expect(cosineSimilarity([0, 0], [1, 0])).toBe(0);
  });
});

describe('semantic chunking', () => {
  it('splits long messages into bounded sentence chunks', async () => {
    const { splitIntoSemanticChunks } = await import('../src/ml/similarity');
    const text = Array.from({ length: 20 }, (_, index) => `Sentence number ${index} has enough text to be meaningful.`).join(' ');
    const chunks = splitIntoSemanticChunks(text, 8, 160);
    expect(chunks.length).toBeLessThanOrEqual(8);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length > 10)).toBe(true);
  });

  it('keeps short messages as one chunk', async () => {
    const { splitIntoSemanticChunks } = await import('../src/ml/similarity');
    expect(splitIntoSemanticChunks('This is a short job offer message.')).toEqual(['This is a short job offer message.']);
  });
});

describe('scam-pattern embedding corpus', () => {
  it('has concise embedding text for every scam pattern', async () => {
    const { SCAM_PATTERNS, PATTERN_EMBEDDING_TEXT } = await import('../src/analysis/scamPatterns');
    expect(SCAM_PATTERNS.length).toBeGreaterThanOrEqual(20);
    for (const pattern of SCAM_PATTERNS) {
      expect(PATTERN_EMBEDDING_TEXT[pattern.id], pattern.id).toBeTruthy();
    }
  });
});
