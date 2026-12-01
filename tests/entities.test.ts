import { describe, expect, it } from 'vitest';
import { extractEntities, extractMoney, extractPhones, extractUrls } from '../src/analysis/entities';

describe('entity extraction', () => {
  it('extracts email addresses with valid spans', () => {
    const text = 'Contact hr@example.org for details.';
    const result = extractEntities(text);
    expect(result.emails).toHaveLength(1);
    expect(result.emails[0].value).toBe('hr@example.org');
    expect(text.slice(result.emails[0].start, result.emails[0].end)).toBe('hr@example.org');
  });

  it('extracts domains from email addresses', () => {
    const result = extractEntities('Write to person@company-example.in.');
    expect(result.domains.map((item) => item.value)).toContain('company-example.in');
  });

  it('extracts HTTP and shortened URLs', () => {
    const urls = extractUrls('Open https://example.org/job or bit.ly/job-now.');
    expect(urls.map((item) => item.value)).toEqual(expect.arrayContaining(['https://example.org/job', 'bit.ly/job-now']));
  });

  it('extracts domains from URLs', () => {
    const result = extractEntities('Open https://sub.example.org/path?q=1');
    expect(result.domains.map((item) => item.value)).toContain('sub.example.org');
  });

  it('extracts Indian phone numbers', () => {
    const phones = extractPhones('Call +91 98765 43210 for details.');
    expect(phones).toHaveLength(1);
    expect(phones[0].normalized).toBe('919876543210');
  });

  it('extracts rupee amounts and normalizes commas', () => {
    const money = extractMoney('Pay ₹65,000 or Rs 999.');
    expect(money.map((item) => item.normalized)).toEqual(expect.arrayContaining(['INR:65000', 'INR:999']));
  });

  it('extracts INR and dollar currency forms', () => {
    const money = extractMoney('INR 5000 and $700 are mentioned.');
    expect(money.map((item) => item.normalized)).toEqual(expect.arrayContaining(['INR:5000', 'USD:700']));
  });

  it('expands lakh amounts', () => {
    const money = extractMoney('Salary is Rs 1.5 lakh per month.');
    expect(money[0].normalized).toBe('INR:150000');
  });

  it('extracts deadlines and explicit dates', () => {
    const result = extractEntities('Reply within 24 hours. Interview on 12 January 2026.');
    expect(result.deadlines.map((item) => item.value.toLowerCase())).toEqual(expect.arrayContaining(['within 24 hours', '12 january 2026']));
  });

  it('does not invent entities in plain prose', () => {
    const result = extractEntities('Thank you for applying. We will review your profile.');
    expect(result.emails).toHaveLength(0);
    expect(result.urls).toHaveLength(0);
    expect(result.money).toHaveLength(0);
  });
});
