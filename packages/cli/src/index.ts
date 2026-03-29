#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { createInterface } from 'readline';
import path from 'path';
import { program } from 'commander';
import chalk from 'chalk';
import { ProvenanceStamp } from '@provenancestamp/sdk';

const CONFIG_FILE = '.provenancestamp.json';

interface Config {
  apiKey: string;
  serviceUrl: string;
}

function loadConfig(): Config | null {
  if (!existsSync(CONFIG_FILE)) return null;
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as Config;
  } catch {
    return null;
  }
}

function getClient(): ProvenanceStamp {
  const config = loadConfig();
  const apiKey = process.env.PROVENANCE_API_KEY ?? config?.apiKey;
  const serviceUrl = process.env.PROVENANCE_SERVICE_URL ?? config?.serviceUrl;

  if (!apiKey) {
    console.error(chalk.red('No API key found. Run `provenancestamp init` or set PROVENANCE_API_KEY.'));
    process.exit(1);
  }
  return new ProvenanceStamp({ apiKey, serviceUrl });
}

program
  .name('provenancestamp')
  .description('Stamp and verify AI-generated content provenance')
  .version('0.1.0');

// ─── init ────────────────────────────────────────────────────────────────────
program
  .command('init')
  .description('Interactive setup — creates .provenancestamp.json config file')
  .action(async () => {
    console.log(chalk.bold('\nProvenanceStamp Setup\n'));

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ask = (q: string): Promise<string> => new Promise(r => rl.question(q, r));

    const apiKey = (await ask('API Key: ')).trim();
    const serviceUrlInput = (await ask('Service URL [https://provenancestamp.dev]: ')).trim();
    const serviceUrl = serviceUrlInput || 'https://provenancestamp.dev';
    rl.close();

    if (!apiKey) {
      console.error(chalk.red('API key is required.'));
      process.exit(1);
    }

    const config: Config = { apiKey, serviceUrl };
    writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + '\n');
    console.log(chalk.green(`\n✓ Config saved to ${path.resolve(CONFIG_FILE)}`));
    console.log(chalk.dim('  Add .provenancestamp.json to .gitignore to protect your API key.\n'));
  });

// ─── stamp ───────────────────────────────────────────────────────────────────
program
  .command('stamp')
  .description('Stamp a text file or stdin with AI provenance metadata')
  .argument('[file]', 'Text file to stamp')
  .option('--stdin', 'Read content from stdin')
  .option('--model <model>', 'AI model that generated the content', 'unknown')
  .option('--provider <provider>', 'AI provider (anthropic, openai, etc.)')
  .option('--author <author>', 'Author or organization name')
  .option('--confidence <score>', 'Confidence score between 0 and 1', parseFloat)
  .option('--generated-at <iso>', 'ISO 8601 generation timestamp (defaults to now)')
  .option('--output <format>', 'Output format: html | markdown | json', 'html')
  .action(async (file: string | undefined, opts: {
    stdin?: boolean; model: string; provider?: string; author?: string;
    confidence?: number; generatedAt?: string; output: string;
  }) => {
    let content: string;

    if (opts.stdin) {
      const chunks: Buffer[] = [];
      for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
      content = Buffer.concat(chunks).toString('utf8');
    } else if (file) {
      if (!existsSync(file)) {
        console.error(chalk.red(`File not found: ${file}`));
        process.exit(1);
      }
      content = readFileSync(file, 'utf8');
    } else {
      console.error(chalk.red('Provide a file path or use --stdin'));
      program.help();
      process.exit(1);
    }

    const client = getClient();
    process.stderr.write(chalk.dim('Stamping…\n'));

    const stamp = await client.stamp({
      content,
      model: opts.model,
      provider: opts.provider,
      author: opts.author,
      confidence: opts.confidence,
      generatedAt: opts.generatedAt ?? new Date().toISOString(),
    });

    process.stderr.write(chalk.green(`✓ Stamped: ${stamp.id}\n`));
    process.stderr.write(chalk.dim(`  Verify:  ${stamp.verifyUrl}\n\n`));

    switch (opts.output) {
      case 'markdown':
        process.stdout.write(stamp.badges.markdown + '\n');
        break;
      case 'json':
        process.stdout.write(
          JSON.stringify({ id: stamp.id, verifyUrl: stamp.verifyUrl, contentHash: stamp.contentHash }, null, 2) + '\n',
        );
        break;
      default:
        process.stdout.write(stamp.badges.html + '\n');
    }
  });

// ─── verify ──────────────────────────────────────────────────────────────────
program
  .command('verify')
  .description('Verify a stamp by ID, optionally checking a file for content integrity')
  .argument('<stamp-id>', 'Stamp ID to verify')
  .argument('[file]', 'File to check content hash against')
  .action(async (stampId: string, file: string | undefined) => {
    const client = getClient();
    process.stderr.write(chalk.dim('Verifying…\n'));

    const result = file
      ? await client.verifyContent(readFileSync(file, 'utf8'), stampId)
      : await client.verify(stampId);

    if (!result.valid) {
      console.error(chalk.red(`✗ ${result.error ?? 'Stamp not found'}`));
      process.exit(1);
    }

    const { stamp } = result;
    console.log(chalk.green('✓ Valid stamp\n'));

    if (stamp) {
      const row = (label: string, value: string) =>
        `  ${chalk.bold(label.padEnd(12))} ${value}`;
      console.log(row('Model:', stamp.model));
      if (stamp.provider)   console.log(row('Provider:', stamp.provider));
      if (stamp.author)     console.log(row('Author:', stamp.author));
      console.log(row('Generated:', stamp.generatedAt));
      console.log(row('Stamped:', stamp.stampedAt));
      if (stamp.confidence !== undefined)
        console.log(row('Confidence:', `${Math.round(stamp.confidence * 100)}%`));
    }

    if (result.contentMatch === false) {
      console.log('\n' + chalk.yellow('⚠ Content mismatch — the file has been modified since stamping.'));
    } else if (result.contentMatch === true) {
      console.log('\n' + chalk.green('✓ Content hash matches — file is unmodified.'));
    }
  });

program.parse();
