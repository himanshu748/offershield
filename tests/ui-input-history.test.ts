import { describe, expect, it } from 'vitest';
import { extractTextFromEml } from '../src/input/eml';
import { clearHistory, loadHistory, saveAnalysisToHistory } from '../src/storage/history';
import { buildHighlightSegments } from '../src/ui/highlight';
import { analyzeText } from '../src/analysis/analyze';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => { data.delete(key); },
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
}

describe('.eml text extraction', () => {
  it('extracts plain text and prefixes the subject', () => {
    const raw = 'Subject: Internship offer\r\nContent-Type: text/plain\r\n\r\nHello candidate.\r\nPlease review.\r\n';
    expect(extractTextFromEml(raw)).toBe('Subject: Internship offer\n\nHello candidate.\nPlease review.');
  });

  it('decodes quoted-printable plain text', () => {
    const raw = 'Subject: Test\nContent-Type: text/plain; charset=utf-8\nContent-Transfer-Encoding: quoted-printable\n\nPay =E2=82=B9999 today=21\n';
    expect(extractTextFromEml(raw)).toContain('₹999');
  });

  it('extracts the text part from multipart email', () => {
    const boundary = 'abc123';
    const raw = `Subject: Multi\nContent-Type: multipart/alternative; boundary="${boundary}"\n\n--${boundary}\nContent-Type: text/plain\n\nplain body\n--${boundary}\nContent-Type: text/html\n\n<p>html body</p>\n--${boundary}--`;
    expect(extractTextFromEml(raw)).toContain('plain body');
    expect(extractTextFromEml(raw)).not.toContain('html body');
  });

  it('strips HTML when only an HTML part is available', () => {
    const raw = 'Subject: HTML\nContent-Type: text/html\n\n<html><body><p>Hello <b>candidate</b></p></body></html>';
    const extracted = extractTextFromEml(raw);
    expect(extracted).toContain('Hello candidate');
    expect(extracted).not.toContain('<b>');
  });
});

describe('highlight segmentation', () => {
  it('creates ordered non-overlapping segments', () => {
    const text = 'Please pay the registration fee within 24 hours.';
    const result = analyzeText(text);
    const segments = buildHighlightSegments(text, result.flags);
    for (let index = 1; index < segments.length; index += 1) {
      expect(segments[index].start).toBe(segments[index - 1].end);
    }
    expect(segments.map((segment) => segment.text).join('')).toBe(text);
  });

  it('marks at least one segment with the strongest matching flag', () => {
    const text = 'Please share the OTP.';
    const result = analyzeText(text);
    const segments = buildHighlightSegments(text, result.flags);
    expect(segments.some((segment) => segment.flag?.ruleId === 'otp-request')).toBe(true);
  });

  it('handles empty text', () => {
    expect(buildHighlightSegments('', [])).toEqual([]);
  });
});

describe('local history storage', () => {
  it('saves and reloads an analysis', () => {
    const storage = memoryStorage();
    const result = analyzeText('Please share the OTP immediately.');
    saveAnalysisToHistory(result, storage);
    const history = loadHistory(storage);
    expect(history).toHaveLength(1);
    expect(history[0].score).toBe(result.assessment.score);
  });

  it('keeps only the latest ten analyses', () => {
    const storage = memoryStorage();
    for (let index = 0; index < 12; index += 1) {
      saveAnalysisToHistory(analyzeText(`Please share the OTP immediately ${index}.`), storage);
    }
    expect(loadHistory(storage)).toHaveLength(10);
  });

  it('clears all history', () => {
    const storage = memoryStorage();
    saveAnalysisToHistory(analyzeText('Please share the OTP immediately.'), storage);
    clearHistory(storage);
    expect(loadHistory(storage)).toEqual([]);
  });

  it('returns empty history for corrupted JSON', () => {
    const storage = memoryStorage();
    storage.setItem('offershield.history.v1', '{bad json');
    expect(loadHistory(storage)).toEqual([]);
  });
});
