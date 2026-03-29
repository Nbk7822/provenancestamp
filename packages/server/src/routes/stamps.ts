import { Hono } from 'hono';
import { getDb, rowToStamp } from '../db/schema.js';
import { authMiddleware } from '../middleware/auth.js';
import { stampRateLimit, verifyRateLimit } from '../middleware/rateLimit.js';
import type { StampRow } from '../db/schema.js';

type Variables = { apiKeyId: string; apiKeyName: string };

const stamps = new Hono<{ Variables: Variables }>();

// POST /api/v1/stamps — create a new provenance record
stamps.post('/', authMiddleware, stampRateLimit, async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body) return c.json({ error: 'Invalid JSON body', code: 'INVALID_BODY' }, 400);

  const { id, contentHash, metadataHash, signature, model, generatedAt } = body;

  if (!id || !contentHash || !metadataHash || !signature || !model || !generatedAt) {
    return c.json(
      {
        error: 'Missing required fields: id, contentHash, metadataHash, signature, model, generatedAt',
        code: 'MISSING_FIELDS',
      },
      400,
    );
  }

  // Validate ULID format: 26 Crockford Base32 characters
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id as string)) {
    return c.json({ error: 'Invalid stamp ID format (expected 26-char ULID)', code: 'INVALID_ID' }, 400);
  }

  const db = getDb();
  if (db.prepare('SELECT id FROM stamps WHERE id = ?').get(id)) {
    return c.json({ error: 'Stamp ID already exists', code: 'DUPLICATE_ID' }, 409);
  }

  const stampedAt = new Date().toISOString();
  const apiKeyId = c.get('apiKeyId');

  db.prepare(`
    INSERT INTO stamps
      (id, content_hash, metadata_hash, signature, model, provider, prompt_fingerprint,
       temperature, confidence, generated_at, stamped_at, author, custom_metadata, api_key_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    contentHash,
    metadataHash,
    signature,
    model,
    body.provider ?? null,
    body.promptFingerprint ?? null,
    body.temperature ?? null,
    body.confidence ?? null,
    generatedAt,
    stampedAt,
    body.author ?? null,
    body.customMetadata ? JSON.stringify(body.customMetadata) : null,
    apiKeyId,
  );

  const serviceUrl = (process.env.SERVICE_URL ?? 'https://provenancestamp.dev').replace(/\/$/, '');
  return c.json({ id, stampedAt, verifyUrl: `${serviceUrl}/verify/${id}` }, 201);
});

// GET /api/v1/stamps/:id — retrieve stamp data
stamps.get('/:id', verifyRateLimit, (c) => {
  const { id } = c.req.param();
  const db = getDb();
  const row = db.prepare('SELECT * FROM stamps WHERE id = ?').get(id) as StampRow | undefined;

  if (!row) return c.json({ error: 'Stamp not found', code: 'NOT_FOUND' }, 404);
  return c.json(rowToStamp(row));
});

// GET /api/v1/stamps/:id/verify — verify stamp existence
stamps.get('/:id/verify', verifyRateLimit, (c) => {
  const { id } = c.req.param();
  const db = getDb();
  const row = db.prepare('SELECT * FROM stamps WHERE id = ?').get(id) as StampRow | undefined;

  if (!row) return c.json({ valid: false, error: 'Stamp not found', code: 'NOT_FOUND' }, 404);
  return c.json({ valid: true, stamp: rowToStamp(row) });
});

// POST /api/v1/stamps/:id/verify-content — verify stamp + check content hash
stamps.post('/:id/verify-content', verifyRateLimit, async (c) => {
  const { id } = c.req.param();
  const body = await c.req.json().catch(() => null);

  if (!body?.contentHash) {
    return c.json(
      { error: 'contentHash is required in the request body', code: 'MISSING_FIELDS' },
      400,
    );
  }

  const db = getDb();
  const row = db.prepare('SELECT * FROM stamps WHERE id = ?').get(id) as StampRow | undefined;

  if (!row) {
    return c.json(
      { valid: false, contentMatch: false, error: 'Stamp not found', code: 'NOT_FOUND' },
      404,
    );
  }

  const contentMatch = row.content_hash === body.contentHash;
  return c.json({ valid: true, contentMatch, stamp: rowToStamp(row) });
});

export default stamps;
