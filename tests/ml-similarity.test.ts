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
