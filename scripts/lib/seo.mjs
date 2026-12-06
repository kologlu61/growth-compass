import { normName, columnsOf, isEvidencePath } from './modes.mjs';
import { normPath, TEST_CODE, COMPILED } from './family.mjs';
import { ROUTE_ADAPTED } from './panel.mjs';

// pSEO adayları (v0.5): herkese açık dinamik rota, varlık tablosu ve içerik/veri koleksiyonu.
// Saf mantık; scan-workspace.mjs'e bağımlı değil (classifySurface parametre olarak gelir).
// JSON-LD ve kontroller bu modülde yoktur: jsonld_types burada her zaman [] kalır.

export const MAX_CANDIDATES = 25;

// Varlık adı: tablo, rota segmenti ve koleksiyon adı aynı normalleştirmeden geçer.
export const entityName = (s) => normName(s);

const fileOf = (ref) => String(ref || '').replace(/:\d+$/, '');
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const snake = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[-\s]+/g, '_').toLowerCase();
const evidenceFile = (f) => isEvidencePath(f) && !TEST_CODE.test(f) && !COMPILED.test(f);

const EXCLUDED_FIRST = /^(admin|dashboard|panel|app|account|settings|billing|auth|login|register|signup|api|user|users|me|team|teams|org|orgs|workspace|workspaces|checkout|cart|invoice|invoices|internal|preview|draft)$/;
const NON_PUBLIC_SURFACE = new Set(['panel', 'admin', 'auth']);

const TABLE_ROOTS = new Set(['integration', 'template', 'category', 'tag', 'city', 'location', 'country', 'region', 'product', 'app', 'plugin', 'extension', 'theme', 'post', 'article', 'guide', 'doc', 'glossary', 'term', 'comparison', 'alternative', 'tool', 'recipe', 'listing', 'job', 'course', 'lesson', 'author', 'brand', 'provider', 'service', 'feature', 'use_case', 'industry']);
const TABLE_PREFIXES = ['blog_', 'public_', 'site_', 'cms_'];
const FRAMEWORK_TABLE = /^(jobs|failed_jobs|job_batches|features|migrations|cache|cache_locks|sessions|password_resets|password_reset_tokens|personal_access_tokens|notifications|telescope_.*|pulse_.*|oauth_.*)$/;
const OWNER_COL = /^(user|team|tenant|workspace|org|account)_id$/;

const STATIC_GEN = /\b(?:generateStaticParams|getStaticPaths|prerender)\b|export\s+(?:async\s+)?(?:const|function)\s+entries\b/;
const SSG_STACKS = ['Next.js', 'SvelteKit', 'Nuxt', 'Astro'];
const MD_EXT = /\.(md|mdx|mdoc)$/;
const COLLECTION_DIR = /(^|\/)(content|posts|blog|docs|guides|data)(\/|$)/;
const DATA_FILE = /(^|\/)(data|content)\/.*\.(json|ya?ml)$/;
const HAND_SITEMAP = /(^|\/)sitemap\.(ts|js|mjs|xml|php|rb|py)$/;
const SITEMAP_DEPS = [
  [/(^|\/)next-sitemap\.config\.[a-z]+$/, null, 'next-sitemap'],
  [/(^|\/)package\.json$/, /@astrojs\/sitemap|next-sitemap/, '@astrojs/sitemap | next-sitemap'],
  [/(^|\/)composer\.json$/, /spatie\/laravel-sitemap/, 'spatie/laravel-sitemap'],
  [/(^|\/)Gemfile$/, /sitemap_generator/, 'sitemap_generator'],
];

const mentions = (text, word) => new RegExp(`(?<![\\w-])${esc(word)}(?![\\w-])`, 'i').test(text);

function tableIsCandidate(name) {
  const raw = snake(name);
  if (FRAMEWORK_TABLE.test(raw)) return false;
  const n = entityName(name);
  if (TABLE_ROOTS.has(n)) return true;
  return TABLE_PREFIXES.some((p) => n.startsWith(p) && TABLE_ROOTS.has(n.slice(p.length)));
}

// Dizi öğe sayısı: JSON'da kök dizi ya da en büyük dizi alanı; YAML'da en dıştaki `- ` satırları.
function itemCount(file, text) {
  if (/\.json$/.test(file)) {
    let j; try { j = JSON.parse(text); } catch { return 0; }
    if (Array.isArray(j)) return j.length;
    if (j && typeof j === 'object') return Math.max(0, ...Object.values(j).filter(Array.isArray).map((a) => a.length));
    return 0;
  }
  const items = [...text.matchAll(/^(\s*)-\s/gm)].map((m) => m[1].length);
  if (!items.length) return 0;
  const min = Math.min(...items);
  return items.filter((n) => n === min).length;
}

export function pseoCandidates({ ctx, landingCtx = null, classifySurface, liveSitemapUrls = null, stack = null }) {
  const skipped = [];
  const skip = (part, reason) => { if (!skipped.some((s) => s.part === part && s.reason === reason)) skipped.push({ part, reason }); };
  // Tek analiz, iki kaynak: vitrin kanıtı l: önekiyle katılır.
  const sources = [{ c: ctx, pre: '' }, ...(landingCtx ? [{ c: landingCtx, pre: 'l:' }] : [])];
  const mainStack = stack || ctx.stack || {};
  const fw = (s) => s?.frameworks || [];
  const adaptedStack = sources.every((s, i) => fw(i === 0 ? mainStack : s.c.stack).some((f) => ROUTE_ADAPTED.includes(f)));

  // ---------- Rotalar ----------
  const allWeb = [];
  const eligible = [];
  sources.forEach((src, si) => {
    for (const r of src.c.routes || []) {
      if (r.kind !== 'web' || !evidenceFile(fileOf(r.file))) continue;
      allWeb.push({ r, src });
      if (r.auth === true) continue;
      const segs = normPath(r.path).split('/').filter(Boolean);
      const first = segs.find((s) => !s.includes(':p'));
      if (!first || EXCLUDED_FIRST.test(first)) continue;
      let at = -1;
      for (let i = 0; i < segs.length; i++) if (segs[i] === ':p' && segs.slice(0, i).some((s) => !s.includes(':p'))) { at = i; break; }
      if (at < 0) continue; // tümü dinamik ya da :p'den önce statik segment yok
      const seg = [...segs.slice(0, at)].reverse().find((s) => !s.includes(':p'));
      const page = r.page || null;
      const surface = page ? classifySurface(page) : null;
      if (surface && NON_PUBLIC_SURFACE.has(surface)) continue;
      eligible.push({ r, src, si, np: '/' + segs.join('/'), first, seg, entity: entityName(seg), page, surface });
    }
  });
  const readIn = (src, f) => (f ? src.c.rd(f) : null);

  // ---------- Sitemap kaynakları ----------
  const handFiles = [];
  const deps = [];
  for (const src of sources) for (const f of src.c.files) {
    if (!evidenceFile(f)) continue;
    if (HAND_SITEMAP.test(f)) {
      const t = src.c.rd(f);
      if (typeof t === 'string') handFiles.push({ f: src.pre + f, t });
      else { handFiles.push({ f: src.pre + f, t: null }); skip('seo:pseo_sitemap', `okunamadı: ${src.pre}${f} (sitemap dosyası)`); }
    }
    for (const [re, content, label] of SITEMAP_DEPS) {
      if (!re.test(f)) continue;
      if (content && !content.test(src.c.rd(f) || '')) continue;
      deps.push(`${src.pre}${f} (${label})`);
    }
  }
  const handText = handFiles.filter((h) => h.t != null).map((h) => h.t).join('\n');
  const handAllRead = handFiles.length > 0 && handFiles.every((h) => h.t != null);
  const liveSegs = (liveSitemapUrls || []).map((u) => { try { return new URL(u).pathname.toLowerCase(); } catch { return String(u).toLowerCase(); } });
  const liveHas = (seg) => liveSegs.some((p) => p === `/${seg}` || p.startsWith(`/${seg}/`));
  const routeSegs = [...new Set(allWeb.map(({ r }) => normPath(r.path).split('/').filter(Boolean).find((s) => !s.includes(':p'))).filter(Boolean))];

  // ---------- Koleksiyonlar ----------
  const collections = [];
  sources.forEach((src) => {
    const dirs = new Map();
    for (const f of src.c.files) {
      if (!evidenceFile(f)) continue;
      if (MD_EXT.test(f) && !/(^|\/)(readme|changelog|license|contributing)[^/]*$/i.test(f)) {
        const dir = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '';
        dirs.set(dir, (dirs.get(dir) || 0) + 1);
      } else if (DATA_FILE.test(f)) {
        const t = src.c.rd(f);
        if (typeof t !== 'string') { skip('seo:pseo', `okunamadı: ${src.pre}${f} (veri dosyası)`); continue; }
        const n = itemCount(f, t);
        if (n >= 5) collections.push({ entity: entityName(f.replace(/^.*\//, '').replace(/\.\w+$/, '')), path: f, name: f.replace(/^.*\//, '').replace(/\.\w+$/, ''), count: n, src });
      }
    }
    for (const [dir, n] of dirs) {
      // Repo kökündeki docs/ ve .github/ sayılmaz; yol content|posts|blog|docs|guides|data içermeli.
      if (n < 5 || !dir || !COLLECTION_DIR.test(dir) || /^(docs|\.github)(\/|$)/.test(dir)) continue;
      const base = dir.replace(/^.*\//, '');
      collections.push({ entity: entityName(base), path: dir, name: base, count: n, src });
    }
  });

  // Bir dinamik rotanın şablonu koleksiyonun yolunu ya da adını anıyorsa rota koleksiyona aittir.
  const claimed = new Map();
  for (const e of eligible) {
    const t = readIn(e.src, e.page);
    if (typeof t !== 'string') continue;
    const col = collections.find((c) => t.includes(c.path) || new RegExp(`['"\`/]${esc(c.name)}['"\`/]`).test(t));
    if (col) claimed.set(e, col);
  }

  // ---------- Adayları birleştir ----------
  const map = new Map();
  const get = (entity) => {
    if (!map.has(entity)) map.set(entity, { entity, sources: [], names: new Set(), routes: [], evidence: [] });
    return map.get(entity);
  };
  const addSource = (c, s) => { if (!c.sources.includes(s)) c.sources.push(s); };

  for (const e of eligible) {
    const col = claimed.get(e);
    const c = get(col ? col.entity : e.entity);
    addSource(c, 'route'); c.names.add(e.first); c.routes.push(e);
  }
  for (const col of collections) {
    const c = get(col.entity);
    addSource(c, 'collection'); c.collection = c.collection || col.src.pre + col.path; c.count = Math.max(c.count || 0, col.count);
    c.names.add(col.name.toLowerCase());
    c.evidence.push(`collection:${col.src.pre}${col.path} (${col.count})`);
  }
  sources.forEach((src) => {
    for (const t of src.c.schema || []) {
      if (!tableIsCandidate(t.name)) continue;
      const created = fileOf(t.created_in);
      if (created && !evidenceFile(created)) continue;
      if (columnsOf(t.name, src.c.schema, src.c.rd).some((col) => OWNER_COL.test(snake(col)))) continue; // kiracı verisi
      const c = get(entityName(t.name));
      addSource(c, 'table'); c.table = c.table || t.name; c.names.add(t.name.toLowerCase());
      c.evidence.push(`table:${t.name}${t.created_in ? ` (${src.pre}${t.created_in})` : ''}`);
    }
  });

  const hasWebRoute = allWeb.length > 0;
  const canJudge = adaptedStack && hasWebRoute;
  let judgedMissing = false;

  const items = [];
  for (const c of map.values()) {
    const routeEv = [];
    let pub = false;
    let sg = 'bilinmiyor';
    let template;
    let route;
    for (const e of c.routes) {
      route = route || e.np;
      const tplPath = e.page ? e.src.pre + e.page : null;
      template = template || tplPath || undefined;
      const text = readIn(e.src, e.page);
      let thisSg = 'bilinmiyor';
      if (typeof text === 'string') {
        // `yok` yalnız statik üretime yetenekli yığında; diğerlerinde (Laravel, Rails, Express...) işaret yoksa bilinmiyor.
        const ssg = fw(e.si === 0 ? mainStack : e.src.c.stack).some((f) => SSG_STACKS.includes(f));
        thisSg = STATIC_GEN.test(text) ? 'var' : (ssg ? 'yok' : 'bilinmiyor');
      }
      if (thisSg === 'var') sg = 'var'; else if (thisSg === 'yok' && sg !== 'var') sg = 'yok';
      routeEv.push(`route:${e.np} (${e.src.pre}${fileOf(e.r.file)})`);
      let why = null;
      if (e.r.auth === false) why = 'auth: false';
      else if (e.r.auth === null && /(^|\/)routes\/[^/]+\.php$/.test(fileOf(e.r.file))) {
        const rt = readIn(e.src, fileOf(e.r.file));
        if (typeof rt === 'string' && /['"]auth(?::[\w,]+)?['"]/.test(rt) && /middleware/.test(rt)) why = 'Laravel: grup dışı rota, aynı dosyada auth middleware var';
      }
      if (!why && e.surface === 'marketing') why = 'vitrin yüzeyi';
      if (!why && thisSg === 'var') why = 'statik üretim';
      if (!why && handText && mentions(handText, e.first)) why = 'koddaki sitemap segmenti anıyor';
      if (!why && liveHas(e.first)) why = 'canlı sitemap';
      if (why) { pub = true; routeEv.push(`public:${why}`); }
    }
    const published = c.routes.length ? true : (canJudge ? false : null);
    if (!c.routes.length && !canJudge) judgedMissing = true;

    // Sitemap
    const names = [...c.names];
    let sitemap = 'bilinmiyor';
    if (names.some((n) => (handText && mentions(handText, n)) || liveHas(n))) sitemap = 'var';
    else if (handAllRead && !deps.length) {
      const others = routeSegs.filter((s) => !names.includes(s));
      if (others.some((s) => mentions(handText, s))) sitemap = 'yok';
    }
    const evidence = [...routeEv, ...c.evidence];
    if (sitemap === 'bilinmiyor' && deps.length && !handFiles.length) evidence.push(`sitemap: bağımlılık üreticisi bilinmiyor (${deps.join(', ')})`);
    else if (sitemap === 'bilinmiyor' && handFiles.some((h) => h.t == null)) evidence.push('sitemap: dosya okunamadı');

    const cand = { entity: c.entity, sources: ['route', 'table', 'collection'].filter((s) => c.sources.includes(s)) };
    if (route) cand.route = route;
    if (template) cand.template = template;
    if (c.table) cand.table = c.table;
    if (c.collection) cand.collection = c.collection;
    if (c.count != null) cand.count = c.count;
    // Herkese açıklık kanıtı rotanın özelliğidir; rotası olmayan adayda kanıt yok (null).
    Object.assign(cand, {
      public: !c.routes.length ? null : (pub ? 'kanıtlı' : 'belirsiz'),
      published,
      static_generation: c.routes.length ? sg : 'bilinmiyor',
      sitemap,
      jsonld_types: [],
      evidence,
    });
    items.push(cand);
  }
  if (judgedMissing) skip('seo:pseo', 'rota tespiti bu yığında eksik: tablo/koleksiyon adaylarının yayın durumu bilinmiyor');

  items.sort((a, b) => (b.published === true) - (a.published === true)
    || (b.sources.length >= 2) - (a.sources.length >= 2)
    || (b.count || 0) - (a.count || 0)
    || a.entity.localeCompare(b.entity));
  const kept = items.slice(0, MAX_CANDIDATES);
  return { items: kept, truncated: items.length - kept.length, skipped };
}
