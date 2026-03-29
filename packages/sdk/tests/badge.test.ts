import { describe, it, expect } from 'vitest';
import { generateHtmlBadge, generateMarkdownBadge, generateJsonLdBadge } from '../src/badge.js';
import type { StampInput } from '../src/types.js';

const mockInput: StampInput = {
  content: 'AI generated text',
  model: 'claude-sonnet-4-20250514',
  provider: 'anthropic',
  generatedAt: '2026-03-29T12:00:00Z',
  author: 'Test Author',
  confidence: 0.9,
};

const STAMP_ID = '01JQXYZ0000000000000000000';
const VERIFY_URL = 'https://provenancestamp.dev/verify/01JQXYZ0000000000000000000';

describe('generateHtmlBadge', () => {
  it('contains the verify URL', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain(VERIFY_URL);
  });

  it('contains the shield SVG', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain('<svg');
    expect(badge).toContain('</svg>');
  });

  it('compact style shows "AI Generated"', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput, { style: 'compact' });
    expect(badge).toContain('AI Generated');
  });

  it('minimal style shows "AI Verified"', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput, { style: 'minimal' });
    expect(badge).toContain('AI Verified');
  });

  it('full style includes formatted model name', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput, { style: 'full' });
    expect(badge).toContain('Claude');
  });

  it('dark theme uses dark background color', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput, { theme: 'dark' });
    expect(badge).toContain('#052e16');
  });

  it('light theme is the default', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain('#f0fdf4');
  });

  it('is a valid anchor tag', () => {
    const badge = generateHtmlBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toMatch(/^<a /);
    expect(badge).toMatch(/<\/a>$/);
  });
});

describe('generateMarkdownBadge', () => {
  it('is a markdown image link', () => {
    const badge = generateMarkdownBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toMatch(/^\[!\[/);
    expect(badge).toContain(VERIFY_URL);
  });

  it('includes AI Verified label', () => {
    const badge = generateMarkdownBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain('AI%20Verified');
  });

  it('contains the model name', () => {
    const badge = generateMarkdownBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain('Claude');
  });
});

describe('generateJsonLdBadge', () => {
  it('is wrapped in a script tag', () => {
    const badge = generateJsonLdBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain('<script type="application/ld+json">');
    expect(badge).toContain('</script>');
  });

  it('contains valid JSON-LD', () => {
    const badge = generateJsonLdBadge(STAMP_ID, VERIFY_URL, mockInput);
    const jsonPart = badge
      .replace(/<script[^>]*>/, '')
      .replace('</script>', '')
      .trim();
    expect(() => JSON.parse(jsonPart)).not.toThrow();
  });

  it('includes stamp ID and verify URL', () => {
    const badge = generateJsonLdBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain(STAMP_ID);
    expect(badge).toContain(VERIFY_URL);
  });

  it('includes model and provider', () => {
    const badge = generateJsonLdBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain('claude-sonnet-4-20250514');
    expect(badge).toContain('anthropic');
  });

  it('uses schema.org context', () => {
    const badge = generateJsonLdBadge(STAMP_ID, VERIFY_URL, mockInput);
    expect(badge).toContain('schema.org');
  });
});
