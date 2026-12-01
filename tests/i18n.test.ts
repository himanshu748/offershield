import { describe, expect, it } from 'vitest';
import { checklistKeys, messages, verdictKey } from '../src/i18n/strings';

describe('i18n resources', () => {
  it('has exactly the same keys in English and Hindi', () => {
    expect(Object.keys(messages.hi).sort()).toEqual(Object.keys(messages.en).sort());
  });

  it('has no empty translation strings', () => {
    for (const language of ['en', 'hi'] as const) {
      for (const [key, value] of Object.entries(messages[language])) {
        expect(value.length, `${language}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('translates all verdict labels in both languages', () => {
    for (const verdict of ['likely-safe', 'be-careful', 'likely-scam'] as const) {
      const key = verdictKey(verdict);
      expect(messages.en[key]).toBeTruthy();
      expect(messages.hi[key]).toBeTruthy();
      expect(messages.hi[key]).not.toBe(messages.en[key]);
    }
  });

  it('translates the complete five-item verification checklist', () => {
    const keys = checklistKeys();
    expect(keys).toHaveLength(5);
    for (const key of keys) {
      expect(messages.en[key]).toBeTruthy();
      expect(messages.hi[key]).toBeTruthy();
    }
  });
});
