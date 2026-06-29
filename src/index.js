import fs from 'node:fs';
import path from 'node:path';

const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', '.next']);
const TRACKER_RE = /\b(google-analytics|gtag\(|G-[A-Z0-9]+|googletagmanager|GTM-[A-Z0-9]+|facebook\.net|fbq\(|hotjar|hj\(|segment\.com|analytics\.track|mixpanel|posthog|plausible|clarity\.ms|amplitude|heap\.io)\b/i;

function read(file) { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } }
function rel(root, file) { return path.relative(root, file).replaceAll(path.sep, '/'); }
function has(text, regex) { return regex.test(text); }
function uniq(xs) { return [...new Set(xs)].sort(); }

export function walkFiles(root, limit = 2500) {
  const out = [];
  const stack = [root];
  while (stack.length && out.length < limit) {
    const current = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORE_DIRS.has(entry.name)) stack.push(full);
      } else if (entry.isFile()) out.push(full);
    }
  }
  return out;
}

export function extractTrackerHints(text) {
  const hints = [];
  const patterns = [
    ['Google Analytics', /google-analytics|gtag\(|G-[A-Z0-9]+/i],
    ['Google Tag Manager', /googletagmanager|GTM-[A-Z0-9]+/i],
    ['Meta Pixel', /facebook\.net|fbq\(/i],
    ['Hotjar', /hotjar|hj\(/i],
    ['Segment', /segment\.com|analytics\.track/i],
    ['Mixpanel', /mixpanel/i],
    ['PostHog', /posthog/i],
    ['Plausible', /plausible/i],
    ['Microsoft Clarity', /clarity\.ms/i],
    ['Amplitude', /amplitude/i]
  ];
  for (const [name, regex] of patterns) if (regex.test(text)) hints.push(name);
  return uniq(hints);
}

export function auditCookieConsent(rootDir, options = {}) {
  const profile = options.profile || 'basic';
  const root = path.resolve(rootDir || '.');
  const errors = [];
  const warnings = [];
  const notes = [];
  if (!fs.existsSync(root)) return { ok: false, profile, grade: 'F', score: 0, trackers: [], errors: ['Target directory does not exist.'], warnings, notes };

  const files = walkFiles(root);
  const relevant = files.filter(f => /\.(html|htm|js|jsx|ts|tsx|vue|svelte|astro|md|json)$/i.test(f));
  const corpus = relevant.map(read).join('\n');
  const trackers = extractTrackerHints(corpus);

  const hasBanner = has(corpus, /\b(cookie banner|cookie consent|consent banner|privacy banner|cookies? notice|manage cookies|cookie preferences)\b/i);
  const hasAccept = has(corpus, /\b(accept all|allow all|accept cookies|agree|consent granted|grant consent)\b/i);
  const hasReject = has(corpus, /\b(reject all|deny all|decline|necessary only|essential only|reject cookies|consent denied)\b/i);
  const hasManage = has(corpus, /\b(manage preferences|cookie settings|privacy settings|customize|preferences)\b/i);
  const hasWithdraw = has(corpus, /\b(withdraw consent|change consent|revoke consent|reset consent|clear consent|manage cookies)\b/i);
  const hasPrivacyLink = has(corpus, /href=['"][^'"]*(privacy|cookie)[^'"]*['"]|\b(privacy policy|cookie policy)\b/i);
  const hasPersistence = has(corpus, /\b(localStorage|sessionStorage|document\.cookie|cookieStore|consentMode|consent_version|cookie_consent|cookiesAccepted)\b/i);
  const hasCategories = has(corpus, /\b(necessary|essential|analytics|marketing|preferences|functional|statistics)\b/i);
  const hasGating = has(corpus, /\b(if\s*\([^)]*consent|hasConsent|cookiesAccepted|analyticsConsent|marketingConsent|consent\.analytics|loadAnalytics|enableAnalytics|gtag\('consent'|default_consent|denied)\b/i);
  const hasDefaultDenied = has(corpus, /\b(default_consent|ad_storage['"]?\s*:\s*['"]denied|analytics_storage['"]?\s*:\s*['"]denied|consent['"]?,\s*['"]default|denied by default)\b/i);
  const hasNoPreload = !TRACKER_RE.test(corpus) || hasGating || hasDefaultDenied;
  const hasVersion = has(corpus, /\b(consent[_-]?version|policy[_-]?version|versioned consent|updated privacy|last updated)\b/i);
  const hasA11y = has(corpus, /\b(role=['"]dialog|aria-label|aria-modal|focus trap|keyboard|tabindex)\b/i);

  if (trackers.length && !hasBanner) errors.push(`Trackers detected but no cookie consent banner text found: ${trackers.join(', ')}`);
  if (trackers.length && !hasNoPreload) errors.push('Trackers appear to load without consent gating or default denied consent mode.');
  if (!hasAccept) warnings.push('Missing clear accept/allow action.');
  if (!hasReject) errors.push('Missing clear reject/decline/necessary-only action.');
  if (!hasManage) warnings.push('Missing manage preferences / cookie settings action.');
  if (!hasWithdraw) warnings.push('Missing withdrawal/change consent entry point.');
  if (!hasPrivacyLink) errors.push('Missing privacy policy or cookie policy link/text.');
  if (!hasPersistence) warnings.push('Missing consent persistence evidence.');
  if (!hasCategories) warnings.push('Missing cookie categories such as necessary, analytics, marketing, or preferences.');
  if (trackers.length && !hasGating && !hasDefaultDenied) warnings.push('Missing explicit analytics/marketing gating before tracker initialization.');
  if (/todo|tbd|fixme|placeholder|coming soon|\?\?\?/i.test(corpus)) warnings.push('Cookie/privacy UI contains placeholder text.');
  if (/\b(secret|token|api[_-]?key|password)\s*[:=]\s*['"]?[A-Za-z0-9_\-]{8,}/i.test(corpus)) errors.push('Secret-like value appears in frontend files.');

  if (profile === 'strict') {
    if (!hasDefaultDenied) warnings.push('Strict profile expects trackers to default to denied before consent.');
    if (!hasVersion) warnings.push('Strict profile expects consent/policy versioning so users can be re-prompted after policy changes.');
    if (!hasA11y) warnings.push('Strict profile expects accessibility hints such as dialog role, aria labels, focus handling, or keyboard support.');
    if (!/\b(do not sell|opt-out|region|gdpr|ccpa|eprivacy|legitimate interest)\b/i.test(corpus)) notes.push('No regional/privacy-law wording found; fine if handled elsewhere.');
  }

  const score = Math.max(0, Math.min(100, 100 - errors.length * 20 - warnings.length * 6));
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
  return { ok: errors.length === 0 && (!options.failOnWarning || warnings.length === 0), profile, grade, score, trackers, errors, warnings, notes };
}

export function formatReport(report, format = 'text') {
  if (format === 'json') return JSON.stringify(report, null, 2);
  if (format === 'markdown') return [
    '# Cookie Consent Doctor Report', '',
    `**Grade:** ${report.grade} (${report.score}/100)`,
    `**Trackers detected:** ${report.trackers.join(', ') || 'None'}`, '',
    '## Errors', ...(report.errors.length ? report.errors : ['None']).map(x => `- ${x}`), '',
    '## Warnings', ...(report.warnings.length ? report.warnings : ['None']).map(x => `- ${x}`), '',
    '## Notes', ...(report.notes.length ? report.notes : ['None']).map(x => `- ${x}`)
  ].join('\n');
  return [
    `Cookie Consent Doctor: ${report.errors.length ? 'needs work' : 'ok'}`,
    `Profile: ${report.profile}`,
    `Grade: ${report.grade}`,
    `Score: ${report.score}/100`,
    `Trackers detected: ${report.trackers.join(', ') || 'None'}`,
    `Errors: ${report.errors.length}`,
    ...report.errors.map(x => `  ✖ ${x}`),
    `Warnings: ${report.warnings.length}`,
    ...report.warnings.map(x => `  ⚠ ${x}`),
    ...report.notes.map(x => `  ℹ ${x}`)
  ].join('\n');
}
