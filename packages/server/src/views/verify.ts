interface StampData {
  id: string;
  contentHash: string;
  metadataHash: string;
  signature: string;
  model: string;
  provider?: string;
  promptFingerprint?: string;
  temperature?: number;
  confidence?: number;
  generatedAt: string;
  stampedAt: string;
  author?: string;
  customMetadata?: Record<string, string>;
}

interface PageData {
  stampId: string;
  stamp: StampData | null;
  contentMatch?: boolean;
  notFound?: boolean;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  });
}

function formatModel(model: string): string {
  const prefixes: [string, string][] = [
    ['claude-opus-4', 'Claude Opus 4'], ['claude-sonnet-4', 'Claude Sonnet 4'],
    ['claude-haiku-4', 'Claude Haiku 4'], ['claude-opus-3', 'Claude Opus 3'],
    ['claude-sonnet-3', 'Claude Sonnet 3'], ['claude-haiku-3', 'Claude Haiku 3'],
    ['gpt-4o', 'GPT-4o'], ['gpt-4', 'GPT-4'], ['gpt-3.5', 'GPT-3.5 Turbo'],
    ['gemini-ultra', 'Gemini Ultra'], ['gemini-pro', 'Gemini Pro'],
    ['gemini-flash', 'Gemini Flash'],
  ];
  for (const [prefix, name] of prefixes) {
    if (model.toLowerCase().includes(prefix)) return name;
  }
  return model;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderVerifyPage(data: PageData): string {
  const { stampId, stamp, contentMatch, notFound } = data;
  const shortId = esc(stampId.slice(0, 8)) + '&hellip;';
  const isValid = !notFound && stamp !== null;
  const contentModified = contentMatch === false;

  const statusColor  = notFound ? '#ef4444' : contentModified ? '#d97706' : '#16a34a';
  const statusBg     = notFound ? '#fef2f2' : contentModified ? '#fffbeb' : '#f0fdf4';
  const statusBorder = notFound ? '#fecaca' : contentModified ? '#fde68a' : '#86efac';

  const statusIcon = notFound
    ? `<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>`
    : contentModified
    ? `<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>`
    : `<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9,12 11,14 15,10"/>`;

  const statusTitle = notFound ? 'Stamp Not Found' : contentModified ? 'Content Modified' : 'Verified AI Content';
  const statusDesc  = notFound
    ? `No provenance record found for stamp <code>${shortId}</code>.`
    : contentModified
    ? 'This content has been modified since stamping. The original content hash does not match.'
    : 'This content has verified AI provenance. The record below confirms its cryptographic origin.';

  const metaRows = stamp ? [
    ['Model',     formatModel(stamp.model)],
    ...(stamp.provider ? [['Provider', stamp.provider.charAt(0).toUpperCase() + stamp.provider.slice(1)]] : []),
    ['Generated', formatDate(stamp.generatedAt)],
    ['Stamped',   formatDate(stamp.stampedAt)],
    ...(stamp.author ? [['Author', esc(stamp.author)]] : []),
    ...(stamp.temperature !== undefined ? [['Temperature', String(stamp.temperature)]] : []),
  ] : [];

  const metaSection = metaRows
    .map(([k, v]) => `<tr><td class="mk">${k}</td><td class="mv">${v}</td></tr>`)
    .join('');

  const confSection = stamp?.confidence !== undefined ? (() => {
    const pct = Math.round(stamp.confidence! * 100);
    const barColor = pct >= 80 ? '#22c55e' : pct >= 60 ? '#f59e0b' : '#ef4444';
    return `<tr><td class="mk">Confidence</td><td class="mv"><div style="display:flex;align-items:center;gap:8px"><div style="height:6px;width:120px;background:#e5e7eb;border-radius:3px;overflow:hidden"><div style="height:100%;width:${pct}%;background:${barColor};border-radius:3px"></div></div><span style="font-weight:600">${pct}%</span></div></td></tr>`;
  })() : '';

  const hashSection = stamp ? `
    <div class="section">
      <h2 class="sh">Cryptographic Proof</h2>
      <div class="hrow"><span class="hl">Content hash</span><code class="hv" title="${esc(stamp.contentHash)}">${stamp.contentHash.slice(0, 16)}&hellip;${stamp.contentHash.slice(-8)}</code><button class="cb" onclick="navigator.clipboard.writeText('${esc(stamp.contentHash)}').then(()=>{this.textContent='Copied!';setTimeout(()=>{this.textContent='Copy'},1500)})">Copy</button></div>
      ${stamp.promptFingerprint ? `<div class="hrow"><span class="hl">Prompt fingerprint</span><code class="hv" title="${esc(stamp.promptFingerprint)}">${stamp.promptFingerprint.slice(0, 16)}&hellip;</code><button class="cb" onclick="navigator.clipboard.writeText('${esc(stamp.promptFingerprint)}').then(()=>{this.textContent='Copied!';setTimeout(()=>{this.textContent='Copy'},1500)})">Copy</button></div>` : ''}
    </div>` : '';

  const customSection = stamp?.customMetadata && Object.keys(stamp.customMetadata).length > 0
    ? `<div class="section"><h2 class="sh">Custom Metadata</h2><table class="mt">${Object.entries(stamp.customMetadata).map(([k, v]) => `<tr><td class="mk">${esc(k)}</td><td class="mv">${esc(v)}</td></tr>`).join('')}</table></div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${statusTitle} · ProvenanceStamp</title>
<meta name="description" content="ProvenanceStamp verification · Stamp ${shortId}">
<meta name="robots" content="noindex,nofollow">
<style>
*,*::before,*::after{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f9fafb;color:#111;min-height:100vh;display:flex;flex-direction:column;-webkit-font-smoothing:antialiased}
a{color:inherit}
header{background:#fff;border-bottom:1px solid #e5e7eb;padding:12px 24px;display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:10}
.logo{font-size:15px;font-weight:700;color:#111;text-decoration:none;display:flex;align-items:center;gap:8px}
.logo-icon{width:28px;height:28px;background:#166534;border-radius:7px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
main{flex:1;max-width:660px;margin:36px auto;padding:0 16px;width:100%}
.sc{border-radius:14px;padding:20px 24px;border:1px solid ${statusBorder};background:${statusBg};display:flex;align-items:flex-start;gap:16px;margin-bottom:20px}
.si{flex-shrink:0;width:44px;height:44px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.12)}
.st{font-size:19px;font-weight:700;margin:0 0 4px;color:${statusColor}}
.sd{margin:0;font-size:13.5px;color:#555;line-height:1.55}
.sid{display:inline-block;font-size:11px;font-family:monospace;background:rgba(0,0,0,.06);border-radius:4px;padding:2px 6px;margin-top:7px;color:#374151}
.section{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:18px 20px;margin-bottom:14px}
.sh{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:#6b7280;margin:0 0 12px}
.mt{border-collapse:collapse;width:100%}
.mk{font-size:13px;color:#6b7280;padding:5px 0;width:130px;vertical-align:top}
.mv{font-size:13px;color:#111;padding:5px 0;font-weight:500}
.hrow{display:flex;align-items:center;gap:8px;padding:5px 0;flex-wrap:wrap}
.hl{font-size:12px;color:#6b7280;width:130px;flex-shrink:0}
.hv{font-size:11px;font-family:monospace;color:#374151;background:#f3f4f6;padding:3px 7px;border-radius:4px;border:1px solid #e5e7eb;word-break:break-all}
.cb{font-size:11px;padding:2px 9px;border:1px solid #d1d5db;border-radius:5px;background:#fff;color:#374151;cursor:pointer;white-space:nowrap;transition:background .15s}
.cb:hover{background:#f3f4f6}
details{border:1px solid #e5e7eb;border-radius:12px;background:#fff;margin-bottom:14px}
summary{padding:14px 18px;cursor:pointer;font-size:14px;font-weight:600;user-select:none;list-style:none;display:flex;align-items:center;gap:8px;color:#374151}
summary::-webkit-details-marker{display:none}
summary::before{content:'▶';font-size:9px;color:#9ca3af;transition:transform .2s;display:inline-block}
details[open] summary::before{transform:rotate(90deg)}
.ec{padding:0 18px 16px;font-size:13.5px;color:#555;line-height:1.7}
.ec p{margin:0 0 9px}
.cta{background:linear-gradient(135deg,#f0fdf4,#dcfce7);border:1px solid #86efac;border-radius:12px;padding:18px 22px;text-align:center;margin-bottom:20px}
.cta-t{font-size:14.5px;font-weight:600;color:#166534;margin:0 0 4px}
.cta-d{font-size:13px;color:#4b7c5e;margin:0 0 12px}
.cta-a{display:inline-block;background:#166534;color:#fff;text-decoration:none;padding:7px 20px;border-radius:7px;font-size:13px;font-weight:600;transition:opacity .15s}
.cta-a:hover{opacity:.9}
footer{text-align:center;padding:18px;font-size:12px;color:#9ca3af;border-top:1px solid #e5e7eb;background:#fff;margin-top:auto}
footer a{color:#6b7280;text-decoration:none}
code{font-family:ui-monospace,SFMono-Regular,monospace}
@media(max-width:480px){main{padding:0 10px;margin:20px auto}.sc{flex-direction:column;align-items:center;text-align:center}.mk{width:90px}}
</style>
</head>
<body>
<header>
  <a href="/" class="logo">
    <div class="logo-icon">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        <path d="M9 12l2 2 4-4"/>
      </svg>
    </div>
    ProvenanceStamp
  </a>
</header>
<main>
  <div class="sc">
    <div class="si">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${statusColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        ${statusIcon}
      </svg>
    </div>
    <div>
      <h1 class="st">${statusTitle}</h1>
      <p class="sd">${statusDesc}</p>
      <span class="sid">Stamp ${shortId}</span>
    </div>
  </div>

  ${isValid ? `
  <div class="section">
    <h2 class="sh">Provenance Record</h2>
    <table class="mt">${metaSection}${confSection}</table>
  </div>
  ${hashSection}
  ${customSection}
  ` : ''}

  <details>
    <summary>What is ProvenanceStamp?</summary>
    <div class="ec">
      <p>ProvenanceStamp is an open-source system for attaching verifiable provenance metadata to AI-generated text.</p>
      <p>When AI content is generated, a developer "stamps" it: the system computes a SHA-256 hash of the content and metadata, signs them with the developer's API key, and stores the record here.</p>
      <p>Anyone with a badge link can visit this page to verify the model used, the generation timestamp, and whether the content has been modified — without ever exposing the original prompt.</p>
      <p>C2PA covers images, video, and audio. ProvenanceStamp brings the same idea to text.</p>
    </div>
  </details>

  <div class="cta">
    <p class="cta-t">Add provenance badges to your AI content</p>
    <p class="cta-d">One install. Five lines of code. Works with any AI provider.</p>
    <a href="https://github.com/provenancestamp/provenancestamp" class="cta-a" target="_blank" rel="noopener">Get Started &rarr;</a>
  </div>
</main>
<footer>
  <a href="/">ProvenanceStamp</a> &middot; Open-source AI content provenance
</footer>
</body>
</html>`;
}
