export interface StampInput {
  /** The AI-generated text content */
  content: string;
  /** Model identifier, e.g. "claude-sonnet-4-20250514", "gpt-4o" */
  model: string;
  /** Provider name, e.g. "anthropic", "openai" */
  provider?: string;
  /** SHA-256 hash of the prompt (NOT the prompt itself) */
  promptFingerprint?: string;
  temperature?: number;
  /** ISO 8601 timestamp of when content was generated */
  generatedAt: string;
  /** 0-1 confidence score */
  confidence?: number;
  /** Person or org that requested generation */
  author?: string;
  /** Extensible key-value pairs */
  customMetadata?: Record<string, string>;
}

export interface StampRecord {
  id: string;
  contentHash: string;
  metadataHash: string;
  signature: string;
  model: string;
  provider?: string;
  promptFingerprint?: string;
  temperature?: number;
  confidence?: number;
  generatedAt: string;
  stampedAt: string;
  author?: string;
  customMetadata?: Record<string, string>;
}

export interface StampResult {
  id: string;
  contentHash: string;
  metadataHash: string;
  signature: string;
  stampedAt: string;
  verifyUrl: string;
  badges: BadgeOutput;
}

export interface VerifyResult {
  valid: boolean;
  stampId: string;
  contentMatch?: boolean;
  stamp: StampRecord | null;
  error?: string;
}

export interface BadgeOutput {
  html: string;
  markdown: string;
  jsonLd: string;
  react: string;
}

export type BadgeStyle = 'minimal' | 'compact' | 'full';
export type BadgeTheme = 'light' | 'dark';

export interface BadgeOptions {
  style?: BadgeStyle;
  theme?: BadgeTheme;
}

export interface ProvenanceStampConfig {
  /** Your ProvenanceStamp API key */
  apiKey?: string;
  /** Verification service URL. Defaults to https://provenancestamp.dev */
  serviceUrl?: string;
}

export interface CreateStampRequest {
  id: string;
  contentHash: string;
  metadataHash: string;
  signature: string;
  model: string;
  provider?: string;
  promptFingerprint?: string;
  temperature?: number;
  confidence?: number;
  generatedAt: string;
  author?: string;
  customMetadata?: Record<string, string>;
}

export interface CreateStampResponse {
  id: string;
  stampedAt: string;
  verifyUrl: string;
}

export interface ApiError {
  error: string;
  code: string;
  details?: unknown;
}
