/**
 * Blog post workflow: read a markdown file, stamp it, inject the badge at the bottom.
 *
 * Run: PROVENANCE_API_KEY=... tsx examples/blog-post-stamping.ts [post.md]
 */
import { readFileSync, writeFileSync } from 'fs';
import { ProvenanceStamp } from '@provenancestamp/sdk';

const filePath = process.argv[2];
let content: string;
let writeBack = false;

if (filePath) {
  content = readFileSync(filePath, 'utf8');
  writeBack = true;
} else {
  // Demo content when no file is provided
  content = `# The Future of AI Content Verification

As AI-generated content becomes increasingly prevalent, questions around authenticity
and provenance are growing in importance. Traditional content verification systems
were designed for human-created work, leaving a significant gap for AI outputs.

ProvenanceStamp addresses this by providing a lightweight, open standard for
attaching cryptographic provenance metadata to any text content, regardless of
which AI model produced it.

## Why This Matters

When a reader encounters an article, blog post, or report, they deserve to know
whether it was written by a human, an AI, or a combination. More importantly,
they should be able to verify that the content hasn't been altered after publication.`;

  console.log('No file argument provided — using demo content.\n');
}

const ps = new ProvenanceStamp({ apiKey: process.env.PROVENANCE_API_KEY });

console.log(`Stamping${filePath ? ': ' + filePath : ''}…`);

const stamp = await ps.stamp({
  content,
  model: 'claude-sonnet-4-20250514',
  provider: 'anthropic',
  generatedAt: new Date().toISOString(),
  author: 'Tech Blog',
  confidence: 0.92,
});

// Inject the badge as a footer in the markdown
const updated = content.trimEnd() + `\n\n---\n\n${stamp.badges.markdown}\n`;

if (writeBack && filePath) {
  writeFileSync(filePath, updated);
  console.log(`✓ Badge injected into ${filePath}`);
} else {
  console.log('\n--- Updated markdown ---');
  console.log(updated);
}

console.log('\nStamp ID:  ', stamp.id);
console.log('Verify URL:', stamp.verifyUrl);
