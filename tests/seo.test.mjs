import test from 'node:test';
import assert from 'node:assert/strict';
import { entityName, pseoCandidates, codeJsonLd, jsonldPresenceCheck, pseoJsonLdCheck, pseoSitemapCheck, jsonldConsistencyCheck, reachJsonLd, analyzeSeo, seoSignals } from '../scripts/lib/seo.mjs';
import { fixtureCtx } from './helpers/family-ctx.mjs';

// scan-workspace.mjs içindeki classifySurface'in kopyası (modül dışa aktarmıyor).
function classifySurface(f) {
  const p = f.toLowerCase();
  if (/(^|\/)(admin|operator)(\/|\.)/.test(p)) return 'admin';
  if (/(^|\/)(auth|login|register|signup|sign-up|password)(\/|\.)/.test(p)) return 'auth';
  if (/(^|\/)pages\/app\/|(^|\/)(dashboard|panel|settings|account|\(app\)|\(dashboard\))(\/|\.)/.test(p)) return 'panel';
  if (/(^|\/)(marketing|landing|\(marketing\)|\(site\)|public|blog|legal|pricing|welcome|home|features?|ozellikler)(\/|\.)/.test(p)) return 'marketing';
  return 'other';
}

const NEXT = { frameworks: ['Next.js'] };
const LARAVEL = { frameworks: ['Laravel'] };
const pageRoute = (p, file, auth = null) => ({ method: 'page', path: p, file, kind: 'web', auth, page: file });

// detectRoutes'un seo-next fixture'ı için üreteceği ham rotalar
const nextRoutes = () => [
  pageRoute('/integrations/[slug]', 'app/integrations/[slug]/page.tsx'),
  pageRoute('/templates/[id]', 'app/(marketing)/templates/[id]/page.tsx'),
  pageRoute('/changelog/[slug]', 'app/changelog/[slug]/page.tsx'),
  pageRoute('/blog/[slug]', 'app/(marketing)/blog/[slug]/page.tsx'),
  pageRoute('/dashboard/[id]', 'app/dashboard/[id]/page.tsx', true),
];
const tbl = (name, created_in = null) => ({ name, created_in, altered_in: [], altered_count: 0 });
const nextSchema = () => ['Integration', 'Template', 'Invoice', 'City'].map((n) => tbl(n, 'prisma/schema.prisma:1'));

const run = (ctx, extra = {}) => pseoCandidates({ ctx, landingCtx: null, classifySurface, liveSitemapUrls: null, stack: ctx.stack, ...extra });
const by = (r, e) => r.items.find((x) => x.entity === e);

// Bellekte bağlam (fixture dışı sınır testleri için)
const memCtx = (map, routes = [], stack = NEXT, schema = []) => ({
  files: Object.keys(map).sort(), rd: (f) => (f in map ? map[f] : null), routes,
  stack: { languages: [], frameworks: [], frontend: [], database: [], payments: [], analytics: [], infra: [], i18n: [], testing: [], other: [], ...stack }, schema,
});

test('entityName: normName ile aynı kural', () => {
  assert.equal(entityName('Integration'), 'integration');
  assert.equal(entityName('integrations'), 'integration');
  assert.equal(entityName('blog_posts'), 'blog_post');
  assert.equal(entityName('BlogPost'), 'blog_post');
  assert.equal(entityName('cities'), 'city');
  assert.equal(entityName('courses'), 'course');
  assert.equal(entityName('Status'), 'status');
});

test('seo-next: integrations kanıtlı, statik üretim var, sitemap var, rota+tablo', () => {
  const r = run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() }));
  const c = by(r, 'integration');
  assert.equal(c.public, 'kanıtlı');
  assert.equal(c.static_generation, 'var');
  assert.equal(c.sitemap, 'var');
  assert.deepEqual(c.sources, ['route', 'table']);
  assert.equal(c.route, '/integrations/:p');
  assert.equal(c.table, 'Integration');
  assert.equal(c.published, true);
  assert.deepEqual(c.jsonld_types, []);
  assert.ok(c.evidence.length > 0);
});

test('seo-next: template vitrin yüzeyiyle kanıtlı, elle yazılmış sitemap anmadığı için sitemap yok', () => {
  const c = by(run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() })), 'template');
  assert.equal(c.public, 'kanıtlı');
  assert.equal(c.static_generation, 'yok');
  assert.equal(c.sitemap, 'yok');
  assert.equal(c.published, true);
});

test('seo-next: changelog belirsiz', () => {
  const c = by(run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() })), 'changelog');
  assert.equal(c.public, 'belirsiz');
  assert.equal(c.static_generation, 'yok');
  assert.equal(c.sitemap, 'yok');
});

test('seo-next: post koleksiyonu /blog/:p şablonuyla yayında', () => {
  const c = by(run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() })), 'post');
  assert.ok(c.sources.includes('collection'));
  assert.equal(c.collection, 'content/posts');
  assert.equal(c.count, 5);
  assert.equal(c.published, true);
  assert.equal(c.route, '/blog/:p');
  assert.equal(c.public, 'kanıtlı');
  // blog rotası ayrı bir aday üretmez
  assert.equal(by(run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() })), 'blog'), undefined);
});

test('seo-next: city yalnız tablo kaynaklı, yayında değil; guide koleksiyonu count 6', () => {
  const r = run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() }));
  const city = by(r, 'city');
  assert.deepEqual(city.sources, ['table']);
  assert.equal(city.published, false);
  assert.equal(city.public, null);
  const guide = by(r, 'guide');
  assert.deepEqual(guide.sources, ['collection']);
  assert.equal(guide.count, 6);
  assert.equal(guide.published, false);
  assert.equal(guide.public, null);
  assert.equal(guide.collection, 'content/guides');
});

test('panel ve kimlik rotaları aday değil', () => {
  const r = run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() }));
  const names = r.items.map((x) => x.entity);
  assert.ok(!names.includes('dashboard') && !names.includes('invoice'));
  assert.ok(!r.items.some((x) => (x.route || '').startsWith('/dashboard')));
  const lr = pseoCandidates({
    ctx: fixtureCtx('seo-laravel', [
      { method: 'get', path: '/account/{id}', file: 'routes/web.php:8', kind: 'web', auth: true, page: 'resources/views/account/show.blade.php' },
    ], { stack: LARAVEL }),
    landingCtx: null, classifySurface, liveSitemapUrls: null, stack: LARAVEL,
  });
  assert.equal(lr.items.length, 0);
  // auth bilgisi olmasa bile panel sözcüğü ve yüzeyi dışlar
  const r2 = run(memCtx({}, [
    { method: 'get', path: '/settings/{tab}', file: 'routes/web.php:1', kind: 'web', auth: null },
    pageRoute('/orders/[id]', 'app/(app)/orders/[id]/page.tsx'),
  ]));
  assert.equal(r2.items.length, 0);
});

test('tümü dinamik rota aday değil', () => {
  const r = run(memCtx({}, [
    pageRoute('/[slug]', 'app/[slug]/page.tsx'),
    { method: 'get', path: '/{any}', file: 'routes/web.php:3', kind: 'web', auth: false },
    pageRoute('/[...rest]', 'app/[...rest]/page.tsx'),
  ]));
  assert.equal(r.items.length, 0);
});

test('kanıtsız rota belirsiz', () => {
  const r = run(memCtx({}, [{ method: 'get', path: '/changelog/:slug', file: 'server.js:9', kind: 'web', auth: null }]));
  const c = by(r, 'changelog');
  assert.equal(c.public, 'belirsiz');
  assert.equal(c.static_generation, 'bilinmiyor');
  assert.equal(c.sitemap, 'bilinmiyor');
  // auth === false kanıttır
  const r2 = run(memCtx({}, [{ method: 'get', path: '/changelog/:slug', file: 'server.js:9', kind: 'web', auth: false }]));
  assert.equal(by(r2, 'changelog').public, 'kanıtlı');
});

test('seo-laravel: city kanıtlı (grup dışı + auth middleware aynı dosyada), spatie yalnız → sitemap bilinmiyor', () => {
  const routes = [
    { method: 'get', path: '/cities/{city}', file: 'routes/web.php:5', kind: 'web', auth: null, page: 'resources/views/cities/show.blade.php' },
    { method: 'get', path: '/account/{id}', file: 'routes/web.php:8', kind: 'web', auth: true, page: 'resources/views/account/show.blade.php' },
  ];
  const schema = ['cities', 'failed_jobs', 'email_templates', 'tags'].map((n, i) => tbl(n, `database/migrations/2024_01_01_00000${i + 1}_create_${n}_table.php`));
  const r = run(fixtureCtx('seo-laravel', routes, { stack: LARAVEL, schema }));
  const c = by(r, 'city');
  assert.equal(c.public, 'kanıtlı');
  assert.equal(c.static_generation, 'bilinmiyor'); // Laravel: SSG yığını değil, blade okunsa da yok verilmez
  assert.equal(c.sitemap, 'bilinmiyor');
  assert.deepEqual(c.sources, ['route', 'table']);
  assert.ok(c.evidence.some((e) => /bağımlılık üreticisi bilinmiyor/.test(e)));
  assert.deepEqual(r.items.map((x) => x.entity), ['city']);
});

test('seo-laravel: auth middleware kullanılmayan dosyada grup dışı rota belirsiz', () => {
  const r = run(memCtx({ 'routes/web.php': "<?php\nRoute::get('/cities/{city}', fn () => 1);\n" }, [
    { method: 'get', path: '/cities/{city}', file: 'routes/web.php:2', kind: 'web', auth: null },
  ], LARAVEL));
  assert.equal(by(r, 'city').public, 'belirsiz');
});

test('çerçeve ve kiracı tabloları aday değil', () => {
  const schema = ['cities', 'failed_jobs', 'email_templates', 'tags'].map((n, i) => tbl(n, `database/migrations/2024_01_01_00000${i + 1}_create_${n}_table.php`));
  const r = run(fixtureCtx('seo-laravel', [{ method: 'get', path: '/x', file: 'routes/web.php:1', kind: 'web', auth: null }], { stack: LARAVEL, schema }));
  const tables = r.items.map((x) => x.table).filter(Boolean);
  assert.deepEqual(tables, ['cities']);
  // yalın çerçeve adları: jobs/features kök listede olsa da dışlanır
  const r2 = run(memCtx({}, [pageRoute('/x', 'app/x/page.tsx')], NEXT, ['jobs', 'features', 'oauth_clients', 'telescope_entries', 'sessions', 'categories'].map((n) => tbl(n))));
  assert.deepEqual(r2.items.map((x) => x.table), ['categories']);
  // izinli önek ve tam ad
  const r3 = run(memCtx({}, [pageRoute('/x', 'app/x/page.tsx')], NEXT, ['blog_posts', 'plan_features', 'oauth_providers', 'use_cases', 'BlogPost'].map((n) => tbl(n))));
  assert.deepEqual(r3.items.map((x) => x.entity).sort(), ['blog_post', 'use_case']);
});

test('sütunları okunamayan tablo aday kalır', () => {
  const r = run(memCtx({}, [pageRoute('/x', 'app/x/page.tsx')], NEXT, [tbl('tags', 'database/migrations/yok.php')]));
  assert.equal(r.items.length, 1);
});

test('rota tespiti eksikse published null', () => {
  const astro = run(fixtureCtx('seo-next', nextRoutes(), { stack: { frameworks: ['Remix'] }, schema: nextSchema() }));
  assert.equal(by(astro, 'city').published, null);
  assert.ok(astro.skipped.some((s) => s.part === 'seo:pseo' && /rota tespiti/.test(s.reason)));
  const noRoutes = run(fixtureCtx('seo-none', [], { stack: NEXT, schema: [tbl('City')] }));
  assert.equal(by(noRoutes, 'city').published, null);
  assert.ok(noRoutes.skipped.some((s) => s.part === 'seo:pseo'));
  // rota tespiti yeterliyse kayıt düşmez
  const ok = run(fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() }));
  assert.deepEqual(ok.skipped, []);
});

test('koleksiyon sınırı', () => {
  const md = (dir, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${dir}/a${i}.md`, '# x']));
  const route = [pageRoute('/x', 'app/x/page.tsx')];
  assert.equal(run(memCtx(md('content/posts', 4), route)).items.length, 0);
  assert.equal(run(memCtx(md('docs', 8), route)).items.length, 0);
  assert.equal(run(memCtx(md('.github', 8), route)).items.length, 0);
  assert.equal(run(memCtx(md('notes', 8), route)).items.length, 0);
  assert.equal(by(run(memCtx(md('content/posts', 5), route)), 'post').count, 5);
  // Rotası olmayan veri dosyası aday değil (v0.5.3); şablonu dosyayı anan rota onu sahiplenir.
  assert.equal(by(run(memCtx({ 'data/items.json': JSON.stringify([1, 2, 3, 4, 5]) }, route)), 'item'), undefined);
  const owned = [pageRoute('/items/[slug]', 'app/items/[slug]/page.tsx')];
  const json = run(memCtx({ 'data/items.json': JSON.stringify([1, 2, 3, 4, 5]), 'app/items/[slug]/page.tsx': "import items from '../../../data/items.json'" }, owned));
  assert.equal(by(json, 'item').count, 5);
  assert.equal(by(json, 'item').collection, 'data/items.json');
  assert.equal(run(memCtx({ 'data/items.json': JSON.stringify([1, 2, 3]) }, route)).items.length, 0);
  assert.equal(by(run(memCtx({ 'data/tools.yaml': '- a\n- b\n- c\n- d\n- e\n', 'app/tools/[slug]/page.tsx': "const t = load('data/tools.yaml')" }, [pageRoute('/tools/[slug]', 'app/tools/[slug]/page.tsx')])), 'tool').count, 5);
  const bad = run(memCtx({ 'data/big.json': null }, route));
  assert.equal(bad.items.length, 0);
  assert.ok(bad.skipped.some((s) => s.part === 'seo:pseo' && /data\/big\.json/.test(s.reason)));
});

test('landing kanıtı l: önekini alır', () => {
  const landing = memCtx({ 'app/(marketing)/templates/[id]/page.tsx': 'x' }, [pageRoute('/templates/[id]', 'app/(marketing)/templates/[id]/page.tsx')]);
  const r = run(memCtx({}, []), { landingCtx: landing });
  const c = by(r, 'template');
  assert.equal(c.template, 'l:app/(marketing)/templates/[id]/page.tsx');
  assert.ok(c.evidence.every((e) => /l:/.test(e) || !/app\//.test(e)));
});

test('SSG-yetenekli olmayan yığında işaret varsa var, yoksa bilinmiyor', () => {
  const m = { 'views/a.php': 'x', 'views/b.php': 'export const prerender = true' };
  const mk = (page, stack) => run(memCtx(m, [{ method: 'get', path: '/tools/:slug', file: 'server.js:2', kind: 'web', auth: false, page }], stack));
  assert.equal(by(mk('views/a.php', { frameworks: ['Express'] }), 'tool').static_generation, 'bilinmiyor');
  assert.equal(by(mk('views/b.php', { frameworks: ['Express'] }), 'tool').static_generation, 'var');
  assert.equal(by(mk('views/a.php', { frameworks: ['SvelteKit'] }), 'tool').static_generation, 'yok');
});

test('canlı sitemap var üretir, hiçbir zaman yok üretmez', () => {
  const route = [{ method: 'get', path: '/tools/:slug', file: 'server.js:2', kind: 'web', auth: null }];
  const live = run(memCtx({}, route), { liveSitemapUrls: ['https://example.test/tools/alpha'] });
  assert.equal(by(live, 'tool').sitemap, 'var');
  assert.equal(by(live, 'tool').public, 'kanıtlı');
  const other = run(memCtx({}, route), { liveSitemapUrls: ['https://example.test/pricing'] });
  assert.equal(by(other, 'tool').sitemap, 'bilinmiyor');
});

test('okunamayan elle yazılmış sitemap bilinmiyor ve kapsama yazılır', () => {
  const r = run(memCtx({ 'app/sitemap.ts': null }, [{ method: 'get', path: '/tools/:slug', file: 'server.js:2', kind: 'web', auth: null }]));
  assert.equal(by(r, 'tool').sitemap, 'bilinmiyor');
  assert.ok(r.skipped.some((s) => s.part === 'seo:pseo_sitemap'));
});

test('üst sınır 25 ve sıralama', () => {
  const routes = Array.from({ length: 20 }, (_, i) => pageRoute(`/c${String(i).padStart(2, '0')}/[slug]`, `app/(marketing)/c${String(i).padStart(2, '0')}/[slug]/page.tsx`));
  const schema = ['city', 'location', 'country', 'region', 'product', 'app', 'plugin', 'extension', 'theme', 'article'].map((n) => tbl(n));
  const r = run(fixtureCtx('seo-none', routes, { stack: NEXT, schema }));
  assert.equal(r.items.length, 25);
  assert.equal(r.truncated, 5);
  assert.ok(r.items.slice(0, 20).every((x) => x.published === true));
  assert.ok(r.items.slice(20).every((x) => x.published === false));
  const names = r.items.slice(0, 20).map((x) => x.entity);
  assert.deepEqual(names, [...names].sort());
});

test('seo-none: aday yok', () => {
  const r = run(fixtureCtx('seo-none', [pageRoute('/dashboard', 'app/dashboard/page.tsx', true), { method: 'handler', path: '/app/api/users', file: 'app/api/users/route.ts', kind: 'api' }], { stack: NEXT }));
  assert.deepEqual(r, { items: [], truncated: 0, skipped: [] });
});

// ================= v0.5 Görev 2: JSON-LD, kontroller, analyzeSeo, sinyaller =================
const nextCtx = () => fixtureCtx('seo-next', nextRoutes(), { stack: NEXT, schema: nextSchema() });
const laravelRoutes = () => [
  { method: 'get', path: '/cities/{city}', file: 'routes/web.php:5', kind: 'web', auth: null, page: 'resources/views/cities/show.blade.php' },
  { method: 'get', path: '/account/{id}', file: 'routes/web.php:8', kind: 'web', auth: true, page: 'resources/views/account/show.blade.php' },
];
const laravelCtx = () => fixtureCtx('seo-laravel', laravelRoutes(), { stack: LARAVEL, schema: ['cities', 'failed_jobs', 'email_templates', 'tags'].map((n, i) => tbl(n, `database/migrations/2024_01_01_00000${i + 1}_create_${n}_table.php`)) });
const noneCtx = () => fixtureCtx('seo-none', [pageRoute('/dashboard', 'app/dashboard/page.tsx', true), { method: 'handler', path: '/app/api/users', file: 'app/api/users/route.ts', kind: 'api' }], { stack: NEXT });
const wsOf = (ctx) => ({ surfaces: { marketing: { count: 0, files: ctx.files.filter((f) => /\.(tsx|jsx|vue|svelte|astro|blade\.php)$/.test(f) && classifySurface(f) === 'marketing') } } });
const analyze = (ctx, extra = {}) => analyzeSeo({ primary: { ws: wsOf(ctx), ctx }, landing: null, liveSite: null, classifySurface, ...extra });
const chkOf = (seo, name) => seo.checks.find((c) => c.check === name);
const liveOf = (pages) => ({ pages: pages.map((p, i) => ({ url: `https://x.test/p${i}`, status: 200, ...p })) });
const LD = (o = {}) => ({ types: [], offers: [], rating: null, has_review_text: false, parse_errors: 0, ...o });

test('codeJsonLd: seo-next integrations literal alanlar', () => {
  const r = codeJsonLd(nextCtx(), classifySurface);
  assert.equal(r.length, 1);
  assert.equal(r[0].file, 'app/integrations/[slug]/page.tsx');
  assert.ok(r[0].types.includes('SoftwareApplication'));
  assert.equal(r[0].fields.price, 29);
  assert.equal(r[0].fields.currency, 'USD');
  assert.equal(r[0].fields.rating_value, 4.9);
  assert.equal(r[0].fields.review_count, 120);
});

test('codeJsonLd: Blade bloğu dinamik, @@context/@@type tanınır', () => {
  const r = codeJsonLd(laravelCtx(), classifySurface);
  assert.equal(r.length, 1);
  assert.equal(r[0].dynamic, true);
  assert.deepEqual(r[0].types, ['Place']);
});

test('codeJsonLd: değişken değer dinamik olur', () => {
  const m = memCtx({ 'app/a.tsx': `const ld = { '@context': 'https://schema.org', '@type': 'Product', offers: { price: plan.price, priceCurrency: 'USD' }, aggregateRating: { ratingValue: avg, reviewCount: 5 } };` });
  const r = codeJsonLd(m, classifySurface)[0];
  assert.equal(r.fields.price, 'dinamik');
  assert.equal(r.fields.rating_value, 'dinamik');
  assert.equal(r.fields.review_count, 5);
  assert.equal(r.dynamic, true);
});

test('codeJsonLd: schema-dts içe aktaran dosya sayılır, @context\'siz düz @type nesnesi sayılmaz', () => {
  const m = memCtx({
    'lib/ld.ts': `import type { Product, WithContext } from 'schema-dts';\nexport const p: Product = { '@type': 'Product' };`,
    'lib/plain.ts': `export const x = { '@type': 'Thing', name: 'a' };`,
  });
  const r = codeJsonLd(m, classifySurface);
  assert.deepEqual(r.map((x) => x.file), ['lib/ld.ts']);
  assert.deepEqual(r[0].types, ['Product']);
});

test('codeJsonLd: test kodu ve kanıt dışı dosya sayılmaz; okunamayan atlanır', () => {
  const body = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Thing"}</script>`;
  const m = memCtx({ 'tests/a.tsx': body, 'app/a.test.tsx': body, 'app/big.tsx': null, 'app/ok.tsx': body });
  assert.deepEqual(codeJsonLd(m, classifySurface).map((x) => x.file), ['app/ok.tsx']);
});

test('jsonld_presence: seo-next var', () => {
  const ctx = nextCtx();
  const a = analyze(ctx);
  assert.equal(chkOf(a, 'jsonld_presence').status, 'var');
});

test('jsonld_presence: vitrinsiz repo kontrol edilmedi', () => {
  const c = jsonldPresenceCheck({ codeLd: [], liveSite: null, storefrontFiles: [] });
  assert.equal(c.status, 'kontrol edilmedi');
  assert.match(c.reason, /vitrin/);
  assert.notEqual(c.applicable, false);
  assert.equal(chkOf(analyze(noneCtx()), 'jsonld_presence').status, 'kontrol edilmedi');
});

test('jsonld_presence: vitrin dosyası var ama JSON-LD yoksa yok; canlı sayfa kanıtı var yapar', () => {
  assert.equal(jsonldPresenceCheck({ codeLd: [], liveSite: null, storefrontFiles: ['app/(marketing)/page.tsx'] }).status, 'yok');
  assert.equal(jsonldPresenceCheck({ codeLd: [], liveSite: liveOf([{ jsonld: LD() }]), storefrontFiles: [] }).status, 'yok');
  assert.equal(jsonldPresenceCheck({ codeLd: [], liveSite: liveOf([{ jsonld: LD({ types: ['Organization'] }) }]), storefrontFiles: [] }).status, 'var');
  assert.equal(jsonldPresenceCheck({ codeLd: [], liveSite: { error: 'x' }, storefrontFiles: [] }).status, 'kontrol edilmedi');
  assert.equal(jsonldPresenceCheck({ codeLd: [{ file: 'a.tsx' }], liveSite: null, storefrontFiles: ['a.tsx'] }).status, 'var');
});

test('pseo_jsonld: seo-next yok, detail.missing içinde template', () => {
  const a = analyze(nextCtx());
  const c = chkOf(a, 'pseo_jsonld');
  assert.equal(c.status, 'yok');
  assert.ok(c.detail.missing.includes('template'));
  assert.ok(!c.detail.missing.includes('integration'));
});

test('belirsiz aday kontrole girmez: changelog missing listesinde yok', () => {
  const a = analyze(nextCtx());
  assert.ok(!chkOf(a, 'pseo_jsonld').detail.missing.includes('changelog'));
  assert.ok(!(chkOf(a, 'pseo_sitemap').detail?.missing || []).includes('changelog'));
});

test('analyzeSeo: aday şablonunun JSON-LD türleri jsonld_types alanına dolar', () => {
  const a = analyze(nextCtx());
  const i = a.pseo.items.find((x) => x.entity === 'integration');
  assert.ok(i.jsonld_types.includes('SoftwareApplication'));
  assert.deepEqual(a.pseo.items.find((x) => x.entity === 'template').jsonld_types, []);
  assert.equal(a.pseo.truncated, 0);
});

const sharedFiles = (importLine) => ({
  'app/(marketing)/templates/[id]/page.tsx': `${importLine}\nexport default function P(){ return <main/> }`,
  'app/components/JsonLd.tsx': `export default function JsonLd({ data }) { return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} /> }`,
});
const tplRoutes = [pageRoute('/templates/[id]', 'app/(marketing)/templates/[id]/page.tsx')];
const tplCtx = (files) => memCtx(files, tplRoutes);

test('paylaşılan bileşene ulaşan aday var sayılır; ulaşmayan kontrol edilmedi', () => {
  const ok = analyze(tplCtx(sharedFiles(`import JsonLd from '../../../components/JsonLd';`)));
  assert.equal(chkOf(ok, 'pseo_jsonld').status, 'var');
  assert.ok(ok.pseo.items[0].jsonld_types.length === 0);
  const no = analyze(tplCtx(sharedFiles(`import x from 'react';`)));
  const c = chkOf(no, 'pseo_jsonld');
  assert.equal(c.status, 'kontrol edilmedi');
  assert.match(c.reason, /bileşen/);
  assert.ok(no.coverage.skipped.some((s) => s.part === 'seo:pseo_jsonld'));
});

test('kök düzen sayılır: app/layout.tsx içindeki JSON-LD altındaki şablonlara ulaşır', () => {
  const files = { ...sharedFiles(`import x from 'react';`), 'app/layout.tsx': `export default function L({children}){ return <html><script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization"}</script>{children}</html> }` };
  const a = analyze(tplCtx(files));
  assert.equal(chkOf(a, 'pseo_jsonld').status, 'var');
  assert.deepEqual(a.pseo.items[0].jsonld_types, ['Organization']);
});

test('pseo_jsonld: aday yoksa applicable false ve kapsama yazılmaz', () => {
  const a = analyze(noneCtx());
  const c = chkOf(a, 'pseo_jsonld');
  assert.equal(c.status, 'kontrol edilmedi');
  assert.equal(c.applicable, false);
  assert.match(c.reason, /^uygulanamaz/);
  assert.deepEqual(a.coverage.skipped.filter((s) => s.part === 'seo:pseo_jsonld' || s.part === 'seo:pseo_sitemap'), []);
});

test('pseo_sitemap: seo-next yok', () => {
  const c = chkOf(analyze(nextCtx()), 'pseo_sitemap');
  assert.equal(c.status, 'yok');
  assert.ok(c.detail.missing.includes('template'));
});

test('pseo_sitemap: seo-laravel yalnız bağımlılık üreticisi → kontrol edilmedi ve kapsama yazılır', () => {
  const a = analyze(laravelCtx());
  const c = chkOf(a, 'pseo_sitemap');
  assert.equal(c.status, 'kontrol edilmedi');
  assert.notEqual(c.applicable, false);
  assert.ok(a.coverage.skipped.some((s) => s.part === 'seo:pseo_sitemap'));
});

test('pseo_sitemap: hepsi var ise var; yayında kanıtlı aday yoksa applicable false', () => {
  assert.equal(pseoSitemapCheck([{ entity: 'a', published: true, public: 'kanıtlı', sitemap: 'var' }]).status, 'var');
  const none = pseoSitemapCheck([{ entity: 'a', published: false, public: null, sitemap: 'bilinmiyor' }, { entity: 'b', published: true, public: 'belirsiz', sitemap: 'yok' }]);
  assert.equal(none.status, 'kontrol edilmedi');
  assert.equal(none.applicable, false);
});

test('jsonld_consistency: seo-next rating_hardcoded ve rating_without_reviews, sonuç yok', () => {
  const a = analyze(nextCtx());
  const c = chkOf(a, 'jsonld_consistency');
  assert.equal(c.status, 'yok');
  const kinds = c.detail.issues.map((i) => i.kind);
  assert.ok(kinds.includes('rating_hardcoded'));
  assert.ok(kinds.includes('rating_without_reviews'));
  assert.ok(!kinds.includes('price_not_visible'));
});

test('jsonld_consistency: yorum kaynağı varsa rating_without_reviews yok', () => {
  const ctx = nextCtx();
  ctx.schema = [...ctx.schema, tbl('reviews', 'prisma/schema.prisma:20')];
  const kinds = chkOf(analyze(ctx), 'jsonld_consistency').detail.issues.map((i) => i.kind);
  assert.ok(!kinds.includes('rating_without_reviews'));
  assert.ok(kinds.includes('rating_hardcoded'));
  const dep = memCtx({ 'package.json': '{"dependencies":{"@yotpo/widget":"1"}}', 'app/a.tsx': `<script type="application/ld+json">{"@context":"https://schema.org","aggregateRating":{"ratingValue": avg}}</script>` });
  assert.equal(chkOf(analyze(dep), 'jsonld_consistency').status, 'kontrol edilmedi');
});

test('jsonld_consistency: canlı sayfada görünmeyen fiyat price_not_visible', () => {
  const c = jsonldConsistencyCheck({ codeLd: [], liveSite: liveOf([{ jsonld: LD({ types: ['Product'], offers: [{ price: 29, currency: 'USD', visible: false }] }) }]), reviewSource: null });
  assert.equal(c.status, 'yok');
  assert.equal(c.detail.issues[0].kind, 'price_not_visible');
  assert.equal(c.detail.issues[0].value, 29);
});

test('jsonld_consistency: canlı rating, sayfada yorum metni yoksa rating_without_reviews', () => {
  const mk = (has) => jsonldConsistencyCheck({ codeLd: [], liveSite: liveOf([{ jsonld: LD({ types: ['Product'], rating: { value: 4.8, count: 10 }, has_review_text: has }) }]), reviewSource: null });
  assert.equal(mk(false).status, 'yok');
  assert.equal(mk(true).status, 'var');
});

test('jsonld_consistency: Blade yalnız dinamik, canlı site yok → kontrol edilmedi', () => {
  const a = analyze(laravelCtx());
  const c = chkOf(a, 'jsonld_consistency');
  assert.equal(c.status, 'kontrol edilmedi');
  assert.notEqual(c.applicable, false);
  assert.match(c.reason, /çalışma zamanı/);
  assert.ok(a.coverage.skipped.some((s) => s.part === 'seo:jsonld_consistency'));
});

test('jsonld_consistency: JSON-LD hiç yoksa applicable false; visible null uyuşmazlık sayılmaz', () => {
  const none = chkOf(analyze(noneCtx()), 'jsonld_consistency');
  assert.equal(none.applicable, false);
  assert.match(none.reason, /^uygulanamaz/);
  const nul = jsonldConsistencyCheck({ codeLd: [], liveSite: liveOf([{ jsonld: LD({ types: ['Product'], offers: [{ price: 29, currency: 'USD', visible: null }] }) }]), reviewSource: null });
  assert.equal(nul.status, 'kontrol edilmedi');
  assert.equal(nul.applicable, undefined);
});

test('analyzeSeo: dört kontrol sabit sırada, kapsam seo: öneki, jsonld özeti', () => {
  const a = analyze(nextCtx(), { liveSite: liveOf([{ jsonld: LD({ types: ['Organization'] }) }, { jsonld: LD() }]) });
  assert.deepEqual(a.checks.map((c) => c.check), ['jsonld_presence', 'pseo_jsonld', 'pseo_sitemap', 'jsonld_consistency']);
  assert.ok(a.coverage.skipped.every((s) => /^seo:/.test(s.part)));
  assert.equal(a.jsonld.live_pages, 1);
  assert.equal(a.jsonld.code.length, 1);
  assert.ok(Array.isArray(a.pseo.items));
});

test('analyzeSeo: canlı sitemap adayı kanıtlar, landing kanıtı l: öneki alır', () => {
  const landing = memCtx({ 'app/(marketing)/templates/[id]/page.tsx': 'x' }, tplRoutes);
  const a = analyze(memCtx({}, []), { landing: { ws: wsOf(landing), ctx: landing } });
  assert.equal(a.pseo.items[0].template, 'l:app/(marketing)/templates/[id]/page.tsx');
  assert.equal(chkOf(a, 'pseo_jsonld').status, 'yok');
  const landing2 = memCtx({ 'app/(marketing)/templates/[id]/page.tsx': 'x', 'app/layout.tsx': `<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite"}</script>` }, tplRoutes);
  const b = analyze(memCtx({}, []), { landing: { ws: wsOf(landing2), ctx: landing2 } });
  assert.equal(chkOf(b, 'pseo_jsonld').status, 'var');
  assert.ok(b.jsonld.code[0].file.startsWith('l:'));
});

test('reachJsonLd: jsonld_types doldurur ve durum Map döner', () => {
  const ctx = nextCtx();
  const items = pseoCandidates({ ctx, landingCtx: null, classifySurface, stack: ctx.stack }).items;
  const reach = reachJsonLd({ candidates: items, ctx, landingCtx: null, codeLd: codeJsonLd(ctx, classifySurface), classifySurface });
  assert.equal(reach.get('integration'), 'var');
  assert.equal(reach.get('template'), 'yok');
  assert.equal(pseoJsonLdCheck(items, reach).status, 'yok');
});

const mkSeo = (over = {}) => ({ pseo: { items: [] }, checks: [], ...over });
const collect = () => { const out = []; return { out, add: (id, severity, text, evidence) => out.push({ id, severity, text, evidence }) }; };

test('seoSignals: seo-next dört sinyal de çıkar (City yayında değil)', () => {
  const { out, add } = collect();
  seoSignals(analyze(nextCtx()), add);
  const ids = out.map((s) => s.id).sort();
  assert.deepEqual(ids, ['jsonld-claim-mismatch', 'pseo-not-in-sitemap', 'pseo-template-no-jsonld', 'pseo-unpublished-entity']);
  assert.match(out.find((s) => s.id === 'pseo-unpublished-entity').evidence, /city/);
  const sev = Object.fromEntries(out.map((s) => [s.id, s.severity]));
  assert.equal(sev['pseo-template-no-jsonld'], 2);
  assert.equal(sev['pseo-not-in-sitemap'], 2);
  assert.equal(sev['pseo-unpublished-entity'], 1);
  assert.equal(sev['jsonld-claim-mismatch'], 2);
  assert.ok(out.every((s) => typeof s.evidence === 'string' && /[ğüşıöçĞÜŞİÖÇ]| /.test(s.text)));
});

test('seoSignals: price_not_visible önem 3', () => {
  const { out, add } = collect();
  seoSignals(mkSeo({ checks: [{ check: 'jsonld_consistency', status: 'yok', evidence: [], detail: { issues: [{ kind: 'rating_hardcoded', where: 'a', value: 4 }, { kind: 'price_not_visible', where: 'https://x.test/', value: 29 }] } }] }), add);
  assert.equal(out[0].severity, 3);
});

test('seoSignals: pseo-unpublished-entity yalnız published false; null üretmez; en çok 5 kanıt', () => {
  const it = (e, p) => ({ entity: e, published: p, table: e, sources: ['table'] });
  let c = collect();
  seoSignals(mkSeo({ pseo: { items: [it('city', null), it('tag', null)] } }), c.add);
  assert.deepEqual(c.out, []);
  c = collect();
  seoSignals(mkSeo({ pseo: { items: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((e) => it(e, false)) } }), c.add);
  assert.equal(c.out.length, 1);
  assert.equal(c.out[0].id, 'pseo-unpublished-entity');
  assert.equal(c.out[0].severity, 1);
  assert.match(c.out[0].text, /^7 /);
  assert.equal(c.out[0].evidence.split(', ').length, 5);
});

test('seoSignals: jsonld_presence yok sinyal üretmez; var/kontrol edilmedi sonuçları sinyalsiz; undefined no-op', () => {
  const { out, add } = collect();
  seoSignals(mkSeo({ checks: [
    { check: 'jsonld_presence', status: 'yok', evidence: [] },
    { check: 'pseo_jsonld', status: 'var', evidence: [] },
    { check: 'pseo_sitemap', status: 'kontrol edilmedi', evidence: [], reason: 'x' },
    { check: 'jsonld_consistency', status: 'kontrol edilmedi', evidence: [], applicable: false, reason: 'uygulanamaz: x' },
  ] }), add);
  seoSignals(undefined, add);
  assert.deepEqual(out, []);
});

test('seo-none: sıfır sinyal, tüm kontroller kontrol edilmedi', () => {
  const a = analyze(noneCtx());
  assert.ok(a.checks.every((c) => c.status === 'kontrol edilmedi'));
  const { out, add } = collect();
  seoSignals(a, add);
  assert.deepEqual(out, []);
});

// ---- Fix round 1: eylem/belirteç rotaları ve önekli tablo birleşmesi (uydurma örnekler) ----
const wr = (p, file = 'routes/web.php:1') => ({ method: 'get', path: p, file, kind: 'web', auth: null });
const LV = { frameworks: ['Laravel'] };

test('eylem rotaları :p ile bitmiyorsa aday değil', () => {
  const r = run(memCtx({}, ['/status/subscribe/{x}/confirm', '/two-factor/reset/{x}/cancel', '/orders/{x}/download'].map((p) => wr(p)), LV));
  assert.equal(r.items.length, 0);
});

test('içerik dışı sözcük içeren rotalar aday değil', () => {
  const paths = ['/webhooks/vendor/{x}', '/invitations/{x}', '/email-change/{x}/{y}', '/email/preferences/unsubscribe/{x}/{y}', '/reset-password/{x}', '/sso/{x}', '/tokens/{x}'];
  const r = run(memCtx({}, paths.map((p) => wr(p)), LV));
  assert.equal(r.items.length, 0, JSON.stringify(r.items.map((i) => i.route)));
});

test('içerik rotaları aday kalır', () => {
  const r = run(memCtx({}, ['/integrations/{x}', '/blog/{x}', '/en/help/{x}', '/cities/{x}'].map((p) => wr(p)), LV));
  for (const e of ['integration', 'blog', 'help', 'city']) assert.ok(by(r, e), e);
});

test('önekli tablo rota varlığıyla birleşir (önek ve kök)', () => {
  const schema = [tbl('blog_posts', 'database/migrations/2024_01_01_000001_create_blog_posts_table.php:1')];
  const a = run(memCtx({}, [wr('/blog/{x}')], LV, schema));
  assert.equal(a.items.length, 1);
  assert.equal(a.items[0].entity, 'blog'); assert.deepEqual(a.items[0].sources, ['route', 'table']); assert.equal(a.items[0].published, true);
  const b = run(memCtx({}, [wr('/posts/{x}')], LV, schema));
  assert.equal(b.items.length, 1);
  assert.equal(b.items[0].entity, 'post'); assert.deepEqual(b.items[0].sources, ['route', 'table']);
  const sig = [];
  seoSignals({ pseo: { items: a.items }, checks: [] }, (id) => sig.push(id));
  assert.ok(!sig.includes('pseo-unpublished-entity'));
});

test('yönlendirme, indirme, varlık ve OAuth rotaları aday değil; içerik rotası kalır', () => {
  const lr = (p, action) => ({ method: 'get', path: p, file: 'routes/web.php:1', kind: 'web', auth: null, ...(action ? { action } : {}) });
  const routes = [
    lr('/going/{id}', 'clickNumber'), lr('/info/{id}', 'redirectInfo'), lr('/vcard/{id}', 'vcard'),
    lr('/block-asset/{type}', 'blockAsset'), lr('/social-auth/{provider}', 'redirectToProvider'), lr('/members/{id}', 'show'),
  ];
  const r = run(memCtx({ 'routes/web.php': '<?php' }, routes, LARAVEL));
  for (const e of ['going', 'info', 'vcard', 'block_asset', 'block-asset', 'social_auth', 'social-auth']) assert.equal(by(r, e), undefined, e);
  assert.ok(by(r, 'member'));
  assert.equal(r.items.length, 1);
});
test('action adı tek başına eler (statik segment masum)', () => {
  const lr = (p, action) => ({ method: 'get', path: p, file: 'routes/web.php:1', kind: 'web', auth: null, action });
  const r = run(memCtx({ 'routes/web.php': '<?php' }, [lr('/pages/{id}', 'downloadFile'), lr('/notes/{id}', 'show')], LARAVEL));
  assert.equal(by(r, 'page'), undefined); assert.ok(by(r, 'note'));
});

test('docs yakalayıcı rotası alt klasör koleksiyonlarını sahiplenir; meta.json koleksiyon değil', () => {
  const md = (dir, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${dir}/p${i}.mdx`, '# x']));
  const meta = JSON.stringify({ pages: ['a', 'b', 'c', 'd', 'e', 'f'] });
  const map = {
    'apps/docs/src/app/docs/[[...slug]]/page.tsx': 'export default function P() { return null; }',
    ...md('apps/docs/content/docs/policies', 6), ...md('apps/docs/content/docs/api', 6),
    'apps/docs/content/docs/policies/meta.json': meta, 'apps/docs/content/docs/api/meta.json': meta, 'apps/docs/content/docs/meta.json': meta,
    ...md('apps/web/content/blog', 6),
  };
  const f = 'apps/docs/src/app/docs/[[...slug]]/page.tsx';
  const routes = [pageRoute('/docs/[[...slug]]', f)];
  const r = run(memCtx(map, routes, NEXT));
  const doc = by(r, 'doc');
  assert.ok(doc); assert.ok(doc.sources.includes('route') && doc.sources.includes('collection'));
  assert.equal(doc.count, 6);
  for (const e of ['policy', 'policie', 'api', 'meta']) assert.equal(by(r, e), undefined, e);
  // farklı paketteki koleksiyon bağlanmaz
  assert.ok(by(r, 'blog'));
  assert.ok(!by(r, 'blog').sources.includes('route'));
  assert.equal(by(r, 'doc').published, true);
  assert.ok(!r.items.some((c) => c.published === false && /docs/.test(c.collection || '')));
});

const ASTRO = { frameworks: ['Astro'] };
const mdN = (dir, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${dir}/p${i}.md`, '# x']));
test('yakalayıcı * segmenti ayrıntı sayfası sayılır (Astro)', () => {
  const f = 'src/pages/posts/[...slug]/index.astro';
  const map = { [f]: 'const p = await getCollection("posts");\nexport async function getStaticPaths() {}', ...mdN('src/content/posts', 5) };
  const r = run(memCtx(map, [pageRoute('/posts/*', f)], ASTRO));
  assert.equal(r.items.length, 1);
  const c = by(r, 'post');
  assert.deepEqual(c.sources, ['route', 'collection']);
  assert.equal(c.public, 'kanıtlı'); assert.equal(c.published, true);
});
test('_ ile başlayan klasör koleksiyon değildir', () => {
  const r = run(memCtx({ ...mdN('content/posts/_drafts', 5) }, [pageRoute('/', 'app/page.tsx')], NEXT));
  assert.equal(r.items.length, 0);
});
test('CMS (Wagtail) yığınında tablo adayı published null', () => {
  const r = run(memCtx({}, [pageRoute('/x/', 'templates/x.html')], { frameworks: ['Django', 'Wagtail'] }, [tbl('Product')]));
  assert.equal(by(r, 'product').published, null);
});

test('Türkçe ve hesap/ticaret rotaları aday değil; içerik rotası kalır', () => {
  const lr = (p) => ({ method: 'get', path: p, file: 'routes/web.php:1', kind: 'web', auth: null });
  const bad = ['/giris/{t}', '/cikis/{t}', '/bulten/abonelikten-cik/{t}', '/sifre-sifirla/{t}', '/davet/{t}', '/indir/{id}', '/odeme/{id}', '/sepet/{id}', '/iade/{id}', '/kargo-takip/{no}', '/fatura/{id}', '/cart/{id}', '/checkout/{id}', '/orders/{id}', '/api-keys/{id}', '/addresses/{id}', '/paylas/{id}'];
  const r = run(memCtx({ 'routes/web.php': '<?php' }, [...bad.map(lr), lr('/hizmetler/{slug}')], LARAVEL));
  assert.deepEqual(r.items.map((i) => i.entity), ['hizmetler'].map((x) => r.items.find((i) => i.route === '/hizmetler/:p')?.entity));
  assert.equal(r.items.length, 1);
});
test('tek harfli statik segment (kısa bağlantı, izleme) aday değil', () => {
  const lr = (p) => ({ method: 'get', path: p, file: 'routes/web.php:1', kind: 'web', auth: null });
  const r = run(memCtx({ 'routes/web.php': '<?php' }, [lr('/s/{code}'), lr('/t/o/{id}'), lr('/p/{id}'), lr('/guides/{slug}')], LARAVEL));
  assert.equal(r.items.length, 1); assert.ok(by(r, 'guide'));
});
test('şablon adı içerik dışıysa (unsubscribe, opt-out, login) aday değil', () => {
  const routes = [pageRoute('/cik/[a]/[b]', 'resources/js/pages/site/reminders/unsubscribe.tsx'), pageRoute('/bilgi/[a]', 'resources/js/pages/site/messages/opt-out.tsx'), pageRoute('/cozum/[slug]', 'resources/js/pages/site/service.tsx')];
  const files = Object.fromEntries(routes.map((x) => [x.file, 'export default () => null']));
  const r = run(memCtx(files, routes, LARAVEL));
  assert.deepEqual(r.items.map((i) => i.entity), ['cozum']);
});
test('rotası olmayan veri dosyası koleksiyonu aday değil; Markdown koleksiyonu kalır', () => {
  const items = JSON.stringify([1, 2, 3, 4, 5, 6].map((i) => ({ id: i })));
  const r = run(memCtx({ 'database/seeders/content/emails/welcome-en.json': items, 'content/data/regions.json': items, ...Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`content/notes/n${i}.md`, '# n'])) }, [], LARAVEL));
  assert.equal(by(r, 'welcome_en'), undefined); assert.equal(by(r, 'region'), undefined);
  assert.ok(by(r, 'note'));
});

test('sitemap/feed, panel/erişim ve imza/itiraz rotaları aday değil', () => {
  const lr = (p) => ({ method: 'get', path: p, file: 'routes/web.php:1', kind: 'web', auth: null });
  const r = run(memCtx({ 'routes/web.php': '<?php' }, ['/sitemap/{part}', '/sitemaps/{part}', '/feed/{t}', '/rss/{t}', '/panel-access/{t}', '/imza/{t}', '/itiraz/{t}', '/chat/sessions/{id}', '/designer/files/{id}', '/uploads/{id}', '/rehber/{slug}'].map(lr), LARAVEL));
  assert.equal(r.items.length, 1); assert.ok(by(r, 'rehber'));
});
test('dil klasörü koleksiyon adı olmaz; üst klasörün adı kullanılır', () => {
  const md = Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`content/guides/tr/g${i}.md`, '# g']));
  const r = run(memCtx(md, [], LARAVEL));
  assert.equal(by(r, 'tr'), undefined); assert.ok(by(r, 'guide'));
});

test('pSEO: parametre ile metni birleştiren segment (/<slug:city>-kuafor-randevu) şehir sayfası adayıdır', () => {
  const ctx = memCtx({ 'salons/urls.py': 'x', 'salons/templates/city.html': '<h1>x</h1>' },
    [{ method: 'any', path: '/<slug:city>-kuafor-randevu', file: 'salons/urls.py:7', kind: 'web', auth: null }], { frameworks: ['Django'] });
  const r = run(ctx);
  assert.ok(r.items.some((x) => x.entity === 'city'), JSON.stringify(r.items.map((x) => x.entity)));
});
