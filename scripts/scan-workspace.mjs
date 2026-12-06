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
import { unauthApiRoutes } from './lib/api-auth.mjs';
import { detectGates } from './lib/gates.mjs';
import { parseRegistry, registryCoverage, parseLedger } from './lib/registry.mjs';
import { effortMap, readCellRules } from './lib/effort.mjs';
import { CLAIM_PATTERNS } from './lib/claims.mjs';
import { buildTrackingPlan } from './lib/tracking.mjs';
import { fileURLToPath } from 'node:url';
import { parseLangPhp, termDrift, readGlossary, glossaryBroken, textLang, normLang } from './lib/terms.mjs';
import { buildPanelSurfaces, collectTexts, planLimitColumn } from './lib/panel.mjs';
import { djangoRoutes, railsRoutes, sveltekitRoutes, nuxtRoutes, astroRoutes } from './lib/routes-extra.mjs';
import { extractRoles, detectModes, modeChecks, finalizeModeChecks } from './lib/modes.mjs';
import { parseRelatedArg, collectFacts, analyzeFamily, familySignals } from './lib/family.mjs';
import { analyzeSeo, seoSignals } from './lib/seo.mjs';
import { loadConfig, mergeConfig } from './lib/config.mjs';
import { parseGitLog, existingContent, contentSeeds } from './lib/content.mjs';
import { resolveLang, badgeEmbedPath, buildScorecard } from './lib/scorecard.mjs';
const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const VERSION = '0.5.6';

// ---------- argümanlar ----------
const ROOT = path.resolve(parseArgs(process.argv.slice(2)).root || process.cwd());
const CONFIG = loadConfig(ROOT);
const args = mergeConfig(parseArgs(process.argv.slice(2)), CONFIG.config, ROOT);
for (const w of CONFIG.warnings) process.stderr.write(`⚠ ${w}\n`);
// Ağ erişimi config'den geliyorsa sessiz olmaz (--quiet olsa da): başkasının reposu siteyi kendisi seçmiş olabilir.
if (args.url && args.url === CONFIG.config.url && !process.argv.includes('--url')) process.stderr.write(`ℹ growth-compass.json canlı siteyi okutuyor: ${args.url} (istemiyorsan dosyadan url'yi sil)\n`);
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
    if (k === 'related') { (o.related ||= []).push(v); continue; }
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
  '.py', '.go', '.rb', '.prisma', '.sql', '.yaml', '.yml', '.toml', '.html', '.blade.php', '.dart', '.swift', '.kt', '.erb', '.heex', '.twig',
]);
const MAX_BYTES = 512 * 1024;

// İç içe git deposu (ajan worktree'si, alt modül, gömülü repo) ayrı bir projedir: taranmaz, yolu raporlanır.
const NESTED_REPOS = new Map();
// Paket depoları ve araç önbellekleri (ör. .pnpm-store, .phpstan.cache, .pytest_cache, .svelte-kit, Pods): kaynak değildir.
const TOOL_DIR = /^(?:\.[\w.-]*(?:cache|store)|\.svelte-kit|\.dart_tool|\.gradle|\.expo|\.angular|\.docusaurus|\.terraform|\.serverless|\.yarn|\.npm|\.pnpm|Pods)$/i;
function walk(base) {
  const files = []; const nested = [];
  // Çıktı klasörü taranan kökün içindeyse (--out ya da growth-compass.json) kaynak sayılmaz.
  const outRel = path.relative(base, OUT).split(path.sep).join('/');
  const skipOut = outRel && !outRel.startsWith('..') && !path.isAbsolute(outRel) ? outRel : null;
  const stack = [''];
  while (stack.length) {
    const rel = stack.pop();
    let entries;
    try { entries = fs.readdirSync(path.join(base, rel), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (IGNORE_DIRS.has(e.name) || IGNORE_DIRS.has(r) || TOOL_DIR.test(e.name) || r === skipOut) continue;
        if (fs.existsSync(path.join(base, r, '.git'))) { nested.push(r); continue; }
        stack.push(r);
      } else if (e.isFile()) {
        files.push(r);
      }
    }
  }
  NESTED_REPOS.set(base, nested.sort());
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
    remix: ['frameworks', 'Remix'], '@angular/core': ['frameworks', 'Angular'], '@remix-run/react': ['frameworks', 'Remix'], electron: ['frameworks', 'Electron'],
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
  for (const f of files.filter((x) => /(^|\/)(requirements[^/]*\.txt|requirements\/[^/]+\.txt|pyproject\.toml)$/.test(x))) {
    add('languages', 'python');
    const t = (read(base, f) || '').toLowerCase();
    for (const [n, v] of [['django', 'Django'], ['fastapi', 'FastAPI'], ['flask', 'Flask'], ['wagtail', 'Wagtail'], ['stripe', 'Stripe']]) if (t.includes(n)) add(n === 'stripe' ? 'payments' : 'frameworks', v);
    if (t.includes('wagtail')) add('frameworks', 'Django'); // Wagtail, Django üzerinde çalışır
  }
  if (files.includes('go.mod')) add('languages', 'go');
  if (files.includes('Gemfile')) { add('languages', 'ruby'); if (/rails/.test(read(base, 'Gemfile') || '')) add('frameworks', 'Rails'); }
  if (files.includes('pubspec.yaml')) { add('languages', 'dart'); add('frameworks', 'Flutter (mobile)'); }
  // Adaptörü olmayan ekosistemler de tanınmalı: panel kapsamı 'kontrol edilmedi' diyebilsin.
  const jvm = files.find((f) => /(^|\/)(pom\.xml|build\.gradle(\.kts)?)$/.test(f));
  if (jvm) { add('languages', files.some((f) => /\.kt$/.test(f)) || /\.kts$/.test(jvm) ? 'kotlin' : 'java'); if (/spring-boot|org\.springframework/.test(read(base, jvm) || '')) add('frameworks', 'Spring'); }
  const csproj = files.find((f) => /\.csproj$/.test(f));
  if (csproj) { add('languages', 'csharp'); if (/Microsoft\.AspNetCore|Sdk\.Web/.test(read(base, csproj) || '')) add('frameworks', 'ASP.NET'); }
  if (files.includes('mix.exs')) { add('languages', 'elixir'); if (/:phoenix\b/.test(read(base, 'mix.exs') || '')) add('frameworks', 'Phoenix'); }
  if (files.includes('Cargo.toml')) add('languages', 'rust');
  if (files.includes('Package.swift')) add('languages', 'swift');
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
function detectRoutes(base, files, stack) {
  const routes = [];
  const lara = files.filter((f) => /(^|\/)routes\/[^/]+\.php$/.test(f));
  const re = /Route::(get|post|put|patch|delete|any|match|resource|apiResource|inertia|view|redirect)\(\s*(?:\[[^\]]*\],\s*)?['"]([^'"]*)['"]/g;
  for (const f of lara) {
    const t = read(base, f); if (!t) continue;
    const groups = laravelPrefixGroups(t);
    const mwGroups = laravelAuthGroups(t);
    const filePrefix = laravelFilePrefix(base, files, f);
    let m; while ((m = re.exec(t))) {
      const pre = groups.filter((g) => m.index > g.start && m.index < g.end).map((g) => g.prefix);
      const full = joinPath(filePrefix, ...pre, m[2] || '/');
      const stmt = laravelStatement(t, m.index);
      const name = stmt.match(/->name\(\s*['"]([^'"]+)['"]/)?.[1];
      // Satır içi middleware önce; yoksa en içteki grup; kanıt yoksa null
      const inline = laravelAuthOf(stmt.match(/->middleware\(([^)]*)\)/)?.[1] || '');
      const grp = mwGroups.filter((g) => m.index > g.start && m.index < g.end).sort((a, b) => b.start - a.start)[0];
      const auth = inline ?? grp?.auth ?? null;
      const page = laravelPage(base, files, stmt);
      const action = stmt.match(/\[\s*\\?[\w\\]+::class\s*,\s*['"](\w+)['"]\s*\]/)?.[1] || stmt.match(/,\s*['"][\w\\]+@(\w+)['"]/)?.[1];
      routes.push({ method: m[1], path: full, file: `${f}:${lineOf(t, m.index)}`, kind: /api\.php$/.test(f) || full.startsWith('/api') ? 'api' : 'web', ...(pre.length || filePrefix ? { declared: m[2] || '/' } : {}), ...(name ? { name } : {}), ...(action ? { action } : {}), auth, ...(page ? { page } : {}) });
    }
  }
  // Next.js app/pages
  for (const f of files) {
    let m;
    if ((m = f.match(/(?:^|\/)app\/(.*)\/?page\.(tsx|jsx|ts|js|mdx)$/))) routes.push({ method: 'page', path: '/' + m[1].replace(/\/$/, '').replace(/\([^)]*\)\/?/g, ''), file: f, kind: 'web', auth: /(^|\/)(\((app|dashboard)\)|dashboard|account|settings)(\/|$)/.test(m[1]) ? true : null, page: f });
    else if ((m = f.match(/(?:^|\/)app\/(.*)\/route\.(ts|js)$/))) routes.push({ method: 'handler', path: '/' + m[1], file: f, kind: 'api' });
    else if ((m = f.match(/(?:^|\/)pages\/(api\/.*)\.(ts|js)$/))) routes.push({ method: 'handler', path: '/' + m[1], file: f, kind: 'api' });
  }
  // Express/Fastify/Hono
  const ex = /\b(?:app|router|server)\.(get|post|put|patch|delete)\(\s*['"`](\/[^'"`]*)['"`]/g;
  for (const f of files.filter((x) => /\.(js|ts|mjs)$/.test(x) && !/test|spec/.test(x))) {
    const t = read(base, f); if (!t || !/\.(get|post)\(/.test(t)) continue;
    let m; while ((m = ex.exec(t))) routes.push({ method: m[1], path: m[2], file: `${f}:${lineOf(t, m.index)}`, kind: 'web', auth: null });
  }
  const rd = (f) => read(base, f);
  for (const adapter of [djangoRoutes, railsRoutes, sveltekitRoutes, nuxtRoutes, astroRoutes]) routes.push(...adapter(files, rd, stack));
  return routes;
}

function joinPath(...parts) {
  const p = parts.filter((x) => x != null && x !== '').map((x) => String(x).replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/');
  return '/' + p;
}
// Route::...->prefix('x')->...->group(function () { ... })  ve  Route::group(['prefix' => 'x'], function () { ... })
function laravelPrefixGroups(t) {
  const out = [];
  const pats = [/Route::[^;{]*?prefix\(\s*['"]([^'"]*)['"]\s*\)[^;{]*?->group\(\s*(?:static\s+)?function\s*\([^)]*\)[^{]*\{/g, /Route::group\(\s*\[[^\]]*['"]prefix['"]\s*=>\s*['"]([^'"]*)['"][^\]]*\]\s*,\s*(?:static\s+)?function\s*\([^)]*\)[^{]*\{/g];
  for (const re of pats) for (const m of t.matchAll(re)) {
    const start = m.index + m[0].length - 1;
    let depth = 0; let end = t.length;
    for (let i = start; i < t.length; i++) { if (t[i] === '{') depth++; else if (t[i] === '}') { depth--; if (depth === 0) { end = i; break; } } }
    out.push({ prefix: m[1], start, end });
  }
  return out;
}
// Rota çağrısından başlayıp parantez dengesi 0'da ilk ';'e kadar (closure içi ';' sayılmaz).
function laravelStatement(t, from) {
  let d = 0;
  for (let i = from; i < t.length && i < from + 4000; i++) {
    const c = t[i];
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') d--;
    else if (c === ';' && d <= 0) return t.slice(from, i);
  }
  return t.slice(from, from + 4000);
}
// Route::middleware('auth'|[...])->...->group(function () { ... }) ve Route::group(['middleware' => ...], function () { ... })
// Middleware metni -> true (auth, verified, auth:*, can:, password.confirm) | false (guest) | null
function laravelAuthOf(mw) {
  if (/['"]guest(:[\w,]+)?['"]/.test(mw)) return false;
  if (/['"](auth|verified)(:[\w,]+)?['"]|['"]can:|['"]password\.confirm['"]/.test(mw)) return true;
  return null;
}
function laravelAuthGroups(t) {
  const out = [];
  const pats = [/Route::[^;{]*?middleware\(([^)]*)\)[^;{]*?->group\(\s*(?:static\s+)?function\s*\([^)]*\)[^{]*\{/g, /Route::group\(\s*\[([^\]]*(?:\[[^\]]*\][^\]]*)?)\]\s*,\s*(?:static\s+)?function\s*\([^)]*\)[^{]*\{/g];
  for (const re of pats) for (const m of t.matchAll(re)) {
    const auth = laravelAuthOf(m[1]); if (auth === null) continue;
    const start = m.index + m[0].length - 1;
    let depth = 0; let end = t.length;
    for (let i = start; i < t.length; i++) { if (t[i] === '{') depth++; else if (t[i] === '}') { depth--; if (depth === 0) { end = i; break; } } }
    out.push({ start, end, auth });
  }
  return out;
}
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Dosya adı dizini: büyük repolarda (on binlerce dosya × binlerce rota) her rota için listeyi baştan taramamak için.
// Sonuç eski doğrusal aramayla aynıdır: aynı adlı dosyalardan listede ilk geçen döner.
const FILE_INDEX = new WeakMap();
function byBaseName(files, name) {
  let ix = FILE_INDEX.get(files);
  if (!ix) {
    ix = new Map();
    for (const f of files) { const b = f.slice(f.lastIndexOf('/') + 1); const l = ix.get(b); if (l) l.push(f); else ix.set(b, [f]); }
    FILE_INDEX.set(files, ix);
  }
  return ix.get(name) || [];
}
function firstInOrder(files, cands) {
  if (cands.length < 2) return cands[0];
  const set = new Set(cands);
  return files.find((f) => set.has(f));
}
function pageFromName(files, name) {
  const re = new RegExp(`(^|/)[Pp]ages/${escRe(name)}\\.(tsx|jsx|vue|svelte)$`);
  const last = String(name).split('/').pop();
  return firstInOrder(files, ['tsx', 'jsx', 'vue', 'svelte'].flatMap((x) => byBaseName(files, `${last}.${x}`)).filter((f) => re.test(f)));
}
function bladeView(files, dotted) {
  const want = `resources/views/${dotted.replace(/\./g, '/')}.blade.php`;
  return byBaseName(files, want.slice(want.lastIndexOf('/') + 1)).find((f) => f === want || f.endsWith('/' + want));
}
function renderTarget(files, text) {
  let m = text.match(/(?:inertia|Inertia::render)\(\s*['"]([^'"]+)['"]/);
  if (m) return pageFromName(files, m[1]);
  m = text.match(/\bview\(\s*['"]([\w.-]+)['"]/);
  if (m) return bladeView(files, m[1]);
  return undefined;
}
function laravelPage(base, files, stmt) {
  let m;
  const direct = renderTarget(files, stmt);
  if (direct) return direct;
  if ((m = stmt.match(/Route::view\(\s*['"][^'"]*['"]\s*,\s*['"]([\w.-]+)['"]/))) return bladeView(files, m[1]);
  if ((m = stmt.match(/\[\s*\\?([\w\\]+)::class\s*,\s*['"](\w+)['"]\s*\]/))) {
    const cls = m[1].split('\\').pop(); const file = byBaseName(files, `${cls}.php`).find((f) => f.includes('/'));
    const src = file ? read(base, file) || '' : '';
    const at = src.search(new RegExp(`function\\s+${m[2]}\\s*\\(`));
    if (at >= 0) { const rest = src.slice(at + 8); const body = rest.slice(0, (rest.search(/\bfunction\s+\w+\s*\(/) + 1 || rest.length + 1) - 1); return renderTarget(files, body); }
    return undefined;
  }
  if ((m = stmt.match(/,\s*\\?([\w\\]+)::class\s*\)/))) {
    const kebab = m[1].split('\\').pop().replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    return bladeView(files, `livewire.${kebab}`);
  }
  return undefined;
}
// RouteServiceProvider: ->prefix('api/v1')->group(base_path|module_path(..., '/routes/api.php'))
const providerPrefixCache = new Map();
function laravelFilePrefix(base, files, routeFile) {
  if (!providerPrefixCache.has(base)) {
    const map = [];
    for (const f of files.filter((x) => /RouteServiceProvider\.php$|bootstrap\/app\.php$/.test(x))) {
      const t = read(base, f) || '';
      for (const m of t.matchAll(/prefix\(\s*['"]([^'"]+)['"]\s*\)[^;]*?->group\([^;]*?['"]\/?(routes\/[\w.-]+\.php)['"]/g)) map.push({ dir: f.replace(/(app\/Providers|bootstrap)\/.*$/, ''), file: m[2], prefix: m[1] });
    }
    providerPrefixCache.set(base, map);
  }
  const hit = providerPrefixCache.get(base).find((x) => routeFile === x.dir + x.file);
  return hit ? hit.prefix : '';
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
  if (/(^|\/)(auth|login|register|registration|signup|sign-up|password|giris|kayit|uye-ol|sifre|sifremi-unuttum)(\/|\.)/.test(p)) return 'auth';
  if (/(^|\/)pages\/app\/|(^|\/)(dashboard|panel|settings|account|\(app\)|\(dashboard\))(\/|\.)/.test(p)) return 'panel';
  if (/(^|\/)(marketing|landing|\(marketing\)|\(site\)|public|blog|legal|pricing|fiyatlar|welcome|home|features?|ozellikler|privacy|gizlilik|terms|kosullar|kvkk|docs|demo|contact|iletisim|about|hakkimizda|security|guvenlik|solutions|cozumler)(\/|\.)/.test(p)) return 'marketing';
  if (/(^|\/)templates\/([^/]+\/)?index\.html$/.test(p)) return 'marketing';
  // Next app router: kökteki ya da (grup) altındaki page dosyası ana sayfadır
  if (/(^|\/)app\/(\([^/)]+\)\/)?page\.(tsx|jsx|js|ts)$/.test(p)) return 'marketing';
  return 'other';
}
function detectSurfaces(base, files) {
  const pageFiles = files.filter((f) =>
    (/(^|\/)(pages|views|screens|app)\/.*\.(tsx|jsx|vue|svelte|astro|blade\.php)$/i.test(f)
      // Django/Jinja şablonları: e-posta, parça ve iskelet şablonları sayfa değildir
      || (/(^|\/)templates\/.*\.html$/.test(f) && !/(^|\/)(emails?|mail|partials?|includes?|components?|layouts?|snippets)\//.test(f) && !/(^|\/)(base|layout|_[^/]*)\.html$/.test(f)))
    && !/\.(test|spec|stories)\./.test(f) && !/components\//.test(f));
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
  const byLang = {}; const unparsed = [];
  for (const f of files) {
    const php = f.match(/(?:^|\/)lang\/([a-z]{2}(?:[-_][A-Za-z]{2})?)\/([^/]+)\.php$/);
    const m = php || f.match(/(?:^|\/)(?:locales|lang|i18n|messages)\/([a-z]{2}(?:[-_][A-Za-z]{2})?)\/([^/]+)\.json$/) || f.match(/(?:^|\/)(?:locales|lang|messages)\/([a-z]{2}(?:[-_][A-Za-z]{2})?)\.json$/);
    if (!m) continue;
    // Tam yerel koduna göre kova: tr_TR → tr-TR
    const [l0, r0] = m[1].split(/[-_]/); const lang = r0 ? `${l0.toLowerCase()}-${r0.toUpperCase()}` : l0.toLowerCase();
    const ns = m[2] || '_';
    const raw = read(base, f) || '';
    const j = php ? parseLangPhp(raw) : readJson(base, f);
    const empty = php ? /return\s*(?:array\s*\(\s*\)|\[\s*\])\s*;/i.test(raw) : /^\s*\{\s*\}\s*$/.test(raw);
    if (!j || (!Object.keys(j).length && !empty)) { unparsed.push(f); continue; }
    (byLang[lang] ??= {})[ns] = { file: f, keys: flatten(j) };
  }
  const langs = Object.keys(byLang);
  // Yalın kod + bölge ikizi tek dil; en-US + en-GB iki dil.
  const groups = {};
  for (const l of langs) (groups[normLang(l)] ??= []).push(l);
  const languages = Object.values(groups).flatMap((g) => { const regions = g.filter((l) => l.includes('-')); return regions.length >= 2 ? regions : [g.find((l) => !l.includes('-')) || regions[0]]; });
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
  return { languages, locales: langs, unparsed, namespaces: Object.fromEntries(langs.map((l) => [l, Object.fromEntries(Object.entries(byLang[l]).map(([ns, v]) => [ns, { file: v.file, key_count: Object.keys(v.keys).length }]))])), parity_issues: parity, _raw: byLang };
}

// ---------- 6. Vitrin iddia adayları + statik sayı/fiyat ----------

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
      if (tags.length) candidates.push({ source: 'hardcoded', file: `${f}:${lineOf(t, m.index)}`, text: s.slice(0, 240), tags });
    }
    for (const m of t.matchAll(/([₺$€]\s?\d[\d.,]*|\d[\d.,]*\s?(?:TL|USD|₺))/g)) candidates.push({ source: 'hardcoded', file: `${f}:${lineOf(t, m.index)}`, text: m[1], tags: ['money', 'static_price_candidate'] });
  }
  const skipped = [];
  if (!surfaces.marketing.length && !candidates.length) skipped.push({ part: 'claims:storefront', reason: 'vitrin sayfası tanınmadı; sayfalara gömülü iddialar kontrol edilmedi (--landing ya da --url ile verilebilir)' });
  return { claim_candidates: candidates, hardcoded_text_in_marketing_pages: hard.slice(0, 300), hardcoded_text_count: hard.length, coverage: { skipped } };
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
  const configPlans = files.filter((f) => (/config\/.*(plan|pricing|billing|subscription)\w*\.(php|ts|js|json)$/i.test(f)
    || /(^|\/)(plans?|pricing|tiers?|packages?)\.(ts|js|mjs|json|py|rb)$/i.test(f)) && !/\.(test|spec)\.|(^|\/)tests?\/|(^|\/)(package|composer)\.json$/.test(f));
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
    const push = (column, type, f, txt, idx) => { if (!planColumns.some((c) => c.table === t.name && c.column === column)) planColumns.push({ table: t.name, column, type, file: `${f}:${lineOf(txt, idx)}` }); };
    const tn = t.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Drizzle: pgTable('plans', { maxSeats: integer('max_seats'), ... }) — veritabanı sütun adı alınır.
    for (const f of files.filter((x) => /\.(ts|js|mjs)$/.test(x))) {
      const txt = read(base, f); if (!txt || !/(pg|sqlite|mysql)Table\(/.test(txt)) continue;
      for (const b of txt.matchAll(new RegExp(`(?:pg|sqlite|mysql)Table\\(\\s*['"]${tn}['"]\\s*,\\s*\\{`, 'g'))) {
        const start = b.index + b[0].length; let depth = 1, i = start;
        for (; i < txt.length && depth; i++) { if (txt[i] === '{') depth++; else if (txt[i] === '}') depth--; }
        for (const m of txt.slice(start, i).matchAll(/(\w+)\s*:\s*(\w+)\(\s*['"](\w+)['"]/g)) push(m[3], m[2], f, txt, start + m.index);
      }
    }
    // SQL: CREATE TABLE plans ( ... );
    for (const f of files.filter((x) => x.endsWith('.sql'))) {
      const txt = read(base, f) || '';
      for (const b of txt.matchAll(new RegExp(`CREATE TABLE(?: IF NOT EXISTS)?\\s+["\`]?${tn}["\`]?\\s*\\(([\\s\\S]*?)\\)\\s*;`, 'gi'))) {
        for (const m of b[1].matchAll(/(?:^|,)\s*["`]?(\w+)["`]?\s+(\w+)/g)) {
          if (/^(primary|foreign|unique|constraint|check|key|index)$/i.test(m[1])) continue;
          push(m[1], m[2], f, txt, b.index);
        }
      }
    }
    // Django: class Plan(models.Model): alan = models.IntegerField(...)
    for (const f of files.filter((x) => /models\.py$/.test(x))) {
      const txt = read(base, f) || '';
      const b = txt.match(new RegExp(`^class\\s+${tn}\\(.*models\\.Model\\):([\\s\\S]*?)(?=^class\\s|(?![\\s\\S]))`, 'm'));
      if (b) for (const m of b[1].matchAll(/^\s+(\w+)\s*=\s*models\.(\w+)/gm)) push(m[1], m[2], f, txt, b.index);
    }
  }
  // Plan tablosu bulundu ama sütunları okunamadıysa limit zorlaması "yok" değil, kontrol edilmedi.
  const pricingSkipped = planTableObjs.filter((t) => !planColumns.some((c) => c.table === t.name))
    .map((t) => ({ part: 'pricing:limit_columns', reason: `${t.name} tablosunun sütunları okunamadı (desteklenen: Laravel migration, Prisma, Drizzle, SQL, Django); limit zorlaması kontrol edilmedi` }));
  // Limit sütunu süzgeci panel.mjs ile ortak (account_id, discount_percent, country limit değildir).
  const limitCols = planColumns.filter((c) => planLimitColumn(c.column));
  const codeFiles = files.filter((x) => /\.(php|ts|tsx|js|py)$/.test(x) && !/migrations|\/tests?\/|\.test\.|\.spec\.|locales|seeders?|factories/.test(x));
  const enforcement = limitCols.map((c) => {
    const re = new RegExp(`\\b${c.column}\\b`);
    const refs = [];
    const defFile = String(c.file).replace(/:\d+$/, ''); // sütunun tanımlandığı şema dosyası kullanım sayılmaz
    for (const f of codeFiles) { if (f === defFile) continue; const txt = read(base, f); if (txt && re.test(txt)) { refs.push(f); if (refs.length >= 20) break; } }
    return { ...c, code_refs: refs.length, sample: refs.slice(0, 4) };
  });
  return { plan_tables: planTables, plan_config_files: configPlans, plan_columns: planColumns.length, coverage: { skipped: pricingSkipped }, limit_enforcement: enforcement, limit_symbols: Object.entries(byName).sort((a, b) => b[1].length - a[1].length).slice(0, 60).map(([name, fs_]) => ({ name, count: fs_.length, sample: fs_.slice(0, 3) })) };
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
    const rows = parseRegistry(t, f).filter((r) => r.sentences.length);
    if (rows.length >= 5) registries.push({ file: f, row_ids: rows.length, by_section: rows.reduce((a, r) => ((a[r.section] = (a[r.section] || 0) + 1), a), {}), sample: rows.slice(0, 8).map((r) => r.id), rows });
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
  // Bağlam belgesi türleri: kanıt defteri, kabul belgeleri, sahip iş kuyruğu, açılış listeleri, planlar
  const mdFiles = files.filter((f) => /\.md$/i.test(f) && !/(^|\/)(node_modules|vendor)\//.test(f));
  const ledgers = [];
  for (const f of mdFiles.filter((x) => /^docs\//.test(x))) {
    const t = read(base, f) || '';
    if (/^\s*(?:[-*+]\s+)?(?:\*\*)?(DOĞRULANDI|VERIFIED)(?:\*\*)?:/m.test(t) || /^\|\s*`[^`]+`\s*\|.*(DOĞRULANDI|VERIFIED)/m.test(t)) ledgers.push(parseLedger(t, f));
  }
  const docTypes = {
    evidence_ledgers: ledgers.map((l) => `${l.file} (${l.verified_ids.length} doğrulanmış)`),
    acceptance_docs: mdFiles.filter((f) => /(-kabul|acceptance|-uat|kabul-testi)[^/]*\.md$/i.test(f)).slice(0, 60),
    owner_queue: mdFiles.filter((f) => /(kullanici-is|sahip-is|owner-?(tasks?|todo|queue)|is-tarifi|founder-?todo|manual-?steps|launch-?checklist|acilis-?listesi|açılış)/i.test(f)).slice(0, 20),
    plans: mdFiles.filter((f) => /(^|\/)(plans?|superpowers\/plans|openspec\/changes)\//i.test(f)).length,
    specs: mdFiles.filter((f) => /(^|\/)(specs?|superpowers\/specs)\//i.test(f)).length,
  };
  return { context_docs: docs, marketing_docs: marketingDocs, claim_registries: registries.map(({ rows, ...r }) => r), _registry_rows: registries, _ledgers: ledgers, doc_types: docTypes, mcp_config_servers: mcp, agent_tooling: agentTooling };
}
function listDir(base, rel) { try { return fs.readdirSync(path.join(base, rel)); } catch { return []; } }

// ---------- 11. Evre + yaşam döngüsü sinyalleri ----------
function git(base, a) { try { return execFileSync('git', ['-C', base, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } }
function detectLifecycle(base, files, surfaces, routes, stack) {
  const commits = Number(git(base, ['rev-list', '--count', 'HEAD'])) || 0;
  const tags = git(base, ['tag']).split('\n').filter(Boolean);
  const roots = git(base, ['rev-list', '--max-parents=0', 'HEAD']).split('\n').filter(Boolean);
  const first = roots.map((r) => git(base, ['log', '-1', '--format=%as', r])).sort()[0] || '';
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
    recent_commit_subjects: recent.slice(0, 200),
  };
}

// ---------- 12. Test / kanıt dizini ----------
function detectEvidence(files) {
  const tests = files.filter((f) => /\.(php|ts|tsx|js|jsx|mjs|py|rb|go|dart)$/.test(f) && !/(^|\/)(fixtures?|__fixtures__|__snapshots__|stubs?|helpers?)\//.test(f) && !/(^|\/)(Pest|TestCase|bootstrap|setup|conftest)\.(php|ts|js|py)$/.test(f) && (/(^|\/)(tests?|__tests__|spec|e2e)\/.*(Test\.php|\.(test|spec)\.\w+|_test\.(py|go)|test_\w+\.py)$/.test(f) || /\.(test|spec)\.(ts|tsx|js|jsx|mjs)$|Test\.php$|_test\.(go|py)$|(^|\/)test_\w+\.py$/.test(f)));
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
  // Alt alanlar: büyük alanlarda sınıf adlarının ilk anlamlı sözcüğüyle kümeleme (Billing, Domain, Abuse…)
  const GENERIC = new Set(['Web', 'Api', 'Admin', 'Create', 'Update', 'Store', 'Show', 'Index', 'Delete', 'Get', 'Set', 'List', 'Base', 'Abstract', 'Http', 'Data', 'Support', 'Test', 'Feature', 'Unit', 'Fake', 'Concerns', 'Has', 'Is', 'Can', 'Handle', 'Process', 'Run', 'Send', 'Build', 'Make', 'Resolve', 'Ensure', 'Sync', 'Client', 'Account', 'Hosting', 'Core', 'App', 'Use', 'With']);
  const sub = {};
  for (const f of files) {
    const m = f.match(/(?:^|\/)(?:Modules|modules|apps|packages)\/([A-Za-z0-9_-]+)\/.*\/([A-Z][A-Za-z0-9]+)\.(php|tsx?|py)$/);
    if (!m) continue;
    const word = (m[2].match(/[A-Z][a-z0-9]+/g) || []).find((w) => !GENERIC.has(w));
    if (!word) continue;
    ((sub[m[1]] ??= {})[word] = (sub[m[1]][word] || 0) + 1);
  }
  const subareas = Object.fromEntries(Object.entries(sub).map(([k, v]) => [k, Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([n, c]) => `${n}(${c})`)]));
  return { areas: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([name, n]) => ({ name, files: n })), subareas, service_classes: [...new Set(services)].sort() };
}

// ---------- 13b. Roller (kitle ↔ rol matrisinin girdisi) ----------
function detectRoles(base, files) {
  // Kaynaklar: PHP/TS/Prisma/Dart enum, Python TextChoices/choices=, Rails enum (scripts/lib/modes.mjs)
  return extractRoles(files, (f) => read(base, f)).slice(0, 10);
}

// ---------- 13c. Durum izleri: "olay yok" ama aktivasyon/gelir durumu tutuluyor mu? ----------
// Ad parçaları (camelCase/_/-) üzerinden eşleşir: 'ram' AttributionParams'ı, 'log' Catalog'u yakalamasın.
const nameWords = (f) => path.basename(f).replace(/\.[^.]+$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const wordSet = (list) => { const s = new Set(list.split('|')); return { test: (f) => nameWords(f).some((w) => s.has(w) || s.has(w.replace(/s$/, ''))) }; };
const RESOURCE = wordSet('server|cpu|memory|ram|disk|bandwidth|resource|node|container|uptime|latency|monitor|monitoring|health');
function detectStateTraces(files, gates) {
  const pick = (re, not) => files.filter((f) => re.test(path.basename(f)) && (!not || !not.test(f)) && /\.(php|ts|tsx|py)$/.test(f) && !/(^|\/)tests?\/|\.test\./.test(f)).slice(0, 12);
  // Ölçümün üçüncü durumu: toplu metrik kodda var ama bayrak/hukuk onayıyla kapalı.
  const measurement_gates = (gates?.items || []).filter((g) => /measurement|analytics|tracking|attribution|olcum|ölçüm/i.test(g.key) && !/debug|verbose|log(s|ging)?\b/i.test(g.key) && (g.value === 'false' || g.kind === 'env-flag')).map((g) => ({ key: g.key, file: g.file, waits_for: g.waits_for })).slice(0, 10);
  return {
    activation: pick(/onboarding|activation|welcome|checklist|firstrun|getting.?started/i, wordSet('template|admin')),
    revenue: pick(/revenue|mrr|arr|earning|income|gelir/i),
    // Güçlü huni adları önce; genel 'metric' adları ancak yer kalırsa. Veri saklama (Audit/Log retention) huni değil.
    funnel_or_metrics: [...new Set([...pick(/funnel|conversion|attribution|cohort|measurement|kpi/i, RESOURCE), ...pick(/retention|metric|analytics(?!Event)/i, wordSet('server|cpu|memory|ram|disk|bandwidth|resource|node|container|uptime|latency|monitor|monitoring|health|audit|log|backup|cursor|point|row|resolution|cap|push'))])].slice(0, 12),
    resource_metrics: pick(/metric|usage|monitor/i).filter((f) => RESOURCE.test(f)),
    measurement_gates,
    note: 'Durum izi ≠ ölçüm. Huni izi + ölçüm kapısı varsa durum "toplu metrik kodda var, kapalı" olur.',
  };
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

// ---------- 15. Hızlı sinyaller (ajansız, 30 sn) ----------
// Deterministik ve kanıtlı; "kesin sorun" değil "bakılması gereken yer". Önem: 3 yüksek, 2 orta, 1 düşük.
// Panel yüzeyi sinyalleri: bilinmezlik bulgu değildir (önem 1 "doğrula"); API-only'de hiç sinyal yok.
function panelSignals(ps, add) {
  if (!ps || ps.coverage.skipped.some((s) => s.part === 'all')) return;
  const noAction = ps.empty_states.filter((e) => e.empty_branch !== 'var+eylem' && ps.pages.some((p) => p.file === e.page && (p.why === 'panel-yüzeyi' || p.why === 'auth-rota')));
  if (noAction.length) add('panel-empty-no-action', 2, `Panelde ${noAction.length} liste ekranı boşken sonraki adımı göstermiyor (${noAction.slice(0, 5).map((e) => `${e.page.split('/').pop()}: ${e.empty_branch === 'yok' ? 'boş durum yok' : 'eylem yok'}`).join(', ')}); yeni kullanıcı ilk değere buradan geçer.`, noAction.slice(0, 5).map((e) => e.evidence).join(', '));
  const hard = ps.limit_moments.filter((m) => m.ui === 'genel-hata' && m.confidence === 'plan');
  const unknown = ps.limit_moments.filter((m) => m.ui === 'bulunamadı' && m.confidence === 'plan');
  if (hard.length) add('limit-no-upgrade-path', 3, `${hard.length} plan limiti kullanıcıya yükseltme yolu göstermeden reddediyor (${hard.slice(0, 4).map((m) => m.check.symbol).join(', ')}); limit anı gelir anıdır.`, hard.slice(0, 4).map((m) => m.evidence).join(', '));
  else if (unknown.length) add('limit-no-upgrade-path', 1, `${unknown.length} plan limitinin ön yüzde nasıl göründüğü bulunamadı (${unknown.slice(0, 4).map((m) => m.check.symbol).join(', ')}); doğrula.`, unknown.slice(0, 4).map((m) => m.evidence).join(', '));
  const fs_ = ps.first_screen;
  if (fs_?.shows.paywall && fs_.free_path !== 'evet') {
    if (fs_.free_path === 'bilinmiyor') add('paywall-before-value', 1, `Kayıttan sonra ilk ekran ödeme (${fs_.after_signup}); ödemesiz yol olup olmadığı repodan anlaşılmıyor (plan verisi yok): doğrula.`, `${fs_.file || fs_.after_signup} (${fs_.via})`);
    else add('paywall-before-value', 3, `Kayıttan sonra ilk ekran ödeme (${fs_.after_signup}) ve ödemesiz ilk değer yolu yok: kullanıcı ürünü görmeden kart istenir.`, `${fs_.file || fs_.after_signup} (${fs_.via}); ödemesiz yol: ${fs_.free_path_evidence || '-'}`);
  }
  const strong = (ps.terms?.missing_in_panel || []).filter((t) => (ps.terms.storefront_top.find((x) => x.term === t)?.count || 0) >= 3);
  if (strong.length) add('term-drift', 1, `Vitrinin öne çıkardığı terimler panelde geçmiyor: ${strong.slice(0, 5).join(', ')} (eşanlam varsa .growth-context/glossary.yaml).`, `vitrin ilk terimler: ${ps.terms.storefront_top.slice(0, 5).map((x) => `${x.term}×${x.count}`).join(', ')}`);
  const t = ps.trust_entries;
  if (t && t.checked_files > 0 && !t.help && !t.support && !t.status && !t.security_2fa) add('panel-no-help', 1, 'Panel düzeninde/menüsünde yardım, destek, durum ya da 2FA girişi bulunamadı.', `${t.checked_files} düzen/menü dosyası tarandı`);
  const gaps = ps.coverage.skipped.filter((s) => s.part !== 'all' && !/^(mode|seo|content):/.test(s.part));
  if (gaps.length) add('panel-coverage-gap', 1, `Panel taramasında kontrol edilmeyen bölümler var (bu bölümler 0 değil, kontrol edilmedi: ajan elle doğrulasın): ${gaps.map((g) => `${g.part}: ${g.reason}`).join('; ')}.`, `yığın: ${ps.coverage.stack.join(', ')}`);
}
// Tür sinyalleri: önem 2 yalnız tür güveni yüksekse; orta güvende önem 1 ve metin "doğrula" ile biter.
function modeSignals(w, add) {
  const conf = (mode) => (w.product_modes?.modes || []).find((m) => m.mode === mode)?.confidence;
  const status = (mode, check) => (w.mode_checks?.[mode] || []).find((c) => c.check === check);
  const grade = (mode, text) => (conf(mode) === 'yüksek' ? [2, text] : [1, `${text}; doğrula`]);
  if (status('api', 'quickstart')?.status === 'yok') { const [sv, t] = grade('api', 'API var ama repoda ve dokümanda hızlı başlangıç (ilk çağrıya götüren kod örneği) bulunamadı'); add('api-no-quickstart', sv, t, 'quickstart: yok'); }
  if (status('api', 'key_path')?.status === 'yok') { const [sv, t] = grade('api', 'API var ama müşterinin anahtar alacağı yol (anahtar oluşturan yazma rotası) bulunamadı'); add('api-key-path-missing', sv, t, 'key_path: yok'); }
  if (status('mobile', 'deep_links')?.status === 'yok') add('mobile-no-deep-link', 1, 'Mobil uygulama var ama derin bağlantı (şema, universal link, app link) yapılandırması bulunamadı; web → uygulama geçişi kopuk olabilir.', 'deep_links: yok');
  if (status('mobile', 'store_links')?.status === 'yok') add('mobile-no-store-link', 2, 'Mobil uygulama var, vitrin var ama vitrinde mağaza bağlantısı (App Store / Google Play) bulunamadı; ziyaretçi uygulamaya geçemez.', 'store_links: yok');
  if (status('marketplace', 'two_sided_onboarding')?.status === 'yok') { const [sv, t] = grade('marketplace', 'Pazaryeri var ama satıcı tarafı kayıt/başvuru yolu bulunamadı; yalnız alıcı tarafı karşılanıyor olabilir'); add('marketplace-one-sided-onboarding', sv, t, 'two_sided_onboarding: yok'); }
  if (status('i18n', 'hreflang')?.status === 'yok') add('i18n-no-hreflang', 1, 'Çok dilli vitrin var ama hreflang (dil alternatifi) bulunamadı; arama motoru diller arası eşleştiremez.', 'hreflang: yok');
}
function quickSignals(w, family = []) {
  const sig = [];
  const add = (id, severity, text, evidence) => sig.push({ id, severity, text, evidence });
  const tr = w.state_traces || {};
  const mgates = tr.measurement_gates || [];
  panelSignals(w.panel_surfaces, add);
  modeSignals(w, add);
  seoSignals(w.seo, add);
  const measurementGated = mgates.length && (tr.funnel_or_metrics || []).length;
  if (measurementGated) add('measurement-gated', 3, `Toplu huni ölçümü kodda var ama kapalı (${mgates.map((g) => `${g.key}: ${g.waits_for}`).join(', ')}); açılmadan aktivasyon/gelir ölçülemez${w.analytics_events.count ? '' : '; olay gönderimi de yok'}. Eksik huni olayları: ${(w.tracking_plan?.events || []).filter((e) => e.applies && !e.exists).map((e) => e.event).join(', ') || '-'}.`, `ölçüm kapısı: ${mgates.map((g) => `${g.key} (${g.file})`).join(', ')}; huni kodu: ${tr.funnel_or_metrics.slice(0, 3).join(', ')}`);
  // Ölçüm kapısı sinyali olay yokluğunu da söylüyor: aynı şeyi ikinci sinyalle tekrarlama (brief'te 3 yer var).
  if (w.analytics_events.count === 0 && !measurementGated) {
    const hasTrace = (tr.activation?.length || 0) + (tr.revenue?.length || 0) > 0;
    const missing = (w.tracking_plan?.events || []).filter((e) => e.applies && !e.exists).map((e) => e.event);
    const mg = tr.measurement_gates || []; const funnelCode = (tr.funnel_or_metrics || []).length > 0;
    const text = funnelCode && mg.length ? `Toplu huni ölçümü kodda var ama kapalı (${mg.map((g) => `${g.key}: ${g.waits_for}`).join(', ')}); olay gönderimi de yok.` : hasTrace ? 'Kodda ürün içi dönüşüm olayı yok; aktivasyon/gelir DURUMU tutuluyor ama toplu huni metriği yok.' : 'Kodda ürün içi dönüşüm olayı yok: kayıt → ilk değer → ödeme hunisi ölçülemiyor.';
    add('no-conversion-events', 3, text, `analitik: ${w.stack.analytics.join(', ') || 'yok'}${mg.length ? `; ölçüm kapısı: ${mg.map((g) => `${g.key} (${g.file})`).join(', ')}; huni kodu: ${tr.funnel_or_metrics.slice(0, 3).join(', ')}` : ''}${hasTrace ? `; durum izi: ${[...(tr.activation || []), ...(tr.revenue || [])].slice(0, 3).join(', ')}` : ''}${missing.length ? `; eksik huni olayları: ${missing.join(', ')}` : ''}`);
  }
  if (w.api_auth?.items?.length) add('api-route-no-auth', 2, `${w.api_auth.items.length} API rotasında oturum/anahtar kontrolü görülmüyor ve kullanıcı kimliği istekten alınıyor; başkasının hesabına yazma ya da kredi harcama riski. Çatı düzeyinde koruma varsa doğrula.`, w.api_auth.items.slice(0, 3).map((x) => x.file).join(', '));
  if (Object.values(w.surfaces).every((x) => !x.count) && !w.topology.separate_landing) add('no-surfaces', 2, 'Hiç sayfa dosyası tanınmadı; vitrin, panel ve iddia kontrolleri yapılmadı (sessiz sıfır). Sayfa dizini alışılmışın dışındaysa bildirin; vitrin ayrı repo ise --landing, canlı site ise --url verin.', `taranan dosya: ${w.file_count}`);
  if (w.surfaces.panel.count > 0 && w.surfaces.marketing.count === 0 && !w.topology.separate_landing) add('no-storefront', 3, 'Panel var, vitrin bulunamadı (ayrı repo ise --landing, canlı site ise --url verin).', `panel sayfası: ${w.surfaces.panel.count}`);
  const unenforced = (w.pricing.limit_enforcement || []).filter((c) => c.code_refs === 0);
  if (unenforced.length) add('plan-limit-unreferenced', 3, `${unenforced.length} plan limiti sütunu migration dışında kodda hiç geçmiyor; vitrinde/katalogda vaat ediliyorsa zorlanmıyor olabilir.`, unenforced.slice(0, 5).map((c) => `${c.table}.${c.column} (${c.file})`).join(', '));
  const absolute = w.marketing_copy.claim_candidates.filter((c) => c.tags.includes('absolute'));
  if (absolute.length && !w.context.claim_registries.length) add('absolute-claims-no-registry', 2, `${absolute.length} mutlak iddia adayı (sınırsız/garanti/güvenli/KVKK…) var ve projede iddia kaydı yok.`, absolute.slice(0, 3).map((c) => `${c.file}:${c.key}`).join(', '));
  if (w.i18n.parity_issues.length) add('i18n-parity', 2, `${w.i18n.parity_issues.length} çeviri ad alanında diller arası eksik anahtar var; bir dildeki vaat diğerinde eksik olabilir.`, w.i18n.parity_issues.map((p) => `${p.namespace}(${p.counts.join('/')})`).join(', '));
  if (w.marketing_copy.hardcoded_text_count > 0 && w.i18n.languages.length > 1) add('hardcoded-storefront-copy', 2, `Çok dilli projede vitrin sayfalarına gömülü ${w.marketing_copy.hardcoded_text_count} metin var.`, w.marketing_copy.hardcoded_text_in_marketing_pages.slice(0, 3).map((h) => h.file).join(', '));
  const e = w.effort;
  if (e && e.commits >= 10) {
    const sf = e.layers.storefront || 0; const total = e.commits - e.hygiene_commits;
    if (total > 0 && sf / total < 0.1 && (w.lifecycle.lifecycle_guess === 'pre-launch?')) add('effort-away-from-storefront', 2, `Son 14 günde hijyen dışı ${total} commit'in yalnız ${sf}'i vitrine dokundu; açılış öncesi projede vitrin ve aktivasyon halkası geride kalıyor olabilir.`, Object.entries(e.layers).map(([k, v]) => `${k}:${v}`).join(', '));
    const admin = e.layers['admin/operator'] || 0;
    if (admin > sf * 2 && admin >= 10) add('effort-operator-heavy', 1, `Son 14 günde operatör/admin yüzeyine (${admin}) vitrinden (${sf}) çok daha fazla emek gitti.`, 'effort.layers');
    if (e.closed_born_commits >= 3) add('closed-capability-queue', 2, `Son 14 günde ${e.closed_born_commits} commit konusu "kapalı doğan" yetenek anlatıyor; kabul bekleyen yetenek kuyruğu büyüyor olabilir.`, 'effort.closed_born_commits');
    if (e.velocity.agent_swarm_signature) add('agent-swarm-velocity', 1, `Günde en çok ${e.velocity.max_per_day} commit: ajanla üretim imzası. Mühendislik kapasitesi kısıt değil; kısıt büyük olasılıkla insan/dış bağımlılık.`, 'effort.velocity');
  }
  if (w.tracking_plan?.consent?.risk) add('consent-risk', 2, `Vitrinde izleme pikseli (${w.tracking_plan.consent.pixels.map((p) => p.vendor).join(', ')}) var ama rıza (çerez/KVKK) bileşeni bulunamadı; pikseller rızasız yükleniyor olabilir.`, w.tracking_plan.consent.pixels.map((p) => p.file).join(', '));
  const g = w.gates;
  if (g?.count) {
    const guards = g.items.filter((x) => x.kind === 'launch-guard');
    const stubs = g.items.filter((x) => x.kind === 'stub-driver');
    const external = [...new Set([...guards, ...stubs].map((x) => x.waits_for).filter((k) => k !== 'sahip-kararı' && k !== 'belirsiz'))];
    if (guards.length || stubs.some((x) => /ödeme|mali/.test(x.waits_for))) add('launch-gate-external', 3, `Açılış ${guards.length} bekçi ve ${stubs.length} stub sürücüye bağlı; bekledikleri kanıt türleri: ${external.join(', ') || 'sahip kararı'}. Darboğaz kod dışında olabilir.`, [...guards, ...stubs].slice(0, 4).map((x) => `${x.key} (${x.file})`).join(', '));
    const flagsOff = g.items.filter((x) => x.kind === 'literal-flag' && x.value === 'false').length;
    if (flagsOff >= 3) add('closed-flags', 2, `${flagsOff} env'siz kapı bayrağı kapalı; bir kısmının kanıtı hazır olabilir ("yalnız bayrak kararı" en ucuz kazanımdır).`, g.items.filter((x) => x.kind === 'literal-flag' && x.value === 'false').slice(0, 4).map((x) => x.key).join(', '));
  }
  const cov = w.registry_coverage;
  if (cov?.approved_not_on_site?.length) add('approved-not-on-site', 3, `Kayıtta izinli ve kapalı olmayan ${cov.approved_not_on_site.length} iddia vitrinde geçmiyor: ürün olduğundan küçük satılıyor olabilir.`, cov.approved_not_on_site.slice(0, 5).map((x) => x.id).join(', '));
  if (cov?.invalid_ledger_marks?.length) add('ledger-mark-invalid', 2, `Kanıt defterinde ${cov.invalid_ledger_marks.length} işaret satır başında değil (madde imli/girintili); defter okuyucuları bunları doğrulanmış saymayabilir.`, cov.invalid_ledger_marks.slice(0, 3).map((x) => `${x.id} @ ${x.line}`).join(', '));
  if (cov?.registry_claims_evidence_missing?.length) add('registry-evidence-missing', 2, `${cov.registry_claims_evidence_missing.length} kayıt satırı defter kanıtı gösteriyor ama defterde geçerli DOĞRULANDI işareti yok.`, cov.registry_claims_evidence_missing.slice(0, 3).map((x) => x.id).join(', '));
  if (cov?.verified_not_in_registry?.length) add('verified-not-in-registry', 2, `Kanıt defterinde doğrulanmış ${cov.verified_not_in_registry.length} kimliğin kayıtta satırı yok (gizli değer adayı).`, cov.verified_not_in_registry.slice(0, 5).map((x) => x.id).join(', '));
  if (cov?.forbidden_terms_on_site?.length) add('forbidden-term-on-site', 2, `Kayıtta yasak/koşullu ${cov.forbidden_terms_on_site.length} konunun terimi vitrinde kapısız geçiyor (doğrula: anlatılıyor mu, yalnız anılıyor mu?).`, cov.forbidden_terms_on_site.slice(0, 3).map((x) => `${x.id}:${x.term} @ ${x.where}`).join(', '));
  if (cov?.on_site_not_approved?.length) add('on-site-not-approved', 3, `Koşullu/yasak ${cov.on_site_not_approved.length} kayıt satırının cümlesi vitrinde geçiyor gibi.`, cov.on_site_not_approved.slice(0, 3).map((x) => `${x.id} @ ${x.where}`).join(', '));
  if (!w.context.context_docs.some((d) => /product-marketing|PRODUCT/i.test(d))) add('no-product-context', 1, 'Ürün/konumlandırma bağlam dosyası yok; pazarlama skilleri her seferinde baştan sorar.', 'context_docs');
  for (const r of (w.tool_recommendations?.recommendations || []).filter((x) => ['analytics', 'live_chat'].includes(x.need) && !sig.some((s) => s.id === 'no-conversion-events' && x.need === 'analytics'))) add(`missing-${r.need}`, 1, r.signal, r.options.join(' / '));
  if (family.length) familySignals(family, add, { primarySignals: sig });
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
function scan(base, role, opts = {}) {
  const t0 = Date.now();
  const files = walk(base);
  const stack = detectStack(base, files);
  const routes = detectRoutes(base, files, stack);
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
  const effortRaw = git(base, ['log', '--since=14.days', '--name-only', '--format=%x01%h|%as|%s']);
  const effort = effortMap(effortRaw, effortBucket, readCellRules(OUT));
  const gates = detectGates(files, (f) => read(base, f), lineOf);
  const roles = detectRoles(base, files);
  const stateTraces = detectStateTraces(files, gates);
  const rdB = (f) => read(base, f);
  // Sıra: panel kapsamı -> tür tespiti (API-only kanıtı kapsamdan okunur) -> tür kontrolleri -> ölçüm planı.
  // Ayrı vitrin deposu panel sayılmaz: panel taraması atlanır.
  const panelSurfaces = role === 'landing' ? undefined : buildPanelSurfaces({ surfaces, routes, files, rd: rdB, limitColumns: (pricing.limit_enforcement || []).map((c) => c.column), gates, stack });
  const detected = detectModes({ files, rd: rdB, routes, stack, schema, roles, i18n, panelCoverage: panelSurfaces?.coverage || null });
  // Landing taramasında yalnız i18n türü çalışır; sonucu ana taramayla birleşir.
  const productModes = role === 'landing' ? { modes: detected.modes.filter((m) => m.mode === 'i18n'), unchecked: detected.unchecked.filter((u) => u.mode === 'i18n') } : detected;
  const hasStorefront = surfaces.marketing.length > 0 || role === 'landing' || Boolean(opts.hasLanding);
  const mc = modeChecks({ modes: productModes.modes, files, rd: rdB, routes, stack, marketingFiles: surfaces.marketing, hasStorefront, i18n });
  const trackingPlan = buildTrackingPlan({ files, routes, events, stack, planTables: pricing.plan_tables, stateTraces, marketingFiles: surfaces.marketing, rd: rdB, modes: productModes.modes });
  const coverage = context._registry_rows.length ? registryCoverage({
    registries: context._registry_rows,
    storefrontTexts: [
      ...Object.entries(i18n._raw).flatMap(([lang, nss]) => Object.entries(nss).filter(([ns]) => /^(marketing|landing|home|welcome|pricing|public|site|website|features?|seo|blog|agency|ajans|security|guvenlik|help|yardim|status|durum|faq|sss|docs|legal)$/i.test(ns)).flatMap(([, v]) => Object.entries(v.keys).filter(([, val]) => typeof val === 'string').map(([k, val]) => ({ text: val, where: `${v.file}#${k}` })))),
      ...surfaces.marketing.map((f) => ({ text: (read(base, f) || '').replace(/<[^>]+>/g, ' '), where: f })),
    ],
    storefrontCode: surfaces.marketing.map((f) => ({ file: f, text: read(base, f) || '' })),
    ledgers: context._ledgers,
  }) : null;
  delete context._registry_rows; delete context._ledgers;
  let depsText = '';
  for (const f of files.filter((x) => /(^|\/)(package\.json|composer\.json|requirements[^/]*\.txt|pyproject\.toml|go\.mod|Gemfile)$/.test(x) && !x.includes('/fixtures/'))) depsText += (read(base, f) || '') + '\n';
  for (const f of surfaces.marketing.concat(files.filter((x) => /(^|\/)(app|main|layout|_app|_document|root)\.(tsx|jsx|blade\.php)$|views\/layouts\/|PublicLayout/.test(x)))) depsText += (read(base, f) || '').slice(0, 20000) + '\n';
  const toolRecs = recommendTools({ stack, depsText, analyticsEventCount: events.length, flagCount: flags.length, files: files.filter((x) => /sitemap|status/i.test(path.basename(x))), contactText: depsText });
  const texts = collectTexts({ i18nRaw: i18n._raw, marketingFiles: surfaces.marketing, panelFiles: panelSurfaces ? panelSurfaces.pages.map((p) => p.file) : [], rd: rdB, stack });
  delete i18n._raw;
  return {
    role, root: base, file_count: files.length, nested_repos_skipped: NESTED_REPOS.get(base) || [], scan_ms: Date.now() - t0,
    stack, lifecycle, topology: { monorepo: files.some((f) => /^(apps|packages)\/[^/]+\/package\.json$/.test(f)) || Boolean(readJson(base, 'package.json')?.workspaces), separate_landing: Boolean(LANDING) },
    domains, surfaces: Object.fromEntries(Object.entries(surfaces).map(([k, v]) => [k, { count: v.length, files: v }])),
    routes: { count: routes.length, web: routes.filter((r) => r.kind === 'web'), api: routes.filter((r) => r.kind === 'api') },
    api_auth: unauthApiRoutes({ routes, rd: (f) => read(base, f), files }),
    schema: { table_count: schema.length, tables: schema },
    i18n, marketing_copy: copy, flags: { count: flags.length, items: flags }, pricing,
    analytics_events: { count: events.length, items: events.slice(0, 200) }, context,
    evidence: { test_count: evidence.test_count },
    effort, gates, roles, state_traces: stateTraces, tracking_plan: trackingPlan, registry_coverage: coverage, tool_recommendations: toolRecs,
    panel_surfaces: panelSurfaces,
    product_modes: productModes, mode_checks: mc.checks,
    _mode_hints: mc.hints, _evidence_tests: evidence.tests, _storefront_texts: texts.storefront, _panel_texts: texts.panel,
    _files: files, _routes: routes,
  };
}

// Son işlemler: terimler, tür kontrollerini sonuçlandırma, kapsam birleştirme, ipucu temizliği.
// Metinler (_storefront_texts/_panel_texts) burada SİLİNMEZ: aile analizi onlara ihtiyaç duyar.
function finalizeWorkspace(w, { landing = null, liveSite = null, glossaryDirs = [OUT] } = {}) {
  {
    const ps = w.panel_surfaces;
    if (!ps.coverage.skipped.some((s) => s.part === 'all')) {
      const live = (liveSite?.pages || []).flatMap((p) => [p.title, ...(p.headings || []).map((h) => String(h).replace(/^h\d:\s*/, '')), ...(p.claim_candidates || []).map((c) => c.text || c)]).filter(Boolean).map((text) => ({ text, lang: textLang(text) }));
      ps.terms = termDrift({ storefrontTexts: [...w._storefront_texts, ...(landing?._storefront_texts || []), ...live], panelTexts: w._panel_texts, glossary: glossaryDirs.flatMap((d) => readGlossary(d)) });
      if (ps.terms.skipped) ps.coverage.skipped.push({ part: 'terms', reason: ps.terms.skipped });
      if (w.i18n.unparsed.length) ps.coverage.skipped.push({ part: 'terms', reason: `dil dosyası okunamadı: ${w.i18n.unparsed.slice(0, 5).join(', ')}` });
      if (glossaryDirs.some((d) => glossaryBroken(d))) ps.coverage.skipped.push({ part: 'terms', reason: 'glossary.yaml biçimi okunamadı (beklenen: - storefront: X / panel: Y)' });
    }
  }
  // Tür kontrolleri: landing + canlı site ipuçlarıyla sonuçlanır; landing'in i18n türü ana taramaya katılır.
  const pm = w.product_modes;
  if (landing?.product_modes.modes.length) {
    for (const m of landing.product_modes.modes) if (!pm.modes.some((x) => x.mode === m.mode)) { pm.modes.push(m); w.mode_checks[m.mode] = landing.mode_checks[m.mode] || []; }
    for (const u of landing.product_modes.unchecked) if (!pm.unchecked.some((x) => x.mode === u.mode && x.reason === u.reason)) pm.unchecked.push(u);
  }
  const hasStorefront = w.surfaces.marketing.count > 0 || Boolean(landing);
  w.mode_checks = finalizeModeChecks(w.mode_checks, { hints: [w._mode_hints, landing?._mode_hints], liveSite, hasStorefront });
  delete w._mode_hints;
  // Kontrol edilmedi olan her şey kapsama yazılır (sessiz sıfır yok); panel-coverage-gap bu kayıtları saymaz.
  const sk = w.panel_surfaces.coverage.skipped;
  for (const u of pm.unchecked) sk.push({ part: `mode:${u.mode}`, reason: u.reason });
  for (const [mode, list] of Object.entries(w.mode_checks)) for (const c of list) if (c.status === 'kontrol edilmedi') sk.push({ part: `mode:${mode}`, reason: `${c.check}: ${c.reason || 'kontrol edilmedi'}` });
}

const primary = scan(ROOT, LANDING ? 'panel' : 'workspace', { hasLanding: Boolean(LANDING) });
const landing = LANDING ? scan(LANDING, 'landing', { hasLanding: false }) : null;
const liveSite = args.url ? await scanLiveSite(String(args.url), CLAIM_PATTERNS, { allowPrivate: Boolean(args['allow-private']) }) : null;
finalizeWorkspace(primary, { landing, liveSite, glossaryDirs: [OUT] });
if (landing) delete landing._mode_hints;

// ---------- SEO / pSEO (ham rotalar; landing bağlamı yazmadan önce silinir) ----------
{
  const seoCtx = (w, dir) => ({ files: w._files, rd: (f) => read(dir, f), routes: w._routes || [], stack: w.stack, schema: w.schema?.tables || [] });
  primary.seo = analyzeSeo({
    primary: { ws: primary, ctx: seoCtx(primary, ROOT) },
    landing: landing ? { ws: landing, ctx: seoCtx(landing, LANDING) } : null,
    liveSite,
    classifySurface,
  });
  const sk = primary.panel_surfaces?.coverage?.skipped;
  if (sk) for (const e of primary.seo.coverage.skipped) if (!sk.some((x) => x.part === e.part && x.reason === e.reason)) sk.push({ part: e.part, reason: e.reason });
}

// ---------- İçerik tohumları (v0.5.1) ----------
{
  // Git yalnız tarama kökü git kökü ise okunur; GIT_* ortamı temizlenir.
  const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const gitOut = (a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: gitEnv, maxBuffer: 16 * 1024 * 1024 });
  let commits = null;
  try {
    if (gitOut(['-C', ROOT, 'rev-parse', '--show-prefix']).trim() === '') {
      commits = parseGitLog(gitOut(['-c', 'core.quotepath=false', '-C', ROOT, 'log', '--since=14.days', '--name-only', '--format=%x1e%h%x1f%s']));
    }
  } catch { commits = null; }
  const sources = [{ files: primary._files, rd: (f) => read(ROOT, f), pre: '' }];
  if (landing) sources.push({ files: landing._files, rd: (f) => read(LANDING, f), pre: 'landing:' });
  primary.content = contentSeeds({ w: primary, gitCommits: commits, existing: existingContent(sources) });
  const sk = primary.panel_surfaces?.coverage?.skipped;
  if (sk) for (const e of primary.content.coverage.skipped) if (!sk.some((x) => x.part === e.part && x.reason === e.reason)) sk.push({ part: e.part, reason: e.reason });
}

// ---------- ürün ailesi ----------
const FAMILY_ROOT_LABEL = (i, dir) => `r${i + 1} (${path.basename(dir)})`;
const toCtxRoutes = (w) => (w._routes || []).map((r) => {
  const m = String(r.file || '').match(/^(.*):(\d+)$/);
  return { method: String(r.method).toUpperCase(), path: r.path, file: m ? m[1] : r.file, line: m ? Number(m[2]) || 1 : 1 };
});
const mkCtx = (w, dir) => ({ files: w._files, rd: (f) => read(dir, f), routes: toCtxRoutes(w), stack: w.stack, schema: w.schema?.tables || [] });
const family = []; const related = [];
{
  const parsed = parseRelatedArg(args.related || [], ROOT);
  const entries = [];
  parsed.forEach((e, i) => {
    if (e.error) { process.stderr.write(`⚠ --related r${i + 1} (${path.basename(e.dir)}): ${e.error}; atlandı\n`); return; }
    entries.push({ ...e, i });
  });
  if (entries.length) {
    const pctx = mkCtx(primary, ROOT);
    const pfacts = collectFacts(pctx.files, pctx.rd, { routes: pctx.routes });
    const ptexts = [...primary._storefront_texts, ...primary._panel_texts];
    for (const e of entries) {
      const rw = scan(e.dir, 'related', { hasLanding: false });
      const gdir = path.join(e.dir, '.growth-context');
      finalizeWorkspace(rw, { landing: null, liveSite: null, glossaryDirs: [gdir] });
      const ctx = mkCtx(rw, e.dir);
      const facts = collectFacts(ctx.files, ctx.rd, { routes: ctx.routes });
      const glossary = [OUT, path.join(ROOT, '.growth-context'), gdir].flatMap((d) => readGlossary(d));
      const fam = analyzeFamily({
        index: e.i + 1,
        primary: { ws: primary, ctx: pctx, facts: pfacts, texts: ptexts },
        related: { ws: rw, ctx, facts, texts: [...rw._storefront_texts, ...rw._panel_texts], role: e.role, role_source: e.role_source },
        url: args.url && args.url !== true ? String(args.url) : null,
        glossary,
      });
      fam.name = path.basename(e.dir);
      family.push(fam);
      rw.root = FAMILY_ROOT_LABEL(e.i, e.dir);
      rw.quick_signals = quickSignals(rw);
      related.push(rw);
    }
  }
}
primary.quick_signals = quickSignals(primary, family);
primary.skill_handoffs = matchSkills(primary.quick_signals);
const overrides = readOverrides(OUT);

ensureSafeDir(OUT);
const evidenceIndex = { generated_by: `growth-compass scan ${VERSION}`, tests: primary._evidence_tests, landing_tests: landing?._evidence_tests || [] };
delete primary._evidence_tests; if (landing) delete landing._evidence_tests;
for (const w of [primary, landing, ...related]) if (w) { delete w._files; delete w._routes; delete w._storefront_texts; delete w._panel_texts; delete w._evidence_tests; }
const codeMap = {
  generated_by: `growth-compass scan-workspace ${VERSION}`,
  generated_at: new Date().toISOString(),
  principle: 'Bu dosya KANIT ADAYIDIR, hüküm değildir. Her bulgu dosya:satır taşır; anlamsal eşleştirmeyi (iddia ↔ kod) ajan yapar ve kanıtsız hüküm geçersizdir.',
  live_url: args.url || null,
  overrides,
  live_site: liveSite,
  workspace: primary,
  landing,
  family,
  related,
};
safeWrite(OUT, 'code-map.json', JSON.stringify(codeMap, null, 2));
safeWrite(OUT, 'evidence-index.json', JSON.stringify(evidenceIndex, null, 2));

// ---------- skor kartı (yalnız sayım; ad/yol/rota yok) ----------
{
  const { lang, fallback } = resolveLang(args.lang, process.env);
  const card = buildScorecard(codeMap, { lang, fallback, date: String(codeMap.generated_at).slice(0, 10), embedPath: badgeEmbedPath(ROOT, OUT) });
  safeWrite(OUT, 'scorecard.svg', card.svg);
  safeWrite(OUT, 'badge.svg', card.badge);
  safeWrite(OUT, 'scorecard.md', card.md);
}

// ---------- kompakt özet (ajan ÖNCE bunu okur; büyük JSON'a yalnız hedefli bakar) ----------
function summaryMd(w, title) {
  const out = [];
  const L = (s = '') => out.push(s);
  L(`## ${title}: \`${w.root}\``);
  L(`- Dosya: ${w.file_count} · tarama: ${w.scan_ms} ms`);
  if (w.nested_repos_skipped?.length) L(`- **Atlanan iç içe git deposu (${w.nested_repos_skipped.length}):** ${w.nested_repos_skipped.slice(0, 5).map((x) => `\`${x}\``).join(', ')}${w.nested_repos_skipped.length > 5 ? ' …' : ''} (ayrı proje sayılır; gerekiyorsa --related ile ver)`);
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
  if (w.api_auth) { if (w.api_auth.items.length) L(`- **Oturumsuz API rotası adayı:** ${w.api_auth.items.map((x) => `\`${x.path}\``).join(', ')}`); for (const k of w.api_auth.coverage.skipped) L(`  - kapsam: ${k.part} — ${k.reason}`); }
  L(`- **Fiyat/plan:** tablolar ${w.pricing.plan_tables.join(', ') || 'yok'} · config ${w.pricing.plan_config_files.join(', ') || 'yok'}`);
  for (const k of w.pricing.coverage?.skipped || []) L(`  - kapsam: ${k.part} — ${k.reason}`);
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
    const e = w.effort;
    L(`### Emek haritası — son ${e.window_days} gün: ${e.commits} commit, ${e.files_changed} dosya değişimi, hijyen ${e.hygiene_commits}, kapalı doğan ${e.closed_born_commits}`);
    L(`- Katman: ${Object.entries(e.layers).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
    L(`- Huni: ${Object.entries(e.funnel).map(([k, v]) => `${k} ${v}`).join(' · ')}${e.unknown_share >= 0.3 ? ` · ⚠ eşlenemeyen pay %${Math.round(e.unknown_share * 100)}: hücre sayılarını cell-rules.yaml ile düzeltmeden yorumlama` : ''}`);
    L(`- En yoğun hücreler: ${Object.entries(e.top_cells).slice(0, 8).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
    L(`- Hız: günde en çok ${e.velocity.max_per_day}, ortalama ${e.velocity.avg_per_day}. ${e.caveat}${e.rules_applied ? ` (cell-rules: ${e.rules_applied} kural)` : ' Eşlemeyi düzeltmek için: .growth-context/cell-rules.yaml'}`);
    L();
  }
  if (w.gates?.count) {
    L(`### Kapılar (kodda var, açık değil) — ${w.gates.count}: ${Object.entries(w.gates.by_kind).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
    L(`- Bekledikleri kanıt türü: ${Object.entries(w.gates.by_dependency).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
    for (const x of w.gates.items.filter((i) => i.kind === 'launch-guard' || i.kind === 'stub-driver')) L(`- **${x.kind}** ${x.key}${x.value ? ` = ${x.value}` : ''} → bekliyor: ${x.waits_for} · ${x.file}`);
    const lit = w.gates.items.filter((i) => i.kind === 'literal-flag' || i.kind === 'status');
    if (lit.length) L(`- Bayrak/durum: ${lit.slice(0, 25).map((x) => `${x.key}=${x.value}`).join(', ')}${lit.length > 25 ? ` … (+${lit.length - 25})` : ''}`);
    L();
  }
  if (w.tracking_plan) {
    const tp = w.tracking_plan;
    L(`### Ölçüm planı adayı (en fazla 8 huni olayı; ajan doğrular)`);
    for (const e of tp.events) L(`- ${e.exists ? '✅' : e.applies ? '⬜' : '—'} \`${e.event}\` (${e.cell})${e.existing.length ? ` var: ${e.existing.join(', ')}` : ''}${e.candidates.length ? ` · aday: ${e.candidates.join(', ')} [${e.confidence}]` : ''}${!e.applies || !e.candidates.length ? ` · ${e.why}` : ''}`);
    L(`- Rıza: piksel ${tp.consent.pixels.map((p) => `${p.vendor}@${p.file}`).join(', ') || 'yok'} · rıza bileşeni ${tp.consent.consent_components.length ? tp.consent.consent_components.join(', ') : 'yok'}${tp.consent.risk ? ' · ⚠ piksel rızasız yükleniyor olabilir' : ''}`);
    L();
  }
  if (w.registry_coverage) {
    const c = w.registry_coverage;
    L(`### Kayıt modu — ${c.registry_rows} kayıt satırı (${Object.entries(c.by_section).map(([k, v]) => `${k} ${v}`).join(', ')})`);
    L(`- **İzinli ama vitrinde yok (${c.approved_not_on_site.length}):** ${c.approved_not_on_site.slice(0, 15).map((x) => `\`${x.id}\``).join(', ') || '-'}`);
    L(`- **Defterde doğrulanmış, kayıtta yok (${c.verified_not_in_registry.length}):** ${c.verified_not_in_registry.slice(0, 10).map((x) => `\`${x.id}\``).join(', ') || '-'}`);
    L(`- **Kapılı (bayrak/koşul arkasında) koşullu/yasak cümle (${(c.on_site_gated || []).length}):** ${(c.on_site_gated || []).map((x) => `\`${x.id}\``).join(', ') || '-'}`);
    L(`- **Yasak konu terimi vitrinde (${(c.forbidden_terms_on_site || []).length}):** ${(c.forbidden_terms_on_site || []).slice(0, 10).map((x) => `\`${x.id}\`:${x.term}`).join(', ') || '-'}`);
    L(`- **Koşullu/yasak ama vitrinde kapısız geçiyor gibi (${c.on_site_not_approved.length}):** ${c.on_site_not_approved.slice(0, 10).map((x) => `\`${x.id}\``).join(', ') || '-'}`);
    L(`- Yöntem: ${c.method}`);
    L();
  }
  if (w.roles?.length) { L(`### Roller`); for (const r of w.roles) L(`- ${r.file}: ${r.values.join(', ')}`); L(); }
  if (w.domains.subareas && Object.keys(w.domains.subareas).length) { L(`### Alt alanlar (sınıf adlarından)`); for (const [k, v] of Object.entries(w.domains.subareas).slice(0, 6)) L(`- ${k}: ${v.join(', ')}`); L(); }
  if (w.context.doc_types) {
    const d = w.context.doc_types;
    L(`### Bağlam belgeleri`);
    L(`- Kanıt defterleri: ${d.evidence_ledgers.join(', ') || 'yok'}`);
    L(`- Kabul belgeleri: ${d.acceptance_docs.length}${d.acceptance_docs.length ? ` (ör. ${d.acceptance_docs.slice(0, 3).join(', ')})` : ''}`);
    L(`- **Sahip/dış iş kuyruğu:** ${d.owner_queue.join(', ') || 'bulunamadı'}`);
    L(`- Plan: ${d.plans} · spec: ${d.specs}`);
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
  if (w.panel_surfaces) {
    const ps = w.panel_surfaces; const cnt = (arr, k) => Object.entries(arr.reduce((a, x) => ((a[x[k]] = (a[x[k]] || 0) + 1), a), {})).map(([a, b]) => `${a} ${b}`).join(' · ') || '-';
    L('## Panel yüzeyleri');
    if (ps.coverage.skipped.some((s) => s.part === 'all')) L(`- ${ps.coverage.skipped[0].reason}`);
    else {
      L(`- Sayfalar: ${ps.counts.pages} (${cnt(ps.pages, 'why')}; adaptör: ${cnt(ps.pages, 'adapter')})`);
      L(`- Boş durumlar: ${cnt(ps.empty_states, 'empty_branch')}`);
      L(`- Limit anları: ${ps.counts.limit_moments} (${cnt(ps.limit_moments.map((m) => ({ k: `${m.ui}/${m.confidence}` })), 'k')})`);
      const f = ps.first_screen; L(`- İlk ekran: ${f.after_signup || 'izlenemedi'}${f.via ? ` (${f.via})` : ''} · ödeme duvarı: ${f.shows.paywall == null ? 'bilinmiyor' : f.shows.paywall ? 'evet' : 'hayır'} · ödemesiz yol: ${f.free_path}`);
      L(`- Terimler: ${ps.terms?.skipped || (ps.terms?.missing_in_panel.length ? `panelde yok: ${ps.terms.missing_in_panel.slice(0, 5).join(', ')}` : 'kayma yok')}`);
      const t = ps.trust_entries; if (!t.checked_files) L('- Güven girişleri: kontrol edilmedi (düzen/menü dosyası yok)'); else L(`- Güven girişleri: yardım ${t.help ? '✓' : '✗'} · destek ${t.support ? '✓' : '✗'} · durum ${t.status ? '✓' : '✗'} · 2FA ${t.security_2fa ? '✓' : '✗'}`);
    }
    L(`- Kapsam: şablon ${ps.coverage.adapters.templates.join(', ') || '-'} · rota ${ps.coverage.adapters.routes.join(', ') || '-'}${ps.coverage.skipped.length ? ` · kontrol edilmedi: ${ps.coverage.skipped.map((s) => `${s.part} (${s.reason})`).join('; ')}` : ''}`);
    L();
  }
  if (title === 'Çalışma alanı' && (w.product_modes.modes.length || w.product_modes.unchecked.length)) {
    L('## Ürün türleri');
    for (const m of w.product_modes.modes) {
      L(`- ${m.mode} (güven: ${m.confidence}) — kanıt: ${m.evidence.slice(0, 4).map((e) => e.ref ?? e).join('; ') || '-'}`);
      for (const c of w.mode_checks[m.mode] || []) L(`  - ${c.check}: ${c.status}${c.status === 'kontrol edilmedi' ? ` (${c.reason || '-'})` : ''}`);
    }
    for (const u of w.product_modes.unchecked) L(`- ${u.mode}: kontrol edilmedi (${u.reason})`);
    L();
  }
  L(`### Vitrin sayfaları`);
  for (const f of w.surfaces.marketing.files) L(`- ${f}`);
  L();
  L(`### Son 14 gün commit başlıkları (ilk 25; tamamı code-map.json → lifecycle.recent_commit_subjects)`);
  for (const c of w.lifecycle.recent_commit_subjects.slice(0, 25)) L(`- ${c}`);
  return out.join('\n');
}
function seoMd(seo) {
  const out = ['## SEO ve pSEO'];
  const items = seo.pseo.items;
  const ok = items.filter((c) => c.public === 'kanıtlı');
  out.push(`- pSEO adayı: ${items.length} (kanıtlı ${ok.length}, yayında ${items.filter((c) => c.published === true).length}, JSON-LD'li ${items.filter((c) => (c.jsonld_types || []).length).length})${seo.pseo.truncated ? ' · liste kısaltıldı' : ''}`);
  if (seo.geo) {
    const g = seo.geo;
    out.push(`- GEO (AI arama botları): llms.txt ${g.llms_txt ? `\`${g.llms_txt}\`` : 'yok'} · robots.txt ${g.robots_txt ? `\`${g.robots_txt}\`` : 'yok'}${g.all_crawlers_blocked ? ' · **tüm botlar engelli**' : ''}${g.ai_crawlers_blocked.length ? ` · engellenen AI botu: ${g.ai_crawlers_blocked.join(', ')}` : ''}`);
    for (const k of g.coverage.skipped) out.push(`  - kapsam: ${k.part} — ${k.reason}`);
  }
  for (const c of seo.checks) out.push(`- ${c.check}: ${c.status}${c.reason ? ` — ${c.reason}` : ''}`);
  return out.join('\n');
}
function contentMd(c) {
  const out = ['## İçerik tohumları'];
  const kinds = ['undersold', 'shipped', 'calculator', 'pseo_hub', 'stuck_screen'];
  for (const k of kinds) {
    const list = c.seeds.filter((s) => s.kind === k);
    out.push(`- ${k}: ${list.length}`);
    for (const s of list.slice(0, 3)) out.push(`  - \`${s.id}\` ${s.title_hint}${s.duplicate_of !== undefined ? ' (tekrar adayı)' : ''}`);
  }
  if (c.truncated) out.push(`- kesilen tohum: ${c.truncated}`);
  out.push(`- Mevcut içerik: ${c.existing.count === null ? 'bilinmiyor (kapsam notuna bak)' : `${c.existing.count} başlık`}`);
  for (const s of c.coverage.skipped) out.push(`- kapsam: ${s.part} — ${s.reason}`);
  return out.join('\n');
}
function familyMd() {
  const out = ['## Ürün ailesi'];
  family.forEach((f, i) => {
    out.push(`- ${related[i].root} — rol: ${f.role || 'bilinmiyor'} (${f.role_source})`);
    for (const c of f.checks) out.push(`  - ${c.check}: ${c.status}${c.reason ? ` — ${c.reason}` : ''}`);
  });
  return out.join('\n');
}
safeWrite(OUT, 'code-map.summary.md', [
  `# code-map özeti (growth-compass ${VERSION}, ${codeMap.generated_at})`,
  '',
  '> KANIT ADAYIDIR, hüküm değildir. Ayrıntı: `code-map.json` (hedefli oku), test listesi: `evidence-index.json`.',
  '',
  summaryMd(primary, 'Çalışma alanı'),
  '\n' + seoMd(primary.seo),
  '\n' + contentMd(primary.content),
  landing ? '\n' + summaryMd(landing, 'Ayrı vitrin') : '',
  family.length ? '\n' + familyMd() : '',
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
  if (family.length) {
    const fsig = (id) => w.quick_signals.filter((q) => q.id.startsWith('family-'));
    for (const f of family) {
      const br = f.checks.find((c) => c.check === 'bridge');
      L(`aile: ${f.label} ${f.role || 'rol bilinmiyor'} — köprü ${br?.status || '-'}, ${fsig().length} sinyal`);
    }
  }
  if (liveSite && !liveSite.error) L(`Canlı vitrin: ${liveSite.page_count} sayfa okundu (${liveSite.host})`);
  if (overrides.errors.length) L(`⚠ truth-overrides.yaml: ${overrides.errors.join('; ')}`);
  L(`kart: ${path.join(OUT, 'scorecard.svg')}`);
  L(`→ ${path.join(OUT, 'code-map.json')}`);
}
