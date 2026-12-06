import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { scanFull, copyFixture } from './helpers.mjs';

const GIT = ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false'];
const git = (cwd, ...a) => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const r = spawnSync('git', [...GIT, ...a], { cwd, encoding: 'utf8', env });
  if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`);
  return r.stdout;
};
const out = (dir, f) => fs.readFileSync(path.join(dir, '.growth-context', f), 'utf8');

// Git'li geçici proje: panel-mini kopyası, panel dosyasına konu ile commit.
function gitProject(subject) {
  const dir = copyFixture('panel-mini');
  const { map } = scanFull(dir);
  const file = map.workspace.surfaces.panel.files[0];
  fs.rmSync(path.join(dir, '.growth-context'), { recursive: true, force: true });
  git(dir, 'init', '-q');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'init');
  fs.appendFileSync(path.join(dir, file), '\n// değişiklik\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', subject);
  return { dir, file };
}

test('laravel-mini: undersold ve calculator tohumları, shipped kapsamda', () => {
  const { map } = scanFull(copyFixture('laravel-mini')); const c = map.workspace.content;
  assert.ok(c.seeds.filter((s) => s.kind === 'undersold').length >= 4);
  assert.ok(c.seeds.some((s) => s.id === 'calculator:pricing'));
  assert.ok(c.coverage.skipped.some((s) => s.part === 'content:shipped' && s.reason === 'git geçmişi yok'));
});

test('panel-mini: stuck_screen tohumu', () => {
  const { map } = scanFull(copyFixture('panel-mini'));
  const st = map.workspace.content.seeds.filter((s) => s.kind === 'stuck_screen');
  assert.ok(st.length >= 2);
  assert.match(st[0].evidence[0], /:\d+/);
});

test('seo-next: pseo_hub tohumu', () => {
  const { map } = scanFull(copyFixture('seo-next'));
  const p = map.workspace.content.seeds.filter((s) => s.kind === 'pseo_hub');
  assert.equal(p.length, 3);
  assert.ok(p.every((s) => s.handoff === 'seo'));
});

test('mevcut içerik ve tekrar adayı', () => {
  const first = scanFull(copyFixture('laravel-mini')).map.workspace.content.seeds.find((s) => s.kind === 'undersold');
  const dir = copyFixture('laravel-mini');
  fs.mkdirSync(path.join(dir, 'content/blog'), { recursive: true });
  const titles = [first.title_hint, 'Tamamen alakasız birinci yazı', 'Başka konuda ikinci yazı', 'Üçüncü farklı makale', 'Dördüncü ayrı metin'];
  titles.forEach((t, i) => fs.writeFileSync(path.join(dir, `content/blog/p${i}.md`), `---\ntitle: ${t}\n---\n\ngövde\n`));
  const c = scanFull(dir).map.workspace.content;
  assert.equal(c.existing.count, 5);
  const s = c.seeds.find((x) => x.id === first.id);
  assert.ok(s.duplicate_of);
});

test('git kökü farklıysa shipped kapsama düşer', () => {
  const { dir } = gitProject('feat: yeni panel ekranı');
  const sub = path.join(dir, 'sub'); fs.mkdirSync(sub);
  const { map: m1 } = scanFull(sub);
  assert.ok(m1.workspace.content.coverage.skipped.some((s) => s.part === 'content:shipped' && s.reason === 'git geçmişi yok'));
  const { map: m2 } = scanFull(dir);
  assert.ok(m2.workspace.content.seeds.some((s) => s.kind === 'shipped'));
});

test('commit konusu karta sızmaz', () => {
  const { dir } = gitProject('feat: GIZLI-KONU-123 panel');
  const { map } = scanFull(dir);
  assert.ok(map.workspace.content.seeds.some((s) => s.kind === 'shipped'));
  const lar = copyFixture('laravel-mini');
  const hint = scanFull(lar).map.workspace.content.seeds.find((s) => s.kind === 'undersold').title_hint;
  fs.mkdirSync(path.join(lar, 'content/blog'), { recursive: true });
  for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(lar, `content/blog/b${i}.md`), `# GIZLI-BASLIK-${i}\n`);
  scanFull(lar);
  for (const d of [dir, lar]) for (const f of ['scorecard.svg', 'badge.svg', 'scorecard.md']) {
    const t = out(d, f);
    assert.ok(!t.includes('GIZLI-KONU-123') && !t.includes('GIZLI-BASLIK'), f);
  }
  for (const f of ['scorecard.svg', 'badge.svg', 'scorecard.md']) assert.ok(!out(lar, f).includes(hint), f);
});

test('panel-coverage-gap content kayıtlarını saymaz', () => {
  const { map } = scanFull(copyFixture('seo-none'));
  assert.ok(map.workspace.panel_surfaces.coverage.skipped.some((s) => s.part.startsWith('content:')));
  const gap = map.workspace.quick_signals.find((s) => s.id === 'panel-coverage-gap');
  if (gap) assert.ok(!/content:/.test(gap.text), gap.text);
});

test('seo-none: sıfır tohum, kapsamda iddia kaydı ve fiyat kaynağı yok', () => {
  const { map } = scanFull(copyFixture('seo-none')); const c = map.workspace.content;
  assert.equal(c.seeds.length, 0);
  assert.ok(c.coverage.skipped.some((s) => s.part === 'content:undersold' && s.reason === 'iddia kaydı yok'));
  assert.ok(c.coverage.skipped.some((s) => s.part === 'content:calculator' && s.reason === 'fiyat/plan kaynağı yok'));
});

test('özet İçerik tohumları bölümünü içerir', () => {
  const { summary } = scanFull(copyFixture('laravel-mini'));
  assert.match(summary, /## İçerik tohumları/);
  assert.match(summary, /Mevcut içerik:/);
});
