import { describe, it, expect, vi, beforeEach } from 'vitest';
import { hashPrompt } from '../src/stamp.js';
import { normalizeContent, sha256 } from '../src/crypto.js';

describe('hashPrompt', () => {
  it('returns a 64-char hex string', async () => {
    const fp = await hashPrompt('What is the capital of France?');
    expect(fp).toHaveLength(64);
    expect(fp).toMatch(/^[0-9a-f]+$/);
  });

  it('is deterministic', async () => {
    const a = await hashPrompt('same prompt');
    const b = await hashPrompt('same prompt');
    expect(a).toBe(b);
  });

  it('normalizes prompt before hashing', async () => {
    const a = await hashPrompt('  hello   world  ');
    const b = await hashPrompt('hello world');
    expect(a).toBe(b);
  });

  it('produces different fingerprints for different prompts', async () => {
    const a = await hashPrompt('prompt one');
    const b = await hashPrompt('prompt two');
    expect(a).not.toBe(b);
  });
});

describe('createStamp (mocked fetch)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('calls the stamps API endpoint with correct headers', async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: '01JQTEST00000000000000000A',
        stampedAt: new Date().toISOString(),
        verifyUrl: 'https://provenancestamp.dev/verify/01JQTEST00000000000000000A',
      }),
    } as Response);

    const { createStamp } = await import('../src/stamp.js');
    const result = await createStamp(
      {
        content: 'Hello AI world',
        model: 'claude-sonnet-4-20250514',
        generatedAt: '2026-03-29T12:00:00Z',
      },
      { apiKey: 'test-api-key', serviceUrl: 'https://provenancestamp.dev' },
    );

    expect(mockFetch).toHaveBeenCalledWith(
      'https://provenancestamp.dev/api/v1/stamps',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-API-Key': 'test-api-key' }),
      }),
    );
    expect(result.id).toBeDefined();
    expect(result.id).toHaveLength(26);
    expect(result.contentHash).toHaveLength(64);
    expect(result.metadataHash).toHaveLength(64);
    expect(result.signature).toHaveLength(64);
    expect(result.badges.html).toContain('<a href=');
    expect(result.badges.markdown).toContain('![');
    expect(result.badges.jsonLd).toContain('application/ld+json');
  });

  it('throws with a clear message when the API returns an error', async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Invalid API key', code: 'INVALID_API_KEY' }),
    } as Response);

    const { createStamp } = await import('../src/stamp.js');
    await expect(
      createStamp(
        { content: 'test', model: 'gpt-4', generatedAt: '2026-01-01T00:00:00Z' },
        { apiKey: 'bad-key', serviceUrl: 'https://provenancestamp.dev' },
      ),
    ).rejects.toThrow('Invalid API key');
  });

  it('produces the same contentHash for the same content', async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: '01JQTEST00000000000000000B',
        stampedAt: new Date().toISOString(),
        verifyUrl: 'https://provenancestamp.dev/verify/01JQTEST00000000000000000B',
      }),
    } as Response);

    const { createStamp } = await import('../src/stamp.js');
    const input = { content: 'Deterministic content', model: 'gpt-4', generatedAt: '2026-01-01T00:00:00Z' };
    const config = { apiKey: 'key', serviceUrl: 'https://provenancestamp.dev' };

    const r1 = await createStamp(input, config);
    const r2 = await createStamp(input, config);
    expect(r1.contentHash).toBe(r2.contentHash);
    expect(r1.metadataHash).toBe(r2.metadataHash);
  });
});
