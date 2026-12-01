import { describe, expect, it } from 'vitest';
import { NAV_ITEMS, ROUTE_LIST, ROUTES, isActivePath, normalizePath, titleFor } from '../src/router';

describe('OfferShield client router', () => {
  it('normalizes the home path and trailing slashes', () => {
    expect(normalizePath('/')).toBe(ROUTES.home);
    expect(normalizePath('')).toBe(ROUTES.home);
    expect(normalizePath('/analyzer/')).toBe(ROUTES.analyzer);
    expect(normalizePath('/how-it-works/')).toBe(ROUTES.how);
  });

  it('recognizes every advertised route', () => {
    for (const path of ROUTE_LIST) {
      expect(normalizePath(path)).toBe(path);
    }
    expect(ROUTE_LIST).toEqual(['/', '/analyzer', '/how-it-works', '/examples', '/privacy']);
  });

  it('returns null for unknown paths so the app can show a not-found page', () => {
    expect(normalizePath('/does-not-exist')).toBeNull();
    expect(normalizePath('/api/status')).toBeNull();
  });

  it('builds a unique document title per page in English and Hindi', () => {
    const english = ROUTE_LIST.map((path) => titleFor(path, 'en'));
    const hindi = ROUTE_LIST.map((path) => titleFor(path, 'hi'));
    expect(new Set(english).size).toBe(ROUTE_LIST.length);
    expect(new Set(hindi).size).toBe(ROUTE_LIST.length);
    expect(titleFor('/analyzer', 'en')).toContain('OfferShield');
    expect(titleFor('/unknown', 'en')).toMatch(/not found/i);
  });

  it('marks the active nav item only for the current path', () => {
    expect(isActivePath('/examples', ROUTES.examples)).toBe(true);
    expect(isActivePath('/examples/', ROUTES.examples)).toBe(true);
    expect(isActivePath('/examples', ROUTES.home)).toBe(false);
    expect(NAV_ITEMS.map((item) => item.path)).toEqual(ROUTE_LIST);
  });
});
