import { normName, columnsOf, isEvidencePath } from './modes.mjs';
import { normPath as normPathRaw, TEST_CODE, COMPILED } from './family.mjs';
import { ROUTE_ADAPTED } from './panel.mjs';

// pSEO adayları (v0.5): herkese açık dinamik rota, varlık tablosu ve içerik/veri koleksiyonu.
// Saf mantık; scan-workspace.mjs'e bağımlı değil (classifySurface parametre olarak gelir).
// JSON-LD toplama, dört kontrol, analyzeSeo ve sinyaller dosyanın ikinci yarısındadır;
// pseoCandidates jsonld_types'ı [] bırakır, analyzeSeo (reachJsonLd) doldurur.

export const MAX_CANDIDATES = 25;

// Varlık adı: tablo, rota segmenti ve koleksiyon adı aynı normalleştirmeden geçer.
export const entityName = (s) => normName(s);

// Yakalayıcı `*` segmenti (Astro/SvelteKit/Nuxt) `:param` gibi dinamik sayılır.
const normPath = (p) => normPathRaw(p).replace(/(^|\/)\*(?=\/|$)/g, '$1:p');
const fileOf = (ref) => String(ref || '').replace(/:\d+$/, '');
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const snake = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[-\s]+/g, '_').toLowerCase();
const evidenceFile = (f) => isEvidencePath(f) && !TEST_CODE.test(f) && !COMPILED.test(f);

const EXCLUDED_FIRST = /^(admin|dashboard|panel|app|account|settings|billing|auth|login|register|signup|api|user|users|me|team|teams|org|orgs|workspace|workspaces|checkout|cart|invoice|invoices|internal|preview|draft)$/;
// Statik segmentin herhangi birinde (tire parçaları dahil) geçerse içerik sayfası sayılmaz: eylem, belirteç, kimlik, webhook.
const NON_CONTENT_WORD = /^(?:webhooks?|callbacks?|oauth|invitations?|invites?|unsubscribe|password|reset|verify|verification|two-factor|2fa|confirm|tokens?|magic-link|email-change|preferences|sso|saml|impersonate|signed|auth|assets?|downloads?|export|redirect|track|click|vcard|qr|opt|optout|login|logout|signin|signup|register|cart|checkout|payments?|orders?|refunds?|invoices?|address(?:es)?|api|keys?|drafts?|share|settings|account|dashboard|giris|cikis|cik|kayit|sifre|parola|sifirla|dogrula|dogrulama|onay|onayla|davet|abonelik|abonelikten|indir|yukle|odeme|sepet|siparis|siparisler|iade|fatura|adres|adresler|takip|kargo|profil|hesap|hesabim|ayarlar|paylas|taslak|sitemaps?|feeds?|rss|atom|panel|access|imza|itiraz|chat|sessions?|files?|uploads?)$/;
// Controller metodu yönlendirme/indirme/OAuth/varlık sunumu gibi içerik olmayan bir eylemi gösteriyorsa rota aday değil.
const NON_CONTENT_ACTION = /^(redirect|download|click|track|callback|provider|asset|stream|proxy|export|vcard)|Redirect|Download|Callback|Asset|Provider|Click|Track/;
const nonContentSeg = (s) => NON_CONTENT_WORD.test(s) || s.split(/[-_]/).some((x) => NON_CONTENT_WORD.test(x));
const NON_PUBLIC_SURFACE = new Set(['panel', 'admin', 'auth']);

const TABLE_ROOTS = new Set(['integration', 'template', 'category', 'tag', 'city', 'location', 'country', 'region', 'product', 'app', 'plugin', 'extension', 'theme', 'post', 'article', 'guide', 'doc', 'glossary', 'term', 'comparison', 'alternative', 'tool', 'recipe', 'listing', 'job', 'course', 'lesson', 'author', 'brand', 'provider', 'service', 'feature', 'use_case', 'industry']);
const TABLE_PREFIXES = ['blog_', 'public_', 'site_', 'cms_'];
const FRAMEWORK_TABLE = /^(jobs|failed_jobs|job_batches|features|migrations|cache|cache_locks|sessions|password_resets|password_reset_tokens|personal_access_tokens|notifications|telescope_.*|pulse_.*|oauth_.*)$/;
const OWNER_COL = /^(user|team|tenant|workspace|org|account)_id$/;

const STATIC_GEN = /\b(?:generateStaticParams|getStaticPaths|prerender)\b|export\s+(?:async\s+)?(?:const|function)\s+entries\b/;
const SSG_STACKS = ['Next.js', 'SvelteKit', 'Nuxt', 'Astro'];
const MD_EXT = /\.(md|mdx|mdoc)$/;
const COLLECTION_DIR = /(^|\/)(content|posts|blog|docs|guides|data)(\/|$)/;
const NAV_FILE = /^_?meta\.(json|js|ts|ya?ml)$|^_category_\.(json|ya?ml)$/; // gezinme/yapılandırma dosyası, veri koleksiyonu değil
const PKG_ROOT = /^((?:apps|packages|sites)\/[^/]+)\//;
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
      if (r.action && NON_CONTENT_ACTION.test(r.action)) continue;
      const segs = normPath(r.path).split('/').filter(Boolean);
      // Parametre + metin tek segmentte (/<slug:city>-kuafor-randevu, /kuafor-{city}): yerel/programatik açılış sayfası
      const mixed = segs.length === 1 && /^(?:[\p{L}\d-]{3,}-)?:p(?:-[\p{L}\d-]{3,})?$/u.test(segs[0]) && segs[0] !== ':p';
      if (mixed) {
        const pname = (String(r.path).match(/<(?:\w+:)?(\w+)>|\{(\w+)\??\}|\[(\w+)\]|:(\w+)/) || []).slice(1).find(Boolean) || 'item';
        const page = r.page || null; const surface = page ? classifySurface(page) : null;
        if (!(surface && NON_PUBLIC_SURFACE.has(surface))) eligible.push({ r, src, si, np: '/' + segs.join('/'), first: segs[0], seg: pname, entity: entityName(pname), page, surface });
        continue;
      }
      const first = segs.find((s) => !s.includes(':p'));
      if (!first || EXCLUDED_FIRST.test(first)) continue;
      if (!segs[segs.length - 1].includes(':p')) continue; // yalnız :p ile biten ayrıntı sayfası; eylem rotaları (/x/:p/confirm) aday değil
      if (segs.some((s) => !s.includes(':p') && nonContentSeg(s))) continue;
      if (segs.some((s) => !s.includes(':p') && s.length === 1)) continue; // tek harfli önek: kısa bağlantı ya da izleme (/s/:p, /t/o/:p)
      if (r.page && r.page.split('/').pop().replace(/\.[^.]+$/, '').split(/[-_.]/).some((x) => NON_CONTENT_WORD.test(x.toLowerCase()))) continue; // şablon adı: unsubscribe, opt-out, login…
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
      } else if (DATA_FILE.test(f) && !NAV_FILE.test(f.replace(/^.*\//, ''))) {
        const t = src.c.rd(f);
        if (typeof t !== 'string') { skip('seo:pseo', `okunamadı: ${src.pre}${f} (veri dosyası)`); continue; }
        const n = itemCount(f, t);
        if (n >= 5) collections.push({ entity: entityName(f.replace(/^.*\//, '').replace(/\.\w+$/, '')), path: f, name: f.replace(/^.*\//, '').replace(/\.\w+$/, ''), count: n, src });
      }
    }
    for (const [dir, n] of dirs) {
      // Repo kökündeki docs/ ve .github/ sayılmaz; yol content|posts|blog|docs|guides|data içermeli.
      if (n < 5 || !dir || dir.split('/').some((x) => x.startsWith('_')) || !COLLECTION_DIR.test(dir) || /^(docs|\.github)(\/|$)/.test(dir)) continue;
      // Dil klasörü (tr, en, pt-br) koleksiyon adı olmaz: üst klasörün adı kullanılır.
      const parts = dir.split('/'); const loc = /^[a-z]{2}(?:[-_][a-z]{2})?$/i;
      const base = loc.test(parts[parts.length - 1]) && parts.length > 1 ? parts[parts.length - 2] : parts[parts.length - 1];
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

  // Yakalayıcı rota (/docs/[[...slug]]): statik önek segmentleri koleksiyon dizininde ardışık geçiyor ve aynı paket kökündeyse
  // sahiplenilmemiş koleksiyon o rotaya aittir; ayrı aday olmaz.
  const colOwner = new Map();
  const pkgOf = (f) => f.match(PKG_ROOT)?.[1] || '';
  const claimedCols = new Set(claimed.values());
  for (const e of eligible) {
    const segs = e.np.split('/').filter(Boolean);
    const catchAll = /\*/.test(e.r.path) || (segs[segs.length - 1].includes(':p') && /\.\.\./.test(e.page || ''));
    if (!catchAll) continue;
    const S = []; for (const sg of segs) { if (sg.includes(':p') || sg === '*') break; S.push(sg); }
    if (!S.length) continue;
    for (const col of collections) {
      if (claimedCols.has(col) || colOwner.has(col) || col.src !== e.src) continue;
      if (pkgOf(col.path) !== pkgOf(fileOf(e.r.file))) continue;
      const dsegs = col.path.split('/');
      let hit = false;
      for (let i = 0; i + S.length <= dsegs.length; i++) if (S.every((x, k) => dsegs[i + k] === x)) { hit = true; break; }
      if (hit) colOwner.set(col, claimed.get(e)?.entity || e.entity);
    }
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
    // Rotası olmayan veri dosyası (json/yaml) sayfa değildir (tohum, e-posta şablonu, yapılandırma olabilir); yalnız Markdown kanıtsız kalır.
    if (/\.(json|ya?ml)$/.test(col.path) && !claimedCols.has(col) && !colOwner.has(col)) continue;
    const c = get(colOwner.get(col) || col.entity);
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
      // Önekli tablo (blog_posts): rota varlığı önek (/blog/:p) ya da kök (/posts/:p) ise birleşir.
      const tn = entityName(t.name);
      const pre = TABLE_PREFIXES.find((x) => tn.startsWith(x) && TABLE_ROOTS.has(tn.slice(x.length)));
      const target = pre && [pre.slice(0, -1), tn.slice(pre.length)].find((k) => map.has(k) && map.get(k).routes.length);
      const c = get(target || tn);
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
    // CMS yığınlarında (Wagtail) sayfalar veritabanından sunulur; rota dosyası olmaması yayında olmadığını göstermez.
    const cms = [mainStack, ...sources.map((x) => x.c.stack)].some((st) => fw(st).includes('Wagtail'));
    const published = c.routes.length ? true : (canJudge && !cms ? false : null);
    if (!c.routes.length && (!canJudge || cms)) judgedMissing = true;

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


// =====================================================================================
// JSON-LD toplama (kod), kontroller, analyzeSeo, sinyaller (v0.5 Görev 2)
// =====================================================================================

const CODE_EXT = /\.(tsx?|jsx?|mjs|cjs|vue|svelte|astro|php|html?|erb|twig|njk|liquid|hbs|py|rb)$/;
const LD_MARK = /application\/ld\+json/;
const LD_SCHEMA_DTS = /from\s*['"]schema-dts['"]|require\(\s*['"]schema-dts['"]\s*\)/;
const LD_CONTEXT = /['"]@{1,2}context['"]\s*(?:=>|:)\s*['"`][^'"`]*schema\.org/;
const TYPE_KEY = /['"]@{1,2}type['"]\s*(?:=>|:)\s*(\[[^\]]*\]|['"`][^'"`]*['"`])/g;
const TEMPLATE_EXPR = /\$\{|\{\{|\{!!|<\?=|<%=/;
const NOT_DYNAMIC_WORD = new Set(['true', 'false', 'null', 'undefined']);

// Bir @type anahtarını saran en dıştaki nesne gövdesi (nesne bağlamındaki `{`: önünde : = , [ ( olan).
function enclosingObject(t, idx) {
  let start = -1; let end = -1; let at = idx;
  for (let guard = 0; guard < 12; guard++) {
    let depth = 0; let open = -1;
    for (let i = at - 1; i >= 0; i--) {
      const ch = t[i];
      if (ch === '}') depth++;
      else if (ch === '{') { if (depth === 0) { open = i; break; } depth--; }
    }
    if (open < 0) break;
    const prev = t.slice(0, open).trimEnd().slice(-1);
    // Blade/HTML içi çıplak JSON (önünde `>` ya da satır başı) ve nesne bağlamları; fonksiyon gövdesi (`)`/`=>`) değil.
    if (start >= 0 && !/[:=,\[(]/.test(prev)) break;
    if (start < 0 && /[)]/.test(prev)) break;
    start = open; at = open;
  }
  if (start < 0) return null;
  let depth = 0;
  for (let i = start; i < t.length && i < start + 20000; i++) {
    if (t[i] === '{') depth++;
    else if (t[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  return end < 0 ? null : [start, end + 1];
}

const unquote = (v) => { const m = /^(['"`])([\s\S]*)\1$/.exec(v.trim()); return m ? m[2] : null; };
const isNumeric = (v) => /^-?\d+(?:\.\d+)?$/.test(String(v).trim());

function fieldValue(region, key) {
  const m = new RegExp(`(?<![\\w@])['"]?${key}['"]?\\s*(?::|=>)\\s*([^,}\\n\\r]+)`).exec(region);
  if (!m) return undefined;
  const raw = m[1].trim();
  const lit = unquote(raw);
  if (lit !== null) return TEMPLATE_EXPR.test(lit) || /^\$/.test(lit) ? 'dinamik' : lit;
  return isNumeric(raw) ? raw : 'dinamik';
}

function isDynamic(region) {
  if (TEMPLATE_EXPR.test(region)) return true;
  const bare = region.replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
  if (/=>\s*\$\w+/.test(bare)) return true;
  for (const m of bare.matchAll(/:\s*([A-Za-z_$][\w$.]*)/g)) if (!NOT_DYNAMIC_WORD.has(m[1])) return true;
  return false;
}

// Kodda JSON-LD: [{ file, surface, types, dynamic, fields }]. Okunamayan dosya atlanır (kapsama yazmaz: aday dosya dışı).
export function codeJsonLd(ctx, classifySurface, pre = '') {
  const out = [];
  for (const f of ctx.files) {
    if (!evidenceFile(f) || !CODE_EXT.test(f)) continue;
    const t = ctx.rd(f);
    if (typeof t !== 'string') continue;
    if (!(LD_MARK.test(t) || LD_SCHEMA_DTS.test(t) || LD_CONTEXT.test(t))) continue;
    const types = [];
    const regions = [];
    for (const m of t.matchAll(TYPE_KEY)) {
      for (const s of m[1].matchAll(/['"`]([^'"`]+)['"`]/g)) if (!TEMPLATE_EXPR.test(s[1]) && !types.includes(s[1])) types.push(s[1]);
      const r = enclosingObject(t, m.index);
      if (r && !regions.some(([a, b]) => a === r[0] && b === r[1])) regions.push(r);
    }
    const region = regions.map(([a, b]) => t.slice(a, b)).join('\n');
    const fields = {};
    const put = (name, key) => {
      const v = fieldValue(region, key);
      if (v === undefined || name in fields) return;
      fields[name] = v === 'dinamik' ? v : (name === 'currency' ? v : (isNumeric(v) ? Number(v) : v));
    };
    put('price', 'price'); put('currency', 'priceCurrency'); put('rating_value', 'ratingValue'); put('review_count', 'reviewCount'); put('review_count', 'ratingCount');
    out.push({ file: pre + f, surface: classifySurface(f), types, dynamic: regions.length ? isDynamic(region) : true, fields });
  }
  return out;
}

// ---------- Ulaşan JSON-LD ----------
const ROOT_LAYOUT = /^(?:src\/)?app\/layout\.\w+$|^(?:src\/)?pages\/_(?:app|document)\.\w+$|^resources\/views\/layouts\/|^src\/layouts\//;
const LAYOUT_NAME = /^[+_]?layout\.\w+$/;
const EXTS = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.vue', '.svelte', '.astro', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'];
const posix = (a) => { const out = []; for (const p of a.split('/')) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); } return out.join('/'); };
const dirOf = (f) => (f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '');

// Bir dosyanın tek adımda içe aktardığı/dahil ettiği dosyalar (ctx içinde bulunanlar).
function importsOf(ctx, file, fileSet) {
  const t = ctx.rd(file);
  if (typeof t !== 'string') return [];
  const found = new Set();
  const tryPaths = (cands) => { for (const c of cands) if (fileSet.has(c)) { found.add(c); return; } };
  const specs = [...t.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);
  for (const sp of specs) {
    if (sp.startsWith('.')) tryPaths(EXTS.map((e) => posix(`${dirOf(file)}/${sp}`) + e));
    else if (/^[@~]\//.test(sp)) { const rest = sp.slice(2); tryPaths(EXTS.flatMap((e) => [rest + e, `src/${rest}${e}`])); }
  }
  for (const m of t.matchAll(/@(?:include|extends|component|includeIf|includeWhen|each)\(\s*(?:[^'"()]*,\s*)?['"]([\w.\-/]+)['"]/g)) tryPaths([`resources/views/${m[1].replace(/\./g, '/')}.blade.php`]);
  for (const m of t.matchAll(/<x-([\w.\-]+)/g)) tryPaths([`resources/views/components/${m[1].replace(/\./g, '/')}.blade.php`]);
  for (const m of t.matchAll(/\{%-?\s*(?:include|extends|import|from)\s+['"]([^'"]+)['"]/g)) { const n = m[1]; for (const f of fileSet) if (f === n || f.endsWith(`/${n}`)) { found.add(f); break; } }
  return [...found];
}

const layoutsOf = (file, fileSet) => {
  const out = [];
  const parts = dirOf(file).split('/').filter(Boolean);
  for (let i = parts.length; i >= 0; i--) {
    const d = parts.slice(0, i).join('/');
    for (const f of fileSet) if (dirOf(f) === d && LAYOUT_NAME.test(f.slice(d ? d.length + 1 : 0))) out.push(f);
  }
  return out;
};
const rootLayouts = (fileSet) => [...fileSet].filter((f) => ROOT_LAYOUT.test(f));

const splitRef = (ref, ctx, landingCtx) => (ref.startsWith('l:') && landingCtx ? { c: landingCtx, pre: 'l:', f: ref.slice(2) } : { c: ctx, pre: '', f: ref });

// Adayların şablonuna ulaşan JSON-LD'yi bulur: jsonld_types'ı doldurur ve entity -> 'var' | 'yok' | 'bilinmiyor' döndürür.
export function reachJsonLd({ candidates, ctx, landingCtx = null, codeLd, classifySurface }) {
  const sets = new Map([['', new Set(ctx.files)]]);
  if (landingCtx) sets.set('l:', new Set(landingCtx.files));
  const ldFiles = new Map(codeLd.map((e) => [e.file, e]));
  const pageFiles = new Set();
  for (const [pre, c] of [['', ctx], ['l:', landingCtx]]) for (const r of c?.routes || []) if (r.page) pageFiles.add(pre + r.page);
  for (const c of candidates) if (c.template) pageFiles.add(c.template);
  const reach = new Map();
  for (const c of candidates) {
    if (!c.template) continue;
    const { c: cx, pre, f } = splitRef(c.template, ctx, landingCtx);
    const fs = sets.get(pre);
    const set = new Set([f, ...importsOf(cx, f, fs), ...layoutsOf(f, fs), ...rootLayouts(fs)].map((x) => pre + x));
    const hit = [...set].filter((x) => ldFiles.has(x));
    c.jsonld_types = [...new Set(hit.flatMap((x) => ldFiles.get(x).types))];
    if (hit.length) { reach.set(c.entity, 'var'); continue; }
    const stray = codeLd.some((e) => !pageFiles.has(e.file) && !set.has(e.file) && !['panel', 'admin', 'auth'].includes(e.surface));
    reach.set(c.entity, stray ? 'bilinmiyor' : 'yok');
  }
  return reach;
}

// ---------- Kontroller ----------
const NA = (check, what) => ({ check, status: 'kontrol edilmedi', evidence: [], applicable: false, reason: `uygulanamaz: ${what}` });
const liveOk = (liveSite) => (liveSite && Array.isArray(liveSite.pages) ? liveSite.pages : []);
const livePagesWithLd = (liveSite) => liveOk(liveSite).filter((p) => p.jsonld);
const eligible = (cands) => cands.filter((c) => c.published === true && c.public === 'kanıtlı');

export function jsonldPresenceCheck({ codeLd, liveSite, storefrontFiles }) {
  const set = new Set(storefrontFiles || []);
  const code = (codeLd || []).filter((e) => set.has(e.file));
  const live = livePagesWithLd(liveSite);
  const withLd = live.filter((p) => (p.jsonld.types || []).length || (p.jsonld.offers || []).length || p.jsonld.rating);
  if (code.length || withLd.length) {
    const ev = [...code.slice(0, 5).map((e) => `kod: ${e.file}`), ...withLd.slice(0, 5).map((p) => `canlı: ${p.url} (${(p.jsonld.types || []).join(', ') || 'tür yok'})`)];
    return { check: 'jsonld_presence', status: 'var', evidence: ev };
  }
  if (set.size > 0 || live.length > 0) return { check: 'jsonld_presence', status: 'yok', evidence: [set.size ? `vitrin dosyası: ${set.size}` : null, live.length ? `canlı sayfa: ${live.length}` : null].filter(Boolean) };
  return { check: 'jsonld_presence', status: 'kontrol edilmedi', evidence: [], reason: 'vitrin okunamadı: ne vitrin dosyası ne canlı site (--landing ya da --url verin)' };
}

export function pseoJsonLdCheck(candidates, reach = new Map()) {
  const el = eligible(candidates).filter((c) => c.template);
  if (!el.length) return NA('pseo_jsonld', 'yayında, kanıtlı ve şablon dosyası olan pSEO adayı yok');
  const st = (c) => reach.get(c.entity) || (c.jsonld_types?.length ? 'var' : 'yok');
  const missing = el.filter((c) => st(c) === 'yok').map((c) => c.entity);
  const unknown = el.filter((c) => st(c) === 'bilinmiyor').map((c) => c.entity);
  const detail = { missing: missing.slice(0, 10), unknown: unknown.slice(0, 10) };
  const evidence = el.slice(0, 10).map((c) => `${c.entity}: ${st(c)} (${c.template})`);
  if (unknown.length) return { check: 'pseo_jsonld', status: 'kontrol edilmedi', evidence, detail, reason: `paylaşılan JSON-LD bileşeni var, şablonla bağlantısı izlenemedi: ${unknown.slice(0, 5).join(', ')}` };
  if (missing.length) return { check: 'pseo_jsonld', status: 'yok', evidence, detail };
  return { check: 'pseo_jsonld', status: 'var', evidence, detail };
}

export function pseoSitemapCheck(candidates) {
  const el = eligible(candidates);
  if (!el.length) return NA('pseo_sitemap', 'yayında, kanıtlı pSEO adayı yok');
  const missing = el.filter((c) => c.sitemap === 'yok').map((c) => c.entity);
  const unknown = el.filter((c) => c.sitemap === 'bilinmiyor').map((c) => c.entity);
  const detail = { missing: missing.slice(0, 10), unknown: unknown.slice(0, 10) };
  const evidence = el.slice(0, 10).map((c) => `${c.entity}: sitemap ${c.sitemap}`);
  if (missing.length) return { check: 'pseo_sitemap', status: 'yok', evidence, detail };
  if (unknown.length) return { check: 'pseo_sitemap', status: 'kontrol edilmedi', evidence, detail, reason: `sitemap kapsamı doğrulanamadı (üretici bağımlılık/okunamayan dosya/yok): ${unknown.slice(0, 5).join(', ')}` };
  return { check: 'pseo_sitemap', status: 'var', evidence, detail };
}

export function jsonldConsistencyCheck({ codeLd, liveSite, reviewSource }) {
  const code = codeLd || [];
  const live = livePagesWithLd(liveSite).filter((p) => (p.jsonld.types || []).length || (p.jsonld.offers || []).length || p.jsonld.rating);
  if (!code.length && !live.length) return NA('jsonld_consistency', 'JSON-LD bulunamadı');
  const issues = [];
  const anyLiveReviewText = live.some((p) => p.jsonld.has_review_text);
  for (const e of code) {
    const f = e.fields || {};
    if (typeof f.rating_value === 'number') issues.push({ kind: 'rating_hardcoded', where: e.file, value: f.rating_value });
    if ((f.rating_value !== undefined || f.review_count !== undefined) && !reviewSource && !anyLiveReviewText) issues.push({ kind: 'rating_without_reviews', where: e.file, value: f.rating_value ?? f.review_count });
  }
  for (const p of live) {
    for (const o of p.jsonld.offers || []) if (o.visible === false) issues.push({ kind: 'price_not_visible', where: p.url, value: o.price });
    if (p.jsonld.rating && !p.jsonld.has_review_text && !reviewSource) issues.push({ kind: 'rating_without_reviews', where: p.url, value: p.jsonld.rating.value });
  }
  const evidence = issues.slice(0, 10).map((i) => `${i.kind}: ${i.where}`);
  if (issues.length) return { check: 'jsonld_consistency', status: 'yok', evidence, detail: { issues: issues.slice(0, 20) } };
  const codeVerified = code.some((e) => !e.dynamic || Object.values(e.fields || {}).some((v) => v !== 'dinamik'));
  const liveVerified = live.some((p) => (p.jsonld.offers || []).some((o) => o.visible !== null) || p.jsonld.rating || !(p.jsonld.offers || []).length);
  if (!codeVerified && !liveVerified) return { check: 'jsonld_consistency', status: 'kontrol edilmedi', evidence: [], reason: 'JSON-LD değerleri çalışma zamanında üretiliyor ya da sayfada fiyat belirteci yok; kodda ya da canlı sayfada doğrulanabilir değer bulunamadı' };
  return { check: 'jsonld_consistency', status: 'var', evidence: [`kod: ${code.length} dosya`, `canlı: ${live.length} sayfa`].filter((x) => !/: 0 /.test(x)), detail: { issues: [] } };
}

// Yorum kaynağı: yorum tablosu ya da bilinen yorum servisi bağımlılığı. Bulunan kanıt metni ya da null.
const REVIEW_TABLE = new Set(['review', 'rating', 'testimonial']);
const REVIEW_SERVICE = /(?<![A-Za-z0-9])(trustpilot|g2|capterra|yotpo|judge\.me|reviews\.io)(?![A-Za-z0-9])/i;
const MANIFEST = /(^|\/)(package\.json|composer\.json|Gemfile|requirements\.txt|pyproject\.toml)$/;
export function reviewSourceOf(ctxs) {
  for (const { c, pre } of ctxs) {
    for (const t of c.schema || []) if (REVIEW_TABLE.has(entityName(t.name))) return `tablo: ${t.name}`;
    for (const f of c.files) {
      if (!MANIFEST.test(f) || !evidenceFile(f)) continue;
      const m = REVIEW_SERVICE.exec(c.rd(f) || '');
      if (m) return `bağımlılık: ${m[1]} (${pre}${f})`;
    }
  }
  return null;
}

// ---------- analyzeSeo ----------
export function analyzeSeo({ primary, landing = null, liveSite = null, classifySurface }) {
  const ctx = primary.ctx;
  const landingCtx = landing?.ctx || null;
  const livePages = liveOk(liveSite);
  const pc = pseoCandidates({ ctx, landingCtx, classifySurface, liveSitemapUrls: livePages.length ? livePages.map((p) => p.url) : null, stack: ctx.stack });
  const codeLd = [...codeJsonLd(ctx, classifySurface), ...(landingCtx ? codeJsonLd(landingCtx, classifySurface, 'l:') : [])];
  const reach = reachJsonLd({ candidates: pc.items, ctx, landingCtx, codeLd, classifySurface });

  // Vitrin dosyaları: marketing yüzeyi + kanıtlı adayların şablonları; yoksa vitrin yok sayılır. Varsa tek adım içe aktarılanlar, ata ve kök düzenler eklenir.
  const mk = (w, pre) => (w?.surfaces?.marketing?.files || []).map((f) => pre + f);
  const base = [...new Set([...mk(primary.ws, ''), ...mk(landing?.ws, 'l:'), ...pc.items.filter((c) => c.public === 'kanıtlı' && c.template).map((c) => c.template)])];
  let storefront = [];
  if (base.length) {
    const sets = new Map([['', new Set(ctx.files)]]);
    if (landingCtx) sets.set('l:', new Set(landingCtx.files));
    const all = new Set(base);
    for (const ref of base) {
      const { c, pre, f } = splitRef(ref, ctx, landingCtx);
      const fs = sets.get(pre);
      for (const x of [...importsOf(c, f, fs), ...layoutsOf(f, fs)]) all.add(pre + x);
    }
    for (const [pre, fs] of sets) for (const x of rootLayouts(fs)) all.add(pre + x);
    storefront = [...all];
  }

  const reviewSource = reviewSourceOf([{ c: ctx, pre: '' }, ...(landingCtx ? [{ c: landingCtx, pre: 'l:' }] : [])]);
  const checks = [
    jsonldPresenceCheck({ codeLd, liveSite, storefrontFiles: storefront }),
    pseoJsonLdCheck(pc.items, reach),
    pseoSitemapCheck(pc.items),
    jsonldConsistencyCheck({ codeLd, liveSite, reviewSource }),
  ];
  const skipped = [...pc.skipped];
  for (const c of checks) {
    if (c.status !== 'kontrol edilmedi' || c.applicable === false) continue;
    if (!skipped.some((s) => s.part === `seo:${c.check}` && s.reason === c.reason)) skipped.push({ part: `seo:${c.check}`, reason: c.reason });
  }
  const geo = geoCheck({ ctx, landingCtx, hasStorefront: mk(primary.ws, '').length > 0 || Boolean(landingCtx) });
  return {
    pseo: { items: pc.items, truncated: pc.truncated },
    geo,
    jsonld: { code: codeLd, live_pages: livePages.filter((p) => p.jsonld && (p.jsonld.types || []).length).length },
    checks,
    coverage: { skipped },
  };
}

// ---------- GEO: yapay zekâ arama botları ----------
// llms.txt ve robots.txt (statik dosya ya da dinamik rota); robots'taki AI botu kuralları. Hüküm yok: engel bilinçli olabilir.
// Arama/yanıt anında sayfayı okuyan botlar; kalanlar eğitim verisi toplar.
export const AI_SEARCH_CRAWLERS = ['ChatGPT-User', 'OAI-SearchBot', 'Claude-Web', 'PerplexityBot'];
export const AI_CRAWLERS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-Web', 'anthropic-ai', 'PerplexityBot', 'Google-Extended', 'CCBot', 'Applebot-Extended', 'Bytespider', 'Amazonbot'];
const STATIC_DIRS = ['', 'public/', 'static/', 'web/', 'www/', 'dist/', 'site/'];
export function geoCheck({ ctx, landingCtx = null, hasStorefront }) {
  const skipped = [];
  const out = { llms_txt: null, robots_txt: null, ai_crawlers_blocked: [], ai_crawlers_allowed_explicitly: [], all_crawlers_blocked: false, coverage: { skipped } };
  const srcs = [[ctx, ''], ...(landingCtx ? [[landingCtx, 'l:']] : [])];
  const find = (name) => {
    for (const [c, pre] of srcs) {
      const files = new Set(c.files || []);
      for (const d of STATIC_DIRS) if (files.has(d + name)) return { path: pre + d + name, text: c.rd(d + name), dynamic: false };
      const base = name.replace(/\.txt$/, '');
      const gen = (c.files || []).find((f) => new RegExp(`(^|/)app/(?:\\([^/]+\\)/)?${base}(?:\\.txt)?(?:/route)?\\.(ts|js|tsx|jsx)$`).test(f));
      if (gen) return { path: pre + gen, text: null, dynamic: true };
      const r = (c.routes || []).find((x) => String(x.path || '') === `/${name}`);
      if (r) return { path: pre + String(r.file || r.path), text: null, dynamic: true };
    }
    return null;
  };
  const llms = find('llms.txt');
  if (llms) out.llms_txt = llms.path;
  const robots = find('robots.txt');
  if (robots) {
    out.robots_txt = robots.path;
    if (robots.dynamic || typeof robots.text !== 'string') skipped.push({ part: 'seo:geo_robots', reason: `robots.txt dinamik üretiliyor (${robots.path}); AI botu kuralları kontrol edilmedi` });
    else {
      const groups = []; let cur = null, lastWasAgent = false;
      for (const raw of robots.text.split(/\r?\n/)) {
        const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
        const m = line.match(/^([\w-]+)\s*:\s*(.*)$/); if (!m) continue;
        const k = m[1].toLowerCase(), v = m[2].trim();
        if (k === 'user-agent') { if (!lastWasAgent || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastWasAgent = true; continue; }
        lastWasAgent = false;
        if (cur && (k === 'disallow' || k === 'allow')) cur.rules.push({ k, v });
      }
      const blocksAll = (g) => g.rules.some((r) => r.k === 'disallow' && r.v === '/') && !g.rules.some((r) => r.k === 'allow' && r.v === '/');
      const star = groups.find((g) => g.agents.includes('*'));
      out.all_crawlers_blocked = Boolean(star && blocksAll(star));
      for (const bot of AI_CRAWLERS) {
        const g = groups.find((x) => x.agents.includes(bot.toLowerCase()));
        if (!g) continue;
        if (blocksAll(g)) out.ai_crawlers_blocked.push(bot);
        else if (g.rules.some((r) => (r.k === 'allow' && r.v === '/') || (r.k === 'disallow' && r.v === ''))) out.ai_crawlers_allowed_explicitly.push(bot);
      }
    }
  }
  if (!hasStorefront && !llms && !robots) skipped.push({ part: 'seo:geo', reason: 'vitrin bu repoda değil; llms.txt/robots.txt kontrol edilmedi (--landing ya da --url ile verilebilir)' });
  if (llms?.dynamic) skipped.push({ part: 'seo:geo_llms', reason: `llms.txt dinamik üretiliyor (${llms.path}); içeriği kontrol edilmedi` });
  return out;
}

// ---------- Sinyaller ----------
// add(id, severity, text, evidence: string). seo tanımsızsa (ilişkili repolar) hiçbir şey yapmaz.
export function seoSignals(seo, add) {
  if (!seo) return;
  // Yerel SEO: şehir/ilçe/konum sayfası adayı var ama yerel işletme yapısal verisi yok
  const LOCAL_ENTITY = /^(city|cities|sehir|il|ilce|district|location|konum|region|bolge|town|neighbou?rhood|semt|mahalle|area)$/i;
  const LOCAL_LD = /LocalBusiness|Store|Restaurant|Salon|BeautySalon|HairSalon|Dentist|MedicalBusiness|RealEstateAgent|AutoRepair|HomeAndConstructionBusiness|ProfessionalService|LodgingBusiness|FoodEstablishment|HealthAndBeautyBusiness|SportsActivityLocation|Place/;
  const localItems = (seo.pseo?.items || []).filter((x) => LOCAL_ENTITY.test(String(x.entity || '')) && (x.sources || []).some((s) => s !== 'table'));
  if (localItems.length && !(seo.jsonld?.code || []).some((c) => (c.types || []).some((t) => LOCAL_LD.test(t)))) add('local-seo-no-localbusiness', 1, `Şehir/konum sayfası adayı var (${localItems.map((x) => x.entity).join(', ')}) ama yerel işletme yapısal verisi (LocalBusiness ve alt türleri) bulunamadı; harita/yerel aramada işletme bilgisi (ad, adres, telefon) makinece okunmaz.`, localItems.flatMap((x) => x.evidence || []).slice(0, 2).join(', '));
  const geo = seo.geo;
  if (geo?.all_crawlers_blocked) add('geo-all-crawlers-blocked', 2, 'robots.txt tüm botlara siteyi kapatıyor (User-agent: * / Disallow: /); arama motorları ve AI asistanları vitrini göremez. Bilinçli değilse açılış öncesi düzeltilmeli.', geo.robots_txt || '');
  else if (geo?.ai_crawlers_blocked?.length) {
    const search = geo.ai_crawlers_blocked.filter((b) => AI_SEARCH_CRAWLERS.includes(b));
    const msg = search.length
      ? `robots.txt AI arama/yanıt botlarını engelliyor (${search.join(', ')}); bu asistanlar yanıtlarında vitrini alıntılayamaz. Bilinçli bir karar olabilir: sahibine sor.`
      : `robots.txt yalnız AI eğitim botlarını engelliyor (${geo.ai_crawlers_blocked.join(', ')}); içerik model eğitimine girmez, AI aramada alıntılanma bu kuraldan etkilenmez. Bilinçli bir karar olabilir: sahibine sor.`;
    add('geo-ai-crawlers-blocked', 1, msg, `${geo.robots_txt}: ${geo.ai_crawlers_blocked.join(', ')}`);
  }
  const status = (name) => (seo.checks || []).find((c) => c.check === name);
  const unpublished = (seo.pseo?.items || []).filter((c) => c.published === false && (c.sources || []).some((s) => s === 'table' || s === 'collection'));
  if (unpublished.length) add('pseo-unpublished-entity', 1, `${unpublished.length} varlık programatik sayfa adayı, vitrinde yüzeyi yok (tablo/koleksiyon var, herkese açık sayfa rotası bulunamadı).`, unpublished.slice(0, 5).map((c) => `${c.entity} (${c.table || c.collection})`).join(', '));
  const pj = status('pseo_jsonld');
  if (pj?.status === 'yok') add('pseo-template-no-jsonld', 2, 'Yayındaki programatik sayfa şablonlarına JSON-LD (yapılandırılmış veri) ulaşmıyor; arama motoru bu sayfaların ne olduğunu tür olarak göremez.', (pj.detail?.missing || []).join(', '));
  const ps = status('pseo_sitemap');
  if (ps?.status === 'yok') add('pseo-not-in-sitemap', 2, 'Yayındaki programatik sayfa adayları elle yazılmış sitemap\'te yer almıyor; arama motoru bu sayfaları keşfetmekte zorlanabilir.', (ps.detail?.missing || []).join(', '));
  const jc = status('jsonld_consistency');
  if (jc?.status === 'yok') {
    const issues = jc.detail?.issues || [];
    const sev = issues.some((i) => i.kind === 'price_not_visible') ? 3 : 2;
    const parts = [];
    if (issues.some((i) => i.kind === 'price_not_visible')) parts.push('JSON-LD fiyatı sayfada görünmüyor');
    if (issues.some((i) => i.kind === 'rating_without_reviews')) parts.push('JSON-LD puanı var ama yorum kaynağı bulunamadı');
    if (issues.some((i) => i.kind === 'rating_hardcoded')) parts.push('puan kodda sabit yazılmış');
    add('jsonld-claim-mismatch', sev, `JSON-LD'nin söylediği sayfa ve koddakiyle tutmuyor: ${parts.join('; ')}. Yanlış yapılandırılmış veri arama motoru cezası ve kanıtsız iddia riski taşır.`, issues.slice(0, 5).map((i) => `${i.kind}: ${i.where}`).join(', '));
  }
}
