import { ROUTE_ADAPTED } from './panel.mjs';
import { STOREFRONT_NS_RE } from './text.mjs';

// Ürün türü tespiti (v0.4.1): koddan, kanıtıyla. Türler birbirini dışlamaz; kanıt okunamayan yer `unchecked`e yazılır.
// Çıktı: { modes: [{ mode, confidence, evidence: [{ type, strength, ref }] }], unchecked: [{ mode, reason }] }

// Kanıt dışı klasörler: tür ya da kontrol kanıtı değildir. true = kanıt olabilecek yol.
const NON_EVIDENCE = /(^|\/)(tests?|__tests__|spec|fixtures?|examples?|samples?|e2e|node_modules|vendor|dist|build|tmp|temp)\//;
export const isEvidencePath = (f) => !NON_EVIDENCE.test(String(f));

// camelCase -> snake_case, küçük harf, tekil: ApiKeys / api_keys -> api_key
export function normName(s) {
  const snake = String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[-\s]+/g, '_').toLowerCase();
  if (/(ss|us|is)$/.test(snake)) return snake;
  if (/[^aeiou]ies$/.test(snake)) return snake.replace(/ies$/, 'y');
  return snake.replace(/s$/, '');
}

const fileOf = (ref) => String(ref || '').replace(/:\d+$/, '');
const closeAt = (t, open, o, c) => { let d = 0; for (let i = open; i < t.length; i++) { if (t[i] === o) d++; else if (t[i] === c && --d === 0) return i; } return t.length; };

// Tablonun KENDİ bloğundaki sütun adları (oluşturulduğu dosyadan). Bulunamazsa [].
export function columnsOf(table, schema, rd) {
  const want = normName(table);
  const entry = (schema || []).find((t) => normName(t.name) === want);
  const file = fileOf(entry?.created_in);
  const txt = file ? rd(file) : null;
  if (!txt) return [];
  const name = entry.name;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let m;
  if (/\.php$/.test(file)) {
    if (!(m = new RegExp(`Schema::create\\(\\s*['"]${esc}['"][^{]*\\{`).exec(txt))) return [];
    const open = m.index + m[0].length - 1;
    const body = txt.slice(open, closeAt(txt, open, '{', '}'));
    return [...body.matchAll(/\$\w+->(\w+)\(\s*(?:['"](\w+)['"])?/g)].map((x) => x[2] || (x[1] === 'id' ? 'id' : null)).filter(Boolean);
  }
  if (/\.prisma$/.test(file)) {
    if (!(m = new RegExp(`^model\\s+${esc}\\s*\\{`, 'm').exec(txt))) return [];
    const open = m.index + m[0].length - 1;
    return txt.slice(open + 1, closeAt(txt, open, '{', '}')).split('\n').map((l) => l.match(/^\s*([A-Za-z_]\w*)\s+\w/)?.[1]).filter(Boolean);
  }
  if (/\.py$/.test(file)) {
    if (!(m = new RegExp(`^class\\s+${esc}\\(.*models\\.Model\\)\\s*:`, 'm').exec(txt))) return [];
    const out = [];
    for (const l of txt.slice(m.index + m[0].length).split('\n').slice(1)) {
      if (l.trim() && !/^\s/.test(l)) break;
      const c = l.match(/^\s+(\w+)\s*=\s*models\./); if (c) out.push(c[1]);
    }
    return out;
  }
  if (/\.sql$/.test(file)) {
    if (!(m = new RegExp(`CREATE TABLE(?: IF NOT EXISTS)?\\s+["\`]?${esc}["\`]?\\s*\\(`, 'i').exec(txt))) return [];
    const open = m.index + m[0].length - 1;
    const body = txt.slice(open + 1, closeAt(txt, open, '(', ')'));
    const parts = []; let d = 0; let cur = '';
    for (const ch of body) { if (ch === '(') d++; else if (ch === ')') d--; if (ch === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += ch; }
    parts.push(cur);
    return parts.map((p) => p.trim().match(/^["`]?(\w+)["`]?/)?.[1]).filter((c) => c && !/^(primary|foreign|unique|constraint|key|index|check)$/i.test(c));
  }
  return [];
}

// ---------- ortak ----------
const MAX_PER_TYPE = 2;
// Kanıt türü başına en fazla 2 kanıt; tür sırası korunur.
function collect(items) {
  const n = {}; const out = [];
  for (const e of items) { n[e.type] = (n[e.type] || 0) + 1; if (n[e.type] <= MAX_PER_TYPE) out.push(e); }
  return out;
}
const ev = (type, strength, ref) => ({ type, strength, ref });

// ---------- api ----------
const KEY_TABLES = new Set(['api_key', 'api_token', 'access_key']);
const THIRD_PARTY_COL = /^(provider|service|vendor|encrypted_key)$/;
export const SDK_MANIFEST = /(^|\/)(sdks?|packages\/[^/]+-sdk|clients\/(?!(?:web|www|site|admin|dashboard|frontend|app|mobile|desktop|ios|android|panel)\/)[^/]+)\/(?:.*\/)?(package\.json|pyproject\.toml|setup\.py|go\.mod|[^/]+\.gemspec|composer\.json)$/;
const DOCS = /(^|\/)docs\/(?:.*\/)?quickstart[^/]*$|(^|\/)docs\/api\//i;
const OPENAPI = /(^|\/)(openapi|swagger)[^/]*\.(ya?ml|json)$/i;

function apiMode({ files, rd, routes, schema, panelCoverage }) {
  const items = [];
  for (const t of schema) {
    if (!KEY_TABLES.has(normName(t.name)) || !isEvidencePath(fileOf(t.created_in))) continue;
    if (columnsOf(t.name, schema, rd).some((c) => THIRD_PARTY_COL.test(normName(c)))) continue; // üçüncü taraf anahtar deposu
    items.push(ev('key_table', 'güçlü', `${t.name} (${t.created_in})`));
  }
  for (const f of files) if (SDK_MANIFEST.test(f)) items.push(ev('sdk', 'güçlü', f));
  for (const f of files) if (DOCS.test(f)) items.push(ev('docs', 'güçlü', f));
  for (const f of files) if (OPENAPI.test(f)) items.push(ev('openapi', 'zayıf', f));
  // UI'sız API yüzeyi: tek kanıt türü
  const real = routes.filter((r) => isEvidencePath(fileOf(r.file)));
  if ((panelCoverage?.skipped || []).some((s) => s.part === 'all' && /API-only/.test(s.reason))) items.push(ev('ui_less', 'zayıf', 'panel yok (API-only)'));
  else if (real.length && real.filter((r) => r.kind === 'api').length / real.length > 0.6) items.push(ev('ui_less', 'zayıf', `api rotaları ${real.filter((r) => r.kind === 'api').length}/${real.length}`));
  for (const f of files) {
    if (/(^|\/)package\.json$/.test(f)) { try { if (JSON.parse(rd(f) || 'null')?.bin) items.push(ev('cli', 'zayıf', `${f} bin`)); } catch { /* okunamadı */ } }
    else if (/(^|\/)pyproject\.toml$/.test(f) && /^\s*\[project\.scripts\]/m.test(rd(f) || '')) items.push(ev('cli', 'zayıf', `${f} [project.scripts]`));
    else if (/(^|\/)cmd\//.test(f)) items.push(ev('cli', 'zayıf', f));
  }
  const evidence = collect(items);
  const types = new Set(evidence.map((e) => e.type));
  const strong = new Set(evidence.filter((e) => e.strength === 'güçlü').map((e) => e.type));
  if (types.size < 2 || strong.size < 1) return null;
  return { mode: 'api', confidence: types.size >= 3 && strong.size >= 2 ? 'yüksek' : 'orta', evidence };
}

// ---------- mobile ----------
function mobileMode({ files, rd, stack }) {
  const items = [];
  for (const fw of stack?.frameworks || []) if (/^(Expo|React Native)/.test(fw)) items.push(ev('expo_rn', 'güçlü', fw));
  for (const f of files) {
    if (/(^|\/)pubspec\.yaml$/.test(f) && /\bflutter\s*:\s*\n?\s*\{?\s*sdk\s*:\s*flutter/.test(rd(f) || '')) items.push(ev('flutter', 'güçlü', f));
    else if (/(^|\/)AndroidManifest\.xml$/.test(f)) items.push(ev('android', 'güçlü', f));
    else if (/\.xcodeproj\/project\.pbxproj$/.test(f)) items.push(ev('ios', 'güçlü', f));
  }
  if (!items.length) return null;
  return { mode: 'mobile', confidence: 'yüksek', evidence: collect(items) };
}

// ---------- roller (marketplace girdisi) ----------
// Rol değerleri kaynaktan okunur: Prisma/TS/PHP/Dart enum, Python TextChoices ve choices=, Rails `enum role:`.
const ROLE_NAME = /(Role|UserType|AccountType|user_type|account_type|role)/i;
const ROLE_FILE = /Role|Permission|Ability/i;
const NOT_ROLE_WORDS = new Set(['status', 'server', 'availability', 'node', 'domain', 'kind', 'stage']);
const baseWords = (f) => (f.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// Enum gövdesinden değerler: `Ad = 'değer'` -> değer, yalın `Ad` -> Ad.
function enumValues(body) {
  return body.split(';')[0].replace(/\/\/.*$/gm, '').replace(/\([^)]*\)/g, '').split(/[,\n]/)
    .map((x) => x.trim().match(/^(\w+)\s*(?:=\s*['"]([^'"]+)['"])?/)).filter(Boolean).map((m) => m[2] || m[1]);
}
const wordsIn = (t) => [...t.matchAll(/['"]([\w-]+)['"]/g)].map((m) => m[1]);

export function extractRoles(files, rd) {
  const out = []; const seen = new Set();
  const push = (file, vals) => {
    const key = `${file}|${vals.join(',')}`;
    if (vals.length >= 2 && vals.length <= 20 && !seen.has(key)) { seen.add(key); out.push({ file, values: vals }); }
  };
  for (const f of files.filter(isEvidencePath)) {
    if (!/\.(prisma|tsx?|php|py|rb|dart)$/.test(f)) continue;
    if (baseWords(f).some((w) => NOT_ROLE_WORDS.has(w))) continue; // durum/sunucu enumları rol değil
    const t = rd(f); if (!t) continue;
    const ext = f.match(/\.(\w+)$/)[1];
    // Eski kaynak: Role/Permission/Ability adlı dosyada PHP `case` ve TS birleşim tipi
    if (/\.(php|tsx?|py)$/.test(f) && ROLE_FILE.test(f.split('/').pop())) {
      const cases = [...t.matchAll(/case\s+(\w+)\s*=\s*['"]([\w-]+)['"]/g)].map((m) => m[2]);
      const union = t.match(/type\s+\w*Role\w*\s*=\s*((?:\s*\|?\s*['"][\w-]+['"])+)/);
      push(f, cases.length ? cases : union ? wordsIn(union[1]) : []);
    }
    // Laravel migration: $t->enum('role', ['admin', 'advisor'])
    if (ext === 'php') for (const m of t.matchAll(/->enum\(\s*['"](\w+)['"]\s*,\s*\[([^\]]*)\]/g)) if (ROLE_NAME.test(m[1])) push(f, wordsIn(m[2]));
    if (/^(prisma|tsx?|php|dart)$/.test(ext)) {
      for (const m of t.matchAll(/\benum\s+(\w+)\s*(?::\s*\w+\s*)?(?:implements[^{]*)?\{/g)) {
        if (!ROLE_NAME.test(m[1]) || baseWords(m[1]).some((w) => NOT_ROLE_WORDS.has(w))) continue;
        const open = m.index + m[0].length - 1; const body = t.slice(open + 1, closeAt(t, open, '{', '}'));
        if (ext === 'php') push(f, [...body.matchAll(/case\s+(\w+)\s*(?:=\s*['"]([\w-]+)['"])?/g)].map((x) => x[2] || x[1]));
        else push(f, ext === 'prisma' ? body.replace(/\/\/.*$/gm, '').split(/\s+/).filter((x) => /^\w+$/.test(x)) : enumValues(body));
      }
    }
    if (ext === 'py') {
      for (const m of t.matchAll(/^class\s+(\w+)\([^)]*(?:TextChoices|IntegerChoices|Enum)\)\s*:/gm)) {
        if (!ROLE_NAME.test(m[1])) continue;
        const vals = [];
        for (const l of t.slice(m.index + m[0].length).split('\n').slice(1)) {
          if (l.trim() && !/^\s/.test(l)) break;
          const c = l.match(/^\s+(\w+)\s*=\s*(?:['"]([\w-]+)['"])?/); if (c) vals.push(c[2] || c[1].toLowerCase());
        }
        push(f, vals);
      }
      for (const m of t.matchAll(/^\s*(\w+)\s*=\s*models\.\w+\(/gm)) {
        if (!ROLE_NAME.test(m[1])) continue;
        const open = m.index + m[0].length - 1; const stmt = t.slice(open, closeAt(t, open, '(', ')'));
        const ch = stmt.match(/choices\s*=\s*([\[(][\s\S]*)/); if (!ch) continue;
        push(f, [...ch[1].matchAll(/\(\s*['"]([\w-]+)['"]\s*,/g)].map((x) => x[1]));
      }
    }
    if (ext === 'rb') {
      for (const m of t.matchAll(/^\s*enum\s+:?(\w+)\s*[:,]?\s*([\[{][^\]}]*[\]}])/gm)) {
        if (!ROLE_NAME.test(m[1])) continue;
        const g = m[2];
        push(f, g[0] === '{' ? [...g.matchAll(/(?::|["'])?(\w+)["']?\s*(?::|=>)/g)].map((x) => x[1]) : [...g.matchAll(/:(\w+)|["'](\w+)["']/g)].map((x) => x[1] || x[2]));
      }
    }
  }
  return out;
}

// ---------- marketplace ----------
const norm = (v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
// [taraf A, taraf B, güç]; zayıf çiftler destekleyici kanıt ister. admin/user çift değildir.
const PAIRS = [['buyer', 'seller', 'güçlü'], ['merchant', 'shopper', 'güçlü'], ['driver', 'rider', 'güçlü'], ['freelancer', 'client', 'güçlü'], ['vendor', 'customer', 'zayıf'], ['host', 'guest', 'zayıf'], ['provider', 'client', 'zayıf']];
const TABLE_PAIRS = [['buyer', 'seller', 'güçlü'], ['host', 'guest', 'zayıf'], ['vendor', 'customer', 'zayıf']];
const SELLER_FLAG = new Set(['is_seller', 'is_vendor', 'is_host']);
const SELLER_FK = /^(seller|vendor|merchant|host)_id$/;
const LISTING = new Set(['listing', 'gig', 'ad', 'ilan', 'ilanlar']);

function marketplaceMode({ files, rd, schema, roles }) {
  const tables = schema.filter((t) => isEvidencePath(fileOf(t.created_in)));
  const names = new Map(tables.map((t) => [normName(t.name), t]));
  const colsOf = new Map(tables.map((t) => [t.name, columnsOf(t.name, schema, rd).map(normName)]));
  const pairItems = [];
  for (const r of (roles || []).filter((x) => isEvidencePath(x.file))) {
    const vals = new Set(r.values.map(norm));
    for (const [a, b, str] of PAIRS) if (vals.has(a) && vals.has(b)) pairItems.push({ ...ev('role_pair', str, `${r.file}: ${a}/${b}`), side: a });
  }
  for (const [a, b, str] of TABLE_PAIRS) if (names.has(a) && names.has(b)) pairItems.push({ ...ev('table_pair', str, `${names.get(a).name} + ${names.get(b).name}`), side: a });
  for (const t of tables) { const f = (colsOf.get(t.name) || []).find((c) => SELLER_FLAG.has(c)); if (f) pairItems.push({ ...ev('seller_flag', 'güçlü', `${t.name}.${f} (${t.created_in})`), side: 'seller' }); }
  if (!pairItems.length) return null;
  const pairs = pairItems.map(({ side, ...e }) => e);
  // vendor/customer çiftinde `vendor_id` çiftin kendi ilişkisidir; bağımsız kanıt değil
  const vendorPair = pairItems.every((p) => p.side === 'vendor');
  const fkCol = (t) => (colsOf.get(t.name) || []).find((c) => SELLER_FK.test(c) && !(vendorPair && c === 'vendor_id'));
  const support = [];
  for (const t of tables) {
    const n = normName(t.name);
    if (LISTING.has(n) || (n === 'offer' && fkCol(t))) support.push(ev('listing', 'zayıf', `${t.name} (${t.created_in})`));
    else if (n === 'product' && fkCol(t)) support.push(ev('seller_fk', 'zayıf', `${t.name}.${fkCol(t)} (${t.created_in})`));
    if (n === 'payout' || n === 'application_fee' || (colsOf.get(t.name) || []).includes('application_fee')) support.push(ev('payout', 'zayıf', `${t.name} (${t.created_in})`));
    else if (n === 'transfer' && /stripe|connect/i.test(rd(fileOf(t.created_in)) || '')) support.push(ev('payout', 'zayıf', `${t.name} (${t.created_in})`));
    else if (n === 'commission' && fkCol(t)) support.push(ev('payout', 'zayıf', `${t.name} (${t.created_in})`));
  }
  if (!support.some((e) => e.type === 'payout')) {
    const hit = files.filter((f) => /\.(tsx?|jsx?|mjs|py|rb|php|go)$/.test(f)).slice(0, 500).find((f) => /application_fee/.test(rd(f) || ''));
    if (hit) support.push(ev('payout', 'zayıf', hit));
  }
  const supTypes = new Set(support.map((e) => e.type));
  const strongPair = pairs.some((e) => e.strength === 'güçlü');
  if (!strongPair && supTypes.size < 1) return null;
  return { mode: 'marketplace', confidence: supTypes.size >= 2 ? 'yüksek' : 'orta', evidence: collect([...pairs, ...support]) };
}

// ---------- i18n ----------
const L = '([a-z]{2}(?:[-_][A-Za-z]{2})?)';
// Ayrıştırılmayan biçimlerde dil dosya adından sayılır.
const NAME_LANG = [
  ['yml', new RegExp(`(?:^|/)config/locales/(?:.*/)?(?:[\\w-]+\\.)?${L}\\.ya?ml$`)],
  ['po', new RegExp(`(?:^|/)locale/${L}/LC_MESSAGES/[^/]+\\.po$`)],
  ['arb', new RegExp(`(?:^|/)l10n/[^/]*?_${L}\\.arb$`)],
  ['properties', new RegExp(`(?:^|/)messages_${L}\\.properties$`)],
  ['strings.xml', /(?:^|\/)values-([a-z]{2})(?:-r([A-Z]{2}))?\/strings\.xml$/],
  ['lproj', new RegExp(`(?:^|/)${L}\\.lproj/`)],
];
const JSON_LANG = new RegExp(`(?:^|/)(?:locales|lang|i18n|messages)/${L}(?:/[^/]+)?\\.(?:json|php)$`);
const fullCode = (c) => { const [l, r] = c.split(/[-_]/); return r ? `${l.toLowerCase()}-${r.toUpperCase()}` : l.toLowerCase(); };
// Yalın kod + bölge ikizi tek dil; en-US + en-GB iki dil.
function mergeLangs(codes) {
  const groups = {};
  for (const c of new Set(codes)) (groups[c.split('-')[0]] ??= []).push(c);
  return Object.values(groups).flatMap((g) => { const regions = g.filter((l) => l.includes('-')); return regions.length >= 2 ? regions : [g.find((l) => !l.includes('-')) || regions[0]]; });
}
export function i18nFromNames(files, unparsed = []) {
  const codes = []; const formats = new Set(); const refs = [];
  for (const f of files) for (const [fmt, re] of NAME_LANG) {
    const m = re.exec(f); if (!m) continue;
    codes.push(fullCode(fmt === 'strings.xml' && m[2] ? `${m[1]}-${m[2]}` : m[1])); formats.add(fmt); refs.push(f); break;
  }
  for (const f of unparsed) { const m = JSON_LANG.exec(f); if (m) { codes.push(fullCode(m[1])); formats.add('json'); refs.push(f); } }
  return { codes, formats: [...formats], refs };
}

const LOCALE_SEG = /\[\[?(?:\.\.\.)?(?:locale|lang)\]\]?|\{locale\}|:locale\b/;
function i18nMode({ files, rd, routes, i18n }) {
  const names = i18nFromNames(files, i18n?.unparsed || []);
  const langs = mergeLangs([...(i18n?.languages || []), ...names.codes]);
  const items = [];
  if (langs.length >= 2) items.push(ev('languages', 'güçlü', `${langs.slice(0, 6).join(', ')}${names.refs[0] && (i18n?.languages || []).length < 2 ? ` (${names.refs[0]})` : ''}`));
  const seg = files.find((f) => LOCALE_SEG.test(f))
    || routes.find((r) => isEvidencePath(fileOf(r.file)) && LOCALE_SEG.test(r.path || ''))?.path
    || files.find((f) => (/(^|\/)urls\.py$/.test(f) && /i18n_patterns/.test(rd(f) || '')) || (/(^|\/)config\/routes\.rb$/.test(f) && /:locale/.test(rd(f) || '')));
  if (seg) items.push(ev('route_locale', 'güçlü', seg));
  if (!items.length) return null;
  return { mode: 'i18n', confidence: items.length >= 2 ? 'yüksek' : 'orta', evidence: items };
}

// Sıra: api, mobile, marketplace, i18n
const DETECTORS = [apiMode, mobileMode, marketplaceMode, i18nMode];

// Şema adaptörü olmayan yığınlarda şemaya bağlı türler kısmi kalır.
const SCHEMA_MODES = ['api', 'marketplace'];
const NO_SCHEMA_STACKS = [['Rails', 'frameworks'], ['Phoenix', 'frameworks'], ['Spring', 'frameworks'], ['NestJS', 'frameworks'], ['Flask', 'frameworks'], ['FastAPI', 'frameworks'], ['Go', 'languages', 'go'], ['ASP.NET', 'frameworks']];

export function detectModes({ files = [], rd = () => null, routes = [], stack = {}, schema = [], roles = [], i18n = {}, panelCoverage = null } = {}) {
  const input = { files: files.filter(isEvidencePath), rd, routes, stack, schema, roles, i18n, panelCoverage };
  const modes = DETECTORS.map((d) => d(input)).filter(Boolean);
  const unchecked = [];
  if (schema.length === 0) {
    const hit = NO_SCHEMA_STACKS.filter(([n, k, v]) => (stack[k] || []).includes(v || n)).map(([n]) => n);
    if (hit.length) for (const mode of SCHEMA_MODES) unchecked.push({ mode, reason: `tür tespiti kısmi: şema okunamadı (${hit.join(', ')})` });
  }
  // Dil sayısı yalnız dosya adından geliyorsa eşlik (parity) okunamaz
  const names = i18nFromNames(input.files, i18n?.unparsed || []);
  if (names.formats.length && (i18n?.languages || []).length < 2 && mergeLangs([...(i18n?.languages || []), ...names.codes]).length >= 2) unchecked.push({ mode: 'i18n', reason: `parity okunamadı (${names.formats.join(', ')})` });
  return { modes, unchecked };
}

// ======================= Tür kontrolleri (modeChecks) =======================
// Çıktı: checks = { [mode]: [{ check, status: 'var'|'yok'|'kontrol edilmedi', evidence: string[], reason? }] }
// Repo dışında yaşayabilen şey (doküman, mağaza bağlantısı, çatının ürettiği hreflang) `yok` olmaz.
const VAR = 'var'; const YOK = 'yok'; const UNK = 'kontrol edilmedi';
const mk = (check, status, evidence = [], reason) => ({ check, status, evidence: evidence.slice(0, 3), ...(reason ? { reason } : {}) });
const TEXT_EXT = /\.(prisma|sql|js|jsx|ts|tsx|mjs|cjs|json|html?|md|mdx|php|vue|svelte|astro|ya?ml|toml|py|rb|dart|swift|kt|xml|plist|erb|twig|ex|exs|txt|ini|env)$/i;
const CODE_EXT = /\.(js|jsx|ts|tsx|mjs|cjs|php|vue|svelte|astro|html?|erb|twig|py|rb|dart|xml|ex|exs|heex|blade\.php)$/i;
const webFrameworks = (stack) => (stack?.frameworks || []).filter((f) => !/\(mobile\)/.test(f));
// Rota adaptörü: yığındaki tüm web çatıları ROUTE_ADAPTED içinde ve en az bir çatı var.
const routesAdapted = (stack) => { const w = webFrameworks(stack); return w.length > 0 && w.every((f) => ROUTE_ADAPTED.includes(f)); };
const readable = (files, rd, re, cap = 1500) => files.filter((f) => TEXT_EXT.test(f) && (!re || re.test(f))).slice(0, cap).map((f) => [f, rd(f) || '']);

// README / docs: başlık + altında kod bloğu
const QS_HEAD = /^(#{1,6})\s*[^\n]*(quick\s*start|getting\s+started|hızlı\s+başlangıç|\bapi\b)[^\n]*$/gim;
const QS_CALL = /curl\s|fetch\(|requests\.(get|post)|Authorization:|Bearer\s|x-api-key/i;
const QS_SDK = /\b(import|require|from)\b[^\n]*\bsdk\b/i;
function quickstartHit(txt) {
  for (const h of txt.matchAll(QS_HEAD)) {
    const after = txt.slice(h.index + h[0].length);
    const next = after.search(new RegExp(`^#{1,${h[1].length}}\\s`, 'm'));
    const section = next < 0 ? after : after.slice(0, next);
    for (const b of section.matchAll(/```[^\n]*\n([\s\S]*?)```/g)) {
      const code = b[1];
      const sdk = QS_SDK.test(code);
      if (!QS_CALL.test(code) && !sdk) continue;
      const urls = [...code.matchAll(/https?:\/\/[^\s"'`)]+/g)].map((m) => m[0]);
      const local = (u) => /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/i.test(u);
      if (urls.length && urls.every(local) && !sdk) continue; // yalnız localhost: sayılmaz
      return true;
    }
  }
  return false;
}

function apiChecks({ files, rd, routes, stack }) {
  const out = [];
  const docs = files.filter((f) => /(^|\/)README(\.[\w]+)?$/i.test(f) || (/(^|\/)docs\//.test(f) && /\.(md|mdx|rst|txt)$/i.test(f)));
  const hit = docs.find((f) => quickstartHit(rd(f) || ''));
  // yok yalnız repoda API dokümanı görünüp örnek yoksa; iç docs/ (ADR vb.) tek başına yetmez
  const apiDocs = docs.some((f) => (/(^|\/)docs\//.test(f) && /\/(api|reference|quick-?start|getting-started|sdk|guides?)(\/|[-_.])/i.test(f))
    || (/(^|\/)docs\//.test(f) && new RegExp(QS_HEAD.source, 'im').test(rd(f) || '')));
  const readmeHead = docs.some((f) => /README/i.test(f) && new RegExp(QS_HEAD.source, 'im').test(rd(f) || ''));
  if (hit) out.push(mk('quickstart', VAR, [hit]));
  else if (!apiDocs && !readmeHead) out.push(mk('quickstart', UNK, [], 'repoda API dokümanı yok; doküman ayrı yerde olabilir'));
  else out.push(mk('quickstart', YOK));

  out.push(writeRouteCheck('key_path', /(^|\/)(api[-_]?keys?|tokens|access[-_]?keys?)(\/|$|\[|:|\{)/i, /(^|\/)(ApiKey\w*Controller\.\w+|api[-_]keys?\/route\.\w+|apiKeys?\.\w+)$/i, { files, rd, routes, stack }));

  // usage_metering: tam sözcük (kimlik); `disk_usage` gibi bileşikler sayılmaz
  const NAMES = new Set(['usage', 'usages', 'api_usage', 'request_logs', 'requests_count', 'metered']);
  const idents = (t) => [...t.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)].map((m) => m[0].replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase());
  const SCHEMA_FILE = /\.(prisma|sql)$|(^|\/)(migrations?|db|schema)\/|(^|\/)(models?|schema)\.(py|rb|ts|js)$/;
  const byName = files.find((f) => NAMES.has(normName((f.split('/').pop() || '').replace(/\.[^.]+$/, '')).replace(/_$/, '')) || NAMES.has((f.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()));
  const schemaFiles = files.filter((f) => SCHEMA_FILE.test(f) && TEXT_EXT.test(f));
  const byContent = schemaFiles.find((f) => idents(rd(f) || '').some((i) => NAMES.has(i)));
  if (byName || byContent) out.push(mk('usage_metering', VAR, [byName || byContent]));
  else if (!schemaFiles.length) out.push(mk('usage_metering', UNK, [], 'şema dosyası okunamadı'));
  else out.push(mk('usage_metering', YOK));
  return out;
}

// Yazma rotası var / yok / kontrol edilmedi (key_path ve first_listing ortak kuralı)
const WRITE_M = /^(post|put|patch|any|match|resource|apiresource)$/i;
const NEXT_WRITE = /export\s+(?:async\s+)?(?:function\s+(POST|PUT|PATCH)\b|const\s+(POST|PUT|PATCH)\b)|req(?:uest)?\.method\s*={2,3}\s*['"](POST|PUT|PATCH)['"]/;
function writeRouteCheck(name, pathRe, fileRe, { files, rd, routes, stack }) {
  const real = routes.filter((r) => isEvidencePath(fileOf(r.file)));
  for (const r of real) {
    if (!pathRe.test(r.path || '')) continue;
    if (WRITE_M.test(r.method || '')) return mk(name, VAR, [`${r.method} ${r.path} (${r.file})`]);
    if (r.method === 'handler' && NEXT_WRITE.test(rd(fileOf(r.file)) || '')) return mk(name, VAR, [`${r.path} (${fileOf(r.file)})`]);
  }
  for (const f of files) {
    if (!fileRe.test(f)) continue;
    if (/\/route\.\w+$/.test(f) && !NEXT_WRITE.test(rd(f) || '')) continue; // Next handler: yazma anlamı dosyadan
    return mk(name, VAR, [f]);
  }
  if (!routesAdapted(stack)) return mk(name, UNK, [], `rota adaptörü yok (${webFrameworks(stack).join(', ') || 'yığın belirsiz'})`);
  if (!routes.length) return mk(name, UNK, [], 'rota bulunamadı');
  // Express'te çözülmemiş router montajı: rota yolu eksik olabilir
  if (webFrameworks(stack).includes('Express')) {
    const mount = files.filter((f) => /\.(js|jsx|ts|tsx|mjs|cjs)$/.test(f)).find((f) => /\.use\(\s*['"`]\/[^'"`]*['"`]\s*,\s*(?:require\(|[A-Za-z_$][\w$.]*\s*[,)])/.test((rd(f) || '').replace(/express\.static\([^)]*\)/g, '')));
    if (mount) return mk(name, UNK, [], `Express router montajı çözülemedi (${mount})`);
  }
  return mk(name, YOK);
}

// ---------- mobile ----------
const STORE_URL = /(?:apps\.apple\.com|itunes\.apple\.com|play\.google\.com\/store)/;
const ENV_STORE = /(?:APP|PLAY)_STORE_URL/;
const STORE_ENV_REASON = '.env.example\'da mağaza URL adı var; değer repoda değil';
const NO_STOREFRONT_REASON = 'vitrin yok; mağaza bağlantısı vitrinde olabilir';

function storeLinkHints(files, rd) {
  const out = [];
  for (const f of files) {
    if (/(^|\/)(app-store-badge|google-play-badge)[^/]*$/i.test(f)) { out.push(f); continue; }
    if (!TEXT_EXT.test(f)) continue;
    const t = rd(f); if (!t) continue;
    if (STORE_URL.test(t) || /apple-itunes-app/.test(t)) out.push(f);
  }
  return out;
}
function envStore(files, rd) { return ['.env.example', '.env.sample', '.env.dist'].some((e) => files.some((f) => f === e && ENV_STORE.test(rd(f) || ''))); }

function mobileChecks({ files, rd, hasStorefront, storeHints }) {
  const out = [];
  // deep_links
  let dl = files.find((f) => /(^|\/)(apple-app-site-association|assetlinks\.json)$/.test(f));
  dl ||= files.find((f) => /(^|\/)app\.(json|config\.(js|ts|json))$/.test(f) && /["']?(scheme|intentFilters)["']?\s*:/.test(rd(f) || ''));
  dl ||= files.find((f) => /(^|\/)AndroidManifest\.xml$/.test(f) && /<intent-filter[\s\S]*?android:scheme\s*=[\s\S]*?<\/intent-filter>/.test(rd(f) || ''));
  dl ||= files.find((f) => /\.entitlements$|(^|\/)app\.(json|config\.\w+)$/.test(f) && /associated-domains|associatedDomains/.test(rd(f) || ''));
  dl ||= files.find((f) => /(^|\/)Info\.plist$/.test(f) && /CFBundleURLSchemes/.test(rd(f) || ''));
  dl ||= files.find((f) => /(^|\/)pubspec\.yaml$/.test(f) && /\b(uni_links|app_links)\b/.test(rd(f) || ''));
  out.push(dl ? mk('deep_links', VAR, [dl]) : mk('deep_links', YOK));
  // store_links
  if (storeHints.length) out.push(mk('store_links', VAR, storeHints));
  else if (!hasStorefront) out.push(mk('store_links', UNK, [], NO_STOREFRONT_REASON));
  else if (envStore(files, rd)) out.push(mk('store_links', UNK, [], STORE_ENV_REASON));
  else out.push(mk('store_links', YOK));
  // attribution
  const MANIFEST = /(^|\/)(package\.json|pubspec\.yaml|Podfile|build\.gradle(\.kts)?|Package\.swift|Cartfile)$/;
  const ATTR = /appsflyer|["'\/\s:-]adjust(?:["'\/_-]|sdk)|com\.adjust|react-native-branch|flutter_branch_sdk|io\.branch|branch[-_]?(?:sdk|io)\b|expo-branch|singular|dynamic[-_]?links/i;
  const at = files.find((f) => MANIFEST.test(f) && ATTR.test(rd(f) || ''));
  out.push(at ? mk('attribution', VAR, [at]) : mk('attribution', YOK));
  return out;
}

// ---------- marketplace ----------
const SELL_PATH = /(^|\/)(sell|seller|sellers|vendor|vendors|host|hosts|become-an?-[\w-]+|partners?\/apply|satici|magaza-ac|ilan-ver)(\/|$|\?)/i;
const SIGNUP = /(^|\/)(sign-?up|register|registration|kayit|kayit-ol)(\/|\.|$)/i;
const SELLER_WORD = /\b(seller|vendor|host|merchant|freelancer|satıcı|satici)\b/i;
const LISTING_PATH = /(^|\/)(listings?|gigs?|ads?|ilan(lar)?)(\/|$|\[|:|\{)/i;

function marketplaceChecks({ files, rd, routes, stack }) {
  const out = [];
  const real = routes.filter((r) => isEvidencePath(fileOf(r.file)));
  const sell = real.find((r) => SELL_PATH.test(r.path || ''));
  const signupRoute = real.find((r) => SIGNUP.test(r.path || ''));
  const signupFiles = files.filter((f) => SIGNUP.test(f) && /\.(jsx?|tsx?|php|vue|svelte|py|rb|erb|html?|mjs)$/.test(f));
  const signupSrc = [...new Set([...signupFiles, ...(signupRoute ? [fileOf(signupRoute.file)] : [])])];
  const roleHit = signupSrc.find((f) => SELLER_WORD.test(rd(f) || ''));
  if (sell) out.push(mk('two_sided_onboarding', VAR, [`${sell.path} (${fileOf(sell.file)})`]));
  else if (roleHit) out.push(mk('two_sided_onboarding', VAR, [`${roleHit} (satıcı rolü)`]));
  else if (!routesAdapted(stack)) out.push(mk('two_sided_onboarding', UNK, [], `rota adaptörü yok (${webFrameworks(stack).join(', ') || 'yığın belirsiz'})`));
  else if (!signupSrc.length) out.push(mk('two_sided_onboarding', UNK, [], 'kayıt rotası bulunamadı'));
  else out.push(mk('two_sided_onboarding', YOK));
  out.push(writeRouteCheck('first_listing', LISTING_PATH, /$^/, { files, rd, routes, stack }));
  return out;
}

// ---------- i18n ----------
const HREFLANG = /hreflang|hrefLang|alternates\s*:\s*\{[^}]*languages|xhtml:link/;
const FW_AUTO_REASON = 'çatı otomatik üretir; canlıda doğrula';

function i18nChecks({ files, rd, hasStorefront, hreflangHints, i18n }) {
  const out = [];
  if (hreflangHints.length) out.push(mk('hreflang', VAR, hreflangHints));
  else {
    const pkgs = files.filter((f) => /(^|\/)package\.json$/.test(f));
    const nuxt = pkgs.some((f) => /@nuxtjs\/i18n/.test(rd(f) || ''));
    const nextIntl = pkgs.some((f) => /"next-intl"/.test(rd(f) || '')) && files.some((f) => /(^|\/)(middleware|proxy)\.(ts|js|mjs)$/.test(f) && /next-intl/.test(rd(f) || ''));
    if (nuxt || nextIntl) out.push(mk('hreflang', UNK, [], FW_AUTO_REASON));
    else if (!hasStorefront) out.push(mk('hreflang', UNK, [], NO_STOREFRONT_REASON));
    else out.push(mk('hreflang', YOK));
  }
  out.push(parityCheck(i18n));
  return out;
}

// var: vitrin ad alanlarında eşlik tam; yok: eşlik sorunu var; kontrol edilmedi: okunamadı
function parityCheck(i18n) {
  const langs = Object.keys(i18n?.namespaces || {});
  const issues = i18n?.parity_issues;
  if (!Array.isArray(issues)) return mk('storefront_parity', UNK, [], 'eşlik okunamadı');
  if ((i18n.unparsed || []).length) return mk('storefront_parity', UNK, [], `okunmayan çeviri biçimi: ${i18n.unparsed.slice(0, 2).join(', ')}`);
  const topKey = (k) => String(k).split('.')[0];
  const sfKey = (ns, k) => STOREFRONT_NS_RE.test(ns === '_' ? topKey(k) : ns);
  const hasSf = langs.some((l) => Object.entries(i18n.namespaces[l] || {}).some(([ns]) => ns !== '_' && STOREFRONT_NS_RE.test(ns)
    || (ns === '_' && Object.keys(i18n._raw?.[l]?.[ns]?.keys || {}).some((k) => STOREFRONT_NS_RE.test(topKey(k))))))
    || issues.some((p) => p.namespace === '_' && Object.entries(p).some(([k, v]) => /^only_/.test(k) && v.some((x) => sfKey('_', x))));
  if (!hasSf) return mk('storefront_parity', UNK, [], 'vitrin ad alanı yok');
  const bad = issues.filter((p) => p.namespace === '_' ? Object.entries(p).some(([k, v]) => /^only_/.test(k) && v.some((x) => sfKey('_', x))) : STOREFRONT_NS_RE.test(p.namespace));
  return bad.length ? mk('storefront_parity', YOK, bad.map((p) => `${p.namespace}(${(p.counts || []).join('/')})`)) : mk('storefront_parity', VAR);
}

// modes: ['api'] ya da detectModes çıktısındaki [{ mode }]; yalnız tespit edilen türler için kontrol üretilir.
export function modeChecks({ modes = [], files = [], rd = () => null, routes = [], stack = {}, marketingFiles = [], hasStorefront, i18n = {} } = {}) {
  const ev_ = files.filter(isEvidencePath);
  const names = new Set(modes.map((m) => (typeof m === 'string' ? m : m.mode)));
  const storefront = hasStorefront ?? marketingFiles.length > 0;
  const storeHints = storeLinkHints(ev_, rd);
  const hreflangHints = ev_.filter((f) => CODE_EXT.test(f)).filter((f) => HREFLANG.test(rd(f) || ''));
  const input = { files: ev_, rd, routes, stack, hasStorefront: storefront, storeHints, hreflangHints, i18n };
  const checks = {};
  if (names.has('api')) checks.api = apiChecks(input);
  if (names.has('mobile')) checks.mobile = mobileChecks(input);
  if (names.has('marketplace')) checks.marketplace = marketplaceChecks(input);
  if (names.has('i18n')) checks.i18n = i18nChecks(input);
  return { checks, hints: { store_links: storeHints, hreflang: hreflangHints } };
}

const QS_LIVE_PATH = /(^|\/)(quick-?start|getting-started|get-started|hizli-baslangic|api-?reference|reference)(\/|$|\.)|(^|\/)(docs?|developers?)\/api(\/|$|\.|-)/i;
const QS_LIVE_TEXT = /quick\s*-?start|getting\s+started|hızlı\s+başlangıç|api\s+reference/i;
const LIVE_QS_REASON = 'canlı sitede (aynı host, ≤25 sayfa) bulunamadı; doküman başka hostta olabilir';

// store_links ve hreflang'i landing + canlı sayfa ipuçlarıyla yeniden değerlendirir; diğerlerine dokunmaz.
export function finalizeModeChecks(checks, { hints = [], liveSite = null, hasStorefront = false } = {}) {
  const pages = (liveSite && !liveSite.error ? liveSite.pages || [] : []).filter((p) => p.status === 200);
  const storefront = hasStorefront || pages.length > 0;
  const hintOf = (k) => hints.flatMap((h) => h?.[k] || []);
  const liveOf = (k) => pages.flatMap((p) => (p[k] || []).map((v) => (k === 'hreflang' ? `${p.url} hreflang=${v}` : `${p.url} ${v}`)));
  const out = {};
  for (const [mode, list] of Object.entries(checks)) {
    out[mode] = list.map((c) => {
      // --url: canlı tarama yalnız aynı host ve ≤25 sayfa; kanıt varsa var, yoksa kontrol edilmedi kalır (yok olmaz).
      if (mode === 'api' && c.check === 'quickstart' && c.status === UNK && pages.length) {
        const live = pages.filter((p) => {
          let path = ''; try { path = new URL(p.url).pathname; } catch { path = String(p.url || ''); }
          return QS_LIVE_PATH.test(path) || QS_LIVE_TEXT.test(`${p.title || ''} ${(p.headings || []).join(' ')}`);
        }).map((p) => p.url);
        return live.length ? mk('quickstart', VAR, live) : mk('quickstart', UNK, [], LIVE_QS_REASON);
      }
      if (mode === 'mobile' && c.check === 'store_links') {
        if (c.status === VAR) return c;
        const found = [...hintOf('store_links'), ...liveOf('store_links')];
        if (found.length) return mk('store_links', VAR, found);
        if (c.status === UNK && c.reason === STORE_ENV_REASON) return c;
        return storefront ? mk('store_links', YOK) : mk('store_links', UNK, [], NO_STOREFRONT_REASON);
      }
      if (mode === 'i18n' && c.check === 'hreflang') {
        if (c.status === VAR) return c;
        const found = [...hintOf('hreflang'), ...liveOf('hreflang')];
        if (found.length) return mk('hreflang', VAR, found);
        if (c.status === UNK && c.reason === FW_AUTO_REASON) return c;
        return storefront ? mk('hreflang', YOK) : mk('hreflang', UNK, [], NO_STOREFRONT_REASON);
      }
      return c;
    });
  }
  return out;
}
