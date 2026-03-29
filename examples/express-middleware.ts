/**
 * Express middleware: auto-stamp AI responses and include provenance in API output.
 *
 * Run: PROVENANCE_API_KEY=... tsx examples/express-middleware.ts
 * Test: curl -X POST http://localhost:4000/api/generate-v2 -H 'Content-Type: application/json' -d '{"prompt":"Hello"}'
 */
import express from 'express';
import { ProvenanceStamp } from '@provenancestamp/sdk';

const app = express();
app.use(express.json());

const ps = new ProvenanceStamp({ apiKey: process.env.PROVENANCE_API_KEY });

/**
 * Middleware factory that stamps AI content in JSON responses.
 * Looks for a `content` field in the response body and fires a background stamp.
 */
function provenanceMiddleware(model: string, provider: string) {
  return async (
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const originalJson = res.json.bind(res);

    res.json = function (body: unknown) {
      const content = (body as Record<string, unknown>)?.content;
      if (typeof content === 'string') {
        // Fire-and-forget background stamp — works for logging/analytics use cases
        ps.stamp({ content, model, provider, generatedAt: new Date().toISOString() })
          .then(stamp => console.log(`[provenance] ${stamp.id} → ${stamp.verifyUrl}`))
          .catch(err => console.error('[provenance] stamp failed:', err));
      }
      return originalJson(body);
    };

    next();
  };
}

// Option A: middleware-based (fire-and-forget)
app.post(
  '/api/generate',
  provenanceMiddleware('claude-sonnet-4-20250514', 'anthropic'),
  (_req, res) => {
    res.json({ content: 'This is AI-generated content from our API.' });
  },
);

// Option B: explicit stamping with provenance included in the response
app.post('/api/generate-v2', async (req, res) => {
  const prompt = req.body?.prompt ?? 'default prompt';

  // Simulate AI generation — replace with your actual AI call
  const content = `AI generated response to: "${prompt}"`;
  const model = 'claude-sonnet-4-20250514';

  const stamp = await ps.stamp({
    content,
    model,
    provider: 'anthropic',
    promptFingerprint: req.body?.promptHash,
    generatedAt: new Date().toISOString(),
  });

  // Include provenance in response headers AND body
  res.set('X-Provenance-Stamp', stamp.id);
  res.set('X-Provenance-Url', stamp.verifyUrl);
  res.json({
    content,
    provenance: {
      stampId: stamp.id,
      verifyUrl: stamp.verifyUrl,
      badge: stamp.badges.html,
    },
  });
});

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 4000;
app.listen(PORT, () => {
  console.log(`Express example server → http://localhost:${PORT}`);
  console.log('Try: curl -X POST http://localhost:4000/api/generate-v2 -H "Content-Type: application/json" -d \'{"prompt":"Hello world"}\'');
});
