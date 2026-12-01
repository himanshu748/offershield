export function truncateForModel(text: string, maxCharacters = 2400): string {
  if (text.length <= maxCharacters) return text;
  const first = text.slice(0, Math.floor(maxCharacters * 0.7));
  const last = text.slice(-Math.floor(maxCharacters * 0.3));
  return `${first}\n…\n${last}`;
}

export function rowsFromTensor(tensor: { dims: number[]; data: ArrayLike<number> }): number[][] {
  if (tensor.dims.length === 1) {
    return [Array.from({ length: tensor.dims[0] }, (_, index) => Number(tensor.data[index] ?? 0))];
  }
  if (tensor.dims.length !== 2) {
    throw new Error(`Unexpected embedding dimensions: ${tensor.dims.join('x')}`);
  }
  const [rows, width] = tensor.dims;
  const vectors: number[][] = [];
  for (let row = 0; row < rows; row += 1) {
    const vector: number[] = [];
    for (let column = 0; column < width; column += 1) {
      vector.push(Number(tensor.data[row * width + column] ?? 0));
    }
    vectors.push(vector);
  }
  return vectors;
}

export function dot(a: number[], b: number[]): number {
  let total = 0;
  const length = Math.min(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    total += a[index] * b[index];
  }
  return total;
}

export function magnitude(vector: number[]): number {
  return Math.sqrt(dot(vector, vector));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const denominator = magnitude(a) * magnitude(b);
  if (denominator === 0) return 0;
  return Math.max(-1, Math.min(1, dot(a, b) / denominator));
}
