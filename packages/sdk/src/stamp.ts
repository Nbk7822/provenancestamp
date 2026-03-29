import { sha256, hmacSha256, generateULID, normalizeContent, buildMetadataBundle } from './crypto.js';
import { generateBadges } from './badge.js';
import type {
  StampInput,
  StampResult,
  CreateStampRequest,
  CreateStampResponse,
  ProvenanceStampConfig,
} from './types.js';

export async function createStamp(
  input: StampInput,
  config: Required<ProvenanceStampConfig>,
): Promise<StampResult> {
  if (!input.content) throw new Error('content is required');
  if (!input.model) throw new Error('model is required');
  if (!input.generatedAt) throw new Error('generatedAt is required');

  // Step 1: Normalize and hash the content
  const normalizedContent = normalizeContent(input.content);
  const contentHash = await sha256(normalizedContent);

  // Step 2: Build and hash the metadata bundle
  const metadataFields: Record<string, unknown> = {
    content_hash: contentHash,
    model: input.model,
    generated_at: input.generatedAt,
  };
  if (input.provider !== undefined) metadataFields.provider = input.provider;
  if (input.promptFingerprint !== undefined) metadataFields.prompt_fingerprint = input.promptFingerprint;
  if (input.temperature !== undefined) metadataFields.temperature = input.temperature;
  if (input.confidence !== undefined) metadataFields.confidence = input.confidence;
  if (input.author !== undefined) metadataFields.author = input.author;
  if (input.customMetadata !== undefined) metadataFields.custom_metadata = input.customMetadata;

  const metadataBundle = buildMetadataBundle(metadataFields);
  const metadataHash = await sha256(metadataBundle);

  // Step 3: Generate a ULID stamp ID
  const stampId = generateULID();

  // Step 4: Compute HMAC signature
  const signatureMessage = `${stampId}${contentHash}${metadataHash}`;
  const signature = await hmacSha256(config.apiKey, signatureMessage);

  // Step 5: POST to the verification service
  const body: CreateStampRequest = {
    id: stampId,
    contentHash,
    metadataHash,
    signature,
    model: input.model,
    generatedAt: input.generatedAt,
  };
  if (input.provider !== undefined) body.provider = input.provider;
  if (input.promptFingerprint !== undefined) body.promptFingerprint = input.promptFingerprint;
  if (input.temperature !== undefined) body.temperature = input.temperature;
  if (input.confidence !== undefined) body.confidence = input.confidence;
  if (input.author !== undefined) body.author = input.author;
  if (input.customMetadata !== undefined) body.customMetadata = input.customMetadata;

  const response = await fetch(`${config.serviceUrl}/api/v1/stamps`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': config.apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Unknown error', code: 'UNKNOWN' }));
    throw new Error(`Failed to create stamp: ${err.error} (${err.code})`);
  }

  const created: CreateStampResponse = await response.json();
  const verifyUrl = `${config.serviceUrl}/verify/${stampId}`;

  return {
    id: stampId,
    contentHash,
    metadataHash,
    signature,
    stampedAt: created.stampedAt,
    verifyUrl,
    badges: generateBadges(stampId, input, verifyUrl),
  };
}

/**
 * Hash a prompt string for use as promptFingerprint.
 * The prompt itself is never sent — only its hash.
 */
export async function hashPrompt(prompt: string): Promise<string> {
  return sha256(normalizeContent(prompt));
}
