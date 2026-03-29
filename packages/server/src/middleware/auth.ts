import type { Context, Next } from 'hono';
import { createHash } from 'crypto';
import { getDb } from '../db/schema.js';

function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export async function authMiddleware(c: Context, next: Next) {
  const apiKey = c.req.header('X-API-Key');
  if (!apiKey) {
    return c.json({ error: 'Missing X-API-Key header', code: 'MISSING_API_KEY' }, 401);
  }

  const db = getDb();
  const keyHash = hashKey(apiKey);
  const keyRow = db
    .prepare('SELECT id, name FROM api_keys WHERE key_hash = ?')
    .get(keyHash) as { id: string; name: string } | undefined;

  if (!keyRow) {
    return c.json({ error: 'Invalid API key', code: 'INVALID_API_KEY' }, 401);
  }

  db.prepare(
    'UPDATE api_keys SET last_used_at = ?, usage_count = usage_count + 1 WHERE id = ?',
  ).run(new Date().toISOString(), keyRow.id);

  c.set('apiKeyId', keyRow.id);
  c.set('apiKeyName', keyRow.name);
  await next();
}
