import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import stampsRouter from './routes/stamps.js';
import keysRouter from './routes/keys.js';
import { getDb, rowToStamp } from './db/schema.js';
import { renderVerifyPage } from './views/verify.js';
import type { StampRow } from './db/schema.js';

const app = new Hono();

app.use('*', logger());
app.use('/api/*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'X-API-Key'],
}));

// Health check
app.get('/health', (c) => c.json({ status: 'ok', version: '0.1.0' }));

// API routes
app.route('/api/v1/stamps', stampsRouter);
app.route('/api/v1/keys', keysRouter);

// Verification web page — fast SSR, no client JS required
app.get('/verify/:id', (c) => {
  const { id } = c.req.param();
  const db = getDb();
  const row = db.prepare('SELECT * FROM stamps WHERE id = ?').get(id) as StampRow | undefined;

  if (!row) {
    return c.html(renderVerifyPage({ stampId: id, stamp: null, notFound: true }), 404);
  }

  return c.html(renderVerifyPage({ stampId: id, stamp: rowToStamp(row) }));
});

app.notFound((c) => c.json({ error: 'Not found', code: 'NOT_FOUND' }, 404));

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, 500);
});

const PORT = parseInt(process.env.PORT ?? '3000', 10);

// Initialize DB at startup
getDb();

serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`ProvenanceStamp server → http://localhost:${PORT}`);
});

export default app;
