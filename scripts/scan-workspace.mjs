#!/usr/bin/env node
// growth-compass — scan-workspace.mjs
// Sıfır bağımlılıklı, deterministik kod tabanı tarayıcısı. LLM çağırmaz, sır değeri okumaz.
// Çıktı: <out>/code-map.json (+ evidence-index.json). Hüküm vermez; yalnızca KANIT ADAYI toplar.
//
// Kullanım:
//   node scripts/scan-workspace.mjs --root <panel/proje yolu> [--landing <ayrı vitrin yolu>] [--url <canlı site>] [--out <klasör>]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ensureSafeDir, safeWrite } from './lib/safe-fs.mjs';
import { readOverrides } from './lib/overrides.mjs';
import { scanLiveSite } from './lib/live-site.mjs';
import { recommendTools } from './lib/stack-tools.mjs';
import { fileURLToPath } from 'node:url';
const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const VERSION = '0.2.0';

// ---------- argümanlar ----------
const args = parseArgs(process.argv.slice(2));
const ROOT = path.resolve(args.root || process.cwd());
const LANDING = args.landing ? path.resolve(args.landing) : null;
const OUT = path.resolve(args.out || path.join(ROOT, '.growth-context'));
const QUIET = Boolean(args.quiet);

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    o[k] = v;
  }
  return o;
}

// ---------- dosya gezintisi ----------
const IGNORE_DIRS = new Set([
  'node_modules', 'vendor', '.git', 'storage', 'dist', 'build', '.next', '.nuxt', '.output', 'coverage',
  '.turbo', '.cache', '.vite', 'out', 'target', '__pycache__', '.venv', 'venv', '.idea', '.vscode',
  '.growth-context', 'bootstrap/cache', '.serena', '.deptrac.cache', 'public/build', 'test-runs',
]);
const TEXT_EXT = new Set([
  '.php', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte', '.astro', '.json', '.md', '.mdx',
  '.py', '.go', '.rb', '.prisma', '.sql', '.yaml', '.yml', '.toml', '.html', '.blade.php', '.dart', '.swift', '.kt',
]);
const MAX_BYTES = 512 * 1024;

function walk(base) {
  const files = [];
  const stack = [''];
  while (stack.length) {
    const rel = stack.pop();
    let entries;
    try { entries = fs.readdirSync(path.join(base, rel), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (IGNORE_DIRS.has(e.name) || IGNORE_DIRS.has(r)) continue;
        stack.push(r);
      } else if (e.isFile()) {
        files.push(r);
      }
    }
  }
  return files.sort();
}

const cache = new Map();
function read(base, rel) {
  const key = `${base}::${rel}`;
  if (cache.has(key)) return cache.get(key);
  let txt = null;
  try {
    const p = path.join(base, rel);
    const st = fs.statSync(p);
    if (st.size <= MAX_BYTES) txt = fs.readFileSync(p, 'utf8');
  } catch { /* yok say */ }
  cache.set(key, txt);
  return txt;
}
const isText = (f) => TEXT_EXT.has(path.extname(f)) || f.endsWith('.blade.php');
const exists = (base, rel) => fs.existsSync(path.join(base, rel));
const readJson = (base, rel) => { try { return JSON.parse(read(base, rel) ?? 'null'); } catch { return null; } };
const lineOf = (txt, idx) => txt.slice(0, idx).split('\n').length;

// ---------- 1. Stack DNA ----------
function detectStack(base, files) {
  const s = { languages: [], frameworks: [], frontend: [], database: [], payments: [], analytics: [], infra: [], i18n: [], testing: [], other: [] };
  const add = (k, v) => { if (!s[k].includes(v)) s[k].push(v); };

  const pkgFiles = files.filter((f) => f.endsWith('package.json') && !f.includes('/fixtures/'));
  const deps = {};
  for (const f of pkgFiles) {
    const j = readJson(base, f);
    if (!j) continue;
    Object.assign(deps, j.dependencies, j.devDependencies);
  }
  if (pkgFiles.length) add('languages', 'javascript/typescript');
  const depMap = {
    next: ['frameworks', 'Next.js'], nuxt: ['frameworks', 'Nuxt'], '@sveltejs/kit': ['frameworks', 'SvelteKit'], astro: ['frameworks', 'Astro'],
    express: ['frameworks', 'Express'], fastify: ['frameworks', 'Fastify'], '@nestjs/core': ['frameworks', 'NestJS'], hono: ['frameworks', 'Hono'],
    remix: ['frameworks', 'Remix'], '@remix-run/react': ['frameworks', 'Remix'], electron: ['frameworks', 'Electron'],
    expo: ['frameworks', 'Expo (mobile)'], 'react-native': ['frameworks', 'React Native (mobile)'],
    react: ['frontend', 'React'], vue: ['frontend', 'Vue'], svelte: ['frontend', 'Svelte'], '@inertiajs/react': ['frontend', 'Inertia'], '@inertiajs/vue3': ['frontend', 'Inertia'],
    tailwindcss: ['frontend', 'Tailwind'], '@tailwindcss/vite': ['frontend', 'Tailwind'],
    prisma: ['database', 'Prisma'], '@prisma/client': ['database', 'Prisma'], 'drizzle-orm': ['database', 'Drizzle'], mongoose: ['database', 'MongoDB'], '@supabase/supabase-js': ['database', 'Supabase'],
    stripe: ['payments', 'Stripe'], '@stripe/stripe-js': ['payments', 'Stripe'], '@lemonsqueezy/lemonsqueezy.js': ['payments', 'LemonSqueezy'], '@paddle/paddle-js': ['payments', 'Paddle'],
    'posthog-js': ['analytics', 'PostHog'], 'posthog-node': ['analytics', 'PostHog'], mixpanel: ['analytics', 'Mixpanel'], 'mixpanel-browser': ['analytics', 'Mixpanel'], '@vercel/analytics': ['analytics', 'Vercel Analytics'], 'react-ga4': ['analytics', 'GA4'], '@sentry/react': ['analytics', 'Sentry'], '@sentry/node': ['analytics', 'Sentry'],
    i18next: ['i18n', 'i18next'], 'react-i18next': ['i18n', 'i18next'], 'next-intl': ['i18n', 'next-intl'], 'vue-i18n': ['i18n', 'vue-i18n'],
    vitest: ['testing', 'Vitest'], jest: ['testing', 'Jest'], '@playwright/test': ['testing', 'Playwright'], cypress: ['testing', 'Cypress'],
  };
  for (const [d, [k, v]] of Object.entries(depMap)) if (deps[d]) add(k, v);

  const composer = readJson(base, 'composer.json');
  if (composer) {
    add('languages', 'php');
    const c = { ...composer.require, ...composer['require-dev'] };
    const cMap = {
      'laravel/framework': ['frameworks', 'Laravel'], 'symfony/framework-bundle': ['frameworks', 'Symfony'], 'filament/filament': ['frameworks', 'Filament'],
      'inertiajs/inertia-laravel': ['frontend', 'Inertia'], 'livewire/livewire': ['frontend', 'Livewire'], 'nwidart/laravel-modules': ['other', 'laravel-modules'],
      'laravel/cashier': ['payments', 'Stripe (Cashier)'], 'stripe/stripe-php': ['payments', 'Stripe'], 'laravel/cashier-paddle': ['payments', 'Paddle'],
      'pestphp/pest': ['testing', 'Pest'], 'phpunit/phpunit': ['testing', 'PHPUnit'], 'spatie/laravel-data': ['other', 'spatie/laravel-data'],
      'laravel/reverb': ['infra', 'Reverb (websocket)'], 'laravel/horizon': ['infra', 'Horizon'],
    };
    for (const [d, [k, v]] of Object.entries(cMap)) if (c[d]) add(k, v);
    for (const d of Object.keys(c)) if (/iyzico|iyzipay/i.test(d)) add('payments', 'iyzico');
  }
  for (const f of files.filter((x) => /(^|\/)(requirements[^/]*\.txt|pyproject\.toml)$/.test(x))) {
    add('languages', 'python');
    const t = (read(base, f) || '').toLowerCase();
    for (const [n, v] of [['django', 'Django'], ['fastapi', 'FastAPI'], ['flask', 'Flask'], ['stripe', 'Stripe']]) if (t.includes(n)) add(n === 'stripe' ? 'payments' : 'frameworks', v);
  }
  if (files.includes('go.mod')) add('languages', 'go');
  if (files.includes('Gemfile')) { add('languages', 'ruby'); if (/rails/.test(read(base, 'Gemfile') || '')) add('frameworks', 'Rails'); }
  if (files.includes('pubspec.yaml')) { add('languages', 'dart'); add('frameworks', 'Flutter (mobile)'); }
  if (files.some((f) => f.startsWith('ios/') || f.startsWith('android/'))) add('frameworks', 'Native mobile folders');

  // altyapı
  for (const [f, v] of [['Dockerfile', 'Docker'], ['compose.yaml', 'Docker Compose'], ['docker-compose.yml', 'Docker Compose'], ['compose.prod.yaml', 'Compose (prod)'], ['vercel.json', 'Vercel'], ['netlify.toml', 'Netlify'], ['fly.toml', 'Fly.io'], ['render.yaml', 'Render'], ['wrangler.toml', 'Cloudflare Workers']]) if (files.includes(f)) add('infra', v);
  if (files.some((f) => f.startsWith('.github/workflows/'))) add('infra', 'GitHub Actions');

  // env anahtar İSİMLERİ (yalnız örnek dosyadan; değer okunmaz)
  const envExample = ['.env.example', '.env.sample', '.env.dist'].find((f) => files.includes(f));
  const envKeys = envExample ? (read(base, envExample) || '').split('\n').map((l) => l.match(/^\s*([A-Z][A-Z0-9_]*)\s*=/)?.[1]).filter(Boolean) : [];
  const envHints = [];
  for (const k of envKeys) {
    if (/STRIPE/.test(k)) add('payments', 'Stripe');
    if (/IYZICO|IYZIPAY/.test(k)) add('payments', 'iyzico');
    if (/POSTHOG/.test(k)) add('analytics', 'PostHog');
    if (/(^|_)GA4?_|GTAG|GOOGLE_ANALYTICS/.test(k)) add('analytics', 'GA4');
    if (/META_PIXEL|FB_PIXEL|FACEBOOK_PIXEL/.test(k)) add('analytics', 'Meta Pixel');
    if (/SENTRY/.test(k)) add('analytics', 'Sentry');
    if (/^DB_CONNECTION$/.test(k)) envHints.push(k);
  }
  const dbConn = (read(base, envExample || '') || '').match(/^DB_CONNECTION=(\w+)/m)?.[1];
  if (dbConn) add('database', dbConn);
  return { ...s, env_example: envExample || null, env_key_count: envKeys.length };
}

// ---------- 2. Rotalar ----------
function detectRoutes(base, files) {
  const routes = [];
  const lara = files.filter((f) => /(^|\/)routes\/[^/]+\.php$/.test(f));
  const re = /Route::(get|post|put|patch|delete|any|match|resource|apiResource|inertia|view|redirect)\(\s*(?:\[[^\]]*\],\s*)?['"]([^'"]*)['"]/g;
  for (const f of lara) {
    const t = read(base, f); if (!t) continue;
    let m; while ((m = re.exec(t))) routes.push({ method: m[1], path: m[2] || '/', file: `${f}:${lineOf(t, m.index)}`, kind: /api\.php$/.test(f) ? 'api' : 'web' });
  }
  // Next.js app/pages
  for (const f of files) {
    let m;
    if ((m = f.match(/(?:^|\/)app\/(.*)\/?page\.(tsx|jsx|ts|js|mdx)$/))) routes.push({ method: 'page', path: '/' + m[1].replace(/\/$/, '').replace(/\([^)]*\)\/?/g, ''), file: f, kind: 'web' });
    else if ((m = f.match(/(?:^|\/)app\/(.*)\/route\.(ts|js)$/))) routes.push({ method: 'handler', path: '/' + m[1], file: f, kind: 'api' });
    else if ((m = f.match(/(?:^|\/)pages\/(api\/.*)\.(ts|js)$/))) routes.push({ method: 'handler', path: '/' + m[1], file: f, kind: 'api' });
  }
  // Express/Fastify/Hono
  const ex = /\b(?:app|router|server)\.(get|post|put|patch|delete)\(\s*['"`](\/[^'"`]*)['"`]/g;
  for (const f of files.filter((x) => /\.(js|ts|mjs)$/.test(x) && !/test|spec/.test(x))) {
    const t = read(base, f); if (!t || !/\.(get|post)\(/.test(t)) continue;
    let m; while ((m = ex.exec(t))) routes.push({ method: m[1], path: m[2], file: `${f}:${lineOf(t, m.index)}`, kind: 'web' });
  }
  return routes;
}

// ---------- 3. Veri şeması ----------
function detectSchema(base, files) {
  const tables = new Map();
  const touch = (name, file, op) => {
    if (!tables.has(name)) tables.set(name, { name, created_in: null, altered_in: [] });
    const t = tables.get(name);
    if (op === 'create' && !t.created_in) t.created_in = file; else t.altered_in.push(file);
  };
  for (const f of files.filter((x) => /migrations\/.*\.php$/.test(x))) {
    const t = read(base, f); if (!t) continue;
    for (const m of t.matchAll(/Schema::create\(\s*['"]([^'"]+)['"]/g)) touch(m[1], f, 'create');
    for (const m of t.matchAll(/Schema::table\(\s*['"]([^'"]+)['"]/g)) touch(m[1], f, 'alter');
  }
  for (const f of files.filter((x) => x.endsWith('.prisma'))) {
    const t = read(base, f) || '';
    for (const m of t.matchAll(/^model\s+(\w+)\s*\{/gm)) touch(m[1], `${f}:${lineOf(t, m.index)}`, 'create');
  }
  for (const f of files.filter((x) => /\.(ts|js)$/.test(x))) {
    const t = read(base, f); if (!t || !/(pgTable|sqliteTable|mysqlTable)\(/.test(t)) continue;
    for (const m of t.matchAll(/(?:pg|sqlite|mysql)Table\(\s*['"]([^'"]+)['"]/g)) touch(m[1], `${f}:${lineOf(t, m.index)}`, 'create');
  }
  for (const f of files.filter((x) => x.endsWith('.sql'))) {
    const t = read(base, f) || '';
    for (const m of t.matchAll(/CREATE TABLE(?: IF NOT EXISTS)?\s+["`]?(\w+)["`]?/gi)) touch(m[1], f, 'create');
  }
  for (const f of files.filter((x) => /models\.py$/.test(x))) {
    const t = read(base, f) || '';
    for (const m of t.matchAll(/^class\s+(\w+)\(.*models\.Model\)/gm)) touch(m[1], `${f}:${lineOf(t, m.index)}`, 'create');
  }
  return [...tables.values()].map((t) => ({ ...t, altered_count: t.altered_in.length, altered_in: t.altered_in.slice(-3) }));
}

// ---------- 4. Yüzeyler (vitrin / panel / auth / admin / api) ----------
function classifySurface(f) {
  const p = f.toLowerCase();
  if (/(^|\/)(admin|operator)(\/|\.)/.test(p)) return 'admin';
  if (/(^|\/)(auth|login|register|signup|sign-up|password)(\/|\.)/.test(p)) return 'auth';
  if (/(^|\/)pages\/app\/|(^|\/)(dashboard|panel|settings|account|\(app\)|\(dashboard\))(\/|\.)/.test(p)) return 'panel';
  if (/(^|\/)(marketing|landing|\(marketing\)|\(site\)|public|blog|legal|pricing|welcome|home|features?|ozellikler)(\/|\.)/.test(p)) return 'marketing';
  return 'other';
}
function detectSurfaces(base, files) {
  const pageFiles = files.filter((f) =>
    /(^|\/)(pages|views|screens|app)\/.*\.(tsx|jsx|vue|svelte|astro|blade\.php)$/.test(f) && !/\.(test|spec|stories)\./.test(f) && !/components\//.test(f));
  const out = { marketing: [], panel: [], auth: [], admin: [], other: [] };
  for (const f of pageFiles) out[classifySurface(f)].push(f);
  // Kökteki sayfalar (Welcome/Pricing/Landing...) genelde vitrindir
  for (const f of [...out.other]) if (/(^|\/)pages\/(Welcome|Landing|Pricing|Contact|Help|HelpTopic|Status|Home|Index|About|Features?)\.(tsx|jsx|vue)$/i.test(f)) { out.other.splice(out.other.indexOf(f), 1); out.marketing.push(f); }
  return out;
}

// ---------- 5. i18n ----------
function flatten(o, pre = '', acc = {}) {
  if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) flatten(v, pre ? `${pre}.${k}` : k, acc);
  else acc[pre] = o;
  return acc;
}
function detectI18n(base, files) {
  const byLang = {};
  for (const f of files) {
    const m = f.match(/(?:^|\/)(?:locales|lang|i18n|messages)\/([a-z]{2}(?:[-_][A-Za-z]{2})?)\/([^/]+)\.json$/) || f.match(/(?:^|\/)(?:locales|lang|messages)\/([a-z]{2}(?:[-_][A-Za-z]{2})?)\.json$/);
    if (!m) continue;
    const lang = m[1]; const ns = m[2] || '_';
    const j = readJson(base, f); if (!j) continue;
    (byLang[lang] ??= {})[ns] = { file: f, keys: flatten(j) };
  }
  const langs = Object.keys(byLang);
  const parity = [];
  if (langs.length > 1) {
    const [a, ...rest] = langs;
    for (const b of rest) for (const ns of new Set([...Object.keys(byLang[a]), ...Object.keys(byLang[b])])) {
      const norm = (k) => k.replace(/_(zero|one|two|few|many|other)$/, '');
      const ka = [...new Set(Object.keys(byLang[a][ns]?.keys || {}).map(norm))]; const kb = [...new Set(Object.keys(byLang[b][ns]?.keys || {}).map(norm))];
      const onlyA = ka.filter((k) => !kb.includes(k)); const onlyB = kb.filter((k) => !ka.includes(k));
      if (onlyA.length || onlyB.length) parity.push({ namespace: ns, [`only_${a}`]: onlyA.slice(0, 20), [`only_${b}`]: onlyB.slice(0, 20), counts: [onlyA.length, onlyB.length] });
    }
  }
  return { languages: langs, namespaces: Object.fromEntries(langs.map((l) => [l, Object.fromEntries(Object.entries(byLang[l]).map(([ns, v]) => [ns, { file: v.file, key_count: Object.keys(v.keys).length }]))])), parity_issues: parity, _raw: byLang };
}

// ---------- 6. Vitrin iddia adayları + statik sayı/fiyat ----------
const CLAIM_PATTERNS = [
  ['number_or_percent', /(\d[\d.,]*\s?%|%\s?\d+|\b\d+[\d.,]*\s?(?:\+|k\b|bin\b|milyon\b))/i],
  ['money', /([₺$€£]\s?\d|\d[\d.,]*\s?(?:TL|USD|EUR|₺|\$|€)\b)/],
  ['duration', /\b\d+[\d.,]*\s?(?:saniye|sn|dakika|dk|saat|gün|seconds?|secs?|minutes?|mins?|hours?|days?|ms)\b/i],
  ['absolute', /\b(sınırsız|limitsiz|unlimited|garanti|guarantee[sd]?|kesintisiz|%\s?100|100\s?%|24\/7|7\/24|uptime|sla|anında|instant(?:ly)?|en hızlı|fastest|güvenli|secure|kvkk|gdpr|hipaa|soc ?2|iso ?27001)\b/i],
  ['social_proof', /\b(müşteri|customers?|kullanıcı|users?|ajans|agencies|şirket|companies|teams?)\b.*\b\d/i],
  ['competitor', /\b(vercel|netlify|heroku|cpanel|natro|turhost|godaddy|wix|webflow|squarespace|shopify|wordpress\.com|hostinger)\b/i],
];
function detectMarketingCopy(base, i18n, surfaces) {
  const candidates = [];
  const nsIsMarketing = (ns) => /^(marketing|landing|home|welcome|pricing|public|site|website|features?|seo|blog)$/i.test(ns);
  for (const [lang, nss] of Object.entries(i18n._raw)) {
    for (const [ns, v] of Object.entries(nss)) {
      if (!nsIsMarketing(ns)) continue;
      for (const [key, val] of Object.entries(v.keys)) {
        if (typeof val !== 'string') continue;
        const tags = CLAIM_PATTERNS.filter(([, re]) => re.test(val)).map(([t]) => t);
        if (tags.length) candidates.push({ source: 'i18n', lang, file: v.file, key, text: val.slice(0, 240), tags });
      }
    }
  }
  // i18n dışında, vitrin sayfalarına gömülü (hardcoded) metin
  const hard = [];
  for (const f of surfaces.marketing) {
    const t = read(base, f); if (!t) continue;
    for (const m of t.matchAll(/>\s*([^<>{}\n]{12,200}?)\s*</g)) {
      const s = m[1].trim(); if (!/[a-zA-ZçğıöşüÇĞİÖŞÜ]{3}/.test(s)) continue;
      const tags = CLAIM_PATTERNS.filter(([, re]) => re.test(s)).map(([tg]) => tg);
      hard.push({ file: `${f}:${lineOf(t, m.index)}`, text: s.slice(0, 200), tags });
    }
    for (const m of t.matchAll(/([₺$€]\s?\d[\d.,]*|\d[\d.,]*\s?(?:TL|USD|₺))/g)) candidates.push({ source: 'hardcoded', file: `${f}:${lineOf(t, m.index)}`, text: m[1], tags: ['money', 'static_price_candidate'] });
  }
  return { claim_candidates: candidates, hardcoded_text_in_marketing_pages: hard.slice(0, 300), hardcoded_text_count: hard.length };
}

// ---------- 7. Yetenek bayrakları / kapılar ----------
function detectFlags(base, files) {
  const flags = [];
  const re = /['"]([\w.-]+)['"]\s*=>\s*\(?\s*(?:\(bool\)\s*)?env\(\s*['"]([A-Z0-9_]+)['"]\s*(?:,\s*([^)]+))?\)/g;
  for (const f of files.filter((x) => /(^|\/)config\/.*\.php$/.test(x))) {
    const t = read(base, f); if (!t) continue;
    let m; while ((m = re.exec(t))) {
      const name = m[1]; const env = m[2]; const def = (m[3] || '').trim();
      if (/ENABLE|ENABLED|FEATURE|FLAG|VERIFIED|LIVE|CLAIM|ACCEPT|OPEN|DISABLE/.test(env) || /^(true|false)$/i.test(def))
        flags.push({ key: name, env, default: def || null, file: `${f}:${lineOf(t, m.index)}` });
    }
  }
  for (const f of files.filter((x) => /\.(ts|tsx|js)$/.test(x) && !/test|spec/.test(x))) {
    const t = read(base, f); if (!t) continue;
    for (const m of t.matchAll(/process\.env\.((?:NEXT_PUBLIC_|VITE_)?(?:FEATURE|ENABLE|FLAG)_[A-Z0-9_]+)/g)) flags.push({ key: m[1], env: m[1], default: null, file: `${f}:${lineOf(t, m.index)}` });
    for (const m of t.matchAll(/(?:useFeatureFlag|isFeatureEnabled|useFeatureLive|posthog\.isFeatureEnabled|useFlag)\(\s*['"]([^'"]+)['"]/g)) flags.push({ key: m[1], env: null, default: null, file: `${f}:${lineOf(t, m.index)}`, consumer: true });
  }
  return flags;
}

// ---------- 8. Fiyat / plan / limit sinyalleri ----------
function detectPricing(base, files, schema) {
  const planTables = schema.filter((t) => /^(plans?|prices?|products?|subscriptions?|packages?|tiers?)$/i.test(t.name)).map((t) => t.name);
  const limitSignals = [];
  for (const f of files.filter((x) => /\.(php|ts|tsx|js|py)$/.test(x) && !/test|spec|migrations|locales/.test(x))) {
    const t = read(base, f); if (!t) continue;
    for (const m of t.matchAll(/\b(\w*(?:limit|quota|max_\w+|allowance|seats?)\w*)\b\s*(?:=>|=|:)/gi)) {
      if (limitSignals.length < 400) limitSignals.push({ name: m[1], file: `${f}:${lineOf(t, m.index)}` });
    }
  }
  const byName = {};
  for (const s of limitSignals) (byName[s.name] ??= []).push(s.file);
  const configPlans = files.filter((f) => /config\/.*(plan|pricing|billing|subscription)\w*\.(php|ts|js|json)$/i.test(f));
  // Plan tablosu sütunları (migration'lardan) ve her limit sütununun kodda kaç yerde geçtiği.
  // Hiç geçmeyen limit sütunu = "vitrinde/katalogda var ama zorlanmıyor olabilir" sinyali (hüküm değil).
  const planColumns = [];
  const planTableObjs = schema.filter((t) => planTables.includes(t.name));
  for (const t of planTableObjs) {
    const migFiles = files.filter((f) => /migrations\/.*\.php$/.test(f) && new RegExp(`Schema::(create|table)\\(\\s*['"]${t.name}['"]`).test(read(base, f) || ''));
    for (const f of migFiles) {
      const full = read(base, f) || '';
      // Yalnız bu tablonun Schema bloğu: eşleşmeden bir sonraki Schema:: çağrısına kadar
      for (const blk of full.matchAll(new RegExp(`Schema::(?:create|table)\\(\\s*['"]${t.name}['"]`, 'g'))) {
      const rest = full.slice(blk.index + 10);
      const endRel = rest.search(/Schema::/);
      const txt = full.slice(0, blk.index + 10 + (endRel < 0 ? rest.length : endRel));
      const from = blk.index;
      for (const m of txt.slice(from).matchAll(/\$table->(\w+)\(\s*['"](\w+)['"]/g)) {
        m.index += from;
        if (['foreign', 'index', 'unique', 'dropColumn', 'renameColumn', 'primary'].includes(m[1])) continue;
        if (!planColumns.some((c) => c.table === t.name && c.column === m[2])) planColumns.push({ table: t.name, column: m[2], type: m[1], file: `${f}:${lineOf(full, m.index)}` });
      }
      }
    }
    for (const f of files.filter((x) => x.endsWith('.prisma'))) {
      const txt = read(base, f) || '';
      const block = txt.match(new RegExp(`model\\s+${t.name}\\s*\\{([\\s\\S]*?)\\}`, 'i'));
      if (block) for (const m of block[1].matchAll(/^\s*(\w+)\s+(\w+)/gm)) planColumns.push({ table: t.name, column: m[1], type: m[2], file: f });
    }
  }
  const limitCols = planColumns.filter((c) => /limit|max|quota|count|seats?|allow|disk|storage|bandwidth|sites?|users?|members?|preview|cron|backup/i.test(c.column) && !/^(id|name|slug|created_at|updated_at)$/.test(c.column));
  const codeFiles = files.filter((x) => /\.(php|ts|tsx|js|py)$/.test(x) && !/migrations|\/tests?\/|\.test\.|\.spec\.|locales|seeders?|factories/.test(x));
  const enforcement = limitCols.map((c) => {
    const re = new RegExp(`\\b${c.column}\\b`);
    const refs = [];
    for (const f of codeFiles) { const txt = read(base, f); if (txt && re.test(txt)) { refs.push(f); if (refs.length >= 20) break; } }
    return { ...c, code_refs: refs.length, sample: refs.slice(0, 4) };
  });
  return { plan_tables: planTables, plan_config_files: configPlans, plan_columns: planColumns.length, limit_enforcement: enforcement, limit_symbols: Object.entries(byName).sort((a, b) => b[1].length - a[1].length).slice(0, 60).map(([name, fs_]) => ({ name, count: fs_.length, sample: fs_.slice(0, 3) })) };
}

// ---------- 9. Analitik / dönüşüm olayları ----------
function detectEvents(base, files) {
  const ev = [];
  const pats = [
    /posthog\.capture\(\s*['"]([^'"]+)['"]/g, /analytics\.track\(\s*['"]([^'"]+)['"]/g, /gtag\(\s*['"]event['"]\s*,\s*['"]([^'"]+)['"]/g,
    /fbq\(\s*['"](?:track|trackCustom)['"]\s*,\s*['"]([^'"]+)['"]/g, /dataLayer\.push\(\s*\{\s*event\s*:\s*['"]([^'"]+)['"]/g, /mixpanel\.track\(\s*['"]([^'"]+)['"]/g,
    /track(?:Event)?\(\s*['"]([a-z][\w.:-]+)['"]/g,
  ];
  for (const f of files.filter((x) => /\.(ts|tsx|js|jsx|vue|php|py)$/.test(x) && !/test|spec/.test(x))) {
    const t = read(base, f); if (!t) continue;
    for (const re of pats) for (const m of t.matchAll(re)) ev.push({ event: m[1], file: `${f}:${lineOf(t, m.index)}` });
  }
  return ev;
}

// ---------- 10. Mevcut büyüme/ürün bağlamı + araç ortamı ----------
function detectContext(base, files) {
  const known = ['.agents/product-marketing.md', '.claude/product-marketing.md', 'PRODUCT.md', 'product-marketing-context.md', 'AGENTS.md', 'CLAUDE.md', 'README.md', 'docs/PRD.md', 'llms.txt', 'public/llms.txt'];
  const docs = known.filter((f) => files.includes(f));
  const marketingDocs = files.filter((f) => /^docs\/.*(pazarlama|marketing|growth|positioning|persona|icp|pricing|rakip|competitor|strateji|strategy)/i.test(f)).slice(0, 80);
  // İddia kaydı tablosu var mı? (| `kimlik` | ... biçimi)
  const registries = [];
  for (const f of [...docs, ...marketingDocs]) {
    const t = read(base, f) || '';
    const ids = [...t.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map((m) => m[1]);
    if (ids.length >= 5) registries.push({ file: f, row_ids: ids.length, sample: ids.slice(0, 8) });
  }
  const mcp = {};
  for (const f of ['.mcp.json', '.cursor/mcp.json', '.vscode/mcp.json']) {
    const j = readJson(base, f); if (j?.mcpServers) mcp[f] = Object.keys(j.mcpServers);
  }
  const agentTooling = {
    claude: exists(base, '.claude'), claude_skills: listDir(base, '.claude/skills'), agents_skills: listDir(base, '.agents/skills'),
    cursor: exists(base, '.cursor') || exists(base, '.cursorrules'), superpowers: exists(base, '.superpowers') || files.some((f) => f.startsWith('docs/superpowers/')),
    openspec: exists(base, 'openspec'), impeccable: exists(base, '.impeccable'),
    specs: files.filter((f) => /docs\/superpowers\/specs\/.*\.md$/.test(f)).length, plans: files.filter((f) => /docs\/superpowers\/plans\/.*\.md$/.test(f)).length,
  };
  return { context_docs: docs, marketing_docs: marketingDocs, claim_registries: registries, mcp_config_servers: mcp, agent_tooling: agentTooling };
}
function listDir(base, rel) { try { return fs.readdirSync(path.join(base, rel)); } catch { return []; } }

// ---------- 11. Evre + yaşam döngüsü sinyalleri ----------
function git(base, a) { try { return execFileSync('git', ['-C', base, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } }
function detectLifecycle(base, files, surfaces, routes, stack) {
  const commits = Number(git(base, ['rev-list', '--count', 'HEAD'])) || 0;
  const tags = git(base, ['tag']).split('\n').filter(Boolean);
  const first = git(base, ['log', '--reverse', '--format=%as', '--max-count=1']);
  const last = git(base, ['log', '-1', '--format=%as']);
  const recent = git(base, ['log', '--since=14.days', '--format=%s']).split('\n').filter(Boolean);
  const codeFiles = files.filter((f) => /\.(php|ts|tsx|js|jsx|vue|py|go|rb|dart|svelte)$/.test(f)).length;
  const hasPanel = surfaces.panel.length > 0 || routes.some((r) => /dashboard|\/app\b|panel|settings/.test(r.path));
  const hasMarketing = surfaces.marketing.length > 0;
  const noProduct = codeFiles === 0 || (routes.length === 0 && !hasPanel && !hasMarketing && codeFiles < 3);
  const phase = noProduct ? 'idea' : hasPanel && hasMarketing ? 'panel+storefront' : hasPanel ? 'panel-only' : hasMarketing ? 'storefront-only' : 'code-without-ui';
  const prodSignals = [];
  if (tags.some((t) => /^v?\d+\.\d+/.test(t))) prodSignals.push(`release tags (${tags.length})`);
  for (const i of stack.infra) if (/prod|Vercel|Netlify|Fly|Render|Workers/.test(i)) prodSignals.push(i);
  if (files.some((f) => /^docs\/.*(launch|acilis|açılış|go-live|production|canli|canlı)/i.test(f))) prodSignals.push('launch/production docs');
  return {
    phase, code_files: codeFiles, git: { commits, tags: tags.slice(-5), first_commit: first, last_commit: last, commits_last_14d: recent.length },
    production_signals: prodSignals,
    lifecycle_guess: prodSignals.some((s) => /release tags|Vercel|Netlify|Fly|Render/.test(s)) ? 'production?' : 'pre-launch?',
    note: 'Yaşam döngüsü tahmindir; orkestratör kullanıcıya TEYİT ettirir.',
    recent_commit_subjects: recent.slice(0, 40),
  };
}

// ---------- 12. Test / kanıt dizini ----------
function detectEvidence(files) {
  const tests = files.filter((f) => /(^|\/)(tests?|__tests__|spec|e2e)\/|\.(test|spec)\.(ts|tsx|js|jsx|php|py)$|Test\.php$/.test(f));
  return { test_count: tests.length, tests };
}

// ---------- 13. Modüller / alanlar (ürün yüzeyi kaba haritası) ----------
function detectDomains(files) {
  const counts = {};
  for (const f of files) {
    const m = f.match(/(?:^|\/)(?:Modules|modules|apps|packages|src\/modules|app\/Services|Services)\/([A-Za-z0-9_-]+)\//);
    if (m) counts[m[1]] = (counts[m[1]] || 0) + 1;
  }
  const services = files.filter((f) => /Services?\/.*(Service|UseCase)\.(php|ts)$/.test(f)).map((f) => path.basename(f).replace(/\.(php|ts)$/, ''));
  return { areas: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([name, n]) => ({ name, files: n })), service_classes: [...new Set(services)].sort() };
}

// ---------- 14. Emeğin dağılımı (son 14 gün) — Strateji Pusulası girdisi ----------
// Sayımdır, tahmin değil: değişen dosyalar yüzeylere ayrılır. Hangi halkaya emek gittiğini gösterir.
function effortBucket(f) {
  const p = f.toLowerCase();
  if (/(^|\/)(tests?|__tests__|e2e|spec)\/|\.(test|spec)\.|test\.php$/.test(p)) return 'test';
  if (/^docs\/|\.md$/.test(p)) return 'docs';
  if (/(^|\/)(locales|lang)\/[^/]+\/(marketing|landing|home|welcome|pricing|seo|blog)\b/.test(p)) return 'storefront';
  if (/(^|\/)components\/marketing\//.test(p)) return 'storefront';
  const surf = classifySurface(p);
  if (surf === 'marketing') return 'storefront';
  if (surf === 'admin') return 'admin/operator';
  if (surf === 'panel' || surf === 'auth') return 'panel-ui';
  if (/(^|\/)(dockerfile|compose[^/]*\.ya?ml|nginx|ops|docker|\.github|deploy|infra)/.test(p)) return 'infra';
  if (/migrations\//.test(p)) return 'data-model';
  if (/routes\/api|\/api\/|controllers\/api/.test(p)) return 'api';
  if (/\.(php|py|go|rb)$|(^|\/)(server|backend|services?)\//.test(p)) return 'backend';
  if (/\.(tsx|jsx|vue|svelte|ts|js|css)$/.test(p)) return 'frontend-shared';
  return 'other';
}
function detectEffort(base) {
  const raw = git(base, ['log', '--since=14.days', '--name-only', '--format=@@%s']);
  if (!raw) return { window_days: 14, commits: 0, buckets: {} };
  const buckets = {}; let commits = 0; const bySubject = [];
  for (const block of raw.split('@@').filter(Boolean)) {
    const [subject, ...fl] = block.split('\n').filter(Boolean);
    commits++;
    const seen = new Set(fl.map(effortBucket));
    for (const b of seen) buckets[b] = (buckets[b] || 0) + 1;
    if (bySubject.length < 60) bySubject.push({ subject, buckets: [...seen] });
  }
  return { window_days: 14, commits, unit: 'commit sayısı (bir commit birden çok kovaya düşebilir)', buckets: Object.fromEntries(Object.entries(buckets).sort((a, b) => b[1] - a[1])), commits_sample: bySubject };
}

// ---------- 15. Hızlı sinyaller (ajansız, 30 sn) ----------
// Deterministik ve kanıtlı; "kesin sorun" değil "bakılması gereken yer". Önem: 3 yüksek, 2 orta, 1 düşük.
function quickSignals(w) {
  const sig = [];
  const add = (id, severity, text, evidence) => sig.push({ id, severity, text, evidence });
  if (w.analytics_events.count === 0) add('no-conversion-events', 3, 'Kodda ürün içi dönüşüm olayı yok: kayıt → ilk değer → ödeme hunisi ölçülemiyor.', `analitik: ${w.stack.analytics.join(', ') || 'yok'}`);
  if (w.surfaces.panel.count > 0 && w.surfaces.marketing.count === 0 && !w.topology.separate_landing) add('no-storefront', 3, 'Panel var, vitrin bulunamadı (ayrı repo ise --landing, canlı site ise --url verin).', `panel sayfası: ${w.surfaces.panel.count}`);
  const unenforced = (w.pricing.limit_enforcement || []).filter((c) => c.code_refs === 0);
  if (unenforced.length) add('plan-limit-unreferenced', 3, `${unenforced.length} plan limiti sütunu migration dışında kodda hiç geçmiyor; vitrinde/katalogda vaat ediliyorsa zorlanmıyor olabilir.`, unenforced.slice(0, 5).map((c) => `${c.table}.${c.column} (${c.file})`).join(', '));
  const absolute = w.marketing_copy.claim_candidates.filter((c) => c.tags.includes('absolute'));
  if (absolute.length && !w.context.claim_registries.length) add('absolute-claims-no-registry', 2, `${absolute.length} mutlak iddia adayı (sınırsız/garanti/güvenli/KVKK…) var ve projede iddia kaydı yok.`, absolute.slice(0, 3).map((c) => `${c.file}:${c.key}`).join(', '));
  if (w.i18n.parity_issues.length) add('i18n-parity', 2, `${w.i18n.parity_issues.length} çeviri ad alanında diller arası eksik anahtar var; bir dildeki vaat diğerinde eksik olabilir.`, w.i18n.parity_issues.map((p) => `${p.namespace}(${p.counts.join('/')})`).join(', '));
  if (w.marketing_copy.hardcoded_text_count > 0 && w.i18n.languages.length > 1) add('hardcoded-storefront-copy', 2, `Çok dilli projede vitrin sayfalarına gömülü ${w.marketing_copy.hardcoded_text_count} metin var.`, w.marketing_copy.hardcoded_text_in_marketing_pages.slice(0, 3).map((h) => h.file).join(', '));
  const e = w.effort;
  if (e && e.commits >= 10) {
    const sf = e.buckets.storefront || 0; const total = e.commits;
    if (sf / total < 0.1 && (w.lifecycle.lifecycle_guess === 'pre-launch?')) add('effort-away-from-storefront', 2, `Son 14 günde ${total} commit'in yalnız ${sf}'i vitrine dokundu; açılış öncesi projede vitrin ve aktivasyon halkası geride kalıyor olabilir.`, Object.entries(e.buckets).map(([k, v]) => `${k}:${v}`).join(', '));
    const admin = e.buckets['admin/operator'] || 0;
    if (admin > sf * 2 && admin >= 10) add('effort-operator-heavy', 1, `Son 14 günde operatör/admin yüzeyine (${admin}) vitrinden (${sf}) çok daha fazla emek gitti.`, 'effort.buckets');
  }
  if (!w.context.context_docs.some((d) => /product-marketing|PRODUCT/i.test(d))) add('no-product-context', 1, 'Ürün/konumlandırma bağlam dosyası yok; pazarlama skilleri her seferinde baştan sorar.', 'context_docs');
  for (const r of (w.tool_recommendations?.recommendations || []).filter((x) => ['analytics', 'live_chat'].includes(x.need) && !sig.some((s) => s.id === 'no-conversion-events' && x.need === 'analytics'))) add(`missing-${r.need}`, 1, r.signal, r.options.join(' / '));
  return sig.sort((a, b) => b.severity - a.severity);
}

// ---------- 16. İhtiyaç → uzman skill eşleştirme ----------
function matchSkills(signals) {
  let reg;
  try { reg = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'connectors', 'trusted-skills.json'), 'utf8')); } catch { return []; }
  const out = [];
  for (const h of reg.handoffs || []) {
    const hit = (h.signals || []).filter((id) => signals.some((s) => s.id === id));
    if (hit.length) out.push({ need: h.need, because: hit, skills: h.skills, source: h.source });
  }
  return out;
}

// ---------- çalıştır ----------
function scan(base, role) {
  const t0 = Date.now();
  const files = walk(base);
  const stack = detectStack(base, files);
  const routes = detectRoutes(base, files);
  const schema = detectSchema(base, files);
  const surfaces = detectSurfaces(base, files);
  const i18n = detectI18n(base, files);
  const copy = detectMarketingCopy(base, i18n, surfaces);
  const flags = detectFlags(base, files);
  const pricing = detectPricing(base, files, schema);
  const events = detectEvents(base, files);
  const context = detectContext(base, files);
  const lifecycle = detectLifecycle(base, files, surfaces, routes, stack);
  const evidence = detectEvidence(files);
  const domains = detectDomains(files);
  const effort = detectEffort(base);
  let depsText = '';
  for (const f of files.filter((x) => /(^|\/)(package\.json|composer\.json|requirements[^/]*\.txt|pyproject\.toml|go\.mod|Gemfile)$/.test(x) && !x.includes('/fixtures/'))) depsText += (read(base, f) || '') + '\n';
  for (const f of surfaces.marketing.concat(files.filter((x) => /(^|\/)(app|main|layout|_app|_document|root)\.(tsx|jsx|blade\.php)$|views\/layouts\/|PublicLayout/.test(x)))) depsText += (read(base, f) || '').slice(0, 20000) + '\n';
  const toolRecs = recommendTools({ stack, depsText, analyticsEventCount: events.length, flagCount: flags.length, files: files.filter((x) => /sitemap|status/i.test(path.basename(x))) });
  delete i18n._raw;
  return {
    role, root: base, file_count: files.length, scan_ms: Date.now() - t0,
    stack, lifecycle, topology: { monorepo: files.some((f) => /^(apps|packages)\/[^/]+\/package\.json$/.test(f)) || Boolean(readJson(base, 'package.json')?.workspaces), separate_landing: Boolean(LANDING) },
    domains, surfaces: Object.fromEntries(Object.entries(surfaces).map(([k, v]) => [k, { count: v.length, files: v }])),
    routes: { count: routes.length, web: routes.filter((r) => r.kind === 'web'), api: routes.filter((r) => r.kind === 'api') },
    schema: { table_count: schema.length, tables: schema },
    i18n, marketing_copy: copy, flags: { count: flags.length, items: flags }, pricing,
    analytics_events: { count: events.length, items: events.slice(0, 200) }, context,
    evidence: { test_count: evidence.test_count },
    effort, tool_recommendations: toolRecs,
    _evidence_tests: evidence.tests,
  };
}

const primary = scan(ROOT, LANDING ? 'panel' : 'workspace');
const landing = LANDING ? scan(LANDING, 'landing') : null;
primary.quick_signals = quickSignals(primary);
primary.skill_handoffs = matchSkills(primary.quick_signals);
const liveSite = args.url ? await scanLiveSite(String(args.url), CLAIM_PATTERNS, { allowPrivate: Boolean(args['allow-private']) }) : null;
const overrides = readOverrides(OUT);

ensureSafeDir(OUT);
const evidenceIndex = { generated_by: `growth-compass scan ${VERSION}`, tests: primary._evidence_tests, landing_tests: landing?._evidence_tests || [] };
delete primary._evidence_tests; if (landing) delete landing._evidence_tests;
const codeMap = {
  generated_by: `growth-compass scan-workspace ${VERSION}`,
  generated_at: new Date().toISOString(),
  principle: 'Bu dosya KANIT ADAYIDIR, hüküm değildir. Her bulgu dosya:satır taşır; anlamsal eşleştirmeyi (iddia ↔ kod) ajan yapar ve kanıtsız hüküm geçersizdir.',
  live_url: args.url || null,
  overrides,
  live_site: liveSite,
  workspace: primary,
  landing,
};
safeWrite(OUT, 'code-map.json', JSON.stringify(codeMap, null, 2));
safeWrite(OUT, 'evidence-index.json', JSON.stringify(evidenceIndex, null, 2));

// ---------- kompakt özet (ajan ÖNCE bunu okur; büyük JSON'a yalnız hedefli bakar) ----------
function summaryMd(w, title) {
  const out = [];
  const L = (s = '') => out.push(s);
  L(`## ${title}: \`${w.root}\``);
  L(`- Dosya: ${w.file_count} · tarama: ${w.scan_ms} ms`);
  L(`- **Evre (tahmin):** ${w.lifecycle.phase} · **yaşam döngüsü (tahmin, teyit edilecek):** ${w.lifecycle.lifecycle_guess}`);
  L(`- Git: ${w.lifecycle.git.commits} commit (${w.lifecycle.git.first_commit} → ${w.lifecycle.git.last_commit}), son 14 günde ${w.lifecycle.git.commits_last_14d}; etiketler: ${w.lifecycle.git.tags.join(', ') || 'yok'}; üretim sinyalleri: ${w.lifecycle.production_signals.join(', ') || 'yok'}`);
  L(`- **Stack:** ${[...w.stack.languages].join(', ')} · ${[...w.stack.frameworks, ...w.stack.frontend].join(', ')} · DB: ${w.stack.database.join(', ') || '-'} · ödeme: ${w.stack.payments.join(', ') || '-'} · analitik: ${w.stack.analytics.join(', ') || '-'} · altyapı: ${w.stack.infra.join(', ') || '-'} · test: ${w.stack.testing.join(', ') || '-'}`);
  L(`- **Yüzeyler:** vitrin ${w.surfaces.marketing.count} · panel ${w.surfaces.panel.count} · auth ${w.surfaces.auth.count} · admin ${w.surfaces.admin.count} · diğer ${w.surfaces.other.count}`);
  L(`- **Rotalar:** web ${w.routes.web.length} · api ${w.routes.api.length} · **tablo:** ${w.schema.table_count} · **test:** ${w.evidence.test_count}`);
  L(`- **Alanlar (dosya sayısına göre):** ${w.domains.areas.slice(0, 15).map((a) => `${a.name}(${a.files})`).join(', ')}`);
  L(`- **Servis sınıfları:** ${w.domains.service_classes.length} adet (tam liste code-map.json → workspace.domains.service_classes)`);
  L(`- **i18n:** ${w.i18n.languages.join(', ') || 'yok'} · eşlik sorunu olan ad alanı: ${w.i18n.parity_issues.map((p) => `${p.namespace}(${p.counts.join('/')})`).join(', ') || 'yok'}`);
  L(`- **Vitrin iddia adayı:** ${w.marketing_copy.claim_candidates.length} (etiket dağılımı: ${Object.entries(w.marketing_copy.claim_candidates.flatMap((c) => c.tags).reduce((a, t) => ((a[t] = (a[t] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', ') || '-'}) · vitrin sayfasına gömülü metin: ${w.marketing_copy.hardcoded_text_count}`);
  L(`- **Bayrak/kapı:** ${w.flags.count} · **analitik/dönüşüm olayı:** ${w.analytics_events.count}${w.analytics_events.count === 0 ? ' ⚠ kodda ürün içi dönüşüm olayı bulunamadı' : ''}`);
  L(`- **Fiyat/plan:** tablolar ${w.pricing.plan_tables.join(', ') || 'yok'} · config ${w.pricing.plan_config_files.join(', ') || 'yok'}`);
  L(`- **Mevcut büyüme bağlamı:** ${w.context.context_docs.join(', ') || 'yok'} · pazarlama dokümanı ${w.context.marketing_docs.length}`);
  L(`- **İddia kayıtları:** ${w.context.claim_registries.map((r) => `${r.file} (${r.row_ids} satır)`).join(', ') || 'yok → truth-audit sıfırdan kayıt önerir'}`);
  L(`- **Ajan ortamı:** ${Object.entries(w.context.agent_tooling).filter(([, v]) => v && (!Array.isArray(v) || v.length)).map(([k, v]) => (Array.isArray(v) ? `${k}[${v.length}]` : typeof v === 'number' ? `${k}:${v}` : k)).join(', ')}`);
  L(`- **MCP (config adları; canlı erişim ajan tarafından doğrulanır):** ${JSON.stringify(w.context.mcp_config_servers)}`);
  L();
  if (w.quick_signals) {
    L(`### Hızlı sinyaller (deterministik; hüküm değil, bakılacak yer)`);
    for (const q of w.quick_signals) L(`- [${'!'.repeat(q.severity)}] **${q.id}** — ${q.text} _(kanıt: ${q.evidence})_`);
    L();
  }
  if (w.effort?.commits) {
    L(`### Emeğin dağılımı — son ${w.effort.window_days} gün, ${w.effort.commits} commit`);
    L(Object.entries(w.effort.buckets).map(([k, v]) => `${k} ${v}`).join(' · '));
    L();
  }
  if (w.pricing.limit_enforcement?.length) {
    L(`### Plan limiti sütunları ↔ kod referansı`);
    for (const c of w.pricing.limit_enforcement) L(`- ${c.table}.${c.column} (${c.type}) — kodda ${c.code_refs >= 20 ? '20+' : c.code_refs} dosya${c.code_refs === 0 ? ' ⚠' : ''} · ${c.file}`);
    L();
  }
  if (w.tool_recommendations?.recommendations?.length) {
    L(`### Stack'e göre eksik altyapı önerileri (tarafsız, ortaklık bağlantısı yok)`);
    for (const r of w.tool_recommendations.recommendations) L(`- **${r.need}**: ${r.options.join(' / ')} — ${r.signal}`);
    L();
  }
  if (w.skill_handoffs?.length) {
    L(`### Önerilen uzman skill devirleri`);
    for (const h of w.skill_handoffs) L(`- ${h.need}: ${h.skills.join(', ')} (sinyal: ${h.because.join(', ')})`);
    L();
  }
  L(`### Vitrin sayfaları`);
  for (const f of w.surfaces.marketing.files) L(`- ${f}`);
  L();
  L(`### Son 14 gün commit başlıkları (ilk 25) — Strateji Pusulası girdisi`);
  for (const c of w.lifecycle.recent_commit_subjects.slice(0, 25)) L(`- ${c}`);
  return out.join('\n');
}
safeWrite(OUT, 'code-map.summary.md', [
  `# code-map özeti (growth-compass ${VERSION}, ${codeMap.generated_at})`,
  '',
  '> KANIT ADAYIDIR, hüküm değildir. Ayrıntı: `code-map.json` (hedefli oku), test listesi: `evidence-index.json`.',
  '',
  summaryMd(primary, 'Çalışma alanı'),
  landing ? '\n' + summaryMd(landing, 'Ayrı vitrin') : '',
  liveSite ? `\n## Canlı vitrin: ${liveSite.start_url || args.url}\n${liveSite.error ? `- HATA: ${liveSite.error}` : `- ${liveSite.page_count} sayfa (sitemap: ${liveSite.sitemap_found ? 'var' : 'yok'})\n` + liveSite.pages.map((pg) => `- ${pg.url} — ${pg.status}${pg.title ? ` · "${pg.title}"` : ''}${pg.claim_candidates ? ` · iddia adayı ${pg.claim_candidates.length}` : ''}`).join('\n')}` : '',
  overrides.file ? `\n## truth-overrides.yaml\n- ${overrides.items.length} istisna${overrides.errors.length ? `\n- ⚠ biçim hataları: ${overrides.errors.join('; ')}` : ''}${overrides.expired.length ? `\n- ⚠ süresi geçen: ${overrides.expired.join(', ')}` : ''}` : '',
].join('\n'));

if (!QUIET) {
  const w = primary;
  const L = (s) => process.stdout.write(s + '\n');
  L(`growth-compass scan ${VERSION}  ·  ${w.root}  ·  ${w.file_count} dosya  ·  ${w.scan_ms} ms`);
  L(`Evre (tahmin): ${w.lifecycle.phase}  ·  yaşam döngüsü: ${w.lifecycle.lifecycle_guess}  ·  ${w.lifecycle.git.commits} commit, son 14 gün ${w.lifecycle.git.commits_last_14d}`);
  L(`Stack: ${[...w.stack.frameworks, ...w.stack.frontend].join(', ') || '-'}  ·  DB: ${w.stack.database.join(', ') || '-'}  ·  Ödeme: ${w.stack.payments.join(', ') || '-'}  ·  Analitik: ${w.stack.analytics.join(', ') || '-'}`);
  L(`Yüzeyler: vitrin ${w.surfaces.marketing.count}, panel ${w.surfaces.panel.count}, auth ${w.surfaces.auth.count}, admin ${w.surfaces.admin.count}  ·  rotalar web ${w.routes.web.length} / api ${w.routes.api.length}  ·  tablo ${w.schema.table_count}`);
  L(`i18n: ${w.i18n.languages.join(', ') || '-'} (eşlik sorunu: ${w.i18n.parity_issues.length} ad alanı)  ·  iddia adayı: ${w.marketing_copy.claim_candidates.length}  ·  vitrinde gömülü metin: ${w.marketing_copy.hardcoded_text_count}`);
  L(`Bayrak/kapı: ${w.flags.count}  ·  analitik olay: ${w.analytics_events.count}  ·  test: ${w.evidence.test_count}  ·  iddia kaydı: ${w.context.claim_registries.map((r) => `${r.file} (${r.row_ids})`).join(', ') || 'yok'}`);
  L(`MCP (yalnız config adları): ${JSON.stringify(w.context.mcp_config_servers)}`);
  if (w.quick_signals?.length) {
    L(`\nİlk bakış — en önemli ${Math.min(3, w.quick_signals.length)} sinyal:`);
    for (const q of w.quick_signals.slice(0, 3)) L(`  ${'!'.repeat(q.severity).padEnd(3)} ${q.text}`);
  }
  if (liveSite && !liveSite.error) L(`Canlı vitrin: ${liveSite.page_count} sayfa okundu (${liveSite.host})`);
  if (overrides.errors.length) L(`⚠ truth-overrides.yaml: ${overrides.errors.join('; ')}`);
  L(`→ ${path.join(OUT, 'code-map.json')}`);
}
