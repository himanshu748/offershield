export const ROUTES = {
  home: '/',
  analyzer: '/analyzer',
  how: '/how-it-works',
  examples: '/examples',
  privacy: '/privacy',
} as const;

export type Path = (typeof ROUTES)[keyof typeof ROUTES];

export const ROUTE_LIST: Path[] = [ROUTES.home, ROUTES.analyzer, ROUTES.how, ROUTES.examples, ROUTES.privacy];

export const NAV_ITEMS: { path: Path; labelEn: string; labelHi: string }[] = [
  { path: ROUTES.home, labelEn: 'Home', labelHi: 'होम' },
  { path: ROUTES.analyzer, labelEn: 'Analyzer', labelHi: 'जांच' },
  { path: ROUTES.how, labelEn: 'How it works', labelHi: 'कैसे काम करता है' },
  { path: ROUTES.examples, labelEn: 'Scam library', labelHi: 'स्कैम लाइब्रेरी' },
  { path: ROUTES.privacy, labelEn: 'Privacy', labelHi: 'गोपनीयता' },
];

const TITLES: Record<Path, { en: string; hi: string }> = {
  '/': { en: 'OfferShield — on-device job offer scam check', hi: 'OfferShield — डिवाइस पर जॉब ऑफ़र स्कैम जांच' },
  '/analyzer': { en: 'Analyze an offer — OfferShield', hi: 'ऑफ़र की जांच — OfferShield' },
  '/how-it-works': { en: 'How OfferShield works', hi: 'OfferShield कैसे काम करता है' },
  '/examples': { en: 'Fictional scam library — OfferShield', hi: 'काल्पनिक स्कैम लाइब्रेरी — OfferShield' },
  '/privacy': { en: 'About and privacy — OfferShield', hi: 'परिचय और गोपनीयता — OfferShield' },
};

export function normalizePath(pathname: string): Path | null {
  if (!pathname) return ROUTES.home;
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  return (ROUTE_LIST as string[]).includes(trimmed) ? (trimmed as Path) : null;
}

export function titleFor(pathname: string, language: 'en' | 'hi' = 'en'): string {
  const path = normalizePath(pathname);
  if (!path) return language === 'hi' ? 'पेज नहीं मिला — OfferShield' : 'Page not found — OfferShield';
  return TITLES[path][language];
}

export function isActivePath(current: string, href: Path): boolean {
  const path = normalizePath(current) ?? current;
  return path === href;
}
