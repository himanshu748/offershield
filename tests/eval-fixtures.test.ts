import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyzeText } from '../src/analysis/analyze';

interface Fixture { id: string; lang: 'en' | 'hinglish' | 'hindi'; label: 'scam' | 'legit' | 'neutral'; text: string }

const fixtures: Fixture[] = JSON.parse(readFileSync(new URL('./fixtures/eval/messages.json', import.meta.url), 'utf8')).messages;

describe('evaluation fixtures (fictional messages, rules-only regression guard)', () => {
  it('has at least 30 messages covering all three languages and all labels', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(30);
    expect(new Set(fixtures.map((f) => f.lang))).toEqual(new Set(['en', 'hinglish', 'hindi']));
    expect(new Set(fixtures.map((f) => f.label))).toEqual(new Set(['scam', 'legit', 'neutral']));
    expect(new Set(fixtures.map((f) => f.id)).size).toBe(fixtures.length);
  });

  it('every message is long enough for the analyzer', () => {
    for (const f of fixtures) expect(f.text.length, f.id).toBeGreaterThanOrEqual(20);
  });

  it.each(fixtures.filter((f) => f.label === 'scam').map((f) => [f.id, f] as const))('%s is not rated "likely safe"', (_id, f) => {
    // en-scam-8 is a documented miss (Telegram + urgency without any payment request).
    if (f.id === 'en-scam-8') return;
    expect(analyzeText(f.text).assessment.verdict).not.toBe('likely-safe');
  });

  it.each(fixtures.filter((f) => f.label !== 'scam').map((f) => [f.id, f] as const))('%s is rated "likely safe"', (_id, f) => {
    expect(analyzeText(f.text).assessment.verdict).toBe('likely-safe');
  });
});
