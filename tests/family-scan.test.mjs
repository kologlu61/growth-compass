import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scanFull, copyFixture } from './helpers.mjs';

const pair = (role = ':feeder') => {
  const core = copyFixture('family-core'); const tool = copyFixture('family-tool');
  return { core, tool, rel: `${tool}${role}` };
};
const sig = (map, id) => map.workspace.quick_signals.find((s) => s.id === id);
const mini = (dir, name) => {
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, dependencies: { express: '^4' } }));
  fs.writeFileSync(path.join(dir, 'src', 'app.js'), [
    "const express = require('express'); const app = express();",
    "app.post('/login', (q, r) => r.json({}));", "app.post('/logout', (q, r) => r.json({}));", "app.get('/api/user', (q, r) => r.json({}));",
    "async function go() { await fetch('/login', { method: 'POST' }); }", 'app.listen(3000);',
  ].join('\n'));
};

test('family-core + family-tool:feeder: 7 kontrol ve beklenen sinyaller', () => {
  const { core, rel } = pair();
  const { map } = scanFull(core, ['--related', rel]);
  assert.equal(map.family.length, 1);
  const f = map.family[0];
  assert.equal(f.label, 'r1'); assert.equal(f.role, 'feeder'); assert.equal(f.role_source, 'kullanıcı');
  assert.deepEqual(f.checks.map((c) => c.check), ['bridge', 'contract', 'identity', 'handoff_tracking', 'paywall_path', 'terminology', 'panel_hops']);
  assert.equal(f.checks[0].status, 'var');
  assert.equal(sig(map, 'family-route-missing').severity, 1, 'montaj yüzünden adapter_complete yok');
  assert.equal(sig(map, 'family-handoff-untracked').severity, 2);
  assert.equal(sig(map, 'family-contract-drift').severity, 1);
  assert.equal(map.family[0].name.length > 0, true);
  assert.equal(map.related.length, 1);
  assert.match(map.related[0].root, /^r1 \(.+\)$/);
});

test('ilişkisiz repolar sinyal vermez', () => {
  const a = copyFixture('family-core'); const b = copyFixture('nextjs-saas');
  const { map } = scanFull(a, ['--related', b]);
  assert.equal(map.workspace.quick_signals.filter((s) => s.id.startsWith('family-')).length, 0);
  assert.notEqual(map.family[0].checks[0].status, 'yok');
});

test('aynı genel auth rotaları köprü değil', () => {
  const a = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-auth-a-')); const b = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-auth-b-'));
  mini(a, 'app-a'); mini(b, 'app-b');
  const { map } = scanFull(a, ['--related', b]);
  assert.notEqual(map.family[0].checks[0].status, 'var');
  assert.equal(map.workspace.quick_signals.filter((s) => s.id.startsWith('family-')).length, 0);
});

test('--related rolsüz: role_source tahmin/bilinmiyor, önemler 1', () => {
  const { core, tool } = pair();
  const { map } = scanFull(core, ['--related', tool]);
  const f = map.family[0];
  assert.notEqual(f.role_source, 'kullanıcı');
  for (const s of map.workspace.quick_signals.filter((x) => x.id.startsWith('family-'))) assert.ok(s.severity <= 1, s.id);
  assert.match(sig(map, 'family-handoff-untracked').text, /doğrula$/);
});

test('ilişkili reponun sinyalleri ana listeye karışmaz', () => {
  const { core, rel } = pair();
  const { map } = scanFull(core, ['--related', rel]);
  const ids = new Set(map.workspace.quick_signals.map((s) => s.id));
  const own = (map.related[0].quick_signals || []).map((s) => s.id).filter((id) => !id.startsWith('family-'));
  assert.ok(own.length > 0, 'ilişkili repo kendi sinyallerini taşır');
  // Ana repoda olmayan ilişkili sinyal ana listede olmamalı.
  const baseline = new Set(scanFull(copyFixture('family-core')).map.workspace.quick_signals.map((s) => s.id));
  for (const id of ids) if (!id.startsWith('family-')) assert.ok(baseline.has(id), id);
});

test('--landing ile birlikte çalışır; ilişkili taramanın hasStorefront değeri etkilenmez', () => {
  const { core, rel } = pair(); const tool = rel.replace(/:feeder$/, '');
  const base = scanFull(core, ['--related', rel]).map;
  const land = copyFixture('nextjs-saas');
  const core2 = copyFixture('family-core');
  const withL = scanFull(core2, ['--related', rel, '--landing', land]).map;
  assert.deepEqual(withL.related[0].mode_checks, base.related[0].mode_checks);
  assert.deepEqual(withL.family[0].checks.map((c) => c.status), base.family[0].checks.map((c) => c.status));
  assert.ok(withL.landing);
  assert.ok(tool);
});

test('çıktıda mutlak yol yok; geçici alanlar silinir', () => {
  const { core, tool, rel } = pair();
  const { map, summary } = scanFull(core, ['--related', rel]);
  const s = JSON.stringify({ family: map.family, related: map.related });
  assert.ok(!s.includes(tool) && !s.includes(os.tmpdir()), 'family/related mutlak yol içermemeli');
  const sec = summary.slice(summary.indexOf('## Ürün ailesi'));
  assert.ok(!sec.includes(os.tmpdir()));
  for (const w of [map.workspace, ...map.related]) for (const k of ['_files', '_routes', '_storefront_texts', '_panel_texts', '_mode_hints']) assert.equal(k in w, false, k);
});

test('özet bölümü: etiket, rol, kaynak, kontrol durumları, gerekçeler', () => {
  const { core, rel } = pair();
  const { summary } = scanFull(core, ['--related', rel]);
  assert.match(summary, /## Ürün ailesi/);
  assert.match(summary, /r1 \(.+\) — rol: feeder \(kullanıcı\)/);
  for (const c of ['bridge', 'contract', 'identity', 'handoff_tracking', 'paywall_path', 'terminology', 'panel_hops']) assert.match(summary, new RegExp(`${c}: (var|yok|kontrol edilmedi)`));
  assert.match(summary, /terminology: kontrol edilmedi — .+/);
});

test('--related yoksa family/related boş, özet bölümü yok', () => {
  const { map, summary } = scanFull(copyFixture('nextjs-saas'));
  assert.deepEqual(map.family, []); assert.deepEqual(map.related, []);
  assert.ok(!summary.includes('## Ürün ailesi'));
  assert.equal('_files' in map.workspace, false);
});

test('CLI: tek satır aile durumu', () => {
  const { core, rel } = pair();
  const r = scanFull(core, ['--related', rel]);
  // --quiet yok: stdout satırı için ayrı çalıştır
  const out = execFileSync(process.execPath, [path.resolve('scripts/scan-workspace.mjs'), '--root', copyFixture('family-core'), '--related', rel], { encoding: 'utf8' });
  assert.match(out, /^aile: r1 feeder — köprü var, \d+ sinyal$/m);
  assert.ok(r.map);
});

test('devir sayısı 15; her yeni sinyal bir devirde', () => {
  const reg = JSON.parse(fs.readFileSync(path.resolve('connectors/trusted-skills.json'), 'utf8'));
  assert.equal(reg.handoffs.length, 16);
  const want = { 'family-route-missing': 'planning', 'family-contract-drift': 'planning', 'family-second-signup': 'cro', 'family-handoff-untracked': 'analytics-setup', 'family-paywall-unhandled': 'pricing', 'family-term-drift': 'copywriting' };
  for (const [id, need] of Object.entries(want)) assert.ok(reg.handoffs.find((h) => h.need === need).signals.includes(id), id);
  const { core, rel } = pair();
  const { map } = scanFull(core, ['--related', rel]);
  assert.ok(map.workspace.skill_handoffs.some((h) => h.need === 'analytics-setup' && h.because.includes('family-handoff-untracked')));
});

test('var olmayan --related klasörü uyarı verir, tarama sürer', () => {
  const core = copyFixture('family-core');
  const bogus = path.join(os.tmpdir(), 'gc-yok-' + Date.now());
  const { map, stderr } = scanFull(core, ['--related', bogus]);
  assert.match(stderr, /--related r1/);
  assert.ok(!stderr.includes(os.tmpdir()));
  assert.deepEqual(map.family, []);
  assert.ok(map.workspace.file_count > 0);
});

test('birden çok --related birikir', () => {
  const core = copyFixture('family-core'); const a = copyFixture('family-tool'); const b = copyFixture('nextjs-saas');
  const { map } = scanFull(core, ['--related', `${a}:feeder`, '--related', b]);
  assert.equal(map.family.length, 2);
  assert.deepEqual(map.family.map((f) => f.label), ['r1', 'r2']);
});
