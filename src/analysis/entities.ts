import type { EntityMatch, ExtractedEntities } from './types';

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const URL_RE = /\b(?:https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rebrand\.ly|is\.gd|tiny\.cc)\/[^\s<>"']+)/gi;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)|(?<!\d)\+\d{1,3}[\s-]?\d{6,12}(?!\d)/g;
const MONEY_RE = /(?<![\w])(₹|rs\.?|inr|\$)\s*(\d[\d,]*(?:\.\d+)?)(\s*(?:lakh|lac|crore))?/gi;
const DEADLINE_RE = /\b(?:within\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a)\s+(?:hour|hours|day|days)|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{4}|by\s+(?:today|tomorrow|tonight|end\s+of\s+day|eod)|last\s+date\s+(?:is\s+)?today)\b/gi;

function uniquePush(list: EntityMatch[], item: EntityMatch): void {
  const key = `${item.kind}:${item.start}:${item.end}:${item.value.toLowerCase()}`;
  if (!list.some((existing) => `${existing.kind}:${existing.start}:${existing.end}:${existing.value.toLowerCase()}` === key)) {
    list.push(item);
  }
}

function trimTrailingPunctuation(value: string): string {
  return value.replace(/[),.!?;:'"\]]+$/u, '');
}

function normalizeDomain(raw: string): string {
  return raw
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split(/[/?#]/u)[0]
    .toLowerCase();
}

export function extractEmails(text: string): EntityMatch[] {
  const emails: EntityMatch[] = [];
  EMAIL_RE.lastIndex = 0;
  for (const match of text.matchAll(EMAIL_RE)) {
    const value = trimTrailingPunctuation(match[0]);
    uniquePush(emails, {
      kind: 'email',
      value,
      start: match.index ?? 0,
      end: (match.index ?? 0) + value.length,
    });
  }
  return emails;
}

export function extractUrls(text: string): EntityMatch[] {
  const urls: EntityMatch[] = [];
  URL_RE.lastIndex = 0;
  for (const match of text.matchAll(URL_RE)) {
    const value = trimTrailingPunctuation(match[0]);
    uniquePush(urls, {
      kind: 'url',
      value,
      normalized: normalizeDomain(value),
      start: match.index ?? 0,
      end: (match.index ?? 0) + value.length,
    });
  }
  return urls;
}

export function extractPhones(text: string): EntityMatch[] {
  const phones: EntityMatch[] = [];
  PHONE_RE.lastIndex = 0;
  for (const match of text.matchAll(PHONE_RE)) {
    const value = match[0].trim();
    const digits = value.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) continue;
    const start = (match.index ?? 0) + match[0].indexOf(value);
    uniquePush(phones, {
      kind: 'phone',
      value,
      normalized: digits,
      start,
      end: start + value.length,
    });
  }
  return phones;
}

function moneyMultiplier(unit?: string): number {
  const lowered = (unit ?? '').trim().toLowerCase();
  if (lowered === 'lakh' || lowered === 'lac') return 100_000;
  if (lowered === 'crore') return 10_000_000;
  return 1;
}

export function extractMoney(text: string): EntityMatch[] {
  const money: EntityMatch[] = [];
  MONEY_RE.lastIndex = 0;
  for (const match of text.matchAll(MONEY_RE)) {
    const [raw, symbol, numeric, unit] = match;
    const amount = Number(numeric.replace(/,/g, '')) * moneyMultiplier(unit);
    if (!Number.isFinite(amount)) continue;
    const currency = symbol.toLowerCase().startsWith('rs') || symbol.toLowerCase() === 'inr' || symbol === '₹' ? 'INR' : 'USD';
    uniquePush(money, {
      kind: 'money',
      value: trimTrailingPunctuation(raw),
      normalized: `${currency}:${amount}`,
      start: match.index ?? 0,
      end: (match.index ?? 0) + raw.length,
    });
  }
  return money;
}

export function extractDeadlines(text: string): EntityMatch[] {
  const deadlines: EntityMatch[] = [];
  DEADLINE_RE.lastIndex = 0;
  for (const match of text.matchAll(DEADLINE_RE)) {
    uniquePush(deadlines, {
      kind: 'deadline',
      value: match[0],
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
    });
  }
  return deadlines;
}

export function extractDomains(text: string, emails = extractEmails(text), urls = extractUrls(text)): EntityMatch[] {
  const domains: EntityMatch[] = [];
  for (const email of emails) {
    const at = email.value.lastIndexOf('@');
    if (at < 0) continue;
    const domain = email.value.slice(at + 1).toLowerCase();
    const start = email.start + at + 1;
    uniquePush(domains, {
      kind: 'domain',
      value: domain,
      start,
      end: start + domain.length,
    });
  }
  for (const url of urls) {
    const domain = normalizeDomain(url.value);
    if (!domain) continue;
    const indexInUrl = url.value.toLowerCase().indexOf(domain);
    uniquePush(domains, {
      kind: 'domain',
      value: domain,
      start: url.start + Math.max(0, indexInUrl),
      end: url.start + Math.max(0, indexInUrl) + domain.length,
    });
  }
  return domains;
}

export function extractEntities(text: string): ExtractedEntities {
  const emails = extractEmails(text);
  const urls = extractUrls(text);
  return {
    emails,
    domains: extractDomains(text, emails, urls),
    phones: extractPhones(text),
    urls,
    money: extractMoney(text),
    deadlines: extractDeadlines(text),
  };
}
