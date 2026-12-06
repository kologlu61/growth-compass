import test from 'node:test';
import assert from 'node:assert/strict';
import { entityName, pseoCandidates } from '../scripts/lib/seo.mjs';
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
  const astro = run(fixtureCtx('seo-next', nextRoutes(), { stack: { frameworks: ['Astro'] }, schema: nextSchema() }));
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
  const json = run(memCtx({ 'data/items.json': JSON.stringify([1, 2, 3, 4, 5]) }, route));
  assert.equal(by(json, 'item').count, 5);
  assert.equal(by(json, 'item').collection, 'data/items.json');
  assert.equal(run(memCtx({ 'data/items.json': JSON.stringify([1, 2, 3]) }, route)).items.length, 0);
  assert.equal(by(run(memCtx({ 'data/tools.yaml': '- a\n- b\n- c\n- d\n- e\n' }, route)), 'tool').count, 5);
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
