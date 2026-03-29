import { sha256, normalizeContent } from './crypto.js';
import type { VerifyResult, StampRecord, ProvenanceStampConfig } from './types.js';

export async function verifyStamp(
  stampId: string,
  config: Required<ProvenanceStampConfig>,
): Promise<VerifyResult> {
  const response = await fetch(`${config.serviceUrl}/api/v1/stamps/${stampId}/verify`);

  if (response.status === 404) {
    return { valid: false, stampId, stamp: null, error: 'Stamp not found' };
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Request failed' }));
    return { valid: false, stampId, stamp: null, error: err.error };
  }

  const data: { valid: boolean; stamp: StampRecord } = await response.json();
  return { valid: data.valid, stampId, stamp: data.stamp };
}

export async function verifyContent(
  content: string,
  stampId: string,
  config: Required<ProvenanceStampConfig>,
): Promise<VerifyResult> {
  const contentHash = await sha256(normalizeContent(content));

  const response = await fetch(`${config.serviceUrl}/api/v1/stamps/${stampId}/verify-content`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentHash }),
  });

  if (response.status === 404) {
    return { valid: false, stampId, stamp: null, error: 'Stamp not found' };
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Request failed' }));
    return { valid: false, stampId, stamp: null, error: err.error };
  }

  const data: { valid: boolean; contentMatch: boolean; stamp: StampRecord } = await response.json();
  return { valid: data.valid, stampId, contentMatch: data.contentMatch, stamp: data.stamp };
}
