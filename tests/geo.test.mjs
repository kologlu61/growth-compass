import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geoCheck, seoSignals } from '../scripts/lib/seo.mjs';

const ctx = (map, routes = []) => ({ files: Object.keys(map).sort(), rd: (f) => (f in map ? map[f] : null), routes, stack: {}, schema: [] });

test('llms.txt ve robots.txt bulunur; AI botlarını engelleyen kural ayrıştırılır', () => {
  const g = geoCheck({ ctx: ctx({
    'public/llms.txt': '# Site\n',
    'public/robots.txt': 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: *\nDisallow: /admin\n',
  }), hasStorefront: true });
  assert.equal(g.llms_txt, 'public/llms.txt');
  assert.equal(g.robots_txt, 'public/robots.txt');
  assert.deepEqual(g.ai_crawlers_blocked, ['GPTBot']);
  assert.deepEqual(g.ai_crawlers_allowed_explicitly, ['ClaudeBot']);
  assert.equal(g.all_crawlers_blocked, false);
});

test('robots yıldız grubu tüm siteyi kapatıyorsa ayrı işaretlenir; llms.txt yoksa null', () => {
  const g = geoCheck({ ctx: ctx({ 'static/robots.txt': 'User-agent: *\nDisallow: /\n' }), hasStorefront: true });
  assert.equal(g.llms_txt, null);
  assert.equal(g.all_crawlers_blocked, true);
});

test('robots ya da llms dinamik rotaysa içerik kontrol edilmedi diye kapsama yazılır', () => {
  const g = geoCheck({ ctx: ctx({ 'app/robots.ts': 'export default function robots() {}' }, [{ path: '/llms.txt', kind: 'web', file: 'routes/web.php:3' }]), hasStorefront: true });
  assert.equal(g.robots_txt, 'app/robots.ts');
  assert.ok(g.coverage.skipped.some((s) => s.part === 'seo:geo_robots'));
  assert.equal(g.llms_txt, 'routes/web.php:3');
});

test('vitrin bu repoda değilse GEO kontrol edilmedi; sinyal yalnız engel varsa', () => {
  const g = geoCheck({ ctx: ctx({}), hasStorefront: false });
  assert.ok(g.coverage.skipped.some((s) => s.part === 'seo:geo'));
  const got = []; const add = (id) => got.push(id);
  seoSignals({ geo: { ai_crawlers_blocked: ['GPTBot'], all_crawlers_blocked: false, coverage: { skipped: [] } }, checks: [], pseo: { items: [] } }, add);
  assert.ok(got.includes('geo-ai-crawlers-blocked'));
  const none = []; seoSignals({ geo: { ai_crawlers_blocked: [], coverage: { skipped: [] } }, checks: [], pseo: { items: [] } }, (id) => none.push(id));
  assert.ok(!none.includes('geo-ai-crawlers-blocked'));
});

test('GEO sinyalleri SEO devrine bağlı', async () => {
  const fs = await import('node:fs');
  const j = JSON.parse(fs.readFileSync('connectors/trusted-skills.json', 'utf8'));
  const all = j.handoffs.flatMap((h) => h.signals || []);
  for (const s of ['geo-ai-crawlers-blocked', 'geo-all-crawlers-blocked']) assert.ok(all.includes(s), s);
});

test('vitrin tanınmasa da kökteki robots.txt okunur (sessiz "yok" yok)', () => {
  const g = geoCheck({ ctx: ctx({ 'public/robots.txt': 'User-agent: GPTBot\nDisallow: /\n' }), hasStorefront: false });
  assert.equal(g.robots_txt, 'public/robots.txt');
  assert.deepEqual(g.ai_crawlers_blocked, ['GPTBot']);
  assert.ok(!g.coverage.skipped.some((s) => s.part === 'seo:geo'));
});

test('yalnız eğitim botu engeli, AI arama görünürlüğü kapalı diye sunulmaz', () => {
  const geo = geoCheck({ ctx: ctx({ 'public/robots.txt': 'User-agent: GPTBot\nDisallow: /\n' }), hasStorefront: true });
  const got = []; seoSignals({ geo, checks: [], pseo: { items: [] } }, (id, sev, msg) => got.push({ id, msg }));
  const s = got.find((x) => x.id === 'geo-ai-crawlers-blocked');
  assert.ok(s);
  assert.match(s.msg, /eğitim/);
  assert.doesNotMatch(s.msg, /alıntılayamaz/);
});

test('şehir sayfası adayı var, LocalBusiness JSON-LD yok: yerel SEO sinyali', () => {
  const got = []; const add = (id) => got.push(id);
  seoSignals({ geo: null, checks: [], pseo: { items: [{ entity: 'city', sources: ['route'], evidence: ['route:/<slug:city>-kuafor-randevu'] }] }, jsonld: { code: [{ types: ['WebSite'] }] } }, add);
  assert.ok(got.includes('local-seo-no-localbusiness'));
  const got2 = []; seoSignals({ geo: null, checks: [], pseo: { items: [{ entity: 'city', sources: ['route'] }] }, jsonld: { code: [{ types: ['HairSalon'] }] } }, (id) => got2.push(id));
  assert.ok(!got2.includes('local-seo-no-localbusiness'));
  const got3 = []; seoSignals({ geo: null, checks: [], pseo: { items: [{ entity: 'integration' }] }, jsonld: { code: [] } }, (id) => got3.push(id));
  assert.ok(!got3.includes('local-seo-no-localbusiness'));
});
