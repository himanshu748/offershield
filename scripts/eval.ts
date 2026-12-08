/**
 * Evaluation harness for OfferShield.
 *
 * Runs every FICTIONAL message in tests/fixtures/eval/messages.json through
 *   (a) the rules-only pipeline and
 *   (b) rules + the real on-device models (same labels/maths as the browser worker)
 * and prints verdict tables per language. Nothing here measures real-world accuracy.
 *
 * Usage:  npm run eval                      (downloads the two small models on first run; 5 AI runs)
 *         npm run eval -- --rules-only
 *         npm run eval -- --runs 10          (repeat the rules+AI pass N times)
 *         npm run eval -- --unquantized      (full-precision weights; deterministic in Node)
 *         npm run eval -- --json out.json
 *
 * Why several runs: with the quantized weights the browser ships, onnxruntime-node returned
 * different zero-shot scores for byte-identical input between calls (observed while building this),
 * so one rules+AI pass is not reproducible. The AI tables therefore report the mean and the
 * min-max range over N passes. Rules-only results are fully deterministic.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pipeline, env } from '@xenova/transformers';
import { analyzeText } from '../src/analysis/analyze';
import { isMostlyDevanagari } from '../src/analysis/multilingual';
import { PATTERN_EMBEDDING_TEXT, SCAM_PATTERNS } from '../src/analysis/scamPatterns';
import type { MLSignals, Verdict } from '../src/analysis/types';
import { rowsFromTensor, splitIntoSemanticChunks, truncateForModel } from '../src/ml/similarity';
import { EMBEDDING_MODEL, ZERO_SHOT_MODEL, runZeroShot, topPatternMatches, type ZeroShotClassifier } from '../src/ml/signals';

interface Fixture { id: string; lang: 'en' | 'hinglish' | 'hindi'; label: 'scam' | 'legit' | 'neutral'; text: string; note?: string }
interface Row { id: string; lang: string; label: string; note?: string; rules: Verdict; rulesScore: number; ai: Array<{ verdict: Verdict; score: number }> }

const args = process.argv.slice(2);
const rulesOnly = args.includes('--rules-only');
const unquantized = args.includes('--unquantized');
const jsonIdx = args.indexOf('--json');
const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : undefined;
const runsIdx = args.indexOf('--runs');
const runs = rulesOnly ? 0 : Math.max(1, Number(runsIdx >= 0 ? args[runsIdx + 1] : 5) || 5);

const fixtures: Fixture[] = JSON.parse(readFileSync(new URL('../tests/fixtures/eval/messages.json', import.meta.url), 'utf8')).messages;

env.allowLocalModels = false;

type Embedder = (texts: string | string[], options: { pooling: 'mean'; normalize: true }) => Promise<{ dims: number[]; data: ArrayLike<number> }>;

let classifier: ZeroShotClassifier | undefined;
let embedder: Embedder | undefined;
let patternVectors: number[][] = [];

async function loadModels(): Promise<void> {
  classifier = (await pipeline('zero-shot-classification', ZERO_SHOT_MODEL, { quantized: !unquantized })) as unknown as ZeroShotClassifier;
  embedder = (await pipeline('feature-extraction', EMBEDDING_MODEL, { quantized: !unquantized })) as unknown as Embedder;
  patternVectors = rowsFromTensor(await embedder(SCAM_PATTERNS.map((p) => PATTERN_EMBEDDING_TEXT[p.id] ?? p.description), { pooling: 'mean', normalize: true }));
}

async function mlSignals(text: string): Promise<MLSignals> {
  const zeroShot = await runZeroShot(classifier!, text);
  const chunks = splitIntoSemanticChunks(truncateForModel(text));
  const inputVectors = rowsFromTensor(await embedder!(chunks, { pooling: 'mean', normalize: true }));
  return {
    zeroShot,
    patternMatches: topPatternMatches(inputVectors, patternVectors),
    models: { zeroShot: ZERO_SHOT_MODEL, embeddings: EMBEDDING_MODEL },
  };
}

const COLS = ['scam not rated safe', 'scam rated Likely scam', 'legit rated Likely safe', 'legit not rated Likely scam', 'neutral rated Likely safe'] as const;

/** Counts for one pass, as numbers, so several passes can be aggregated. */
function counts(rows: Row[], pick: (r: Row) => Verdict): Record<(typeof COLS)[number], [number, number]> {
  const scam = rows.filter((r) => r.label === 'scam');
  const legit = rows.filter((r) => r.label === 'legit');
  const neutral = rows.filter((r) => r.label === 'neutral');
  const safe = (r: Row) => pick(r) === 'likely-safe';
  const scamV = (r: Row) => pick(r) === 'likely-scam';
  return {
    'scam not rated safe': [scam.filter((r) => !safe(r)).length, scam.length],
    'scam rated Likely scam': [scam.filter(scamV).length, scam.length],
    'legit rated Likely safe': [legit.filter(safe).length, legit.length],
    'legit not rated Likely scam': [legit.filter((r) => !scamV(r)).length, legit.length],
    'neutral rated Likely safe': [neutral.filter(safe).length, neutral.length],
  };
}

function cell(perPass: Array<[number, number]>): string {
  const total = perPass[0]![1];
  if (total === 0) return 'n/a';
  const values = perPass.map(([n]) => n);
  if (perPass.length === 1) return `${values[0]}/${total}`;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return min === max ? `${min}/${total}` : `${mean.toFixed(1)}/${total} (range ${min}–${max})`;
}

async function main(): Promise<void> {
  if (!rulesOnly) {
    process.stderr.write(`Loading on-device models (${unquantized ? 'full precision' : 'quantized, as shipped'}; first run downloads them)...\n`);
    await loadModels();
  }
  const rows: Row[] = [];
  for (const f of fixtures) {
    const base = analyzeText(f.text);
    const row: Row = { id: f.id, lang: f.lang, label: f.label, note: f.note, rules: base.assessment.verdict, rulesScore: base.assessment.score, ai: [] };
    for (let i = 0; i < runs; i += 1) {
      // Mirror src/main.ts: the English-only models are not run on Devanagari text.
      const withAi = isMostlyDevanagari(f.text) ? base : analyzeText(f.text, await mlSignals(f.text));
      row.ai.push({ verdict: withAi.assessment.verdict, score: withAi.assessment.score });
    }
    rows.push(row);
  }

  const langs = ['en', 'hinglish', 'hindi'];
  console.log(`OfferShield evaluation on ${fixtures.length} FICTIONAL messages (regression/sanity set, not real-world accuracy)\n`);
  const modes: Array<{ name: string; passes: Array<(r: Row) => Verdict> }> = [{ name: 'rules-only (deterministic)', passes: [(r) => r.rules] }];
  if (!rulesOnly) {
    modes.push({
      name: `rules+AI (${unquantized ? 'full-precision' : 'quantized, as shipped'} models; mean over ${runs} passes, with range)`,
      passes: Array.from({ length: runs }, (_, i) => (r: Row) => r.ai[i]!.verdict),
    });
  }
  for (const mode of modes) {
    console.log(`## ${mode.name}`);
    console.log(`| language | ${COLS.join(' | ')} |`);
    console.log(`|---|${COLS.map(() => '---').join('|')}|`);
    for (const lang of [...langs, 'all']) {
      const subset = lang === 'all' ? rows : rows.filter((r) => r.lang === lang);
      const perPass = mode.passes.map((pick) => counts(subset, pick));
      console.log(`| ${lang} | ${COLS.map((c) => cell(perPass.map((p) => p[c]))).join(' | ')} |`);
    }
    console.log('');
  }

  console.log('## Per-message verdicts');
  console.log(`| id | label | rules-only | ${rulesOnly ? '' : 'rules+AI (verdicts across passes; score range) | '}note |`);
  console.log(`|---|---|---|${rulesOnly ? '' : '---|'}---|`);
  for (const r of rows) {
    let ai = '';
    if (!rulesOnly) {
      const tally = new Map<string, number>();
      for (const a of r.ai) tally.set(a.verdict, (tally.get(a.verdict) ?? 0) + 1);
      const scores = r.ai.map((a) => a.score);
      ai = `${[...tally].map(([v, n]) => `${v} ×${n}`).join(', ')}; ${Math.min(...scores)}–${Math.max(...scores)} | `;
    }
    console.log(`| ${r.id} | ${r.label} | ${r.rules} (${r.rulesScore}) | ${ai}${r.note ?? ''} |`);
  }
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(rows, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
