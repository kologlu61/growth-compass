import fs from 'node:fs';
import path from 'node:path';
import { isEvidencePath } from './modes.mjs';
import { NOT_LIMIT } from './panel.mjs';

// Ürün ailesi (v0.4.2): ilişkili repo argümanı + repo başına tek geçişte olgu toplama.
// Saf mantık; scan-workspace.mjs'e bağımlı değil.

// ---------- 1. --related argümanı ----------
const ROLES = ['feeder', 'companion', 'admin', 'sdk'];
const MAX_RELATED = 3;

// Rol ayırıcı yalnız SON ':' ve yalnız ardından geçerli rol adı geliyorsa. 'C:\x' bölünmez.
export function splitRole(value) {
  const s = String(value);
  const i = s.lastIndexOf(':');
  if (i <= 0) return { dir: s, role: null, role_source: null };
  const tail = s.slice(i + 1);
  if (ROLES.includes(tail)) return { dir: s.slice(0, i), role: tail, role_source: 'kullanıcı' };
  const looksLikeRole = i > 1 && /^[A-Za-z][\w-]*$/.test(tail);
  return looksLikeRole ? { dir: s.slice(0, i), role: null, role_source: null, error: 'geçersiz rol' } : { dir: s, role: null, role_source: null };
}

const isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
const real = (d) => { try { return fs.realpathSync(d); } catch { return d; } };
function insideRoot(dir, root) {
  const rel = path.relative(real(root), real(dir));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// Hata iletilerinde mutlak yol yok.
export function parseRelatedArg(values = [], root = process.cwd()) {
  return values.map((v, i) => {
    const e = splitRole(v);
    const dir = path.resolve(root, e.dir);
    const entry = { dir, role: e.role, role_source: e.role_source };
    const error = e.error || (i >= MAX_RELATED ? `en çok ${MAX_RELATED} ilişkili repo` : !isDir(dir) ? 'klasör bulunamadı' : insideRoot(dir, root) ? '--root ile aynı ya da içinde' : null);
    if (error) entry.error = error;
    return entry;
  });
}

// ---------- 2. Yol normalleştirme ----------
// ${x} $x #{x} {x} {x?} :x [x] [...x] [[...x]] <int:x> <x> -> :p ; sorgu ve sondaki '/' atılır; küçük harf.
export function normPath(p) {
  let s = String(p ?? '').trim().replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i, '');
  s = s.replace(/\[\[\.\.\.[^\]]*\]\]|\[\.\.\.[^\]]*\]|\[[^\]]*\]|\$\{[^}]*\}|#\{[^}]*\}|\{\{[^}]*\}\}|\{[^}]*\}|<[^>]*>/g, ':p');
  s = s.replace(/[?#].*$/, '');
  s = s.replace(/(^|\/)\$[A-Za-z_]\w*/g, '$1:p').replace(/(^|\/):[A-Za-z_]\w*(?:\([^)]*\))?/g, '$1:p');
  s = ('/' + s).replace(/\/{2,}/g, '/').replace(/(.)\/+$/, '$1').toLowerCase();
  return s;
}

// ---------- 3. Olgu toplama ----------
const CODE_EXT = {
  js: /\.(?:m?js|cjs|jsx|tsx?|vue|svelte)$/i, dart: /\.dart$/i, py: /\.py$/i, php: /\.php$/i, go: /\.go$/i,
  jvm: /\.(?:kt|java)$/i, rb: /\.rb$/i,
};
const UNSUPPORTED_EXT = { swift: /\.swift$/i, rust: /\.rs$/i, csharp: /\.cs$/i, objc: /\.mm?$/i, scala: /\.scala$/i, elixir: /\.exs?$/i };
const UNSUPPORTED_CLIENT = /URLSession|URLRequest|Alamofire|reqwest::|ureq::|\bHttpClient\b|RestClient|Net::HTTP|\bhyper::|HttpWebRequest|OkHttpClient|HttpURLConnection/;
const COVERED_BY_EVENTS = /\.(?:tsx?|jsx?|vue|php|py|dart)$/i;
const langOf = (f) => Object.keys(CODE_EXT).find((k) => CODE_EXT[k].test(f)) || null;
const ENV_FILE = /(^|\/)\.env[\w.-]*$/;
const MANIFEST = /(^|\/)(package\.json|pubspec\.yaml|Gemfile|go\.mod|composer\.json|requirements[\w.-]*\.txt|Podfile|build\.gradle(\.kts)?|pyproject\.toml)$/;
const COMPILED = /\.min\.|\.bundle\.js$|(^|\/)public\/(build|assets|js)\//;
const LONG_LINE = /[^\n]{5001}/;
const METHODS = 'get|post|put|patch|delete|head|options|request';

const mkLine = (t) => {
  const starts = [0];
  for (let i = 0; i < t.length; i++) if (t.charCodeAt(i) === 10) starts.push(i + 1);
  return (idx) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= idx) lo = m; else hi = m - 1; } return lo + 1; };
};
const lastSeg = (expr) => String(expr).trim().replace(/^\$/, '').split(/[.\s]/).filter(Boolean).pop() || null;
const urlParts = (value) => {
  const m = String(value || '').match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#\s]+)([^?#\s]*)/i);
  return m ? { host: m[1].replace(/:\d+$/, '').toLowerCase(), path: normPath(m[2] || '/') } : { host: null, path: value && String(value).startsWith('/') ? normPath(value) : null };
};
const ENV_REF = /(?:process\.env\.|import\.meta\.env\.|os\.environ\.get\(\s*['"]|os\.environ\[\s*['"]|os\.(?:getenv|Getenv)\(\s*['"]|(?:env|getenv)\(\s*['"]|ENV\.fetch\(\s*['"]|ENV\[\s*['"]|dotenv\.env\[\s*['"]|String\.fromEnvironment\(\s*['"])([A-Za-z_][\w.]*)/;
const LEAD_INTERP = /^(?:\$\{([^}]+)\}|\{\$([^}]+)\}|#\{([^}]+)\}|\{([^}]+)\}|\$([A-Za-z_]\w*))/;

// Tırnaklı dizeyi oku (önek harfi f/r/b dahil). { s, quote, end } ya da null.
function readString(t, i) {
  let j = i;
  if (/[frbu]/i.test(t[j]) && /['"`]/.test(t[j + 1] || '')) j++;
  const q = t[j];
  if (!/['"`]/.test(q || '')) return null;
  let k = j + 1;
  while (k < t.length && t[k] !== q && t[k] !== '\n') k += t[k] === '\\' ? 2 : 1;
  return t[k] === q ? { s: t.slice(j + 1, k), quote: q, end: k + 1 } : null;
}

// Dize -> { base, host, path } (path: normalize edilmiş, base'den sonraki literal kısım)
function fromString(s, { interp = true } = {}) {
  const abs = s.match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#\s]+)((?:#\{[^}]*\}|[^?#\s])*)/i);
  if (abs) {
    if (/[${#]/.test(abs[1])) { const m = abs[1].match(LEAD_INTERP); return { base: m ? lastSeg(m[1] || m[2] || m[3] || m[4] || m[5]) : null, host: null, path: normPath(abs[2] || '/') }; }
    return { base: null, host: abs[1].replace(/:\d+$/, '').toLowerCase(), path: normPath(abs[2] || '/') };
  }
  const lead = interp ? s.match(LEAD_INTERP) : null;
  if (lead) return { base: lastSeg(lead[1] || lead[2] || lead[3] || lead[4] || lead[5]), host: null, path: normPath(s.slice(lead[0].length) || '/') };
  return { base: null, host: null, path: normPath(s) };
}

// Çağrı argümanı: literal, 'IDENT + "/x"', env('X') . '/x', Go Sprintf("%s/x", base)
function parseArg(t, i, lang) {
  let j = i; while (/\s/.test(t[j] || '')) j++;
  const sprintf = t.slice(j).match(/^fmt\.Sprintf\(\s*"%s([^"]*)"\s*,\s*([\w.]+)/);
  if (sprintf) return { raw: sprintf[0], base: lastSeg(sprintf[2]), host: null, path: normPath(sprintf[1] || '/') };
  const lit = readString(t, j);
  if (lit) {
    const interp = lang !== 'js' || lit.quote === '`';
    const r = fromString(lit.s, { interp });
    return { raw: t.slice(j, lit.end), ...r };
  }
  const concat = t.slice(j, j + 240).match(/^((?:(?:env|config|getenv|os\.getenv|os\.Getenv)\(\s*['"][^'"]+['"][^)]*\))|[$\w.]+)\s*[+.]\s*(['"`])([^'"`\n]*)\2/);
  if (concat) {
    const envKey = concat[1].match(/\(\s*['"]([^'"]+)['"]/);
    const base = envKey ? envKey[1] : lastSeg(concat[1]);
    return { raw: concat[0], base, host: null, path: normPath(concat[3] || '/') };
  }
  return null;
}

function newFacts() { return { cands: [], calls: [], bases: [], analytics: null, errorCodes: [], opens: [], authDeps: [], ownRoutes: [], skipped: [] }; }

function addBase(F, b) { F.bases.push({ name: b.name, value: b.value ?? null, host: null, path: null, kind: b.kind, ref: b.ref ?? null, file: b.file, line: b.line }); }

// Taban URL bağları: env dosyaları, sabitler, env'den atanan değişkenler, istemci kurucuları
function scanBases(F, f, t, lang, line) {
  if (ENV_FILE.test(f)) {
    for (const m of t.matchAll(/^[ \t]*(?:export[ \t]+)?([A-Z][A-Z0-9_]*)[ \t]*=[ \t]*(.*)$/gm)) {
      if (!/URL|URI|HOST|ENDPOINT|BASE|API/.test(m[1])) continue;
      const v = m[2].replace(/\s+#.*$/, '').trim().replace(/^['"]|['"]$/g, '');
      addBase(F, { name: m[1], value: v || null, kind: 'env', file: f, line: line(m.index) });
    }
    return;
  }
  for (const m of t.matchAll(/\b([A-Za-z_]\w*)\s*(?::\s*[\w<>?[\]]+\s*)?:?=\s*(['"`])((?:https?:\/\/|\/)[^'"`\s]*)\2/g)) {
    const abs = /^https?:/.test(m[3]);
    if (!abs && !/BASE|API|URL|HOST|ENDPOINT/i.test(m[1])) continue;
    addBase(F, { name: m[1], value: m[3], kind: 'const', file: f, line: line(m.index) });
  }
  for (const m of t.matchAll(/\b([A-Za-z_]\w*)\s*=\s*(?:os\.environ\.get\(|os\.environ\[|os\.getenv\(|os\.Getenv\(|process\.env\.|import\.meta\.env\.|getenv\(|env\(|ENV\.fetch\(|ENV\[)\s*['"]?([A-Z][A-Z0-9_]*)['"]?(?:\s*,\s*['"](https?:\/\/[^'"]+)['"])?/g)) {
    if (!/URL|URI|HOST|ENDPOINT|BASE|API/.test(m[2])) continue;
    addBase(F, { name: m[1], value: m[3] || null, ref: m[2], kind: 'const', file: f, line: line(m.index) });
  }
  const ctor = lang === 'js' ? /(?:\b([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?(?:axios\.create|new\s+[A-Z]\w*)\(\s*\{([^}]{0,400})\})/g
    : lang === 'dart' ? /\b(\w*[dD]io\w*)\s*=\s*Dio\(\s*(?:BaseOptions\()?([^;]{0,300})/g
      : lang === 'rb' ? /\b(\w+)\s*=\s*Faraday\.new\(\s*([^)]{0,200})/g : null;
  if (ctor) {
    for (const m of t.matchAll(ctor)) {
      const k = m[2].match(/\b(?:baseURL|baseUrl|base_url|url)\s*[:=]\s*/i);
      if (!k) continue;
      const rest = m[2].slice(k.index + k[0].length);
      const lit = readString(rest, 0);
      const env = rest.match(ENV_REF) || (!lit ? rest.match(/^([A-Za-z_]\w*)/) : null);
      addBase(F, { name: m[1], value: lit ? lit.s : null, ref: !lit && env ? env[1] : null, kind: 'client', file: f, line: line(m.index) });
    }
  }
  for (const m of t.matchAll(/\.baseUrl\(\s*"([^"]+)"/g)) if (lang === 'jvm') addBase(F, { name: 'retrofit', value: m[1], kind: 'client', file: f, line: line(m.index) });
}

// İstemci çağrıları
function pushCall(F, f, line, idx, method, a, boundName, interpCtx) {
  if (!a) return;
  const base = a.base || boundName || null;
  F.calls.push({ method: method.toUpperCase(), raw: a.raw, path: a.path, base, host: a.host, file: f, line: line(idx), ...interpCtx });
}
const bodyMethod = (t, i) => (t.slice(i, i + 300).match(/\bmethod\s*[:=]\s*['"](\w+)['"]/i) || [])[1] || 'GET';

// Başka dosyada bağlanmış olabilecek <ident>.<m>('…') çağrıları; tur sonunda tabanı olanlar tutulur.
function scanCandidates(F, f, t, line, lang, skip) {
  const re = new RegExp(`\\b([A-Za-z_$][\\w$]*)\\.(get|post|put|patch|delete|request)(?:<[^>]*>)?\\(\\s*`, 'g');
  for (const m of t.matchAll(re)) {
    if (skip.has(m[1]) || (lang === 'dart' && /dio/i.test(m[1]))) continue;
    const a = parseArg(t, m.index + m[0].length, lang);
    if (a) F.cands.push({ method: (m[2] === 'request' ? bodyMethod(t, m.index) : m[2]).toUpperCase(), raw: a.raw, path: a.path, base: m[1], host: a.host, file: f, line: line(m.index) });
  }
}

function scanCallsJs(F, f, t, line, bound) {
  for (const m of t.matchAll(/\bfetch\(\s*/g)) pushCall(F, f, line, m.index, bodyMethod(t, m.index + m[0].length), parseArg(t, m.index + m[0].length, 'js'), null);
  for (const m of t.matchAll(new RegExp(`\\b(?:axios|ky|got|http|https)\\.(${METHODS})\\(\\s*`, 'g'))) {
    const a = parseArg(t, m.index + m[0].length, 'js');
    pushCall(F, f, line, m.index, m[1] === 'request' ? bodyMethod(t, m.index) : m[1], a, null);
  }
  if (bound.size) {
    const re = new RegExp(`\\b(${[...bound].map((x) => x.replace(/[$]/g, '\\$')).join('|')})\\.(${METHODS})\\(\\s*`, 'g');
    for (const m of t.matchAll(re)) {
      if (/^(?:axios|ky|got|http|https)$/.test(m[1])) continue;
      pushCall(F, f, line, m.index, m[2] === 'request' ? bodyMethod(t, m.index) : m[2], parseArg(t, m.index + m[0].length, 'js'), m[1]);
    }
  }
}

function scanCallsDart(F, f, t, line, bound) {
  const seen = new Set();
  for (const m of t.matchAll(new RegExp(`\\bhttp\\.(get|post|put|patch|delete)\\(\\s*Uri\\.parse\\(\\s*`, 'g'))) { seen.add(m.index + m[0].length); pushCall(F, f, line, m.index, m[1], parseArg(t, m.index + m[0].length, 'dart'), null); }
  for (const m of t.matchAll(/\b(\w*[dD]io\w*)\.(get|post|put|patch|delete|request)(?:<[^>]*>)?\(\s*/g)) {
    const a = parseArg(t, m.index + m[0].length, 'dart');
    if (bound.has(m[1])) pushCall(F, f, line, m.index, m[2], a, m[1]);
    else if (a) F.cands.push({ method: m[2].toUpperCase(), raw: a.raw, path: a.path, base: m[1], host: a.host, file: f, line: line(m.index), fallback: true });
  }
  for (const m of t.matchAll(/\bUri\.parse\(\s*/g)) if (!seen.has(m.index + m[0].length)) pushCall(F, f, line, m.index, 'ANY', parseArg(t, m.index + m[0].length, 'dart'), null);
}

function scanCallsOther(F, f, t, line, lang, bound) {
  const each = (re, fn) => { for (const m of t.matchAll(re)) fn(m, m.index + m[0].length); };
  if (lang === 'py') each(/\b(?:requests|httpx)\.(get|post|put|patch|delete|head|request)\(\s*/g, (m, e) => pushCall(F, f, line, m.index, m[1] === 'request' ? (parseArgMethod(t, e) || 'GET') : m[1], parseArg(t, m[1] === 'request' ? skipFirstArg(t, e) : e, 'py'), null));
  if (lang === 'php') {
    each(/\bHttp::(?:\w+\([^)]*\)->)*(get|post|put|patch|delete|head)\(\s*/g, (m, e) => pushCall(F, f, line, m.index, m[1], parseArg(t, e, 'php'), null));
    each(/->request\(\s*['"](\w+)['"]\s*,\s*/g, (m, e) => pushCall(F, f, line, m.index, m[1], parseArg(t, e, 'php'), null));
    each(/\$(?:client|http|guzzle)\w*->(get|post|put|patch|delete)\(\s*/g, (m, e) => pushCall(F, f, line, m.index, m[1], parseArg(t, e, 'php'), null));
  }
  if (lang === 'go') {
    each(/\bhttp\.NewRequest(?:WithContext)?\(\s*(?:\w+\s*,\s*)?(?:"(\w+)"|http\.Method(\w+))\s*,\s*/g, (m, e) => pushCall(F, f, line, m.index, m[1] || m[2], parseArg(t, e, 'go'), null));
    each(/\bhttp\.(Get|Post|PostForm|Head)\(\s*/g, (m, e) => pushCall(F, f, line, m.index, m[1] === 'PostForm' ? 'POST' : m[1], parseArg(t, e, 'go'), null));
  }
  if (lang === 'jvm') {
    const only = bound.has('retrofit') ? 'retrofit' : null;
    each(/@(GET|POST|PUT|PATCH|DELETE)\(\s*(?:value\s*=\s*)?(?=")/g, (m, e) => pushCall(F, f, line, m.index, m[1], parseArg(t, e, 'jvm'), only));
  }
  if (lang === 'rb') {
    each(/\b(?:HTTParty|Faraday)\.(get|post|put|patch|delete)\(\s*/g, (m, e) => pushCall(F, f, line, m.index, m[1], parseArg(t, e, 'rb'), null));
    if (bound.size) each(new RegExp(`\\b(${[...bound].join('|')})\\.(get|post|put|patch|delete)\\(\\s*`, 'g'), (m, e) => pushCall(F, f, line, m.index, m[2], parseArg(t, e, 'rb'), m[1]));
  }
}
const skipFirstArg = (t, i) => { const m = t.slice(i, i + 40).match(/^\s*['"]\w+['"]\s*,\s*/); return m ? i + m[0].length : i; };
const parseArgMethod = (t, i) => (t.slice(i, i + 40).match(/^\s*['"](\w+)['"]/) || [])[1];

// Dış bağlantı hedefleri
function scanOpens(F, f, t, line) {
  const push = (idx, raw) => { const r = fromString(raw); F.opens.push({ url: raw, host: r.host, path: r.path, file: f, line: line(idx) }); };
  for (const m of t.matchAll(/\bhref\s*=\s*["'](https?:\/\/[^"']+)["']/g)) push(m.index, m[1]);
  for (const m of t.matchAll(/\b(?:openExternal|window\.open|launchUrl|Linking\.openURL|shell\.openExternal)\(\s*(?:Uri\.parse\(\s*)?/g)) {
    const lit = readString(t, m.index + m[0].length);
    if (lit) push(m.index, lit.s);
  }
}

// Kimlik sağlayıcı bağımlılıkları
const AUTH_DEPS = [
  ['clerk', /@clerk\/|\bclerk[-_]/i], ['auth0', /\bauth0\b/i], ['firebase-auth', /firebase_auth|@firebase\/auth|firebase-admin/i],
  ['supabase', /@supabase\/|supabase_flutter|supabase-py/i], ['cognito', /amazon-cognito|aws-amplify/i], ['workos', /@workos/i], ['stytch', /\bstytch\b/i],
];
const ANALYTICS_DEP = /posthog[\w@/.-]*|mixpanel[\w@/.-]*|@segment\/[\w-]+|analytics-(?:node|python|go|next)|amplitude[\w@/.-]*|@vercel\/analytics|plausible[\w@/.-]*|firebase[_-]analytics|@firebase\/analytics|Firebase\/Analytics|react-ga4?/gi;

function scanManifest(F, A, f, t) {
  for (const [provider, re] of AUTH_DEPS) { const m = t.match(re); if (m) F.authDeps.push({ provider, name: m[0], file: f }); }
  for (const m of t.matchAll(ANALYTICS_DEP)) if (!A.deps.some((d) => d.name === m[0].toLowerCase() && d.file === f)) A.deps.push({ name: m[0].toLowerCase(), file: f });
}

// Analitik: snippet, çağrı sayısı, devre dışı kanıtı, ortak anahtar ipucu
const SNIPPETS = [
  ['gtag', /googletagmanager\.com\/gtag|\bgtag\(\s*['"]config['"]/], ['plausible', /plausible\.io\/js|data-domain\s*=/], ['posthog', /\bposthog\.init\(/],
  ['vercel', /<Analytics\b[^>]*\/?>|@vercel\/analytics\/react/],
];
const CALL_PATS = [/\b(?:posthog|analytics|mixpanel|amplitude|segment)\.(?:capture|track)\(/g, /\bgtag\(\s*['"]event['"]/g, /\bfbq\(\s*['"]track/g, /\bdataLayer\.push\(\s*\{\s*event/g, /\.logEvent\(/g, /\b(?:track|trackEvent)\(\s*['"][a-z]/g, /(?<!posthog|analytics|mixpanel|amplitude|segment)\.capture\(\s*['"]/g];
const FALSE_LIT = String.raw`(?:false|False)\b(?!\s*(?:\?\?|\|\||&&|or\b))`;
const DISABLED_CONST = new RegExp(String.raw`\b(?:[A-Z][A-Z0-9]*_)*(?:ANALYTICS|TELEMETRY|TRACKING)(?:_[A-Z0-9]+)*\s*(?::\s*[\w<>?]+\s*)?[=:]\s*` + FALSE_LIT, 'g');
const DISABLED_DECL = new RegExp(String.raw`\b(?:const|let|var|final|val)\s+(?:[\w<>?]+\s+)?([a-z_]\w*)\s*(?::\s*[\w<>?]+\s*)?=\s*` + FALSE_LIT, 'g');
const camelFlag = (n) => /(analytics|telemetry|tracking)/i.test(n) && /(Enabled|Available|On)$/.test(n);
const DEF = /(?:\bfunction\s+|\bvoid\s+|\bfun\s+|\bfunc\s+|\bconst\s+|\blet\s+|\bvar\s+|\bdef\s+)(track|capture|logEvent|trackEvent)\b/g;
const KEY_HINT = /\.identify\(|\b(?:capture|track|logEvent|setUserId|setUserProperty)\([^)]{0,200}\b(?:user|account)_?[iI]d\b/g;

function scanAnalyticsCode(A, f, t, line) {
  for (const [kind, re] of SNIPPETS) { const m = t.match(re); if (m) A.snippets.push({ kind, file: f, line: line(m.index) }); }
  for (const re of CALL_PATS) for (const m of t.matchAll(re)) { if (!/function|def |func |void /.test(lineText(t, m.index))) { A.calls++; if (A.call_sample.length < 5) A.call_sample.push({ file: f, line: line(m.index) }); } }
  for (const m of t.matchAll(DISABLED_CONST)) A.disabled.push({ kind: 'flag', file: f, line: line(m.index) });
  for (const m of t.matchAll(DISABLED_DECL)) if (camelFlag(m[1])) A.disabled.push({ kind: 'flag', file: f, line: line(m.index) });
  for (const m of t.matchAll(KEY_HINT)) A.shared_key_hint.push({ file: f, line: line(m.index) });
  for (const m of t.matchAll(DEF)) {
    const rest = t.slice(m.index + m[0].length, m.index + m[0].length + 300);
    const empty = /^[^{\n;]*\)[^{\n;]*\{\s*(?:\/\/[^\n]*)?\s*\}/.test(rest) || /^[^{\n;]*=>\s*\{\s*\}/.test(rest) || /^[^\n]*:\s*\n?\s*(?:pass|\.\.\.)\s*(?:\n|$)/.test(rest);
    A.defs.push({ file: f, line: line(m.index), empty });
  }
}
const lineText = (t, i) => t.slice(t.lastIndexOf('\n', i - 1) + 1, (t.indexOf('\n', i) + 1 || t.length + 1) - 1);

// Hata kodu (ödeme/limit) literalleri
const CODE_KEY = /\b(?:code|error|type|reason|error_code|errorCode)['"]?\s*(?:===?|=>|:|=)\s*['"]([A-Za-z][\w.:-]{2,63})['"]/g;
const EXC_ARG = /(?:throw\s+new\s+\w+|raise\s+\w+|abort)\(\s*['"]([A-Za-z][\w.:-]{2,63})['"]/g;
const EXC_THROW = /(?:throw\s+new|raise)\s+([A-Z][A-Za-z0-9]{3,63})\b/g;
const EXC_DECL = /\bclass\s+([A-Z][A-Za-z0-9]{3,63})\s*(?:extends\s+[\w.]*(?:Exception|Error)\b|\(\s*[\w.]*(?:Exception|Error)\s*\))/g;
const LIMIT_WORD = /^(?:limit|quota|trial|upgrade|card|plan|seat|paywall|subscription)s?$/;
export const normCode = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[-.:\s]+/g, '_').toLowerCase();
function limitCode(raw, srcLine) {
  const c = normCode(raw);
  if (/(_id|_at)$/.test(c) || /rate_limit|upload_limit|throttle/.test(c) || NOT_LIMIT.test(srcLine) || NOT_LIMIT.test(c)) return null;
  const words = c.split('_');
  return words.length >= 2 && words.some((w) => LIMIT_WORD.test(w)) ? c : null;
}
function scanErrorCodes(F, f, t, line) {
  for (const re of [CODE_KEY, EXC_ARG, EXC_THROW, EXC_DECL]) {
    for (const m of t.matchAll(re)) {
      const c = limitCode(m[1], lineText(t, m.index));
      if (c) F.errorCodes.push({ code: c, file: f, line: line(m.index) });
    }
  }
}

const readable = (f, rd) => {
  if (!isEvidencePath(f) || COMPILED.test(f)) return null;
  const t = rd(f);
  return typeof t === 'string' && !LONG_LINE.test(t) ? t : null;
};

function resolveBases(F) {
  const byName = (n, file) => F.bases.find((b) => b.name === n && b.file === file) || F.bases.find((b) => b.name === n);
  for (const b of F.bases) {
    let v = b.value;
    if (v == null && b.ref) { const r = byName(b.ref, b.file); v = r && r !== b ? r.value : null; }
    Object.assign(b, urlParts(v), { value: v ?? null });
  }
  // Çağrıda kullanılan ama bağı olmayan env/ad: değersiz kayıt
  for (const c of F.calls) {
    if (c.base && !F.bases.some((b) => b.name === c.base)) F.bases.push({ name: c.base, value: null, host: null, path: null, kind: 'env', ref: null, file: c.file, line: c.line });
    if (c.base && !c.host) c.host = byName(c.base, c.file)?.host ?? null;
  }
}

function scanErrorExtras(F, f, t, line) {
  for (const m of t.matchAll(/\bpayment_required\b|\bstatus(?:Code)?\(\s*402\b|\b402\b\s*[:,)]|=\s*402\b/g)) { F.handles402.push({ file: f, line: line(m.index) }); break; }
}

export function collectFacts(files = [], rd = () => null, { routes = [] } = {}) {
  const F = newFacts();
  F.handles402 = [];
  const A = { deps: [], snippets: [], calls: 0, call_sample: [], disabled: [], shared_key_hint: [], defs: [], uncovered_langs: [] };
  const unreadable = [];
  const unsupported = new Map();
  const uncovered = new Set();
  const isCode = (f) => Object.values(CODE_EXT).some((re) => re.test(f)) || Object.values(UNSUPPORTED_EXT).some((re) => re.test(f));
  for (const f of files) {
    const t = readable(f, rd);
    if (ENV_FILE.test(f) && isEvidencePath(f)) { const e = rd(f); if (typeof e === 'string') scanBases(F, f, e, null, mkLine(e)); continue; }
    if (t == null) { if (isEvidencePath(f) && !COMPILED.test(f) && isCode(f) && rd(f) == null) unreadable.push(f); continue; }
    const line = mkLine(t);
    if (MANIFEST.test(f)) { scanManifest(F, A, f, t); continue; }
    const lang = langOf(f);
    if (!lang) {
      const ul = Object.keys(UNSUPPORTED_EXT).find((k) => UNSUPPORTED_EXT[k].test(f));
      if (ul) { uncovered.add(ul); if (UNSUPPORTED_CLIENT.test(t)) unsupported.set(ul, f); scanAnalyticsCode(A, f, t, line); }
      if (/\.(html?|erb|twig|blade\.php)$/i.test(f)) { scanOpens(F, f, t, line); scanAnalyticsCode(A, f, t, line); }
      continue;
    }
    if (!COVERED_BY_EVENTS.test(f)) uncovered.add(lang);
    scanBases(F, f, t, lang, line);
    const bound = new Set(F.bases.filter((b) => b.file === f && b.kind !== 'env').map((b) => b.name));
    if (lang === 'js') scanCallsJs(F, f, t, line, bound);
    else if (lang === 'dart') scanCallsDart(F, f, t, line, bound);
    else scanCallsOther(F, f, t, line, lang, bound);
    if (lang === 'js' || lang === 'dart' || lang === 'rb') scanCandidates(F, f, t, line, lang, new Set([...bound, 'axios', 'ky', 'got', 'http', 'https']));
    scanOpens(F, f, t, line);
    if (!/(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[a-z]+$/.test(f)) { scanErrorCodes(F, f, t, line); scanAnalyticsCode(A, f, t, line); scanErrorExtras(F, f, t, line); }
  }
  A.uncovered_langs = [...uncovered].sort();
  const defs = A.defs; delete A.defs;
  if (defs.length === 1 && defs[0].empty) A.disabled.push({ kind: 'empty_track', file: defs[0].file, line: defs[0].line });
  F.analytics = A;
  const clients = new Set(F.bases.filter((b) => b.kind !== 'env').map((b) => b.name));
  for (const { fallback, ...c } of F.cands) {
    if (clients.has(c.base)) F.calls.push(c);
    else if (fallback) F.calls.push({ ...c, base: null });
  }
  delete F.cands;
  resolveBases(F);
  F.ownRoutes = routes.slice();
  for (const l of unsupported.keys()) F.skipped.push({ part: 'family:bridge', reason: `bu dil için istemci deseni yok (${l})` });
  if (unreadable.length) F.skipped.push({ part: 'family:bridge', reason: `${unreadable.length} kaynak dosya okunamadı (boyut sınırı)` });
  return F;
}
