import { describe, it, expect } from 'vitest';
import { sha256, hmacSha256, generateULID, normalizeContent, buildMetadataBundle } from '../src/crypto.js';

describe('sha256', () => {
  it('produces a 64-char hex string', async () => {
    const hash = await sha256('hello world');
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]+$/);
  });

  it('is deterministic', async () => {
    const a = await sha256('test content');
    const b = await sha256('test content');
    expect(a).toBe(b);
  });

  it('produces different hashes for different inputs', async () => {
    const a = await sha256('content A');
    const b = await sha256('content B');
    expect(a).not.toBe(b);
  });

  it('matches known SHA-256 value', async () => {
    const hash = await sha256('abc');
    expect(hash).toBe('ba7816bf8f01cfea414140de5dae2ec73b00361bbef0469f490f4187e1b28c5e');
  });
});

describe('hmacSha256', () => {
  it('produces a 64-char hex string', async () => {
    const sig = await hmacSha256('mykey', 'mymessage');
    expect(sig).toHaveLength(64);
    expect(sig).toMatch(/^[0-9a-f]+$/);
  });

  it('is deterministic with the same key and message', async () => {
    const a = await hmacSha256('key', 'message');
    const b = await hmacSha256('key', 'message');
    expect(a).toBe(b);
  });

  it('produces different results for different keys', async () => {
    const a = await hmacSha256('key1', 'message');
    const b = await hmacSha256('key2', 'message');
    expect(a).not.toBe(b);
  });

  it('produces different results for different messages', async () => {
    const a = await hmacSha256('key', 'message1');
    const b = await hmacSha256('key', 'message2');
    expect(a).not.toBe(b);
  });
});

describe('generateULID', () => {
  it('generates a 26-character string', () => {
    const id = generateULID();
    expect(id).toHaveLength(26);
  });

  it('uses only Crockford Base32 characters', () => {
    const id = generateULID();
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it('generates unique IDs', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => generateULID()));
    expect(ids.size).toBe(1000);
  });

  it('is lexicographically sortable by time', () => {
    const before = generateULID(1_000_000);
    const after = generateULID(2_000_000);
    expect(before < after).toBe(true);
  });
});

describe('normalizeContent', () => {
  it('trims leading/trailing whitespace', () => {
    expect(normalizeContent('  hello  ')).toBe('hello');
  });

  it('collapses multiple spaces to one', () => {
    expect(normalizeContent('hello   world')).toBe('hello world');
  });

  it('collapses multiple newlines', () => {
    expect(normalizeContent('line1\n\n\nline2')).toBe('line1 line2');
  });

  it('applies NFC Unicode normalization', async () => {
    // NFD: e + combining acute accent  vs  NFC: precomposed é
    const nfd = 'cafe\u0301';
    const nfc = 'caf\u00e9';
    expect(normalizeContent(nfd)).toBe(nfc);
  });

  it('produces the same hash for semantically equivalent whitespace', async () => {
    const a = await sha256(normalizeContent('hello   world'));
    const b = await sha256(normalizeContent('hello world'));
    expect(a).toBe(b);
  });
});

describe('buildMetadataBundle', () => {
  it('produces deterministic output regardless of key insertion order', () => {
    const a = buildMetadataBundle({ z: 'last', a: 'first', m: 'middle' });
    const b = buildMetadataBundle({ m: 'middle', z: 'last', a: 'first' });
    expect(a).toBe(b);
  });

  it('omits null and undefined values', () => {
    const bundle = buildMetadataBundle({ a: 'yes', b: null, c: undefined });
    const parsed = JSON.parse(bundle);
    expect(parsed).toEqual({ a: 'yes' });
  });

  it('includes all defined values', () => {
    const bundle = buildMetadataBundle({ model: 'gpt-4', temperature: 0.7 });
    const parsed = JSON.parse(bundle);
    expect(parsed.model).toBe('gpt-4');
    expect(parsed.temperature).toBe(0.7);
  });
});
