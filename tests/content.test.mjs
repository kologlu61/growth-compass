import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGitLog, contentSeeds, existingContent, titleSimilarity, MAX_SEEDS } from '../scripts/lib/content.mjs';

const EX = { count: 0, titles: [], unreadable: 0 };

test('parseGitLog commit ve dosyaları ayırır', () => {
  const t = '\x1eabc1234\x1ffeat: proje şablonu\n\napp/dashboard/x.tsx\ntests/x.test.ts\n\x1edef5678\x1ffix: düzelt\n\napp/a.ts\n';
  assert.deepEqual(parseGitLog(t), [
    { hash: 'abc1234', subject: 'feat: proje şablonu', files: ['app/dashboard/x.tsx', 'tests/x.test.ts'] },
    { hash: 'def5678', subject: 'fix: düzelt', files: ['app/a.ts'] }]);
});
test('shipped: feat panel dosyası tohum, fix ve yalnız test dosyası tohum değil', () => {
  const w = { surfaces: { panel: { files: ['app/dashboard/e.tsx', 'app/dashboard/t.tsx'] }, marketing: { files: [] } } };
  const commits = [
    { hash: 'a1', subject: 'feat: dışa aktarma', files: ['app/dashboard/e.tsx'] },
    { hash: 'b2', subject: 'fix: hata', files: ['app/dashboard/e.tsx'] },
    { hash: 'c3', subject: 'feat(x): yalnız test', files: ['tests/dashboard/e.test.ts'] },
    { hash: 'd4', subject: 'Eklendi: ekip daveti', files: ['app/dashboard/t.tsx'] },
    { hash: 'e5', subject: 'feat: add logo', files: ['public/logo.png'] }];
  const r = contentSeeds({ w, gitCommits: commits, existing: EX });
  assert.deepEqual(r.seeds.filter((s) => s.kind === 'shipped').map((s) => s.id).sort(), ['shipped:a1', 'shipped:d4']);
});
test('git yok ve boş geçmiş ayrı kapsam nedeni', () => {
  const ex = EX;
  assert.ok(contentSeeds({ w: {}, gitCommits: null, existing: ex }).coverage.skipped.some((s) => s.part === 'content:shipped' && s.reason === 'git geçmişi yok'));
  assert.ok(contentSeeds({ w: {}, gitCommits: [], existing: ex }).coverage.skipped.some((s) => s.part === 'content:shipped' && s.reason === 'son 14 günde commit yok'));
});
test('undersold, calculator, pseo_hub, stuck_screen tablodaki alanlarla', () => {
  const long = 'x'.repeat(200);
  const w = {
    registry_coverage: { approved_not_on_site: [{ id: 'c1', sentence: long, status: 'onaylı', registry: 'claims.yaml', best_match: null, best_where: null }] },
    pricing: {
      plan_tables: ['plans'], plan_config_files: ['config/plans.php'],
      limit_enforcement: [{ table: 't', column: 'a', type: 'x', code_refs: 1, file: 'app/A.php:10' }, { table: 't', column: 'b', type: 'x', code_refs: 1, file: 'app/B.php:20' }],
      limit_symbols: [],
    },
    seo: { pseo: { items: [
      { entity: 'integration', public: 'kanıtlı', published: true, evidence: ['e1', 'e2', 'e3', 'e4'] },
      { entity: 'gizli', public: 'kanıtlı', published: false, evidence: ['z'] },
      { entity: 'belirsiz', public: 'varsayım', published: true, evidence: ['z'] }] } },
    panel_surfaces: {
      pages: [{ file: 'app/dashboard/projects/page.tsx', why: 'panel-yüzeyi' }, { file: 'app/dashboard/ok/page.tsx', why: 'panel-yüzeyi' }],
      empty_states: [
        { page: 'app/dashboard/projects/page.tsx', adapter: 'a', empty_branch: 'yok', evidence: 'p.tsx:5', event: null },
        { page: 'app/dashboard/ok/page.tsx', adapter: 'a', empty_branch: 'var+eylem', evidence: 'ok.tsx:5', event: null }],
      coverage: { skipped: [] },
    },
  };
  const r = contentSeeds({ w, gitCommits: [], existing: EX });
  const by = (k) => r.seeds.filter((s) => s.kind === k);
  const u = by('undersold')[0];
  assert.equal(u.id, 'undersold:c1'); assert.equal(u.title_hint.length, 120);
  assert.deepEqual(u.evidence, ['claims.yaml#c1']); assert.deepEqual(u.channels, ['blog', 'social', 'storefront']);
  assert.equal(u.handoff, 'content'); assert.equal(u.audience_hint, null);
  const c = by('calculator')[0];
  assert.equal(c.id, 'calculator:pricing'); assert.equal(c.title_hint, 'Fiyat ve limit hesaplayıcı');
  assert.deepEqual(c.evidence, ['table:plans', 'app/A.php:10', 'app/B.php:20']);
  assert.deepEqual(c.channels, ['lead_magnet', 'free_tool']); assert.equal(c.handoff, 'free-tool');
  const p = by('pseo_hub');
  assert.equal(p.length, 1); assert.equal(p[0].id, 'pseo_hub:integration');
  assert.deepEqual(p[0].evidence, ['e1', 'e2', 'e3']); assert.deepEqual(p[0].channels, ['blog']); assert.equal(p[0].handoff, 'seo');
  const s = by('stuck_screen');
  assert.equal(s.length, 1); assert.equal(s[0].id, 'stuck_screen:app/dashboard/projects/page.tsx');
  assert.equal(s[0].title_hint, 'page.tsx'); assert.deepEqual(s[0].evidence, ['p.tsx:5']);
  assert.deepEqual(s[0].channels, ['help', 'onboarding_email', 'blog']); assert.equal(s[0].handoff, 'content');
  // calculator yalnız 1 limitle üretilmez
  const w1 = { pricing: { plan_tables: ['plans'], plan_config_files: [], limit_enforcement: [w.pricing.limit_enforcement[0]], limit_symbols: [{ name: 'a', count: 1, sample: ['x'] }, { name: 'b', count: 5, sample: ['y'] }] } };
  assert.equal(contentSeeds({ w: w1, gitCommits: [], existing: EX }).seeds.filter((x) => x.kind === 'calculator').length, 0);
  // limit_symbols yoluyla üretilir
  const w2 = { pricing: { plan_tables: [], plan_config_files: ['c.js'], limit_enforcement: [], limit_symbols: [{ name: 'a', count: 2, sample: ['a.js:1'] }, { name: 'b', count: 3, sample: ['b.js:2'] }] } };
  const c2 = contentSeeds({ w: w2, gitCommits: [], existing: EX }).seeds.find((x) => x.kind === 'calculator');
  assert.deepEqual(c2.evidence, ['c.js', 'a.js:1', 'b.js:2']);
  // kapsam nedenleri
  const sk = contentSeeds({ w: {}, gitCommits: [], existing: EX }).coverage.skipped;
  assert.ok(sk.some((x) => x.part === 'content:undersold' && x.reason === 'iddia kaydı yok'));
  assert.ok(sk.some((x) => x.part === 'content:calculator' && x.reason === 'fiyat/plan kaynağı yok'));
  assert.ok(sk.some((x) => x.part === 'content:stuck_screen' && x.reason === 'panel yüzeyi taranmadı'));
});
test('jaccard türkçe büyük harfi eşler', () => {
  assert.ok(titleSimilarity('İçerik Takvimi Şablonu', 'içerik takvimi şablonu') === 1);
  assert.equal(titleSimilarity('abc', 'xyz'), 0);
  assert.equal(titleSimilarity('', ''), 0);
});
test('tekrar adayı duplicate_of alır, tohum silinmez', () => {
  const w = { registry_coverage: { approved_not_on_site: [{ id: 'k1', sentence: 'Ekip daveti ile birlikte çalışın', registry: 'r.yaml' }] } };
  const base = contentSeeds({ w, gitCommits: [], existing: EX });
  const r = contentSeeds({ w, gitCommits: [], existing: { count: 1, titles: ['Alakasız yazı', 'Ekip daveti ile birlikte çalışın'], unreadable: 0 } });
  assert.equal(r.seeds.length, base.seeds.length);
  assert.equal(r.seeds[0].duplicate_of, 'Ekip daveti ile birlikte çalışın');
  assert.equal(base.seeds[0].duplicate_of, undefined);
  assert.deepEqual(r.existing, { count: 1, titles: ['Alakasız yazı', 'Ekip daveti ile birlikte çalışın'] });
});
test('okunamayan içerik dosyası kapsama yazılır', () => {
  const files = ['content/blog/a.md', 'content/blog/b.md', 'content/blog/c.md', 'content/blog/d.md', 'content/blog/e.md'];
  const ex = existingContent([{ files, rd: (f) => (f.endsWith('e.md') ? null : `---\ntitle: "Başlık ${f}"\n---\n`), pre: '' }]);
  assert.equal(ex.count, 4); assert.equal(ex.unreadable, 1);
  const r = contentSeeds({ w: {}, gitCommits: [], existing: ex });
  assert.ok(r.coverage.skipped.some((s) => s.part === 'content:existing' && s.reason === 'okunamadı: 1 dosya'));
});
test('stuck_screen aynı sayfadaki listeleri tek tohumda birleştirir', () => {
  const w = { panel_surfaces: {
    pages: [{ file: 'app/p/page.tsx', why: 'auth-rota' }],
    empty_states: [
      { page: 'app/p/page.tsx', empty_branch: 'yok', evidence: 'a:1' },
      { page: 'app/p/page.tsx', empty_branch: 'var-eylemsiz', evidence: 'a:2' }],
    coverage: { skipped: [] } } };
  const s = contentSeeds({ w, gitCommits: [], existing: EX }).seeds.filter((x) => x.kind === 'stuck_screen');
  assert.equal(s.length, 1); assert.equal(s[0].id, 'stuck_screen:app/p/page.tsx'); assert.equal(s[0].evidence.length, 2);
  const all = { panel_surfaces: { ...w.panel_surfaces, coverage: { skipped: [{ part: 'all', reason: 'x' }] } } };
  const r = contentSeeds({ w: all, gitCommits: [], existing: EX });
  assert.equal(r.seeds.filter((x) => x.kind === 'stuck_screen').length, 0);
  assert.ok(r.coverage.skipped.some((x) => x.part === 'content:stuck_screen' && x.reason === 'panel yüzeyi taranmadı'));
});
test('mevcut başlık 200 ile sınırlı', () => {
  const files = Array.from({ length: 210 }, (_, i) => `content/blog/p${i}.md`);
  const ex = existingContent([{ files, rd: (f) => `# Yazı ${f}\n`, pre: '' }]);
  assert.equal(ex.titles.length, 200); assert.equal(ex.count, 210);
});
test('kök docs ve 5ten az dosyalı klasör sayılmaz', () => {
  const docs = ['a', 'b', 'c', 'd', 'e'].map((n) => `docs/${n}.md`);
  assert.equal(existingContent([{ files: docs, rd: () => '# T\n', pre: '' }]).count, 0);
  const four = ['a', 'b', 'c', 'd'].map((n) => `content/blog/${n}.md`);
  assert.equal(existingContent([{ files: four, rd: () => '# T\n', pre: '' }]).count, 0);
});
test('30 sınırı tür sırasını korur', () => {
  const items = Array.from({ length: 40 }, (_, i) => ({ id: `k${String(i).padStart(2, '0')}`, sentence: `cümle ${i}`, registry: 'r.yaml' }));
  const w = {
    registry_coverage: { approved_not_on_site: items },
    pricing: { plan_tables: ['plans'], plan_config_files: [], limit_enforcement: [{ file: 'a:1' }, { file: 'b:2' }], limit_symbols: [] },
  };
  const r = contentSeeds({ w, gitCommits: [], existing: EX });
  assert.equal(MAX_SEEDS, 30);
  assert.equal(r.seeds.length, 30);
  assert.ok(r.seeds.every((s) => s.kind === 'undersold'));
  assert.equal(r.truncated, 11);
});
test('kanıt sayısı ve key sırası deterministik', () => {
  const w = { seo: { pseo: { items: [
    { entity: 'b', public: 'kanıtlı', published: true, evidence: ['1'] },
    { entity: 'a', public: 'kanıtlı', published: true, evidence: ['1'] },
    { entity: 'c', public: 'kanıtlı', published: true, evidence: ['1', '2', '3'] }] } } };
  const r1 = contentSeeds({ w, gitCommits: [], existing: EX });
  const r2 = contentSeeds({ w, gitCommits: [], existing: EX });
  assert.deepEqual(r1, r2);
  assert.deepEqual(r1.seeds.map((s) => s.key), ['c', 'a', 'b']);
});
test('landing önekli docs/ kaynağı sayılmaz (önek yalnız gruplama anahtarı)', () => {
  const docs = ['a', 'b', 'c', 'd', 'e'].map((n) => `docs/${n}.md`);
  assert.equal(existingContent([{ files: docs, rd: () => '# T\n', pre: 'landing:' }]).count, 0);
});
test('license-guide.md gibi dosyalar sayılır, LICENSE.md dışlanır', () => {
  const files = ['a', 'b', 'c', 'd', 'license-guide'].map((n) => `content/blog/${n}.md`);
  assert.equal(existingContent([{ files, rd: () => '# T\n', pre: '' }]).count, 5);
  const ex = existingContent([{ files: [...files.slice(0, 4), 'content/blog/LICENSE.md', 'content/blog/readme.md'], rd: () => '# T\n', pre: '' }]);
  assert.equal(ex.count, 0);
});

test('landing önekli kökteki content klasörü sayılır', () => {
  const files = ['content/a.md', 'content/b.md', 'content/c.md', 'content/d.md', 'content/e.md'];
  const ex = existingContent([{ files, rd: () => '# Başlık', pre: 'landing:' }]);
  assert.equal(ex.count, 5);
});

test('Markdown içerik yok ama blog rotası varsa mevcut içerik sıfır değil, bilinmiyor', () => {
  const w = { routes: { web: [{ path: '/blog/{slug}', kind: 'web' }], api: [] } };
  const r = contentSeeds({ w, gitCommits: [], existing: EX });
  assert.equal(r.existing.count, null);
  const s = r.coverage.skipped.find((x) => x.part === 'content:existing');
  assert.ok(s && /\/blog/.test(s.reason), JSON.stringify(r.coverage.skipped));
  // Rota yoksa sıfır gerçekten sıfırdır.
  assert.equal(contentSeeds({ w: { routes: { web: [{ path: '/pricing', kind: 'web' }] } }, gitCommits: [], existing: EX }).existing.count, 0);
  // Markdown içerik bulunduysa sayı korunur.
  assert.equal(contentSeeds({ w, gitCommits: [], existing: { count: 6, titles: ['a'], unreadable: 0 } }).existing.count, 6);
});
