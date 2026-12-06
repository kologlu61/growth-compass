import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { scanFull, copyFixture } from './helpers.mjs';

const SCAN = path.resolve('scripts/scan-workspace.mjs');
const seoSigs = (map) => map.workspace.quick_signals.filter((s) => ['pseo-unpublished-entity', 'pseo-template-no-jsonld', 'pseo-not-in-sitemap', 'jsonld-claim-mismatch'].includes(s.id));
const outDir = (dir) => path.join(dir, '.growth-context');
const check = (map, name) => map.workspace.seo.checks.find((c) => c.check === name);

// Alt süreç: LC_ALL silinir, LANG açıkça verilir.
function run(dir, extra = [], env = {}) {
  const e = { ...process.env }; delete e.LC_ALL; delete e.LANG; Object.assign(e, env);
  const r = spawnSync(process.execPath, [SCAN, '--root', dir, ...extra], { encoding: 'utf8', env: e });
  if (r.status !== 0) throw new Error(r.stderr);
  return r;
}

test('seo-next: dört kontrol ve beklenen sinyaller', () => {
  const { map } = scanFull(copyFixture('seo-next'));
  assert.deepEqual(map.workspace.seo.checks.map((c) => c.check), ['jsonld_presence', 'pseo_jsonld', 'pseo_sitemap', 'jsonld_consistency']);
  const sigs = seoSigs(map);
  const by = (id) => sigs.filter((s) => s.id === id);
  assert.equal(by('pseo-template-no-jsonld').length, 1);
  assert.equal(by('pseo-template-no-jsonld')[0].severity, 2);
  assert.equal(by('pseo-not-in-sitemap')[0].severity, 2);
  assert.equal(by('jsonld-claim-mismatch')[0].severity, 2);
  assert.equal(by('pseo-unpublished-entity')[0].severity, 1);
  assert.match(by('pseo-unpublished-entity')[0].text, /^2 varlık/);
  assert.equal(map.workspace.seo.pseo.items.length > 0, true);
});

test('seo-laravel: city kanıtlı ve yayında, sitemap kontrol edilmedi', () => {
  const { map } = scanFull(copyFixture('seo-laravel'));
  const items = map.workspace.seo.pseo.items;
  const city = items.find((c) => c.entity === 'city');
  assert.ok(city); assert.equal(city.public, 'kanıtlı'); assert.equal(city.published, true);
  for (const n of ['failed_job', 'email_template', 'tag']) assert.ok(!items.some((c) => c.entity === n), n);
  assert.equal(check(map, 'pseo_sitemap').status, 'kontrol edilmedi');
  assert.ok(!map.workspace.quick_signals.some((s) => s.id === 'pseo-not-in-sitemap'));
});

test('seo-none: sıfır sinyal, dört kontrol kontrol edilmedi, kapsama yalnız jsonld_presence', () => {
  const { map } = scanFull(copyFixture('seo-none'));
  const checks = map.workspace.seo.checks;
  assert.equal(checks.length, 4);
  for (const c of checks) assert.equal(c.status, 'kontrol edilmedi', c.check);
  assert.equal(seoSigs(map).length, 0);
  const skipped = map.workspace.seo.coverage.skipped;
  assert.ok(skipped.some((s) => s.part === 'seo:jsonld_presence'));
  assert.ok(!skipped.some((s) => s.part === 'seo:pseo_jsonld' || s.part === 'seo:pseo_sitemap' || s.part === 'seo:jsonld_consistency'));
  const ps = map.workspace.panel_surfaces.coverage.skipped;
  assert.ok(ps.some((s) => s.part === 'seo:jsonld_presence'));
});

test('kapsam birleştirmesi tekrarsız', () => {
  const { map } = scanFull(copyFixture('seo-none'));
  const ps = map.workspace.panel_surfaces.coverage.skipped.map((s) => `${s.part}|${s.reason}`);
  assert.equal(new Set(ps).size, ps.length);
});

test('panel-coverage-gap seo kayıtlarını saymaz', () => {
  const { map } = scanFull(copyFixture('seo-none'));
  assert.ok(map.workspace.panel_surfaces.coverage.skipped.some((s) => s.part.startsWith('seo:')));
  const gap = map.workspace.quick_signals.find((s) => s.id === 'panel-coverage-gap');
  if (gap) assert.ok(!/seo:/.test(gap.text), gap.text);
});

test('--landing: vitrin kanıtı l: önekini taşır, ctx çıktıya sızmaz', () => {
  const root = copyFixture('seo-none');
  const land = copyFixture('seo-next');
  const { map } = scanFull(root, ['--landing', land]);
  const ev = JSON.stringify(map.workspace.seo);
  assert.match(ev, /"l:/);
  assert.equal(map.workspace._files, undefined); assert.equal(map.workspace._routes, undefined);
  assert.equal(map.landing._files, undefined); assert.equal(map.landing._routes, undefined);
});

test('çıktıda _files ve _routes yok', () => {
  const { map } = scanFull(copyFixture('seo-next'));
  assert.equal(map.workspace._files, undefined); assert.equal(map.workspace._routes, undefined);
});

test('kart dosyaları yazılır ve gizlilik: ad ve rota geçmez', () => {
  const dir = copyFixture('seo-next');
  scanFull(dir);
  const o = outDir(dir);
  for (const f of ['scorecard.svg', 'badge.svg', 'scorecard.md']) {
    const t = fs.readFileSync(path.join(o, f), 'utf8');
    for (const w of ['seo-next', path.basename(dir), 'integration', 'changelog', 'template', 'dashboard', 'blog', 'guides']) assert.ok(!t.toLowerCase().includes(w), `${f}: ${w}`);
  }
  const svg = fs.readFileSync(path.join(o, 'scorecard.svg'), 'utf8').replace('xmlns="http://www.w3.org/2000/svg"', '');
  for (const bad of ['http', 'href=', 'url(', '<script']) assert.ok(!svg.includes(bad), bad);
});

test('--lang en İngilizce, ortam LANG=tr Türkçe', () => {
  const a = copyFixture('seo-next');
  run(a, ['--quiet', '--lang', 'en'], { LANG: 'tr_TR.UTF-8' });
  const en = fs.readFileSync(path.join(outDir(a), 'scorecard.md'), 'utf8');
  const b = copyFixture('seo-next');
  run(b, ['--quiet'], { LANG: 'tr_TR.UTF-8' });
  const tr = fs.readFileSync(path.join(outDir(b), 'scorecard.md'), 'utf8');
  assert.notEqual(en, tr);
  assert.match(tr, /sinyal|Sinyal/); assert.doesNotMatch(en, /sinyal|Sinyal/);
  const c = copyFixture('seo-next');
  run(c, ['--quiet', '--lang'], { LANG: 'tr_TR.UTF-8' }); // değersiz --lang yok sayılır
  assert.match(fs.readFileSync(path.join(outDir(c), 'scorecard.md'), 'utf8'), /sinyal|Sinyal/);
});

test('--out kök dışında: scorecard.md içinde .. ve mutlak yol yok', () => {
  const dir = copyFixture('seo-next');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-seo-out-'));
  run(dir, ['--quiet', '--out', out], { LANG: 'en_US.UTF-8' });
  const md = fs.readFileSync(path.join(out, 'scorecard.md'), 'utf8');
  assert.ok(!md.includes('..')); assert.ok(!md.includes(os.tmpdir()));
  assert.match(md, /\.\/badge\.svg/);
});

test('özet SEO ve pSEO bölümü, CLI kart satırı', () => {
  const dir = copyFixture('seo-next');
  const r = run(dir, [], { LANG: 'en_US.UTF-8' });
  const s = fs.readFileSync(path.join(outDir(dir), 'code-map.summary.md'), 'utf8');
  assert.match(s, /^## SEO ve pSEO$/m);
  for (const n of ['jsonld_presence', 'pseo_jsonld', 'pseo_sitemap', 'jsonld_consistency']) assert.ok(s.includes(n), n);
  assert.match(s, /aday/);
  assert.match(r.stdout, /^kart: .*scorecard\.svg$/m);
});

test('devirler: sayı 17, dört yeni sinyal seo devrinde', () => {
  const j = JSON.parse(fs.readFileSync('connectors/trusted-skills.json', 'utf8'));
  assert.equal(j.handoffs.length, 17);
  for (const id of ['pseo-unpublished-entity', 'pseo-template-no-jsonld', 'pseo-not-in-sitemap', 'jsonld-claim-mismatch']) {
    assert.equal(j.handoffs.find((h) => (h.signals || []).includes(id))?.need, 'seo', id);
  }
});

test('ilişkili repolar seo olmadan çalışır', () => {
  const a = copyFixture('seo-next'); const b = copyFixture('seo-none');
  const { map } = scanFull(a, ['--related', b]);
  assert.equal(map.related[0].seo, undefined);
  assert.equal(map.related[0].quick_signals.filter((s) => /^(pseo|jsonld)-/.test(s.id)).length, 0);
});
