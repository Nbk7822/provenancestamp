/**
 * OpenAI integration: wrap a GPT API call and auto-stamp the response.
 *
 * Run: OPENAI_API_KEY=... PROVENANCE_API_KEY=... tsx examples/openai-integration.ts
 */
import OpenAI from 'openai';
import { ProvenanceStamp } from '@provenancestamp/sdk';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const ps = new ProvenanceStamp({ apiKey: process.env.PROVENANCE_API_KEY });

interface GenerateOptions {
  model?: string;
  temperature?: number;
  author?: string;
}

/**
 * Call GPT and automatically stamp the response with provenance metadata.
 */
async function generateAndStamp(prompt: string, options: GenerateOptions = {}) {
  const model = options.model ?? 'gpt-4o';
  const temperature = options.temperature ?? 0.7;

  const response = await openai.chat.completions.create({
    model,
    temperature,
    messages: [{ role: 'user', content: prompt }],
  });

  const content = response.choices[0]?.message?.content ?? '';

  const stamp = await ps.stamp({
    content,
    model,
    provider: 'openai',
    promptFingerprint: await ps.hashPrompt(prompt),
    temperature,
    generatedAt: new Date().toISOString(),
    author: options.author,
    customMetadata: {
      finishReason: response.choices[0]?.finish_reason ?? 'unknown',
      promptTokens: String(response.usage?.prompt_tokens ?? 0),
      completionTokens: String(response.usage?.completion_tokens ?? 0),
    },
  });

  return { content, stamp };
}

// Example
const { content, stamp } = await generateAndStamp(
  'What are the top 3 emerging trends in AI in 2026?',
  { model: 'gpt-4o', temperature: 0.8, author: 'Tech Newsletter' },
);

console.log('Generated content:\n', content);
console.log('\nStamp ID:', stamp.id);
console.log('Verify URL:', stamp.verifyUrl);
console.log('Markdown badge:', stamp.badges.markdown);
