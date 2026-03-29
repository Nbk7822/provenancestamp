/**
 * Anthropic integration: wrap a Claude API call and auto-stamp the response.
 *
 * Run: ANTHROPIC_API_KEY=... PROVENANCE_API_KEY=... tsx examples/anthropic-integration.ts
 */
import Anthropic from '@anthropic-ai/sdk';
import { ProvenanceStamp } from '@provenancestamp/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const ps = new ProvenanceStamp({ apiKey: process.env.PROVENANCE_API_KEY });

interface GenerateOptions {
  model?: string;
  temperature?: number;
  author?: string;
}

/**
 * Call Claude and automatically stamp the response with provenance metadata.
 */
async function generateAndStamp(prompt: string, options: GenerateOptions = {}) {
  const model = options.model ?? 'claude-sonnet-4-20250514';

  const response = await anthropic.messages.create({
    model,
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  });

  const content = response.content
    .filter(block => block.type === 'text')
    .map(block => (block as { type: 'text'; text: string }).text)
    .join('\n');

  const stamp = await ps.stamp({
    content,
    model,
    provider: 'anthropic',
    promptFingerprint: await ps.hashPrompt(prompt),
    generatedAt: new Date().toISOString(),
    author: options.author,
    temperature: options.temperature,
    customMetadata: {
      inputTokens: String(response.usage.input_tokens),
      outputTokens: String(response.usage.output_tokens),
      stopReason: response.stop_reason ?? 'unknown',
    },
  });

  return { content, stamp };
}

// Example
const { content, stamp } = await generateAndStamp(
  'Summarize the key benefits of renewable energy in 3 bullet points.',
  { model: 'claude-sonnet-4-20250514', author: 'Energy Blog' },
);

console.log('Generated content:\n', content);
console.log('\nStamp ID:', stamp.id);
console.log('Verify URL:', stamp.verifyUrl);
console.log('Badge HTML:', stamp.badges.html);
