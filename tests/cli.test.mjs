import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const CLI = path.resolve('bin/cli.js');
const run = (args, opts = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', ...opts });

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-cli-'));
  fs.cpSync(path.resolve('tests/fixtures/laravel-mini'), dir, { recursive: true });
  const g = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
  g('init', '-q'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '-A'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'init');
  assert.equal(run(['scan', '--root', dir, '--quiet']).status, 0);
  return dir;
}

test('check --changed: yalnız yeni cümleler; yasak satıra benzeyen uyarı, kapı değişimi not', () => {
  const dir = repo();
  const f = path.join(dir, 'resources/js/locales/tr/marketing.json');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  j.home.new = 'Sınırsız proje açın, hiçbir sınır yok gerçekten.';
  fs.writeFileSync(f, JSON.stringify(j));
  const c = path.join(dir, 'config/hosting.php');
  fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace("'client-report' => false", "'client-report' => true"));
  const r = run(['check', '--changed', '--root', dir]);
  assert.equal(r.status, 0, 'varsayılan engellemez');
  assert.match(r.stdout, /YASAK kayıt satırına benziyor \(`sinirsiz`/);
  assert.doesNotMatch(r.stdout, /home\.hero/, 'değişmeyen eski cümle tekrar raporlanmaz');
  assert.match(r.stdout, /kapı kaldırıldı\/değişti: literal-flag:marketing\.features\.client-report=false/);
  assert.equal(run(['check', '--changed', '--strict', '--root', dir]).status, 1, 'strict uyarıda hata verir');
  const hook = run(['check', '--changed', '--hook', '--root', dir], { input: '{}' });
  assert.ok(JSON.parse(hook.stdout).systemMessage.includes('sinirsiz'));
  const strictHook = run(['check', '--changed', '--hook', '--strict', '--root', dir], { input: '{}' });
  assert.equal(JSON.parse(strictHook.stdout).decision, 'block');
  const loop = run(['check', '--changed', '--hook', '--strict', '--root', dir], { input: '{"stop_hook_active":true}' });
  assert.equal(loop.stdout, '', 'kanca döngüsü önlenir');
});

test('brief: sinyaller + açılış kapısı; tarama yoksa kanca sessiz', () => {
  const dir = repo();
  const b = run(['brief', '--root', dir]);
  assert.match(b.stdout, /Açılış kapıları: CheckoutLaunchGuard→ödeme-sağlayıcı/);
  assert.ok(b.stdout.length < 1400);
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-empty-'));
  assert.equal(run(['brief', '--hook', '--root', empty]).stdout, '');
  const h = JSON.parse(run(['brief', '--hook', '--root', dir]).stdout);
  assert.equal(h.hookSpecificOutput.hookEventName, 'SessionStart');
});

test('install-hooks: --yes olmadan yazmaz; mevcut kancaları korur; tekrar kurulum çoğaltmaz', () => {
  const dir = repo();
  fs.mkdirSync(path.join(dir, '.claude'));
  fs.writeFileSync(path.join(dir, '.claude/settings.json'), JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] }, model: 'x' }));
  run(['install-hooks', '--root', dir]);
  assert.ok(!fs.existsSync(path.join(dir, '.claude/growth-compass')), 'plan modunda yazılmaz');
  assert.equal(run(['install-hooks', '--yes', '--root', dir]).status, 0);
  run(['install-hooks', '--yes', '--root', dir]);
  const s = JSON.parse(fs.readFileSync(path.join(dir, '.claude/settings.json'), 'utf8'));
  assert.equal(s.model, 'x');
  assert.equal(s.hooks.Stop.length, 2, 'kullanıcının kancası + growth-compass (tek)');
  assert.equal(s.hooks.SessionStart.length, 1);
  assert.ok(fs.existsSync(path.join(dir, '.claude/growth-compass/bin/cli.js')));
  const local = spawnSync(process.execPath, [path.join(dir, '.claude/growth-compass/bin/cli.js'), 'brief', '--root', dir], { encoding: 'utf8' });
  assert.match(local.stdout, /pusulası/, 'kopyalanan CLI bağımsız çalışır');
});

test('install-hooks --local --inform: yalnız settings.local.json, proje dosyası yok; uninstall geri alır', () => {
  const dir = repo();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-out-'));
  assert.equal(run(['scan', '--root', dir, '--out', outDir, '--quiet']).status, 0);
  fs.mkdirSync(path.join(dir, '.claude'));
  fs.writeFileSync(path.join(dir, '.claude/settings.local.json'), JSON.stringify({ permissions: { allow: ['x'] } }));
  assert.equal(run(['install-hooks', '--local', '--inform', '--yes', '--root', dir, '--out', outDir]).status, 0);
  assert.ok(!fs.existsSync(path.join(dir, '.claude/growth-compass')), 'CLI kopyalanmaz');
  assert.ok(!fs.existsSync(path.join(dir, '.claude/settings.json')), 'paylaşılan ayar dosyasına yazılmaz');
  const s = JSON.parse(fs.readFileSync(path.join(dir, '.claude/settings.local.json'), 'utf8'));
  assert.deepEqual(s.permissions, { allow: ['x'] });
  const cmd = s.hooks.SessionStart[0].hooks[0].command;
  assert.match(cmd, /brief --hook --inform --out/);
  const out = spawnSync('sh', ['-c', cmd], { encoding: 'utf8', cwd: dir, env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
  assert.match(JSON.parse(out.stdout).hookSpecificOutput.additionalContext, /soru sorma/);
  assert.equal(run(['uninstall-hooks', '--local', '--root', dir]).status, 0);
  const after = JSON.parse(fs.readFileSync(path.join(dir, '.claude/settings.local.json'), 'utf8'));
  assert.deepEqual(after, { permissions: { allow: ['x'] } });
});

test('scan --lang ve --related tarayıcıya geçer (kart dili, ilişkili repo)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-cli-lang-'));
  fs.cpSync(path.resolve('tests/fixtures/seo-next'), dir, { recursive: true });
  const rel = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-cli-rel-'));
  fs.cpSync(path.resolve('tests/fixtures/family-tool'), rel, { recursive: true });
  const env = { ...process.env, LANG: 'en_US.UTF-8' }; delete env.LC_ALL;
  const r = run(['scan', '--root', dir, '--lang', 'tr', '--related', `${rel}:feeder`, '--quiet'], { env });
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(dir, '.growth-context/scorecard.md'), 'utf8'), /skor kartı/);
  const cm = JSON.parse(fs.readFileSync(path.join(dir, '.growth-context/code-map.json'), 'utf8'));
  assert.equal(cm.family.length, 1);
});

test('install-hooks --local: out yolu kabukta genişletilmez (tek tırnak)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-hook-q-'));
  const out = path.join(dir, "o$(touch PWNED)'x");
  assert.equal(run(['install-hooks', '--local', '--yes', '--root', dir, '--out', out]).status, 0);
  const s = JSON.parse(fs.readFileSync(path.join(dir, '.claude/settings.local.json'), 'utf8'));
  const cmd = s.hooks.SessionStart.flatMap((h) => h.hooks).find((h) => /brief --hook/.test(h.command)).command;
  const outPart = cmd.slice(cmd.indexOf('--out ') + 6);
  const echoed = spawnSync('sh', ['-c', `printf %s ${outPart}`], { encoding: 'utf8', cwd: dir });
  assert.equal(echoed.stdout, out);
  assert.equal(fs.existsSync(path.join(dir, 'PWNED')), false);
  assert.equal(run(['uninstall-hooks', '--local', '--root', dir]).status, 0);
  const after = JSON.parse(fs.readFileSync(path.join(dir, '.claude/settings.local.json'), 'utf8'));
  assert.equal(JSON.stringify(after).includes('brief --hook'), false);
});

test('scan --quiet: CLI üzerinden de konsola hiçbir şey yazmaz, dosyaları yine üretir', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-quiet-'));
  const r = run(['scan', '--root', path.resolve('tests/fixtures/laravel-mini'), '--out', out, '--quiet']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '');
  assert.ok(fs.existsSync(path.join(out, 'code-map.json')));
  const loud = run(['scan', '--root', path.resolve('tests/fixtures/laravel-mini'), '--out', out]);
  assert.match(loud.stdout, /growth-compass scan/);
  assert.match(loud.stdout, /Sonraki adım/);
});
