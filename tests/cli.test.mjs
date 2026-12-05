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
  assert.match(r.stdout, /kapı değişti\/eklendi: literal-flag:marketing\.features\.client-report=true/);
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
