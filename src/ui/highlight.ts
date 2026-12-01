import type { Flag } from '../analysis/types';

export interface HighlightSegment {
  start: number;
  end: number;
  text: string;
  flag: Flag | null;
}

const SEVERITY_PRIORITY = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
} as const;

function priority(flag: Flag): number {
  return (flag.kind === 'red' ? 100 : 0) + SEVERITY_PRIORITY[flag.severity] * 10 + flag.weight;
}

function bestFlagAt(flags: Flag[], start: number, end: number): Flag | null {
  let best: Flag | null = null;
  let bestPriority = -1;
  for (const flag of flags) {
    for (const match of flag.matches) {
      if (match.start <= start && match.end >= end) {
        const value = priority(flag);
        if (value > bestPriority) {
          best = flag;
          bestPriority = value;
        }
      }
    }
  }
  return best;
}

export function buildHighlightSegments(text: string, flags: Flag[]): HighlightSegment[] {
  if (!text) return [];
  const boundaries = new Set<number>([0, text.length]);
  for (const flag of flags) {
    for (const match of flag.matches) {
      if (match.start >= 0 && match.end <= text.length && match.end > match.start) {
        boundaries.add(match.start);
        boundaries.add(match.end);
      }
    }
  }
  const points = [...boundaries].sort((a, b) => a - b);
  const segments: HighlightSegment[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (end <= start) continue;
    segments.push({
      start,
      end,
      text: text.slice(start, end),
      flag: bestFlagAt(flags, start, end),
    });
  }
  return segments;
}
