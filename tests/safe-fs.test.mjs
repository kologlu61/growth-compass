import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SCAN = path.resolve('scripts/scan-workspace.mjs');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gc-test-'));

test('çıktı klasörü sembolik bağ ise tarayıcı yazmaz', () => {
  const repo = tmp(); const victim = tmp();
  fs.writeFileSync(path.join(repo, 'package.json'), '{"dependencies":{"react":"1"}}');
  fs.symlinkSync(victim, path.join(repo, '.growth-context'));
  assert.throws(() => execFileSync(process.execPath, [SCAN, '--root', repo, '--quiet'], { stdio: 'pipe' }));
  assert.deepEqual(fs.readdirSync(victim), []);
});

test('çıktı dosyası sembolik bağ ise hedefin üzerine yazılmaz', () => {
  const repo = tmp(); const victimDir = tmp(); const victim = path.join(victimDir, 'bashrc');
  fs.writeFileSync(victim, 'ORIGINAL');
  fs.mkdirSync(path.join(repo, '.growth-context'));
  fs.symlinkSync(victim, path.join(repo, '.growth-context', 'code-map.json'));
  assert.throws(() => execFileSync(process.execPath, [SCAN, '--root', repo, '--quiet'], { stdio: 'pipe' }));
  assert.equal(fs.readFileSync(victim, 'utf8'), 'ORIGINAL');
});

test('normal klasörde tarama beş çıktıyı yazar (kart dosyaları dahil)', () => {
  const repo = tmp();
  fs.writeFileSync(path.join(repo, 'package.json'), '{"dependencies":{"next":"15","react":"19"}}');
  execFileSync(process.execPath, [SCAN, '--root', repo, '--quiet']);
  const out = fs.readdirSync(path.join(repo, '.growth-context')).sort();
  assert.deepEqual(out, ['badge.svg', 'code-map.json', 'code-map.summary.md', 'evidence-index.json', 'scorecard.md', 'scorecard.svg']);
  const map = JSON.parse(fs.readFileSync(path.join(repo, '.growth-context', 'code-map.json'), 'utf8'));
  assert.ok(map.workspace.stack.frameworks.includes('Next.js'));
});

test('install-hooks / install-skills: kurulum klasöründeki bağ izlenmez, proje dışına yazılmaz', async () => {
  const { spawnSync } = await import('node:child_process');
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-link-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-outside-'));
  fs.mkdirSync(path.join(proj, '.claude/growth-compass'), { recursive: true });
  fs.symlinkSync(outside, path.join(proj, '.claude/growth-compass/bin'));
  const r = spawnSync(process.execPath, [path.resolve('bin/cli.js'), 'install-hooks', '--yes', '--root', proj], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(outside), [], 'bağın hedefine hiçbir şey yazılmadı');
  assert.ok(!fs.lstatSync(path.join(proj, '.claude/growth-compass/bin')).isSymbolicLink());
  fs.mkdirSync(path.join(proj, '.claude/skills'), { recursive: true });
  fs.symlinkSync(outside, path.join(proj, '.claude/skills/growth-compass-01-truth-and-limit-audit'));
  const s = spawnSync(process.execPath, [path.resolve('bin/cli.js'), 'install-skills', '--root', proj], { encoding: 'utf8' });
  assert.notEqual(s.status, 0, 'bağ olan kurulum klasörü reddedilir');
  assert.deepEqual(fs.readdirSync(outside), []);
});
