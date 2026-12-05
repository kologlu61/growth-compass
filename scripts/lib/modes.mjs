// Ürün türü tespiti (v0.4.1): koddan, kanıtıyla. Türler birbirini dışlamaz; kanıt okunamayan yer `unchecked`e yazılır.
// Çıktı: { modes: [{ mode, confidence, evidence: [{ type, strength, ref }] }], unchecked: [{ mode, reason }] }

// Kanıt dışı klasörler: tür ya da kontrol kanıtı değildir. true = kanıt olabilecek yol.
const NON_EVIDENCE = /(^|\/)(tests?|__tests__|spec|fixtures?|examples?|samples?|e2e|node_modules|vendor|dist|build)\//;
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
const SDK_MANIFEST = /(^|\/)(sdks?|packages\/[^/]+-sdk|clients\/[^/]+)\/(?:.*\/)?(package\.json|pyproject\.toml|setup\.py|go\.mod|[^/]+\.gemspec|composer\.json)$/;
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

// Sıra: api, mobile, (marketplace, i18n — Task 6)
const DETECTORS = [apiMode, mobileMode];

// Şema adaptörü olmayan yığınlarda şemaya bağlı türler kısmi kalır (Task 6 marketplace'i ekler).
const SCHEMA_MODES = ['api'];
const NO_SCHEMA_STACKS = [['Rails', 'frameworks'], ['Phoenix', 'frameworks'], ['Spring', 'frameworks'], ['NestJS', 'frameworks'], ['Flask', 'frameworks'], ['FastAPI', 'frameworks'], ['Go', 'languages', 'go'], ['ASP.NET', 'frameworks']];

export function detectModes({ files = [], rd = () => null, routes = [], stack = {}, schema = [], roles = [], i18n = {}, panelCoverage = null } = {}) {
  const input = { files: files.filter(isEvidencePath), rd, routes, stack, schema, roles, i18n, panelCoverage };
  const modes = DETECTORS.map((d) => d(input)).filter(Boolean);
  const unchecked = [];
  if (schema.length === 0) {
    const hit = NO_SCHEMA_STACKS.filter(([n, k, v]) => (stack[k] || []).includes(v || n)).map(([n]) => n);
    if (hit.length) for (const mode of SCHEMA_MODES) unchecked.push({ mode, reason: `tür tespiti kısmi: şema okunamadı (${hit.join(', ')})` });
  }
  return { modes, unchecked };
}
