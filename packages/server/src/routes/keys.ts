import { Hono } from 'hono';
import { createHash, randomBytes } from 'crypto';
import { getDb } from '../db/schema.js';

const keys = new Hono();

function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

function generateApiKey(): string {
  return `ps_live_${randomBytes(24).toString('base64url')}`;
}

function generateId(): string {
  return randomBytes(12).toString('hex');
}

// POST /api/v1/keys — create a new API key (requires master key)
keys.post('/', async (c) => {
  const masterKey = process.env.MASTER_API_KEY;
  if (!masterKey) {
    return c.json(
      { error: 'Key creation is disabled on this instance', code: 'DISABLED' },
      503,
    );
  }

  const providedKey = c.req.header('X-API-Key');
  if (!providedKey || providedKey !== masterKey) {
    return c.json({ error: 'Invalid or missing master API key', code: 'UNAUTHORIZED' }, 401);
  }

  const body = await c.req.json().catch(() => ({})) as { name?: unknown };
  const name = typeof body.name === 'string' ? body.name.trim() : 'Unnamed Key';

  if (name.length > 100) {
    return c.json({ error: 'name must be 100 characters or fewer', code: 'INVALID_NAME' }, 400);
  }

  const rawKey = generateApiKey();
  const id = generateId();
  const createdAt = new Date().toISOString();

  getDb()
    .prepare('INSERT INTO api_keys (id, key_hash, name, created_at) VALUES (?, ?, ?, ?)')
    .run(id, hashKey(rawKey), name, createdAt);

  // The raw key is returned ONCE and cannot be retrieved again
  return c.json({ id, key: rawKey, name, createdAt }, 201);
});

// GET /api/v1/keys/info — get info about the authenticated API key
keys.get('/info', (c) => {
  const apiKey = c.req.header('X-API-Key');
  if (!apiKey) {
    return c.json({ error: 'Missing X-API-Key header', code: 'MISSING_API_KEY' }, 401);
  }

  const row = getDb()
    .prepare(
      'SELECT id, name, created_at, last_used_at, usage_count FROM api_keys WHERE key_hash = ?',
    )
    .get(hashKey(apiKey)) as {
      id: string;
      name: string;
      created_at: string;
      last_used_at: string | null;
      usage_count: number;
    } | undefined;

  if (!row) {
    return c.json({ error: 'Invalid API key', code: 'INVALID_API_KEY' }, 401);
  }

  return c.json({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    usageCount: row.usage_count,
  });
});

export default keys;
