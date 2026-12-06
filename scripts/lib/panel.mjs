// Panel büyüme yüzeyleri: aday çıkarır, hüküm vermez. Desenler panel-patterns.mjs adaptörlerinden gelir.
import { adapterFor, findEmpty, isUnsupportedTemplate } from './panel-patterns.mjs';
import { STOREFRONT_NS_RE } from './text.mjs';
import { textLang } from './terms.mjs';

const list = (x) => (Array.isArray(x) ? x : x?.files || []);
const has = (stack, re) => (stack?.frameworks || []).some((f) => re.test(f));
const isMobile = (stack) => has(stack, /Expo|React Native|Flutter/);
const NOT_PAGE = /(^|\/)(components?|layouts?|partials|includes|__tests__|tests?)\/|\.(test|spec|stories)\.|(^|\/)(\+layout|\+error|_layout|\+not-found)\.|(^|\/)base[^/]*\.html$/i;
const LAYOUT_USE = /import\s+\w*(AppLayout|AuthenticatedLayout|DashboardLayout)\b|<x-app-layout|@extends\(\s*['"]layouts\.app['"]|\{%\s*extends\s+['"](base_app|dashboard)[^'"]*['"]/;
const PANEL_PATH = /(^|\/)(\((app|dashboard)\)|dashboard|account|settings|panel)(\/|$)/i;

// Panel sayfa kümesi: her sayfa giriş nedenini taşır (öncelik: panel-yüzeyi > auth-rota > panel-düzeni > mobil-ekran).
export function panelPages({ surfaces, routes, files, rd, stack }) {
  const panel = new Set(list(surfaces?.panel));
  const excluded = new Set([...list(surfaces?.marketing), ...list(surfaces?.auth), ...list(surfaces?.admin)]);
  const authPages = new Set((routes || []).filter((r) => r.auth === true && r.page).map((r) => r.page));
  const mobile = isMobile(stack);
  const out = [];
  for (const f of files) {
    const a = adapterFor(f, stack);
    if (!a || NOT_PAGE.test(f) || excluded.has(f)) continue;
    let why = null;
    if (panel.has(f)) why = 'panel-yüzeyi';
    else if (authPages.has(f)) why = 'auth-rota';
    else if (PANEL_PATH.test(f) || LAYOUT_USE.test(rd(f) || '')) why = 'panel-düzeni';
    else if (mobile && /(^|\/)(app|screens|lib\/screens)\//.test(f) && !/\((auth|onboarding-auth)\)/.test(f)) why = 'mobil-ekran';
    if (why) out.push({ file: f, why, adapter: a.id });
  }
  return out.sort((x, y) => x.file.localeCompare(y.file));
}

// Göreli/@ import → dosya (tek seviye).
function resolveImport(from, spec, files) {
  const dir = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : '';
  if (spec.startsWith('@/')) {
    const tail = spec.slice(2);
    const roots = ['resources/js/', 'src/', 'app/', ''];
    for (const r of roots) { const hit = tryExt(r + tail, files); if (hit) return hit; }
    return null;
  }
  const parts = (dir ? dir.split('/') : []);
  for (const seg of spec.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); }
  return tryExt(parts.join('/'), files);
}
function tryExt(base, files) {
  const set = files instanceof Set ? files : new Set(files);
  for (const e of ['', '.tsx', '.jsx', '.ts', '.js', '.vue', '.svelte', '/index.tsx', '/index.jsx', '/index.ts', '/index.js', '/index.vue']) if (set.has(base + e)) return base + e;
  return null;
}

// Kullanıcı verisi olmayan alıcılar: arayüz dizileri, form alanları, hata mesajları, React.Children.
const STATIC_NAME = /^(tabs|links|options|columns|steps|menu\w*|\w*Menu|nav\w*|\w*Nav|breadcrumbs|routes|weekdays|days|months|sections|Children|form|errors|fields|messages|full_messages|choices)$/i;
const RECEIVERS = {
  jsx: /([\w$.?]+?)\??\.map\(/g,
  vue: /v-for="[^"]*?\s(?:in|of)\s+([\w$.?]+)/g,
  svelte: /\{#each\s+([\w$.?]+)/g,
  blade: /@for(?:each|else)\s*\(\s*(\[|\$[\w>-]+)/g,
  django: /\{%\s*for\s+[\w, ]+?\s+in\s+([\w.]+)/g,
  erb: /([@\w.]+)\.each\b/g,
};
function isStaticReceiver(raw, text) {
  if (raw === '[' || /^\d+$/.test(raw)) return true;
  const name = (raw.replace(/\?$/, '').split(/\.|->/).filter(Boolean).pop() || '').replace(/^[$@]/, '');
  if (!name || /^[A-Z][A-Z0-9_]+$/.test(name) || STATIC_NAME.test(name)) return true;
  const esc = name.replace(/[$]/g, '\\$');
  return new RegExp(`(const|let|var)\\s+${esc}\\s*(?::[^=\\n]+)?=\\s*\\[`).test(text) || new RegExp(`\\$${esc}\\s*=\\s*\\[`).test(text);
}
// Kaynakta gerçek koleksiyon listesi var mı (statik diziler hariç)?
function listsCollection(adapter, text) {
  if (!adapter.list.test(text)) return -1;
  const re = RECEIVERS[adapter.id];
  if (re) {
    for (const m of text.matchAll(re)) if (!isStaticReceiver(m[1], text)) return text.slice(0, m.index).split('\n').length - 1;
    if (adapter.id !== 'jsx') return -1;
    // .map dışı liste bileşenleri (FlatList, Table…)
    const other = text.match(/<FlatList|<SectionList|<Table\b|<DataTable/);
    return other ? text.slice(0, other.index).split('\n').length - 1 : -1;
  }
  const m = text.match(adapter.list);
  return text.slice(0, m.index).split('\n').length - 1;
}
const BLOCK_END = /^\s*\)\}|\{\/each\}|\{%\s*end(for|if)\b|@end(forelse|foreach|if)\b|<%\s*end\s*%>/;
function hasActionAfter(adapter, text, line) {
  const L = text.split('\n');
  for (let i = line; i < Math.min(L.length, line + 9); i++) {
    if (adapter.action.test(L[i])) return true;
    if (i > line && BLOCK_END.test(L[i])) return false;
  }
  return false;
}

export function emptyStates(pages, { files, rd, stack }) {
  const fileSet = new Set(files);
  const out = [];
  for (const p of pages) {
    const adapter = adapterFor(p.file, stack);
    if (!adapter) continue;
    const text = rd(p.file) || '';
    const sources = [{ file: p.file, text, adapter }];
    if (adapter.imports) for (const m of text.matchAll(adapter.imports)) {
      const f = resolveImport(p.file, m[1], fileSet); const ad = f && adapterFor(f, stack);
      if (ad) sources.push({ file: f, text: rd(f) || '', adapter: ad });
    }
    let listHit = null;
    for (const s of sources) { const l = listsCollection(s.adapter, s.text); if (l >= 0) { listHit = { ...s, line: l }; break; } }
    if (!listHit) continue;
    let empty = null;
    for (const s of [listHit, ...sources.filter((x) => x.file !== listHit.file)]) { const e = findEmpty(s.adapter, s.text); if (e >= 0) { empty = { ...s, line: e }; break; } }
    const branch = !empty ? 'yok' : hasActionAfter(empty.adapter, empty.text, empty.line) ? 'var+eylem' : 'var';
    const ev = empty || listHit;
    out.push({ page: p.file, adapter: adapter.id, empty_branch: branch, evidence: `${ev.file}:${ev.line + 1}`, event: 'first_value_reached' });
  }
  return out;
}

// Panel düzeni/menü dosyalarında yardım, destek, durum, 2FA girişleri (yalnız bağlantı hedefi ya da çeviri çağrısı).
const TRUST_FILE = /(^|\/)layouts?\/|(^|\/)[^/]*(sidebar|nav|menu|header|applayout|authenticatedlayout)[^/]*\.(tsx|jsx|ts|js|vue|svelte|php|erb|html|dart)$|(^|\/)templates\/(.*\/)?base[^/]*\.html$|(^|\/)\+layout\.svelte$/i;
const LINK_CTX = /href\s*[=:]|\bto\s*[:=]|\bpath\s*:|route\(|\{%\s*url|link_to|goto\(|navigat\w*\(|(^|[^\w])t\(|__\(|\$t\(/;
const TRUST = { help: /help|yardim|docs|belgeler|destek-merkezi/i, support: /support|destek|contact|iletisim/i, status: /(^|[\/._-])(status|durum)([\/._-]|$)/i, security_2fa: /two.?factor|2fa|security|guvenlik/i };
export function trustEntries({ files, rd }) {
  const res = { help: false, support: false, status: false, security_2fa: false, evidence: [], checked_files: 0, event: 'subscription_canceled' };
  for (const f of files) {
    if (!TRUST_FILE.test(f) || /(^|\/)(tests?|__tests__|node_modules)\//.test(f)) continue;
    res.checked_files++;
    (rd(f) || '').split('\n').forEach((line, i) => {
      if (!LINK_CTX.test(line)) return;
      const targets = [...line.matchAll(/['"`]([^'"`]{1,120})['"`]/g)].map((m) => m[1]).concat([...line.matchAll(/\b(\w+)_path\b/g)].map((m) => m[1]));
      for (const [k, re] of Object.entries(TRUST)) if (!res[k] && targets.some((t) => re.test(t))) { res[k] = true; res.evidence.push(`${f}:${i + 1}`); }
    });
  }
  return res;
}

// ---------- Limit anları ----------
const LANG = (f) => (/\.php$/.test(f) ? 'php' : /\.(ts|js|mjs)$/.test(f) ? 'js' : /\.py$/.test(f) ? 'py' : /\.rb$/.test(f) ? 'rb' : /\.go$/.test(f) ? 'go' : null);
// Öncelik: validation > abort > exception > return
const REJECT = {
  validation: { php: /ValidationException/, js: /ValidationError/, py: /ValidationError/, rb: /errors\.add/ },
  abort: { php: /abort\(\s*40[23]/, js: /res\.status\(\s*40[23]|\berror\(\s*40[23]|createError\(\s*\{\s*statusCode:\s*40[23]/, py: /PermissionDenied|HttpResponseForbidden|status(_code)?\s*=\s*40[23]/, rb: /head\s+:(forbidden|payment_required)|status:\s*:(forbidden|payment_required)/, go: /StatusForbidden|StatusPaymentRequired/ },
  exception: { php: /throw\s+new\b/, js: /\bthrow\s/, py: /\braise\s/, rb: /\braise\s/ },
  return: { php: /\breturn\b.*\b(error|fail)/i, js: /\breturn\b.*\b(error|fail)/i, py: /\breturn\b.*\b(error|fail)/i, go: /\breturn\b.*\berr\b/ },
};
const rejectKind = (lang, line) => Object.keys(REJECT).find((k) => REJECT[k][lang]?.test(line)) || null;
const GEN_LIMIT = /quota|exceeded|over_limit|PlanLimit|\bmax_\w+|\b\w+_limit\b/i;
export const NOT_LIMIT = /->limit\(|\.limit\(|memory_limit|max_length|max_execution|\brate\b|rate_?limit|throttle|upload|per_page/i;
const GENERIC_CLASS = /^(Exception|Error|ValidationError|ValidationException|RuntimeException|HttpException|LogicException|PermissionDenied|HttpResponseForbidden)$/;
const UPGRADE = /pricing|billing|upgrade|plans|abonelik|yukselt/i;
const LINKISH = /href|route\(|\bto=|link_to|\{%\s*url|goto\(|navigateTo\(|router\.(push|visit)/;
const BACKEND_SKIP = /(^|\/)(tests?|__tests__|spec|migrations|lang|locales|i18n|seeders?|factories|fixtures|node_modules|vendor)\/|\.(test|spec)\./;
const I18N_FILE = /(^|\/)(lang|locales|i18n|messages|translations)\/.*\.(php|json|ya?ml)$/;

// Plan tablosu sütunlarından yalnız limit biçimli olanlar (user_id, country, discount değil).
const LIMIT_COL = /^(max|min)_|_(limit|quota|seats?|max|gb|mb|tb)$|^(limit|quota)_|^[Mm]ax[A-Z]|[a-z](Limit|Quota|Max)$|^(seats|quota|credits)$/;
export const planLimitColumn = (c) => LIMIT_COL.test(c) && !/(_id|Id)$/.test(c);
// Satırda sayısal karşılaştırma ya da sayım (-> ve => hariç)
const COMPARE = /(>=|<=|[^-=]>(?![=>])|<(?![=<?%])|\bcount\(|->count\(|\.count\b|\blen\(|\.length\b|\.size\b)/;
const PLAN_WORD = /\bplans?\b|\bsubscriptions?\b|\btiers?\b/i;
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Ret satırından mesaj iğneleri: noktalı çeviri anahtarı ya da boşluklu ≥8 karakterlik metin; alan adları ve kod parçaları değil.
function needlesOf(line) {
  const n = [];
  for (const m of line.matchAll(/(['"])((?:\\.|(?!\1).)*)\1/g)) {
    const v = m[2];
    if (/^[\w-]+(\.[\w-]+)+$/.test(v) || (v.length >= 8 && /\s/.test(v) && !/=>|[{}();]/.test(v))) n.push(v);
  }
  const cls = line.match(/(?:new|raise)\s+([A-Z][\w:\\]*)/)?.[1]?.split(/::|\\/).pop();
  if (cls && cls.length >= 4 && !GENERIC_CLASS.test(cls)) n.push(cls);
  return [...new Set(n)];
}

export function limitMoments({ files, rd, limitColumns = [], stack }) {
  const cols = limitColumns.filter((c) => c && planLimitColumn(c)).map((c) => ({ c, re: new RegExp(`\\b${escRe(c)}\\b`) }));
  const front = files.filter((f) => adapterFor(f, stack) || I18N_FILE.test(f));
  const out = [];
  for (const f of files) {
    const lang = LANG(f);
    if (!lang || adapterFor(f, stack) || BACKEND_SKIP.test(f)) continue;
    const text = rd(f); if (!text) continue;
    const L = text.split('\n');
    const used = new Set();
    for (let i = 0; i < L.length; i++) {
      const col = cols.find((x) => x.re.test(L[i]) && COMPARE.test(L[i]));
      const gen = !col && !NOT_LIMIT.test(L[i]) ? L[i].match(GEN_LIMIT) : null;
      if (!col && !gen) continue;
      let j = -1; let kind = null;
      for (let k = i; k <= Math.min(L.length - 1, i + 3); k++) { kind = rejectKind(lang, L[k]); if (kind) { j = k; break; } }
      if (j < 0 || used.has(j)) continue;
      used.add(j);
      // Plan güveni: limit sütunu ya da koşul/ret satırlarında plan sözcüğü (yorum satırları sayılmaz)
      const code = L.slice(i, j + 1).filter((x) => !/^\s*(\/\/|#|\*|\/\*)/.test(x)).join('\n');
      const confidence = col || PLAN_WORD.test(code) ? 'plan' : 'düşük';
      out.push({ check: { symbol: col ? col.c : gen[0], line: `${f}:${i + 1}` }, lang, kind, confidence, evidence: `${f}:${j + 1}`, event: 'checkout_started', _needles: needlesOf(L[j]) });
    }
  }
  // UI: tüm iğneler tek desende; her ön yüz dosyası bir kez okunur. Yükseltme bağlantısı aynı dosyada ±6 satırda.
  const byNeedle = new Map();
  for (const m of out) for (const n of m._needles) (byNeedle.get(n) || byNeedle.set(n, []).get(n)).push(m);
  if (byNeedle.size) {
    const all = new RegExp([...byNeedle.keys()].sort((x, y) => y.length - x.length).map(escRe).join('|'), 'g');
    for (const ff of front) {
      const t = rd(ff); if (!t) continue;
      all.lastIndex = 0; if (!all.test(t)) continue;
      const FL = t.split('\n');
      FL.forEach((ln, idx) => {
        all.lastIndex = 0;
        for (const hit of ln.matchAll(all)) for (const m of byNeedle.get(hit[0]) || []) {
          m._hit = true; if (m._upgrade) continue;
          for (let k = Math.max(0, idx - 6); k <= Math.min(FL.length - 1, idx + 6); k++) {
            if (LINKISH.test(FL[k]) && UPGRADE.test(FL[k])) { m._upgrade = [...FL[k].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]).find((x) => UPGRADE.test(x)) || FL[k].trim().slice(0, 80); break; }
          }
        }
      });
    }
  }
  return out.map(({ _needles, _hit, _upgrade, ...m }) => {
    const ui = _upgrade ? 'yükseltme' : _hit || m.kind === 'abort' || m.kind === 'validation' ? 'genel-hata' : 'bulunamadı';
    return { check: m.check, lang: m.lang, kind: m.kind, ui, ...(_upgrade ? { upgrade_route: _upgrade } : {}), confidence: m.confidence, evidence: m.evidence, event: m.event };
  });
}

// ---------- İlk ekran (kayıt sonrası yönlendirme) ----------
const SIGNUP_SEG = /^(register|signup|sign-up|sign_up|kayit|kayit-ol|join|registration|registrations)$/i;
const SIGNUP_NAME = /(^|[._:])(register|signup|sign_up|registration|user_registration)(\.store)?$/i;
// Kayıt rotası: son statik yol parçası ya da rota adı kayıt; parametre ({registration}) sayılmaz.
const isSignupRoute = (r) => {
  const segs = String(r.path || '').split('/').filter((s) => s && !/^[{:[]/.test(s));
  return SIGNUP_SEG.test(segs[segs.length - 1] || '') || SIGNUP_NAME.test(r.name || '');
};
const isAuthPath = (p) => /(^|\/)(register|signup|sign-up|login|signin|sign-in|giris|kayit)(\/|$)/i.test(p || '');
// Her adaptör: metinden { name } ya da { path } yönlendirme hedefi çıkarır.
const REDIRECT_ADAPTERS = [
  ['laravel', /\.php$/, [[/redirect\(\)->route\(\s*['"]([\w.-]+)['"]/, 'name'], [/to_route\(\s*['"]([\w.-]+)['"]/, 'name'], [/->intended\(\s*route\(\s*['"]([\w.-]+)['"]/, 'name'], [/->intended\(\s*['"](\/[^'"]*)['"]/, 'path'], [/redirect\(\s*['"](\/[^'"]*)['"]/, 'path'], [/'home'\s*=>\s*['"](\/[^'"]*)['"]/, 'path'], [/const\s+HOME\s*=\s*['"](\/[^'"]*)['"]/, 'path']]],
  ['django', /\.py$/, [[/redirect\(\s*['"]([\w-]+:[\w-]+|[\w-]+)['"]/, 'name'], [/redirect\(\s*['"](\/[^'"]*)['"]/, 'path'], [/reverse(?:_lazy)?\(\s*['"]([\w:-]+)['"]/, 'name'], [/_REDIRECT_URL\s*=\s*['"](\/[^'"]*)['"]/, 'path']]],
  ['rails', /\.rb$/, [[/redirect_to\s+(\w+)_path\b/, 'name'], [/redirect_to\s+['"](\/[^'"]*)['"]/, 'path'], [/after_sign_up_path_for[\s\S]*?\n\s*(\w+)_path\b/, 'name']]],
  ['express', /\.(js|ts|mjs)$/, [[/res\.redirect\(\s*(?:30\d\s*,\s*)?['"](\/[^'"]*)['"]/, 'path']]],
  ['sveltekit', /\+page\.server\.(ts|js)$|\+server\.(ts|js)$/, [[/redirect\(\s*30\d\s*,\s*['"](\/[^'"]*)['"]/, 'path']]],
  ['nuxt', /\.(vue|ts|js)$/, [[/navigateTo\(\s*['"](\/[^'"]*)['"]/, 'path']]],
  ['next', /\.(tsx|jsx|ts|js)$/, [[/\bredirect\(\s*['"](\/[^'"]*)['"]/, 'path'], [/router\.(?:push|replace)\(\s*['"](\/[^'"]*)['"]/, 'path'], [/callbackUrl\s*:\s*['"](\/[^'"]*)['"]/, 'path']]],
  ['ortak', /\.(tsx|jsx|ts|js|vue|svelte|dart)$/, [[/window\.location(?:\.href)?\s*=\s*['"](\/[^'"]*)['"]/, 'path'], [/navigation\.(?:navigate|replace|reset)\(\s*['"]([\w/-]+)['"]/, 'path'], [/context\.go\(\s*['"](\/[^'"]*)['"]/, 'path']]],
];
const normPath = (p) => (p.length > 1 ? p.replace(/\/$/, '') : p);

function signupHandlers({ files, rd, routes, stack }) {
  const seen = new Map();
  const out = { add(h) { const o = typeof h === 'string' ? { file: h } : h; const k = `${o.file}#${o.fn || ''}#${o.line || ''}`; if (!seen.has(k)) seen.set(k, o); } };
  for (const r of routes || []) {
    if (!isSignupRoute(r)) continue;
    if (!/^(post|any|page|handler|match)$/i.test(r.method || '')) continue;
    const file = String(r.file || '').split(':')[0];
    const t = rd(file) || '';
    // Laravel [X::class, 'm'] → X.php; Django görünümü → views.py
    const line = t.split('\n')[Number(String(r.file).split(':')[1] || 1) - 1] || '';
    const clsM = line.match(/\[\s*\\?([\w\\]+)::class\s*(?:,\s*['"](\w+)['"])?/);
    const cls = clsM?.[1]?.split('\\').pop();
    if (cls) { const f = files.find((x) => x.endsWith(`/${cls}.php`)); if (f) out.add({ file: f, fn: clsM[2] || '__invoke' }); continue; }
    // Aynı satırda birden çok path(): rotanın yol parçasına uyan görünüm seçilir
    const views = [...line.matchAll(/path\(\s*['"]([^'"]*)['"]\s*,\s*(\w+)\.(\w+)/g)];
    const vm = views.find((v) => v[1] && String(r.path || '').replace(/\/$/, '').endsWith(v[1].replace(/\/$/, ''))) || views[0];
    const view = vm ? [vm[0], vm[2], vm[3]] : null;
    if (view) { const dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : ''; const f = files.find((x) => x === `${dir}/${view[1]}.py`); if (f) out.add({ file: f, fn: view[2] }); continue; }
    if (r.page) { out.add(r.page); const server = r.page.replace(/\+page\.svelte$/, '+page.server.ts'); if (files.includes(server)) out.add(server); }
    if (file && !/routes\/[^/]+\.php$|urls\.py$|routes\.rb$/.test(file)) out.add({ file, line: Number(String(r.file).split(':')[1]) || 0 });
  }
  for (const f of files) {
    if (/(^|\/)(src\/routes\/[^]*?(register|signup)[^/]*\/\+page\.server\.(ts|js))$/i.test(f)) out.add(f);
    if (/(^|\/)app\/(.*\/)?(api\/auth\/)?(register|signup)\/(route|page)\.(ts|tsx|js|jsx)$/.test(f)) out.add(f);
    if (/(^|\/)config\/fortify\.php$/.test(f)) out.add(f);
    if (/(^|\/)app\/Providers\/RouteServiceProvider\.php$/.test(f)) out.add(f);
    if (/(^|\/)settings\.py$/.test(f) && /_REDIRECT_URL/.test(rd(f) || '')) out.add(f);
    if (/registrations_controller\.rb$/.test(f) || (/application_controller\.rb$/.test(f) && /after_sign_up_path_for/.test(rd(f) || ''))) out.add(f);
  }
  return [...seen.values()];
}
// İşleyicinin kendi gövdesi: aynı dosyadaki başka rotaların/görünümlerin yönlendirmesi sayılmaz.
function fnBody(t, fn) {
  const m = new RegExp(`^([ \\t]*)(?:(?:public|private|protected|static|async)\\s+)*(?:def|function|class)\\s+${escRe(fn)}\\b`, 'm').exec(t);
  if (!m) return null;
  const ind = m[1].length;
  const rest = t.slice(m.index + m[0].length);
  const end = rest.search(new RegExp(`\\n[ \\t]{0,${ind}}(?:(?:public|private|protected|static|async)\\s+)*(?:def|function|class)\\s+\\w|\\n[ \\t]{0,${ind}}@\\w`));
  return t.slice(m.index, end < 0 ? undefined : m.index + m[0].length + end);
}
function handlerText(t, h) {
  if (h.fn) {
    const body = fnBody(t, h.fn);
    if (body == null) return t;
    // Aynı sınıftaki yardımcılara bir düzey devir ($this->x(), self.x(), this.x()) — çağrı sırasıyla
    const helpers = [...new Set([...body.matchAll(/(?:\$this->|\bself\.|\bthis\.)(\w+)\(/g)].map((x) => x[1]))].filter((x) => x !== h.fn);
    return [body, ...helpers.map((x) => fnBody(t, x)).filter(Boolean)].join('\n');
  }
  if (h.line) {
    const L = t.split('\n'); const body = [L[h.line - 1] || ''];
    for (let i = h.line; i < Math.min(L.length, h.line + 80); i++) { if (/\b(app|router|server|fastify)\.(get|post|put|patch|delete|all|use|route)\(/.test(L[i])) break; body.push(L[i]); }
    return body.join('\n');
  }
  return t;
}

export function firstScreen({ files, rd, routes, stack }) {
  const handlers = signupHandlers({ files, rd, routes, stack });
  const res = { after_signup: null, file: null, via: null, candidates: [], shows: { onboarding: false, primary_action: false, paywall: null }, event: 'first_value_reached' };
  outer: for (const h of handlers) {
    const t = handlerText(rd(h.file) || '', h);
    for (const [via, fileRe, pats] of REDIRECT_ADAPTERS) {
      if (!fileRe.test(h.file)) continue;
      for (const [re, kind] of pats) {
        for (const m of t.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
        let route = null;
        if (kind === 'name') route = (routes || []).find((r) => r.name === m[1] && r.method !== 'post') || (routes || []).find((r) => r.name === m[1]);
        const path = route ? route.path : kind === 'path' ? m[1] : null;
        if (!path || isAuthPath(path)) continue; // hata durumunda kayıt/giriş sayfasına dönüş ilk ekran değildir
        res.after_signup = path;
        const target = route || (routes || []).find((r) => normPath(r.path) === normPath(path) && r.page);
        res.file = target?.page || null; res.via = via;
        break outer;
        }
      }
    }
  }
  if (!res.after_signup) {
    res.candidates = [...handlers.map((h) => h.file), ...files.filter((f) => adapterFor(f, stack) && /(^|\/)(dashboard|home|welcome|onboarding)[^/]*$/i.test(f.replace(/\/(index|page|\+page)\.\w+$/, '')))].slice(0, 10);
    return res;
  }
  const text = res.file ? rd(res.file) || '' : '';
  const a = res.file ? adapterFor(res.file, stack) : null;
  res.shows.onboarding = /onboarding|welcome|getting.?started|checklist|setup|kurulum/i.test(`${res.after_signup} ${res.file || ''} ${text}`);
  res.shows.primary_action = Boolean(a && a.action.test(text));
  // Ödeme duvarı yalnız yönlendirme hedefinden: sayfadaki bir fatura bağlantısı duvar değildir.
  res.shows.paywall = /checkout|billing|subscribe|pricing|plans|odeme|abonelik/i.test(res.after_signup);
  return res;
}

// ---------- Ödemesiz yol (evet | hayır | bilinmiyor) ----------
const PLAN_SOURCE = (f, rd) => /(^|\/)database\/seeders\/[^/]*plan[^/]*\.php$/i.test(f) || /(^|\/)db\/seeds\.rb$/.test(f)
  || (/(^|\/)fixtures\/[^/]*plan[^/]*\.json$/i.test(f) && !/(^|\/)tests?\//.test(f))
  || /(^|\/)config\/(plans|pricing|billing)\.(php|ts|js|json|ya?ml)$/.test(f)
  || (/(^|\/)settings\.py$/.test(f) && /^PLANS\s*=/m.test(rd(f) || ''));
const PLAN_NAMES = [/['"]([\w-]+)['"]\s*=>\s*\[/g, /['"]([\w-]+)['"]\s*:\s*\{/g, /\bname:\s*['"]([^'"]+)['"]/g, /['"]name['"]\s*(?:=>|:)\s*['"]([^'"]+)['"]/g];
// Ad camelCase ve harf dışı karakterlerden sözcüklere bölünür; sözcük eşleşmesi (freelancer ≠ free).
const FREE_WORDS = new Set(['free', 'freemium', 'trial', 'deneme', 'ücretsiz', 'ucretsiz']);
export function isFreeName(name) {
  const words = String(name).replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').split(/[^\p{L}]+/u).filter(Boolean).map((w) => w.replace(/İ/g, 'i').toLowerCase());
  return words.some((w) => FREE_WORDS.has(w));
}
const FLAG = (v) => new RegExp(`\\b(is_active|active|enabled)['"]?\\s*(=>|:|=)\\s*(?:\\(bool\\)\\s*)?(${v})`, 'i');
const OFF = FLAG("false|env\\([^,)]+,\\s*false\\)"); const ON = FLAG("true|env\\([^,)]+,\\s*true\\)");
const lineNo = (t, i) => t.slice(0, i).split('\n').length;

const CODE_TRIAL = /->trialDays\(\s*[1-9]|trial_period_days['"]?\s*(?:=>|:|=)\s*[1-9]|trialPeriodDays\s*:\s*[1-9]|trial_ends_at['"]?\s*=>\s*now\(\)/;
const PLAN_SHAPE = /price|amount|cost|fiyat|_cents|monthly|yearly|annual|interval|max_|_limit|limits|quota|seats|features|trial/i;
export function freePath({ files, rd, gates }) {
  for (const f of files) {
    if (!LANG(f) || BACKEND_SKIP.test(f)) continue;
    const t = rd(f); if (!t || !t.includes('rial')) continue;
    const m = t.match(CODE_TRIAL); if (m) return { value: 'evet', evidence: `${f}:${lineNo(t, m.index)}` };
  }
  const sources = files.filter((f) => PLAN_SOURCE(f, rd));
  let names = [];
  for (const f of sources) {
    const t = rd(f) || '';
    for (const re of PLAN_NAMES) for (const m of t.matchAll(re)) names.push({ f, t, name: m[1], at: m.index });
  }
  const seen = new Set(); names = names.filter((n) => !seen.has(`${n.f}:${n.name}`) && seen.add(`${n.f}:${n.name}`)).sort((a, b) => (a.f === b.f ? a.at - b.at : a.f.localeCompare(b.f)));
  if (names.length < 2) return { value: 'bilinmiyor', evidence: null };
  for (const f of sources) {
    const t = rd(f) || ''; const m = t.match(/(trial_days|trialDays|trial_period_days)['"]?\s*(=>|:|=)\s*([1-9]\d*)/);
    if (m) return { value: 'evet', evidence: `${f}:${lineNo(t, m.index)}` };
  }
  const free = names.filter((n) => isFreeName(n.name));
  if (!free.length) {
    // Plan sıralandığı (fiyat/limit anahtarı taşıyan ≥2 giriş) kanıtlanmadan 'hayır' denmez.
    const segOf = (n) => { const next = names.find((x) => x.f === n.f && x.at > n.at); return n.t.slice(n.at, next ? next.at : undefined); };
    const planish = names.filter((n) => PLAN_SHAPE.test(segOf(n)));
    if (planish.length < 2) return { value: 'bilinmiyor', evidence: null };
    return { value: 'hayır', evidence: `${planish[0].f}:${lineNo(planish[0].t, planish[0].at)}` };
  }
  for (const n of free) {
    const next = names.find((x) => x.f === n.f && x.at > n.at);
    const seg = n.t.slice(n.at, next ? next.at : undefined);
    const off = seg.match(OFF);
    // Plan adını ya da genel ücretsiz/deneme katmanını koşullayan kapalı kapı
    const gate = (gates?.items || []).find((g) => (g.key?.toLowerCase().includes(n.name.toLowerCase()) || /(^|[._-])(free|trial|deneme|ucretsiz)([._-]|$)|free_tier|freetier/i.test(g.key || '')) && (g.value === 'false' || g.kind === 'env-flag'));
    if (off) return { value: 'hayır', evidence: `${n.f}:${lineNo(n.t, n.at + off.index)}` };
    if (gate) return { value: 'hayır', evidence: gate.file || `${n.f}:${lineNo(n.t, n.at)}` };
    const on = seg.match(ON);
    return { value: 'evet', evidence: `${n.f}:${lineNo(n.t, n.at + (on ? on.index : 0))}` };
  }
  return { value: 'bilinmiyor', evidence: null };
}

// ---------- Açık kapsam (izin listesi: uygulanmayan her bölüm yazılır) ----------
export const ROUTE_ADAPTED = ['Laravel', 'Next.js', 'Express', 'Django', 'Rails', 'SvelteKit', 'Nuxt', 'Astro'];
const NO_ROUTE_ADAPTER = /^(Remix|Astro|Angular|Symfony|Phoenix|Spring|ASP\.NET|Fastify|Hono|NestJS|FastAPI|Flask|Filament|Expo \(mobile\)|React Native \(mobile\)|Flutter \(mobile\))$/;
const API_FRAMEWORKS = /^(Express|Fastify|Hono|NestJS|FastAPI|Flask)$/;
const LIMIT_LANGS = /^(php|javascript\/typescript|python|ruby|go)$/;
const I18N_UNREAD = [['yml', /(^|\/)(config\/locales|translations|locales?)\/.*\.ya?ml$/], ['po', /\.po$/], ['arb', /(^|\/)l10n\/.*\.arb$|\.arb$/], ['xliff', /\.xlf$|\.xliff$/]];

const EXT_LANG = { scala: 'scala', java: 'java', kt: 'kotlin', cs: 'csharp', ex: 'elixir', exs: 'elixir', rs: 'rust', swift: 'swift', clj: 'clojure', erl: 'erlang', hs: 'haskell', fs: 'fsharp', cr: 'crystal' };
const NATIVE_OR_DEPS = /(^|\/)(ios|android|node_modules|vendor|tests?|spec|target|build|dist)\//;
export function coverageOf({ files, rd, stack, pages, firstScreen: fs_, terms, trust, surfaces }) {
  const fw = stack?.frameworks || []; const langs = stack?.languages || [];
  const templates = [...new Set(files.map((f) => adapterFor(f, stack)?.id).filter(Boolean))];
  const cov = { stack: [...fw, ...langs], adapters: { templates, routes: fw.filter((f) => ROUTE_ADAPTED.includes(f)), redirect: fs_?.via || null, limits: langs.filter((l) => LIMIT_LANGS.test(l)) }, skipped: [] };
  const skip = (part, reason) => cov.skipped.push({ part, reason });
  const serverViews = files.some((f) => !NATIVE_OR_DEPS.test(f) && (isUnsupportedTemplate(f, stack, surfaces) || /(^|\/)(views|templates)\/[^/]+/.test(f)))
    || (rd && files.some((f) => /\.(js|ts|mjs)$/.test(f) && !NATIVE_OR_DEPS.test(f) && /\bres\.render\(/.test(rd(f) || '')));
  const apiOnly = fw.length > 0 && fw.every((f) => API_FRAMEWORKS.test(f)) && templates.length === 0 && !serverViews;
  if (apiOnly) { skip('all', 'panel yok (API-only)'); return cov; }
  if (!pages?.length) skip('pages', `panel sayfası bulunamadı (${fw.join(', ') || langs.join(', ') || 'yığın belirsiz'})`);
  const unsup = [...new Set(files.map((f) => isUnsupportedTemplate(f, stack, surfaces)).filter(Boolean))];
  if (unsup.length) skip('empty_states', `şablon dili desteklenmiyor: ${unsup.join(', ')}`);
  if (!templates.includes('django') && files.some((f) => /(^|\/)templates\/.*\.html$/.test(f))) skip('empty_states', 'html şablonu (yığın belirsiz)');
  const noRoute = fw.filter((f) => NO_ROUTE_ADAPTER.test(f));
  if (langs.includes('go') && !fw.length) noRoute.push('Go');
  if (noRoute.length) skip('first_screen', `rota adaptörü yok: ${noRoute.join(', ')}`);
  if (!fs_?.after_signup) skip('first_screen', 'kayıt yönlendirmesi izlenemedi');
  const extLangs = files.filter((f) => !NATIVE_OR_DEPS.test(f)).map((f) => EXT_LANG[f.split('.').pop()]).filter(Boolean);
  const noLimit = [...new Set([...langs.filter((l) => !LIMIT_LANGS.test(l)), ...extLangs])];
  if (noLimit.length) skip('limit_moments', `limit adaptörü yok: ${noLimit.join(', ')}`);
  const unread = I18N_UNREAD.filter(([, re]) => files.some((f) => re.test(f) && !/(^|\/)(node_modules|vendor)\//.test(f))).map(([n]) => n);
  if (unread.length) skip('terms', `i18n biçimi okunmadı: ${unread.join(', ')}`);
  if (terms?.skipped) skip('terms', terms.skipped);
  if (trust && !trust.checked_files) skip('trust_entries', 'düzen/menü dosyası bulunamadı');
  return cov;
}

// ---------- Bileşim: scan() içinde (terimler sonra) ----------
const FRAMEWORK_NS = /^(validation|auth|passwords|pagination)$/i;

export function buildPanelSurfaces({ surfaces, routes, files, rd, limitColumns, gates, stack }) {
  const pages = panelPages({ surfaces, routes, files, rd, stack });
  const empty = emptyStates(pages, { files, rd, stack });
  const limits = limitMoments({ files, rd, limitColumns, stack });
  const fs_ = firstScreen({ files, rd, routes, stack });
  const fp = freePath({ files, rd, gates });
  const first = { ...fs_, free_path: fp.value, free_path_evidence: fp.evidence };
  const trust = trustEntries({ files, rd, stack });
  const coverage = coverageOf({ files, rd, stack, pages, firstScreen: first, terms: null, trust, surfaces });
  if (coverage.skipped.some((s) => s.part === 'all')) {
    return { pages: [], empty_states: [], limit_moments: [], terms: null, first_screen: null, trust_entries: null, coverage, counts: { pages: 0, empty_states: 0, limit_moments: 0 } };
  }
  return { pages, empty_states: empty.slice(0, 40), limit_moments: limits.slice(0, 30), terms: null, first_screen: first, trust_entries: trust, coverage, counts: { pages: pages.length, empty_states: empty.length, limit_moments: limits.length } };
}

// Vitrin ve panel metin derlemleri: ad alanı + kullanım (vitrin anahtarı panel dosyasında kullanılıyorsa panel).
export function collectTexts({ i18nRaw, marketingFiles, panelFiles, rd, stack }) {
  const storefront = []; const panel = [];
  const panelSrc = panelFiles.map((f) => rd(f) || '').join('\n');
  for (const [lang, nss] of Object.entries(i18nRaw || {})) for (const [ns, v] of Object.entries(nss)) {
    if (FRAMEWORK_NS.test(ns)) continue;
    const sf = STOREFRONT_NS_RE.test(ns);
    for (const [k, val] of Object.entries(v.keys || {})) {
      if (typeof val !== 'string') continue;
      const usedInPanel = sf && [`'${ns}.${k}'`, `"${ns}.${k}"`, `'${ns}:${k}'`, `'${k}'`, `"${k}"`].some((n) => panelSrc.includes(n));
      ((sf && !usedInPanel) ? storefront : panel).push({ text: val, lang });
    }
  }
  const embedded = (f) => { const a = adapterFor(f, stack); if (!a) return []; return [...(rd(f) || '').matchAll(a.text)].map((m) => m[1].trim()).filter((s) => /\p{L}{3}/u.test(s)).map((text) => ({ text, lang: textLang(text) })); };
  for (const f of marketingFiles) storefront.push(...embedded(f));
  for (const f of panelFiles) panel.push(...embedded(f));
  return { storefront, panel };
}
