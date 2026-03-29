import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH ?? path.join(__dirname, '../../../data/provenancestamp.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;

  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      key_hash TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_used_at TEXT,
      usage_count INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS stamps (
      id TEXT PRIMARY KEY,
      content_hash TEXT NOT NULL,
      metadata_hash TEXT NOT NULL,
      signature TEXT NOT NULL,
      model TEXT NOT NULL,
      provider TEXT,
      prompt_fingerprint TEXT,
      temperature REAL,
      confidence REAL,
      generated_at TEXT NOT NULL,
      stamped_at TEXT NOT NULL,
      author TEXT,
      custom_metadata TEXT,
      api_key_id TEXT NOT NULL,
      FOREIGN KEY (api_key_id) REFERENCES api_keys(id)
    );

    CREATE INDEX IF NOT EXISTS idx_stamps_content_hash ON stamps(content_hash);
    CREATE INDEX IF NOT EXISTS idx_stamps_api_key_id ON stamps(api_key_id);
  `);

  return db;
}

export interface StampRow {
  id: string;
  content_hash: string;
  metadata_hash: string;
  signature: string;
  model: string;
  provider: string | null;
  prompt_fingerprint: string | null;
  temperature: number | null;
  confidence: number | null;
  generated_at: string;
  stamped_at: string;
  author: string | null;
  custom_metadata: string | null;
  api_key_id: string;
}

export function rowToStamp(row: StampRow) {
  return {
    id: row.id,
    contentHash: row.content_hash,
    metadataHash: row.metadata_hash,
    signature: row.signature,
    model: row.model,
    ...(row.provider && { provider: row.provider }),
    ...(row.prompt_fingerprint && { promptFingerprint: row.prompt_fingerprint }),
    ...(row.temperature !== null && { temperature: row.temperature }),
    ...(row.confidence !== null && { confidence: row.confidence }),
    generatedAt: row.generated_at,
    stampedAt: row.stamped_at,
    ...(row.author && { author: row.author }),
    ...(row.custom_metadata && { customMetadata: JSON.parse(row.custom_metadata) }),
  };
}
