import type { StampInput, BadgeOutput, BadgeOptions, BadgeStyle, BadgeTheme } from './types.js';

const SHIELD_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`;

const THEMES: Record<BadgeTheme, { bg: string; border: string; text: string }> = {
  light: { bg: '#f0fdf4', border: '#86efac', text: '#166534' },
  dark:  { bg: '#052e16', border: '#166534', text: '#86efac' },
};

function formatModel(model: string): string {
  return model
    .replace(/^claude-/, 'Claude ')
    .replace(/^gpt-/, 'GPT-')
    .replace(/-\d{8}$/, '')
    .replace(/-20\d{6}$/, '');
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  } catch {
    return iso;
  }
}

export function generateHtmlBadge(
  stampId: string,
  verifyUrl: string,
  input: StampInput,
  options: BadgeOptions = {},
): string {
  const style: BadgeStyle = options.style ?? 'compact';
  const theme: BadgeTheme = options.theme ?? 'light';
  const t = THEMES[theme];

  const css = [
    'display:inline-flex',
    'align-items:center',
    'gap:4px',
    'padding:2px 8px',
    'border-radius:4px',
    `background:${t.bg}`,
    `border:1px solid ${t.border}`,
    'font-size:12px',
    'font-family:system-ui,-apple-system,sans-serif',
    `color:${t.text}`,
    'text-decoration:none',
    'line-height:1.5',
    'vertical-align:middle',
  ].join(';');

  const label =
    style === 'minimal' ? 'AI Verified' :
    style === 'compact' ? 'AI Generated' :
    `${formatModel(input.model)} · ${formatDate(input.generatedAt)}`;

  return `<a href="${verifyUrl}" target="_blank" rel="noopener noreferrer" style="${css}" title="Verify AI content provenance · Stamp ${stampId.slice(0, 8)}...">${SHIELD_SVG} ${label}</a>`;
}

export function generateMarkdownBadge(
  stampId: string,
  verifyUrl: string,
  input: StampInput,
): string {
  const shortId = stampId.slice(0, 8);
  const modelLabel = encodeURIComponent(formatModel(input.model));
  // Inline shield SVG as base64 for the badge image
  const svgB64 = 'PHN2ZyB3aWR0aD0iMTQiIGhlaWdodD0iMTQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJ3aGl0ZSIgc3Ryb2tlLXdpZHRoPSIyLjUiPjxwYXRoIGQ9Ik0xMiAyMnM4LTQgOC0xMFY1bC04LTMtOCAzdjdjMCA2IDggMTAgOCAxMHoiLz48cGF0aCBkPSJNOSAxMmwyIDIgNC00Ii8+PC9zdmc+';
  return `[![AI Verified](https://img.shields.io/badge/AI%20Verified-${modelLabel}-brightgreen?logo=data:image/svg+xml;base64,${svgB64}&style=flat-square)](${verifyUrl} "Verify AI provenance · ${shortId}...")`;
}

export function generateJsonLdBadge(
  stampId: string,
  verifyUrl: string,
  input: StampInput,
): string {
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    identifier: stampId,
    url: verifyUrl,
    generator: {
      '@type': 'SoftwareApplication',
      name: input.model,
      ...(input.provider && {
        publisher: { '@type': 'Organization', name: input.provider },
      }),
    },
    dateCreated: input.generatedAt,
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'aiVerified', value: 'true' },
      { '@type': 'PropertyValue', name: 'provenanceStampId', value: stampId },
      ...(input.confidence !== undefined
        ? [{ '@type': 'PropertyValue', name: 'confidence', value: String(input.confidence) }]
        : []),
    ],
  };
  if (input.author) {
    jsonLd.author = { '@type': 'Organization', name: input.author };
  }
  return `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n</script>`;
}

export function generateReactBadge(
  stampId: string,
  verifyUrl: string,
  input: StampInput,
): string {
  const modelDisplay = formatModel(input.model);
  const dateDisplay = formatDate(input.generatedAt);
  const shortId = stampId.slice(0, 8);
  return `// Paste this component into your React project (no dependencies required)
export function ProvenanceBadge({
  style = 'compact',
  theme = 'light',
}: {
  style?: 'minimal' | 'compact' | 'full';
  theme?: 'light' | 'dark';
}) {
  const themes = {
    light: { bg: '#f0fdf4', border: '#86efac', color: '#166534' },
    dark:  { bg: '#052e16', border: '#166534', color: '#86efac' },
  };
  const t = themes[theme];
  const labels = {
    minimal: 'AI Verified',
    compact: 'AI Generated',
    full: '${modelDisplay} · ${dateDisplay}',
  };
  return (
    <a
      href="${verifyUrl}"
      target="_blank"
      rel="noopener noreferrer"
      title="Verify AI content provenance · Stamp ${shortId}..."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        padding: '2px 8px', borderRadius: 4,
        background: t.bg, border: \`1px solid \${t.border}\`,
        fontSize: 12, fontFamily: 'system-ui, sans-serif',
        color: t.color, textDecoration: 'none', lineHeight: 1.5,
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
           stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        <path d="M9 12l2 2 4-4"/>
      </svg>
      {labels[style]}
    </a>
  );
}`;
}

export function generateBadges(
  stampId: string,
  input: StampInput,
  verifyUrl: string,
  options?: BadgeOptions,
): BadgeOutput {
  return {
    html:     generateHtmlBadge(stampId, verifyUrl, input, options),
    markdown: generateMarkdownBadge(stampId, verifyUrl, input),
    jsonLd:   generateJsonLdBadge(stampId, verifyUrl, input),
    react:    generateReactBadge(stampId, verifyUrl, input),
  };
}
