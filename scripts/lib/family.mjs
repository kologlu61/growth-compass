import fs from 'node:fs';
import path from 'node:path';
import { isEvidencePath, normName, SDK_MANIFEST } from './modes.mjs';
import { nounCandidates, stem } from './terms.mjs';
import { NOT_LIMIT, ROUTE_ADAPTED } from './panel.mjs';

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
export const COMPILED = /\.min\.|\.bundle\.js$|(^|\/)public\/(build|assets|js)\//;
export const TEST_CODE = /(^|\/)(?:tests?|__tests__|spec|e2e|benchmarks?|fixtures?|mocks?|__mocks__|stories)\/|\.(?:test|spec|stories|bench)\.[a-z]+$|(^|\/)smoke[-_]test/i;
const LONG_LINE_LEN = 5000;
// Doğrusal tarama: 5000 karakterden uzun satır var mı (erken çıkış).
const hasLongLine = (t) => {
  let i = 0;
  while (i < t.length) {
    const nl = t.indexOf('\n', i);
    const end = nl === -1 ? t.length : nl;
    if (end - i > LONG_LINE_LEN) return true;
    if (nl === -1) return false;
    i = nl + 1;
  }
  return false;
};
const TEMPLATE_EXT = /\.(?:html?|erb|twig|blade\.php)$/i;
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

// "/a/" + x + "/b" birleştirmesini argüman sonuna dek yürür (iç içe, dize farkındalıklı).
// { text, end, partial } | null (literalin ardından '+' yoksa). Literaller aynen eklenir, literal olmayan işlenen bir ':p' segmentidir.
function walkConcat(t, lit) {
  let i = lit.end; while (/[ \t]/.test(t[i] || '')) i++;
  if (t[i] !== '+') return null;
  const ops = []; let cur = ''; let depth = 0; let q = null; const limit = Math.min(t.length, lit.end + 400);
  let k = i + 1; let closed = false;
  for (; k < limit; k++) {
    const c = t[k];
    if (q) { cur += c; if (c === '\\') cur += t[++k] || ''; else if (c === q) q = null; continue; }
    if (/['"`]/.test(c)) { q = c; cur += c; continue; }
    if ('([{'.includes(c)) { depth++; cur += c; continue; }
    if (depth === 0 && (c === ',' || c === ')' || c === ']' || c === '}' || c === ';' || c === '\n')) { closed = true; break; }
    if (')]}'.includes(c)) { depth--; cur += c; continue; }
    if (c === '+' && depth === 0) { ops.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) ops.push(cur.trim());
  const end = k;
  if (!closed && k >= limit && k < t.length) return { text: lit.s, end, partial: true };
  let acc = lit.s; let partial = false; let prevDyn = false;
  for (const op of ops) {
    if (acc.includes('?')) break;
    const l = op.match(/^(['"`])((?:[^\\]|\\.)*?)\1$/);
    if (l) { if (prevDyn && !/^[/?]/.test(l[2]) && l[2] !== '') { partial = true; break; } acc += l[2]; prevDyn = false; continue; }
    if (!op || prevDyn || !/\/$/.test(acc)) { partial = true; break; }
    acc += ':p'; prevDyn = true;
  }
  return { text: acc.split('?')[0], end, partial };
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
    const cat = walkConcat(t, lit);
    if (cat) {
      const w = cat.partial ? r : fromString(cat.text, { interp });
      return { raw: t.slice(j, cat.end), ...w, ...(cat.partial ? { partial: true } : {}) };
    }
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

function newFacts() { return { _w: { defs: new Map(), cands: [] }, cands: [], calls: [], bases: [], analytics: null, errorCodes: [], opens: [], authDeps: [], ownRoutes: [], skipped: [] }; }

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
  F.calls.push({ method: method.toUpperCase(), raw: a.raw, path: a.path, base, host: a.host, file: f, line: line(idx), ...(a.partial ? { partial: true } : {}), ...interpCtx });
}
const bodyMethod = (t, i) => (t.slice(i, i + 300).match(/\bmethod\s*[:=]\s*['"](\w+)['"]/i) || [])[1] || 'GET';

// Başka dosyada bağlanmış olabilecek <ident>.<m>('…') çağrıları; tur sonunda tabanı olanlar tutulur.
function scanCandidates(F, f, t, line, lang, skip) {
  const re = new RegExp(`\\b([A-Za-z_$][\\w$]*)\\.(get|post|put|patch|delete|request)(?:<[^>]*>)?\\(\\s*`, 'g');
  for (const m of t.matchAll(re)) {
    if (skip.has(m[1]) || (lang === 'dart' && /dio/i.test(m[1]))) continue;
    const a = parseArg(t, m.index + m[0].length, lang);
    if (a) F.cands.push({ method: (m[2] === 'request' ? bodyMethod(t, m.index) : m[2]).toUpperCase(), raw: a.raw, path: a.path, base: m[1], host: a.host, file: f, line: line(m.index), ...(a.partial ? { partial: true } : {}) });
  }
}

// Yerel istek sarmalayıcıları: ilk parametresi yol olan ve gövdesinde `${taban}${yol}` ile fetch/axios çağıran işlev.
// Nesne yöntemi olarak bildirilen sarmalayıcılar (apiClient = { request(path) {} }) kapsam dışı: atlanır.
const WRAP_PARAM = 'path|url|endpoint|route|p|uri|pathname';
const WRAP_DEF = [
  new RegExp(String.raw`\bfunction\s+([A-Za-z_$][\w$]*)\s*(?:<[^(]*>)?\(\s*(${WRAP_PARAM})\b`, 'g'),
  new RegExp(String.raw`\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+?)?=\s*(?:async\s+)?(?:function\s*[\w$]*\s*)?(?:<[^(]*>\s*)?\(\s*(${WRAP_PARAM})\b`, 'g'),
];
function bodyOf(t, start) {
  let from = start;
  for (let i = start, d = 1; i < Math.min(t.length, start + 2000); i++) { if (t[i] === '(') d++; else if (t[i] === ')' && --d === 0) { from = i + 1; break; } }
  const arrow = t.indexOf('=>', from); const brace = t.indexOf('{', from);
  const inline = arrow !== -1 && arrow - from < 300 && !/^\s*\{/.test(t.slice(arrow + 2, arrow + 40)) && (brace === -1 || brace > arrow);
  const win = t.slice(from, from + 12000).split('\n').slice(0, inline ? 5 : 200).join('\n');
  if (inline) return win;
  const o = win.indexOf('{'); if (o === -1) return win;
  let d = 0;
  for (let i = o; i < win.length; i++) { if (win[i] === '{') d++; else if (win[i] === '}' && --d === 0) return win.slice(o, i + 1); }
  return win;
}
const FETCH_LIKE = String.raw`(?:[\w$.?]*fetch[\w$.?]*|\((?:[^()]|\([^()]*\))*fetch(?:[^()]|\([^()]*\))*\)|[\w$]+\.request|axios)`;
function wrapperBase(t, body, param, at = Infinity) {
  const q = param.replace(/[$]/g, '\\$');
  const tpl = body.match(new RegExp(String.raw`${FETCH_LIKE}\s*\(\s*\x60\$\{([^}]+)\}\/?\$\{${q}\}`, 'i'));
  const cat = tpl ? null : body.match(new RegExp(String.raw`${FETCH_LIKE}\s*\(\s*([\w$.]+(?:\([^)]*\))?)\s*\+\s*${q}\b`, 'i'));
  const expr = ((tpl || cat) || [])[1];
  if (!expr) return null;
  const call = expr.match(/^([\w$.]+)\(/);
  if (call) return { name: lastSeg(call[1]), fn: lastSeg(call[1]) };
  const id = lastSeg(expr);
  const decls = [...t.matchAll(new RegExp(String.raw`\b(?:const|let|var)\s+${id.replace(/[$]/g, '\\$')}\s*=\s*(?:await\s+)?([A-Za-z_$][\w$.]*)\(`, 'g'))];
  // Aynı adlı birden çok bildirimde sarmalayıcıdan önceki en yakın (aynı ya da dış kapsam) bildirim.
  const before = decls.filter((d) => d.index < at);
  const decl = before.length ? before[before.length - 1] : decls[0];
  return decl ? { name: lastSeg(decl[1]), fn: lastSeg(decl[1]) } : { name: id, fn: null };
}
// Taban işlevinin döndürdüğü sabit yol soneki (`b + '/api/v1'`, `${x}/api/v1`).
function fnSuffix(t, fn) {
  const def = t.match(new RegExp(String.raw`(?:\bfunction\s+${fn}\b|\b(?:const|let|var)\s+${fn}\s*(?::[^=]+?)?=)`));
  if (!def) return null;
  const body = bodyOf(t, def.index + def[0].length);
  let suffix = null;
  for (const m of body.matchAll(/return\b[^;\n]*?(?:\+\s*['"](\/[\w\/.-]*)['"]|\$\{[^}]*\}(\/[\w\/.-]*)\x60)\s*;?/g)) suffix = m[1] || m[2];
  return suffix ? normPath(suffix) : null;
}
// Çağrının kendi parantezi içindeki metin (en çok 400 karakter).
function callArgs(t, from) {
  let d = 1;
  for (let i = from; i < Math.min(t.length, from + 400); i++) { if (t[i] === '(') d++; else if (t[i] === ')' && --d === 0) return t.slice(from, i); }
  return t.slice(from, from + 400);
}
function scanWrappers(F, f, t, line) {
  for (const re of WRAP_DEF) {
    for (const m of t.matchAll(re)) {
      if (F._w.defs.has(m[1])) continue;
      const wb = wrapperBase(t, bodyOf(t, m.index + m[0].length), m[2], m.index);
      if (!wb) continue;
      const base = wb.name;
      F._w.defs.set(m[1], base);
      let entry = F.bases.find((b) => b.name === base);
      if (!entry) { entry = { name: base, value: null, host: null, path: null, kind: 'client', ref: null, file: f, line: line(m.index) }; F.bases.push(entry); }
      const suffix = wb.fn ? fnSuffix(t, wb.fn) : null;
      if (suffix && !entry.suffix) entry.suffix = suffix;
    }
  }
  for (const m of t.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)(?:<[^()]*>)?\(\s*(?=['"\x60]\/)/g)) {
    const a = parseArg(t, m.index + m[0].length, 'js');
    if (!a) continue;
    const args = callArgs(t, m.index + m[0].length);
    const method = (args.match(/\bmethod\s*:\s*['"](\w+)['"]/) || [])[1] || 'GET';
    F._w.cands.push({ name: m[1], method: method.toUpperCase(), raw: a.raw, path: a.path, host: a.host, file: f, line: line(m.index), ...(a.partial ? { partial: true } : {}) });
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
    else if (a) F.cands.push({ method: m[2].toUpperCase(), raw: a.raw, path: a.path, base: m[1], host: a.host, file: f, line: line(m.index), fallback: true, ...(a.partial ? { partial: true } : {}) });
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

const isCodePath = (f) => Object.values(CODE_EXT).some((re) => re.test(f)) || Object.values(UNSUPPORTED_EXT).some((re) => re.test(f));
// Yoldan karar: yalnız kod, şablon, manifest ve env dosyaları okunur (ikili dosyalara rd çağrılmaz).
const relevantPath = (f) => isCodePath(f) || TEMPLATE_EXT.test(f) || MANIFEST.test(f) || ENV_FILE.test(f);

function resolveBases(F) {
  const byName = (n, file) => F.bases.find((b) => b.name === n && b.file === file) || F.bases.find((b) => b.name === n);
  for (const b of F.bases) {
    let v = b.value;
    if (v == null && b.ref) { const r = byName(b.ref, b.file); v = r && r !== b ? r.value : null; }
    Object.assign(b, urlParts(v), { value: v ?? null });
    if (v == null && b.suffix) b.path = b.suffix;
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
  for (const f of files) {
    if (!relevantPath(f) || !isEvidencePath(f) || COMPILED.test(f)) continue;
    const t = rd(f);
    if (ENV_FILE.test(f)) { if (typeof t === 'string' && !TEST_CODE.test(f)) scanBases(F, f, t, null, mkLine(t)); continue; }
    if (typeof t !== 'string') { if (isCodePath(f)) unreadable.push(f); continue; }
    if (hasLongLine(t)) continue;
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
    if (!TEST_CODE.test(f)) {
      scanBases(F, f, t, lang, line);
      const bound = new Set(F.bases.filter((b) => b.file === f && b.kind !== 'env').map((b) => b.name));
      if (lang === 'js') { scanCallsJs(F, f, t, line, bound); scanWrappers(F, f, t, line); }
      else if (lang === 'dart') scanCallsDart(F, f, t, line, bound);
      else scanCallsOther(F, f, t, line, lang, bound);
      if (lang === 'js' || lang === 'dart' || lang === 'rb') scanCandidates(F, f, t, line, lang, new Set([...bound, 'axios', 'ky', 'got', 'http', 'https']));
    }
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
  for (const c of F._w.cands) { const base = F._w.defs.get(c.name); if (base) { const { name, ...rest } = c; F.calls.push({ ...rest, base }); } }
  delete F._w;
  resolveBases(F);
  F.ownRoutes = routes.slice();
  for (const l of unsupported.keys()) F.skipped.push({ part: 'family:bridge', reason: `bu dil için istemci deseni yok (${l})` });
  if (unreadable.length) F.skipped.push({ part: 'family:bridge', reason: `${unreadable.length} kaynak dosya okunamadı (boyut sınırı)` });
  return F;
}

// ---------- 4. Host, köprü, sözleşme (Task 2) ----------
export const THIRD_PARTY_BASE = /stripe|github|openai|anthropic|google|aws|twilio|sendgrid|mailgun|slack|sentry|algolia|cloudinary|firebase|supabase/i;
const IGNORED_HOST = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|.*\.test|.*\.local|example\.(?:com|org|net)|.*\.example)$/i;
export const isIgnoredHost = (h) => !h || IGNORED_HOST.test(String(h));
const hostOf = (v) => {
  const m = String(v || '').trim().match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/?#\s:@]+)(?::\d+)?(?:[/?#]|$)/i);
  return m ? m[1].toLowerCase() : null;
};
const asList = (x) => (Array.isArray(x) ? x : x ? [x] : []);
const routePath = (r) => normPath(r.path);
const PREFIX_OK = /^(?:\/api|\/api\/v\d+|\/v\d+)$/;
// Segment eşitliği; iki taraftan biri ':p' (parametre) ise herhangi bir segmentle eşleşir.
function segEq(a, b) {
  const x = a.split('/'); const y = b.split('/');
  return x.length === y.length && x.every((s, i) => s === y[i] || s === ':p' || y[i] === ':p');
}
const allParam = (p) => p !== '/' && p.split('/').slice(1).every((x) => x === ':p');
const joinPath = (a, b) => normPath(`${a === '/' ? '' : a}/${b}`);

// Aday yol (taban yolu ile birleşik ya da değil) ana rotalarla eşleşir mi? { route, prefix } | null
function matchRoute(callPath, basePath, routes, bound = false) {
  if (allParam(callPath)) return null;
  const bp = basePath && basePath !== '/' ? basePath : null;
  const cands = [{ p: callPath, joined: false }];
  if (bp) cands.unshift({ p: joinPath(bp, callPath), joined: true });
  for (const { p, joined } of cands) {
    for (const r of routes) {
      const rp = routePath(r);
      if (allParam(rp)) continue;
      if (segEq(p, rp)) return { route: r, prefix: joined ? bp : null };
      if (rp === '/') continue;
      const ps = p.split('/').slice(1); const rs = rp.split('/').slice(1);
      const cut = ps.length - rs.length;
      if (cut < 0 && bound && !(ps.length === 1 && ps[0] === ':p')) {
        // Rota daha uzun: çağrı, rotanın sondaki segmentleriyle eşleşir; baştaki fazlalık bilinen önek olmalı.
        const lead = `/${rs.slice(0, -cut).join('/')}`;
        if (rs.length > ps.length && segEq(rs.slice(rs.length - ps.length).join('/'), ps.join('/')) && (PREFIX_OK.test(lead) || (bp && lead === bp) || (bp && lead.startsWith(bp) && PREFIX_OK.test(lead.slice(bp.length))))) return { route: r, prefix: lead };
        continue;
      }
      if (cut <= 0 || !segEq(ps.slice(cut).join('/'), rs.join('/'))) continue;
      const prefix = `/${ps.slice(0, cut).join('/')}`;
      const ok = (bp && prefix === bp) || PREFIX_OK.test(prefix) || (bp && prefix.startsWith(bp) && PREFIX_OK.test(prefix.slice(bp.length)));
      if (ok) return { route: r, prefix };
    }
  }
  return null;
}

const callsOf = (facts) => (facts && facts.calls) || [];
const basesOf = (facts) => (facts && facts.bases) || [];
// Çağrının bağlı olduğu taban kaydı (istemci/sabit/env) ve sonuçta çözülen yol/host.
function baseInfo(call, facts) {
  const b = basesOf(facts).find((x) => x.name === call.base && x.kind !== 'env') || basesOf(facts).find((x) => x.name === call.base);
  const names = [call.base, b?.ref].filter(Boolean);
  return { names, path: b?.path && b.path !== '/' ? b.path : null, host: call.host || b?.host || null };
}
const ownMatch = (path, own) => own.some((r) => routePath(r) === path);

// Köprü adayı mı? (aday, tabana ait yol)
function candidate(call, facts, host, own) {
  if (allParam(call.path)) return null;
  const { names, path: basePath, host: ch } = baseInfo(call, facts);
  const third = names.some((n) => THIRD_PARTY_BASE.test(n));
  const anyHost = host === undefined;                                            // ters yön: hedef host bilinmiyor
  if (!call.base) {
    if (ch) return anyHost || ch === host ? { basePath: null, hostBound: !anyHost } : null; // mutlak URL
    if (own.length) return null;                                                 // tabansız göreli, sunucu rotası var
    return { basePath: null, hostBound: false };
  }
  if (ch && !isIgnoredHost(ch)) return anyHost || ch === host ? ownless(call, own, { basePath, hostBound: !anyHost }) : null;
  if (third) return null;
  return ownless(call, own, { basePath, hostBound: false });
}
const ownless = (call, own, v) => (ownMatch(call.path, own) ? null : v);

const WRITE = /^(?:POST|PUT|PATCH|DELETE)$/;
const ev = (label, c) => `${label}:${c.file}:${c.line}`;
const uniq = (a) => [...new Set(a)];

function matchCalls(calls, facts, host, targetRoutes, own) {
  const matched = []; const rest = [];
  for (const c of calls) {
    const cand = candidate(c, facts, host, own);
    if (!cand) continue;
    const m = matchRoute(c.path, cand.basePath, targetRoutes, !!c.base);
    const eff = cand.basePath ? joinPath(cand.basePath, c.path) : c.path;
    if (m) matched.push({ method: c.method, path: c.path, full: eff, route: routePath(m.route), prefix: m.prefix, file: c.file, line: c.line, hostBound: cand.hostBound || (!!host && baseInfo(c, facts).host === host), base: c.base, host: c.host });
    else if (!c.partial) rest.push({ method: c.method, path: c.path, file: c.file, line: c.line, base: c.base, host: c.host });
  }
  return { matched, rest };
}

// Montajlı router / kaynak rotaları: rota üretimi eksik kalabilir.
const INCOMPLETE = [
  /\.use\(\s*['"`]\/[^'"`]*['"`]\s*,\s*[A-Za-z_$][\w$.]*\s*\)/,
  /Route::(?:api)?[rR]esource|Route::apiResources/,
  /^\s*resources?\s+[:'"]/m,
  /\brouter\.register\s*\(/,
];
const SRC = /\.(?:m?js|cjs|jsx|tsx?|php|rb|py)$/i;
function adapterComplete(ctx) {
  const fw = ctx.stack?.frameworks || [];
  if (!fw.some((f) => ROUTE_ADAPTED.includes(f))) return false;
  for (const f of ctx.files || []) {
    if (!SRC.test(f) || !isEvidencePath(f) || /\.(?:test|spec)\./.test(f) || COMPILED.test(f)) continue;
    const t = ctx.rd(f);
    if (typeof t === 'string' && INCOMPLETE.some((re) => re.test(t))) return false;
  }
  return true;
}

const ENV_URL_KEY = /^(?:APP_URL|SITE_URL|PUBLIC_URL|NEXT_PUBLIC_\w*URL)$/;
export function primaryHost({ url, primary, relatedFacts } = {}) {
  const u = hostOf(url);
  if (u && !isIgnoredHost(u)) return u;
  for (const f of (primary?.files || []).filter((x) => /^(?:[^/]+\/)?\.env\.example$/.test(x))) {
    const t = primary.rd(f);
    if (typeof t !== 'string') continue;
    for (const ln of t.split(/\r?\n/)) {
      const m = ln.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/);
      if (!m || !ENV_URL_KEY.test(m[1])) continue;
      const h = hostOf(m[2].replace(/\s+#.*$/, '').trim().replace(/^['"]|['"]$/g, ''));
      if (h && !isIgnoredHost(h)) return h;
    }
  }
  const routes = primary?.routes || [];
  const own = routes;
  for (const rf of asList(relatedFacts)) {
    const hosts = uniq(basesOf(rf).filter((b) => b.host && !isIgnoredHost(b.host) && !THIRD_PARTY_BASE.test(b.name) && !THIRD_PARTY_BASE.test(b.ref || '')).map((b) => b.host));
    for (const h of hosts) {
      const hit = callsOf(rf).some((c) => {
        const bi = baseInfo(c, rf);
        if (bi.host !== h || bi.names.some((n) => THIRD_PARTY_BASE.test(n))) return false;
        return !!matchRoute(c.path, bi.path, own, true);
      });
      if (hit) return h;
    }
  }
  return null;
}

export function bridgeCheck(primaryCtx, primaryFacts, relatedCtx, relatedFacts, host, { label = 'r1' } = {}) {
  const pRoutes = primaryFacts?.ownRoutes || primaryCtx?.routes || [];
  const rOwn = relatedFacts?.ownRoutes || relatedCtx?.routes || [];
  const { matched, rest } = matchCalls(callsOf(relatedFacts), relatedFacts, host, pRoutes, rOwn);
  const rev = matchCalls(callsOf(primaryFacts), primaryFacts, undefined, rOwn, pRoutes).matched;
  const sharedKey = new Set(matched.map((m) => `${m.base || ''}|${m.host || ''}`));
  const seen = new Set();
  const unmatched = rest.filter((u) => sharedKey.has(`${u.base || ''}|${u.host || ''}`)).filter((u) => { const k = `${u.method} ${u.path}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 10).map(({ method, path, file, line }) => ({ method, path, file, line }));
  const distinct = new Set(matched.map((m) => m.full));
  const status = distinct.size >= 2 || (distinct.size === 1 && matched.some((m) => m.hostBound)) ? 'var' : 'kontrol edilmedi';
  const detail = {
    matched: matched.map(({ method, path, route, prefix, file, line }) => ({ method, path, route, prefix, file, line })),
    unmatched,
    prefix: matched.find((m) => m.prefix)?.prefix || null,
    reverse_matched: rev.map(({ method, path, file, line }) => ({ method, path, file, line })),
    adapter_complete: adapterComplete(primaryCtx || {}),
    writes: matched.some((m) => WRITE.test(m.method)),
  };
  if (status !== 'var') {
    return { check: 'bridge', status, evidence: [], reason: 'eşleşen çağrı yok; bağlantı yapılandırmada ya da çalışma zamanında olabilir', detail };
  }
  return { check: 'bridge', status, evidence: uniq(matched.map((m) => ev(label, m))).slice(0, 10), detail };
}

// ---------- contract ----------
const CONTRACT_FILE = /(?:^|\/)(?:(?:openapi|swagger)[^/]*\.(?:json|ya?ml)|[^/]*contract[^/]*\.json|[^/]*\.schema\.json)$/i;
const TESTISH = /(^|\/)(?:tests?|__tests__|fixtures?)\//g;
const isContractPath = (f) => CONTRACT_FILE.test(f) && isEvidencePath(f.replace(TESTISH, '$1'));
const base = (f) => f.split('/').pop().toLowerCase();

// Sıfır bağımlılık, girinti tabanlı YAML anahtar yolu çıkarıcı. Yalnız eşleme anahtarları;
// akış stili ({} []) ve blok dize gövdeleri atlanır. Liste öğeleri `[]`; düz `required` öğeleri `required[ad]`.
export function parseYamlKeys(text) {
  const out = [];
  const lines = String(text).replace(/\r/g, '').split('\n');
  const stack = []; // { indent, seg }
  let skipAbove = -1;   // blok dize / akış gövdesi: bu girintiden fazlası atlanır
  let flowDepth = 0;
  const strip = (l) => l.replace(/(^|\s)#.*$/, '$1');
  const pathOf = () => stack.map((s) => s.seg).reduce((acc, seg) => (seg === '[]' ? `${acc}[]` : acc ? `${acc}.${seg}` : seg), '');
  for (const raw of lines) {
    if (flowDepth > 0) { for (const ch of raw) { if ('{['.includes(ch)) flowDepth++; else if ('}]'.includes(ch)) flowDepth--; } continue; }
    let line = strip(raw);
    if (!line.trim() || /^\s*(?:---|\.\.\.)\s*$/.test(line)) continue;
    let indent = line.match(/^ */)[0].length;
    if (skipAbove >= 0) { if (indent > skipAbove) continue; skipAbove = -1; }
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    let rest = line.trim(); let col = indent;
    while (rest.startsWith('- ') || rest === '-') {
      stack.push({ indent: col, seg: '[]' });
      const after = rest.slice(1); const lead = after.match(/^ */)[0].length;
      rest = after.trim(); col += 1 + lead;
      if (!rest) break;
    }
    if (!rest) continue;
    const m = rest.match(/^(?:"([^"]*)"|'([^']*)'|([^\s:#'"\[{][^:#]*?|\S[^:]*?))\s*:(?:\s+(.*))?$/);
    if (!m) {
      const parent = stack[stack.length - 1]; const grand = stack[stack.length - 2];
      if (parent?.seg === '[]' && grand && !/^[\[{|>]/.test(rest)) out.push(`${pathOf().replace(/\[\]$/, '')}[${rest.replace(/^['"]|['"]$/g, '')}]`);
      continue;
    }
    const key = m[1] ?? m[2] ?? m[3];
    const val = (m[4] || '').trim();
    stack.push({ indent: col, seg: key.trim() });
    out.push(pathOf());
    if (/^[|>][+-]?\d*$/.test(val)) skipAbove = col;
    else if (/^[\[{]/.test(val)) {
      let d = 0; for (const ch of val) { if ('{['.includes(ch)) d++; else if ('}]'.includes(ch)) d--; }
      if (d > 0) flowDepth = d;
    }
  }
  return out;
}

const STRUCT_NOISE = new Set(['description', 'summary', 'example', 'examples', 'title', '$schema', '$id']);
function flattenJson(v, segs, out) {
  if (Array.isArray(v)) {
    if (segs[segs.length - 1] === 'required') { for (const x of v) if (typeof x === 'string') out.push(`${segs.join('.')}[${x}]`); return; }
    for (const x of v) if (x && typeof x === 'object') flattenJson(x, [...segs.slice(0, -1), `${segs[segs.length - 1]}[]`], out);
    return;
  }
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v)) { const s = [...segs, k]; out.push(s.join('.')); flattenJson(x, s, out); }
}
// Karşılaştırma anahtarları: info.* hariç; OpenAPI için paths.<yol>.<yöntem> ve schemas alanları.
function contractKeys(allKeys) {
  const keys = [];
  for (const k of allKeys) {
    if (k === 'info' || k.startsWith('info.')) continue;
    const segs = k.split('.');
    if (segs[0] === 'paths') {
      const mm = k.match(/^paths\.(\/.*?)\.(get|put|post|delete|patch|head|options)$/i);
      if (mm) keys.push(`paths.${normPath(mm[1])}.${mm[2].toLowerCase()}`);
      continue;
    }
    if (segs[0] === 'components' && segs[1] === 'schemas') {
      if (segs.length === 5 && segs[3] === 'properties') keys.push(k);
      continue;
    }
    if (segs[0] === 'openapi' || segs[0] === 'swagger' || segs[0] === 'servers' || segs[0] === 'components' || segs[0] === 'tags') continue;
    const last = segs[segs.length - 1];
    if (STRUCT_NOISE.has(last) && segs[segs.length - 2] !== 'properties') continue;
    keys.push(k);
  }
  return keys;
}
function parseContract(file, text) {
  try {
    if (/\.json$/i.test(file)) {
      const doc = JSON.parse(text);
      if (!doc || typeof doc !== 'object') return null;
      const all = []; flattenJson(doc, [], all);
      // paths ve properties altında '.' içeren yol anahtarları: yol segmenti tek parça kalsın
      const keys = [];
      for (const [p, ops] of Object.entries(doc.paths || {})) for (const m of Object.keys(ops || {})) keys.push(`paths.${p}.${m}`);
      for (const [n, sch] of Object.entries(doc.components?.schemas || {})) for (const f of Object.keys(sch?.properties || {})) keys.push(`components.schemas.${n}.properties.${f}`);
      const rest = all.filter((k) => !/^(paths|components)(\.|$)/.test(k));
      return { title: doc.info?.title || null, keys: contractKeys([...rest, ...keys]) };
    }
    const all = parseYamlKeys(text);
    if (!all.length) return null;
    const tm = String(text).match(/^info:[ \t]*\n(?:[ \t]+[^\n]*\n)*?[ \t]+title:[ \t]*(.+)$/m);
    return { title: tm ? tm[1].trim().replace(/^['"]|['"]$/g, '') : null, keys: contractKeys(all) };
  } catch { return null; }
}

export function contractCheck(primaryCtx, relatedCtx, { label = 'r1' } = {}) {
  const pf = (primaryCtx.files || []).filter(isContractPath);
  const rf = (relatedCtx.files || []).filter(isContractPath);
  const pairs = [];
  for (const a of pf) { const b = rf.find((x) => base(x) === base(a)); if (b) pairs.push([a, b]); }
  const nope = (reason) => ({ check: 'contract', status: 'kontrol edilmedi', evidence: [], reason });
  if (!pairs.length) return nope('iki repoda ortak adlı sözleşme dosyası yok');
  let reason = null; const onlyP = []; const onlyR = []; const evid = []; let compared = 0;
  for (const [a, b] of pairs) {
    const ta = primaryCtx.rd(a); const tb = relatedCtx.rd(b);
    if (typeof ta !== 'string' || typeof tb !== 'string') { reason ||= `sözleşme dosyası okunamadı (boyut sınırı): ${typeof ta !== 'string' ? 'p' : label}:${typeof ta !== 'string' ? a : b}`; continue; }
    const da = parseContract(a, ta); const db = parseContract(b, tb);
    if (!da || !db || (!da.keys.length && !db.keys.length)) { reason ||= `sözleşme dosyası ayrıştırılamadı: ${!da || !da.keys.length ? `p:${a}` : `${label}:${b}`}`; continue; }
    const A = new Set(da.keys); const B = new Set(db.keys);
    const common = [...A].filter((k) => B.has(k)).length;
    const ratio = common / Math.max(1, Math.max(A.size, B.size));
    const sameTitle = da.title && db.title && da.title === db.title;
    if (!(ratio >= 0.5 || sameTitle)) { reason ||= `aynı adlı ama ilgisiz sözleşme (${a})`; continue; }
    compared++;
    onlyP.push(...[...A].filter((k) => !B.has(k))); onlyR.push(...[...B].filter((k) => !A.has(k)));
    evid.push(`p:${a}:1`, `${label}:${b}:1`);
  }
  if (!compared) return nope(reason);
  const detail = { only_primary: onlyP.slice(0, 10), only_related: onlyR.slice(0, 10) };
  return { check: 'contract', status: onlyP.length || onlyR.length ? 'yok' : 'var', evidence: uniq(evid), detail };
}

// ---------- 5. identity, handoff_tracking, paywall_path (Task 3) ----------
const NO_BRIDGE_REASON = 'köprü kanıtlanmadı';
const unchecked = (check, reason, extra = {}) => ({ check, status: 'kontrol edilmedi', evidence: [], reason, ...extra });
const pLabel = 'p';
const evAt = (label, x) => `${label}:${x.file}:${x.line}`;
const segsOf = (p) => normPath(p).split('/').filter(Boolean).map((s) => s.replace(/-/g, '_'));
const IDENT_SEG = new Set(['oauth', 'authorize', 'sso', 'saml', 'login', 'signin', 'sign_in', 'session', 'sessions', 'register', 'signup', 'sign_up', 'magic_link']);
const hasSeq = (segs, seq) => segs.some((_, i) => seq.every((s, j) => segs[i + j] === s));

// Ana reponun kimlik ucu mu (tam segment eşleşmesi)?
export function isIdentityPath(path, method = 'GET') {
  const s = segsOf(path);
  if (s.some((x) => IDENT_SEG.has(x))) return true;
  if (hasSeq(s, ['oauth', 'token']) || hasSeq(s, ['auth', 'token']) || (s.length === 1 && s[0] === 'token')) return true;
  if (hasSeq(s, ['device', 'code']) || hasSeq(s, ['auth', 'device']) || s.includes('device_authorization')) return true;
  if (hasSeq(s, ['sanctum', 'token'])) return true;
  const i = s.indexOf('auth');
  return i >= 0 && i < s.length - 1 && WRITE.test(String(method).toUpperCase());
}

const relRoutes = (ctxs, facts) => facts?.related?.ownRoutes?.length ? facts.related.ownRoutes : ctxs?.related?.routes || [];

function identityCalls(facts, bridge, relatedOwn) {
  const matched = bridge?.detail?.matched || [];
  const hits = matched.filter((m) => isIdentityPath(m.route, m.method)).map((m) => ({ file: m.file, line: m.line }));
  const at = new Set(matched.map((m) => `${m.file}:${m.line}`));
  const keys = new Set(callsOf(facts.related).filter((c) => at.has(`${c.file}:${c.line}`)).map((c) => `${c.base || ''}|${c.host || ''}`));
  const own = new Set(relatedOwn.map(routePath));
  for (const c of callsOf(facts.related)) {
    if (at.has(`${c.file}:${c.line}`) || !keys.has(`${c.base || ''}|${c.host || ''}`) || own.has(c.path)) continue;
    if (isIdentityPath(c.path, c.method)) hits.push({ file: c.file, line: c.line });
  }
  return hits;
}

export function identityCheck(ctxs, facts, bridge, { label = 'r1' } = {}) {
  if (bridge?.status !== 'var') return unchecked('identity', NO_BRIDGE_REASON);
  const own = relRoutes(ctxs, facts);
  const hits = identityCalls(facts, bridge, own);
  if (hits.length) return { check: 'identity', status: 'var', evidence: uniq(hits.map((h) => evAt(label, h))).slice(0, 10), detail: { method: 'endpoint' } };
  const pa = facts.primary?.authDeps || []; const ra = facts.related?.authDeps || [];
  const shared = uniq(pa.map((a) => a.provider)).filter((pr) => ra.some((a) => a.provider === pr));
  if (shared.length) {
    const evid = shared.flatMap((pr) => [`p:${pa.find((a) => a.provider === pr).file}:1`, `${label}:${ra.find((a) => a.provider === pr).file}:1`]);
    return { check: 'identity', status: 'var', evidence: uniq(evid), detail: { method: 'provider', providers: shared } };
  }
  const signup = own.find((r) => /^(?:POST|PUT)$/i.test(r.method) && segsOf(r.path).some((x) => /^(?:register|signup|sign_up|users)$/.test(x)));
  const table = (ctxs?.related?.schema || []).find((t) => /^(?:user|account)$/.test(normName(t.name)));
  if (signup && table) {
    return { check: 'identity', status: 'yok', evidence: [`${label}:${signup.file}:${signup.line || 1}`, `${label}:${String(table.created_in || '').replace(/:\d+$/, '') || '?'}:${(String(table.created_in || '').match(/:(\d+)$/) || [])[1] || 1}`],
      reason: 'ayrı hesap', detail: { signup_route: `${signup.method} ${normPath(signup.path)}`, table: table.name } };
  }
  const why = !signup ? 'ilişkili repoda sunucu tarafı kayıt rotası okunmadı' : 'ilişkili repo şemasında users/accounts tablosu yok';
  return unchecked('identity', `ana kimlik ucuna çağrı yok, ama ayrı hesap kanıtlanamadı: ${why}`);
}

function sideState(a, skipped) {
  const A = a || { deps: [], snippets: [], calls: 0, disabled: [], uncovered_langs: [] };
  if (A.disabled?.length) return { state: 'kapalı', evidence: A.disabled };
  if (A.calls > 0 || A.snippets?.length) return { state: 'ölçülüyor', evidence: [...(A.call_sample || []), ...(A.snippets || [])] };
  if (A.deps?.length || A.uncovered_langs?.length || (skipped || []).some((s) => /okunamadı/.test(s.reason))) return { state: 'bilinmiyor', evidence: A.deps || [] };
  return { state: 'yok', evidence: [] };
}

export function trackingCheck(ctxs, facts, bridge, { label = 'r1' } = {}) {
  if (bridge?.status !== 'var') return unchecked('handoff_tracking', NO_BRIDGE_REASON);
  const P = sideState(facts.primary?.analytics, facts.primary?.skipped);
  const R = sideState(facts.related?.analytics, facts.related?.skipped);
  const detail = { primary: P.state, related: R.state };
  const evid = (side, l) => side.evidence.slice(0, 3).map((e) => evAt(l, e));
  const keyHint = [...(facts.primary?.analytics?.shared_key_hint || []).map((e) => evAt(pLabel, e)), ...(facts.related?.analytics?.shared_key_hint || []).map((e) => evAt(label, e))];
  if (P.state === 'ölçülüyor' && R.state === 'ölçülüyor') {
    if (keyHint.length) return { check: 'handoff_tracking', status: 'var', evidence: uniq([...evid(P, pLabel), ...evid(R, label), ...keyHint.slice(0, 2)]), detail };
    return unchecked('handoff_tracking', 'iki taraf ölçülüyor ama ortak anahtar (identify/kullanıcı kimliği) ipucu yok', { detail });
  }
  const off = (s) => s.state === 'kapalı' || s.state === 'yok';
  if (off(P) || off(R)) {
    return { check: 'handoff_tracking', status: 'yok', evidence: uniq([...(off(P) ? evid(P, pLabel) : []), ...(off(R) ? evid(R, label) : [])]), detail };
  }
  return unchecked('handoff_tracking', 'bir taraf için olay ölçümü okunamadı (bağımlılık var çağrı yok ya da dil kapsanmıyor)', { detail });
}

// ---------- paywall_path ----------
const spellings = (code) => {
  const w = code.split('_').filter(Boolean);
  const cap = (x) => x[0].toUpperCase() + x.slice(1);
  const pascal = w.map(cap).join('');
  return [code, code.toUpperCase(), pascal, pascal[0].toLowerCase() + pascal.slice(1), w.join('-')];
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentionRe = (code) => new RegExp(`(?<![A-Za-z0-9_])(?:${spellings(code).map(esc).join('|')})(?![A-Za-z0-9_])`);
const CODE_FILE = /\.(?:m?js|cjs|jsx|tsx?|vue|php|py|rb|go|dart|kt|java|swift|cs|rs)$/i;
const TEST_FILE = /(^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[a-z]+$/;

export function paywallCheck(ctxs, facts, bridge, { label = 'r1' } = {}) {
  if (bridge?.status !== 'var') return unchecked('paywall_path', NO_BRIDGE_REASON);
  const pcodes = new Map();
  for (const e of facts.primary?.errorCodes || []) if (!pcodes.has(e.code)) pcodes.set(e.code, e);
  if (!pcodes.size) return unchecked('paywall_path', 'ana repoda ödeme/limit hata kodu bulunamadı');
  const rel = ctxs?.related || { files: [], rd: () => null };
  const res = new Map(); const unread = [];
  const res0 = [...pcodes.keys()].map((c) => [c, mentionRe(c)]);
  for (const f of rel.files || []) {
    if (!CODE_FILE.test(f) || !isEvidencePath(f) || COMPILED.test(f) || TEST_FILE.test(f)) continue;
    const t = rel.rd(f);
    if (typeof t !== 'string') { unread.push(f); continue; }
    if (hasLongLine(t)) continue;
    for (const [c, re] of res0) {
      if (res.has(c)) continue;
      const m = re.exec(t);
      if (m) res.set(c, { file: f, line: t.slice(0, m.index).split('\n').length });
    }
  }
  const handled = [...res.keys()].slice(0, 10);
  const unhandled = [...pcodes.keys()].filter((c) => !res.has(c)).slice(0, 10);
  const detail = { handled, unhandled };
  if (handled.length) return { check: 'paywall_path', status: 'var', evidence: uniq(handled.flatMap((c) => [evAt(pLabel, pcodes.get(c)), evAt(label, res.get(c))])).slice(0, 10), detail };
  const h402 = facts.related?.handles402 || [];
  if (h402.length) return unchecked('paywall_path', 'genel 402 işleme var', { evidence: h402.slice(0, 3).map((e) => evAt(label, e)), detail });
  if (unread.length || (facts.related?.skipped || []).some((s) => /okunamadı/.test(s.reason))) return unchecked('paywall_path', 'ilişkili repoda okunamayan kaynak dosya var', { detail });
  return { check: 'paywall_path', status: 'yok', evidence: [...pcodes.values()].slice(0, 3).map((e) => evAt(pLabel, e)), detail };
}

// ---------- 6. terminology, panel_hops, rol tahmini, analyzeFamily, sinyaller (Task 4) ----------
const NO_VERSION_SEG = /^(?:v\d+|api|:p)$/;
const lc = (x) => String(x || '').toLowerCase();

// Köprü kaynak adları: eşleşen ana rota yollarının anlamlı segmentleri (tekil, küçük harf, ≥4 harf).
function bridgeResources(bridge) {
  const out = new Set();
  for (const m of bridge?.detail?.matched || []) {
    for (const seg of normPath(m.route || m.path || '').split('/').filter((s) => s && !NO_VERSION_SEG.test(s))) {
      for (const w of seg.split(/[_-]+/).filter(Boolean)) {
        const n = normName(w);
        if (/^[a-z\u00c0-\u024f]{4,}$/i.test(n)) out.add(n);
      }
    }
  }
  return [...out];
}

const termMap = (items) => {
  const by = {};
  for (const t of nounCandidates(items, 1e6)) (by[t.lang] ??= new Map()).set(t.term, t.count);
  return by;
};
const synonymsOf = (term, lang, glossary) => {
  const out = [];
  for (const [a, b] of glossary || []) {
    const sa = lc(a).split(/\s+/).map((w) => stem(w, lang)); const sb = lc(b).split(/\s+/).map((w) => stem(w, lang));
    if (sa.includes(term)) out.push(...sb);
    if (sb.includes(term)) out.push(...sa);
  }
  return out;
};

export function terminologyCheck({ primaryTexts = [], relatedTexts = [], bridge, glossary = [] } = {}) {
  if (bridge?.status !== 'var') return unchecked('terminology', NO_BRIDGE_REASON);
  const P = termMap(primaryTexts); const R = termMap(relatedTexts);
  const shared = Object.keys(P).filter((l) => R[l]);
  if (!shared.length) return unchecked('terminology', 'iki arayüzün ortak dili yok');
  const strong = (m) => new Set([...m].filter(([, c]) => c >= 2).map(([t]) => t));
  let lang = null; let enough = false;
  for (const l of shared) {
    const a = strong(P[l]); const b = strong(R[l]);
    if (a.size >= 10 && b.size >= 10) {
      enough = true;
      if ([...a].filter((t) => b.has(t)).length >= 3) { lang = l; break; }
    }
  }
  if (!lang) return unchecked('terminology', enough ? 'iki arayüzün ortak adı (≥3) yok; ilgisiz sözlükler' : 'arayüz metni az (her tarafta sayısı ≥2 olan ≥10 ad gerekir)');
  const resources = bridgeResources(bridge).map((r) => stem(r, lang));
  const used = resources.filter((r) => P[lang].has(r));
  if (!used.length) return unchecked('terminology', 'köprü kaynak adları ana arayüzde geçmiyor');
  const relTop = [...R[lang]].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([t]) => t);
  const drift = used.filter((r) => !R[lang].has(r) && !synonymsOf(r, lang, glossary).some((s) => R[lang].has(s)))
    .map((r) => ({ resource: r, primary_term: r, related_top: relTop }));
  if (drift.length) return { check: 'terminology', status: 'yok', evidence: [], detail: { lang, drift } };
  return { check: 'terminology', status: 'var', evidence: [], detail: { lang, resources: used } };
}

export function panelHopsCheck(relatedFacts, host, { label = 'r1' } = {}) {
  if (!host) return unchecked('panel_hops', 'ana host bilinmiyor');
  const hits = (relatedFacts?.opens || []).filter((o) => lc(o.host) === lc(host));
  if (!hits.length) return unchecked('panel_hops', 'ilişkili repoda ana host\'a giden dış bağlantı yok');
  const targets = uniq(hits.map((o) => normPath(o.path || '/') || '/')).slice(0, 15);
  return { check: 'panel_hops', status: 'var', evidence: uniq(hits.map((o) => ev(label, o))).slice(0, 10), detail: { targets } };
}

// ---------- rol tahmini ----------
const ADMIN_PATH = /^\/(?:admin|internal|backoffice|staff)(?:\/|$)/i;
const flatRoutes = (r) => (Array.isArray(r) ? r : Object.values(r || {}).filter(Array.isArray).flat());

// Not: `relatedWs._files` ve `opts.rd` dosya kaynaklı olgular içindir (tarayıcı analyzeFamily sonrasına kadar tutar).
export function suggestRole(relatedWs, relatedFacts, { bridge, bridgeWrites, rd = () => null } = {}) {
  const ws = relatedWs || {};
  const files = ws._files || [];
  if ((ws.product_modes?.modes || []).some((m) => m.mode === 'mobile')) return 'companion';
  const desktop = (ws.stack?.frameworks || []).some((f) => /^(?:electron|tauri)$/i.test(f)) || files.some((f) => /(^|\/)src-tauri\/tauri\.conf\.json$/.test(f));
  const ownPanel = (ws.panel_surfaces?.pages?.length || 0) > 0 || (ws.surfaces?.panel?.count || 0) > 0;
  if ((desktop || ownPanel) && bridgeWrites) return 'feeder';
  const routes = flatRoutes(ws.routes);
  if (routes.length && routes.filter((r) => ADMIN_PATH.test(String(r.path || ''))).length / routes.length > 0.6) return 'admin';
  if (bridge?.status === 'var') {
    let pkg = null;
    if (files.includes('package.json')) { try { pkg = JSON.parse(rd('package.json')); } catch { pkg = null; } }
    const sdk = (pkg && (pkg.bin || (!pkg.private && pkg.exports))) || files.some((f) => SDK_MANIFEST.test(f) && isEvidencePath(f));
    if (sdk) return 'sdk';
  }
  return null;
}

// ---------- analyzeFamily ----------
const WRITE_BRIDGE = /^(?:POST|PUT|PATCH)$/i;
export function analyzeFamily({ index = 1, primary, related, url = null, glossary = [] } = {}) {
  const label = `r${index}`;
  const ctxs = { primary: primary.ctx, related: related.ctx };
  const facts = { primary: primary.facts, related: related.facts };
  const host = primaryHost({ url, primary: primary.ctx, relatedFacts: related.facts });
  const bridge = bridgeCheck(primary.ctx, primary.facts, related.ctx, related.facts, host, { label });
  const writes = (bridge.detail?.matched || []).some((m) => WRITE_BRIDGE.test(m.method));
  let role = related.role || null; let role_source = related.role ? (related.role_source || 'kullanıcı') : null;
  if (!role) {
    role = suggestRole(related.ws, related.facts, { bridge, bridgeWrites: writes, rd: related.ctx?.rd });
    role_source = role ? 'tahmin' : 'bilinmiyor';
  }
  const checks = [
    bridge,
    contractCheck(primary.ctx, related.ctx, { label }),
    identityCheck(ctxs, facts, bridge, { label }),
    trackingCheck(ctxs, facts, bridge, { label }),
    paywallCheck(ctxs, facts, bridge, { label }),
    terminologyCheck({ primaryTexts: primary.texts, relatedTexts: related.texts, bridge, glossary }),
    panelHopsCheck(related.facts, host, { label }),
  ];
  const seen = new Set(); const skipped = [];
  const push = (part, reason) => { const k = `${part}|${reason}`; if (!seen.has(k)) { seen.add(k); skipped.push({ part, reason }); } };
  for (const c of checks) if (c.status === 'kontrol edilmedi') push(`family:${c.check}`, c.reason || 'kanıt yok');
  for (const s of related.facts?.skipped || []) push(s.part, s.reason);
  return { label, role, role_source, checks, coverage: { skipped } };
}

// ---------- sinyaller ----------
const SIGNALS = [
  { id: 'family-route-missing', check: 'bridge', when: (c) => c.status === 'var' && (c.detail?.unmatched || []).length > 0,
    sev: (c) => (c.detail?.adapter_complete ? 2 : 1),
    text: (l) => `${l}: ilişkili ürün ana ürünün sunucusunda karşılığı olmayan rotalara çağrı yapıyor (kırık çağrı ya da eksik rota)` },
  { id: 'family-contract-drift', check: 'contract', when: (c) => c.status === 'yok', sev: (c) => ((c.detail?.only_related || []).length ? 2 : 1),
    text: (l) => `${l}: iki üründeki API sözleşmesi birbirinden ayrılmış` },
  { id: 'family-second-signup', check: 'identity', when: (c) => c.status === 'yok', sev: (c, f) => (['feeder', 'companion'].includes(f.role) ? 2 : 1),
    text: (l) => `${l}: ilişkili ürün ayrı hesap açtırıyor; kullanıcı ikinci kez kayıt olmak zorunda` },
  { id: 'family-handoff-untracked', check: 'handoff_tracking', when: (c) => c.status === 'yok', sev: () => 2,
    text: (l, note) => `${l}: ürünler arası devir ölçülmüyor${note ? ' (ana üründe de ' + note + ' sinyali var)' : ''}` },
  { id: 'family-paywall-unhandled', check: 'paywall_path', when: (c) => c.status === 'yok', sev: () => 1,
    text: (l) => `${l}: ana ürünün ödeme/limit hata kodlarını ilişkili ürün hiç ele almıyor; duvar yanlış üründe çarpıyor olabilir` },
  { id: 'family-term-drift', check: 'terminology', when: (c) => c.status === 'yok', sev: () => 1,
    text: (l) => `${l}: iki ürün aynı kaynağa farklı ad veriyor` },
];

export function familySignals(family, add, { primarySignals = [] } = {}) {
  const hasNoConv = (primarySignals || []).some((s) => (typeof s === 'string' ? s : s?.id) === 'no-conversion-events');
  for (const def of SIGNALS) {
    const hits = [];
    for (const f of family || []) {
      const c = (f.checks || []).find((x) => x.check === def.check);
      if (!c || !def.when(c)) continue;
      let sev = def.sev(c, f); let verify = false;
      if (sev === 2 && f.role_source !== 'kullanıcı') { sev = 1; verify = true; }
      hits.push({ f, c, sev, verify });
    }
    if (!hits.length) continue;
    const max = Math.max(...hits.map((h) => h.sev));
    const verify = hits.some((h) => h.sev === max && h.verify);
    const labels = hits.map((h) => h.f.label).join(', ');
    let text = def.text(labels, hasNoConv ? 'no-conversion-events' : null);
    if (verify) text += '; doğrula';
    const evidence = uniq(hits.flatMap((h) => h.c.evidence || [])).slice(0, 10).join(', ') || hits.map((h) => `${h.f.label}: ${h.c.check}`).join(', ');
    add(def.id, max, text, evidence);
  }
}
