/**
 * Basic usage: stamp AI-generated text and get badge snippets.
 *
 * Run: PROVENANCE_API_KEY=your_key tsx examples/basic-usage.ts
 */
import { ProvenanceStamp } from '@provenancestamp/sdk';

const ps = new ProvenanceStamp({
  apiKey: process.env.PROVENANCE_API_KEY,
  // serviceUrl: 'http://localhost:3000', // for local dev
});

const aiGeneratedText = `
The James Webb Space Telescope has fundamentally changed our understanding of the
early universe. Its infrared capabilities allow astronomers to peer back over 13 billion
years, revealing galaxies that formed just a few hundred million years after the Big Bang.
`.trim();

const stamp = await ps.stamp({
  content: aiGeneratedText,
  model: 'claude-sonnet-4-20250514',
  provider: 'anthropic',
  promptFingerprint: await ps.hashPrompt('Explain the James Webb Space Telescope discoveries'),
  generatedAt: new Date().toISOString(),
  confidence: 0.95,
  author: 'My Science Blog',
});

console.log('Stamp ID:   ', stamp.id);
console.log('Verify URL: ', stamp.verifyUrl);
console.log('\n--- HTML Badge ---');
console.log(stamp.badges.html);
console.log('\n--- Markdown Badge ---');
console.log(stamp.badges.markdown);
console.log('\n--- JSON-LD ---');
console.log(stamp.badges.jsonLd);

// Verify the stamp
const verified = await ps.verify(stamp.id);
console.log('\n--- Verification ---');
console.log('Valid:', verified.valid);
console.log('Model:', verified.stamp?.model);

// Check content integrity
const contentCheck = await ps.verifyContent(aiGeneratedText, stamp.id);
console.log('\n--- Content Integrity ---');
console.log('Original content matches:', contentCheck.contentMatch); // true

// Demonstrate tamper detection
const tamperedCheck = await ps.verifyContent(aiGeneratedText + ' (modified)', stamp.id);
console.log('Tampered content matches:', tamperedCheck.contentMatch); // false
