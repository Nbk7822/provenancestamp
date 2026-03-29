/**
 * Cryptographic utilities using the Web Crypto API.
 * Works in Node.js 18+ and modern browsers without any external dependencies.
 */

const subtle = globalThis.crypto.subtle;
const getRandomValues = (arr: Uint8Array) => globalThis.crypto.getRandomValues(arr);

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBuffer(data: string): Uint8Array {
  return new TextEncoder().encode(data);
}

/**
 * Compute SHA-256 hash of a string, returning a hex string.
 */
export async function sha256(data: string): Promise<string> {
  const hashBuffer = await subtle.digest('SHA-256', toBuffer(data));
  return bufferToHex(hashBuffer);
}

/**
 * Compute HMAC-SHA256 signature, returning a hex string.
 */
export async function hmacSha256(key: string, message: string): Promise<string> {
  const cryptoKey = await subtle.importKey(
    'raw',
    toBuffer(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBuffer = await subtle.sign('HMAC', cryptoKey, toBuffer(message));
  return bufferToHex(signatureBuffer);
}

// Crockford's Base32 alphabet (avoids ambiguous chars: I, L, O, U)
const BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Generate a ULID (Universally Unique Lexicographically Sortable Identifier).
 * Format: 10-char timestamp + 16-char random = 26 chars total.
 * No external dependencies.
 */
export function generateULID(seedTime?: number): string {
  const now = seedTime ?? Date.now();
  return encodeTime(now, 10) + encodeRandom(16);
}

function encodeTime(timestamp: number, length: number): string {
  let result = '';
  let t = timestamp;
  for (let i = length - 1; i >= 0; i--) {
    result = BASE32[t & 31] + result;
    t = Math.floor(t / 32);
  }
  return result;
}

function encodeRandom(length: number): string {
  const bytes = new Uint8Array(length);
  getRandomValues(bytes);
  return Array.from(bytes)
    .map(b => BASE32[b % 32])
    .join('');
}

/**
 * Normalize content for consistent hashing.
 * - NFC Unicode normalization
 * - Trim leading/trailing whitespace
 * - Collapse runs of whitespace to a single space
 */
export function normalizeContent(content: string): string {
  return content
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Build the deterministic metadata bundle string for hashing.
 * Keys are sorted to ensure consistent output regardless of insertion order.
 */
export function buildMetadataBundle(fields: Record<string, unknown>): string {
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(fields).sort()) {
    if (fields[key] !== undefined && fields[key] !== null) {
      sorted[key] = fields[key];
    }
  }
  return JSON.stringify(sorted);
}
