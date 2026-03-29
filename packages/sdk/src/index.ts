import { createStamp, hashPrompt } from './stamp.js';
import { verifyStamp, verifyContent } from './verify.js';
import {
  generateBadges,
  generateHtmlBadge,
  generateMarkdownBadge,
  generateJsonLdBadge,
  generateReactBadge,
} from './badge.js';
import {
  sha256,
  hmacSha256,
  generateULID,
  normalizeContent,
  buildMetadataBundle,
} from './crypto.js';

export type {
  StampInput,
  StampResult,
  VerifyResult,
  BadgeOutput,
  BadgeOptions,
  BadgeStyle,
  BadgeTheme,
  StampRecord,
  ProvenanceStampConfig,
} from './types.js';

export {
  generateBadges,
  generateHtmlBadge,
  generateMarkdownBadge,
  generateJsonLdBadge,
  generateReactBadge,
  sha256,
  hmacSha256,
  generateULID,
  normalizeContent,
  buildMetadataBundle,
};

const DEFAULT_SERVICE_URL = 'https://provenancestamp.dev';

/**
 * ProvenanceStamp SDK — stamp AI-generated content with cryptographic provenance.
 *
 * @example
 * ```ts
 * const ps = new ProvenanceStamp({ apiKey: process.env.PROVENANCE_API_KEY });
 * const stamp = await ps.stamp({
 *   content: aiGeneratedText,
 *   model: 'claude-sonnet-4-20250514',
 *   provider: 'anthropic',
 *   generatedAt: new Date().toISOString(),
 * });
 * console.log(stamp.badges.html);  // embed in your page
 * console.log(stamp.verifyUrl);    // https://provenancestamp.dev/verify/...
 * ```
 */
export class ProvenanceStamp {
  private config: Required<ProvenanceStampConfig>;

  constructor(config: { apiKey?: string; serviceUrl?: string } = {}) {
    this.config = {
      apiKey: config.apiKey ?? '',
      serviceUrl: (config.serviceUrl ?? DEFAULT_SERVICE_URL).replace(/\/$/, ''),
    };
  }

  /**
   * Stamp AI-generated content with cryptographic provenance metadata.
   *
   * Computes SHA-256 hashes of the content and metadata, an HMAC signature
   * using your API key, and stores the record on the verification service.
   *
   * @throws {Error} If apiKey is not configured or the service call fails.
   */
  async stamp(input: Parameters<typeof createStamp>[0]): Promise<ReturnType<typeof createStamp>> {
    if (!this.config.apiKey) {
      throw new Error(
        'apiKey is required. Pass it in the constructor or set PROVENANCE_API_KEY.',
      );
    }
    return createStamp(input, this.config);
  }

  /**
   * Hash a prompt string to produce a promptFingerprint.
   * The original prompt is never exposed — only its SHA-256 hash is stored.
   */
  async hashPrompt(prompt: string): Promise<string> {
    return hashPrompt(prompt);
  }

  /**
   * Fetch and verify a stamp record from the verification service.
   */
  async verify(stampId: string): Promise<ReturnType<typeof verifyStamp>> {
    return verifyStamp(stampId, this.config);
  }

  /**
   * Verify a stamp AND confirm the provided content matches the stored hash.
   * Use this to detect if content was modified after stamping.
   */
  async verifyContent(
    content: string,
    stampId: string,
  ): Promise<ReturnType<typeof verifyContent>> {
    return verifyContent(content, stampId, this.config);
  }
}

// Re-export type aliases
export type { ProvenanceStampConfig as Config };
