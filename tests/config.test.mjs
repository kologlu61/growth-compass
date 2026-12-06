import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadConfig, mergeConfig } from '../scripts/lib/config.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gc-cfg-'));

test('config yoksa boş, uyarı yok', () => {
  assert.deepEqual(loadConfig(tmp()), { config: {}, file: null, warnings: [] });
});
test('geçerli anahtarlar okunur, bilinmeyen ve yanlış türdeki uyarı verir', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ landing: '../site', url: 'https://ornek.test', related: ['../tool:feeder'], lang: 'tr', out: 'gc-out', token: 'x', lang2: 1, related_bad: 3 }));
  const r = loadConfig(d);
  assert.equal(r.file, path.join(d, 'growth-compass.json'));
  assert.deepEqual(r.config, { landing: '../site', url: 'https://ornek.test', related: ['../tool:feeder'], lang: 'tr', out: 'gc-out' });
  assert.ok(r.warnings.some((w) => w.includes('token')));
});
test('yanlış tür anahtarı atlar', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ related: 'tek', lang: 5 }));
  const r = loadConfig(d);
  assert.deepEqual(r.config, {});
  assert.equal(r.warnings.length, 2);
});
test('bozuk JSON taramayı durdurmaz', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'growth-compass.json'), '{ bozuk');
  const r = loadConfig(d);
  assert.deepEqual(r.config, {});
  assert.match(r.warnings[0], /okunamadı/);
});
test('komut satırı config değerini ezer; yollar köke göre çözülür', () => {
  const root = '/r/proj';
  const m = mergeConfig({ lang: 'en', related: ['../cli-rel'] }, { lang: 'tr', landing: '../site', out: 'gc', related: ['../cfg-rel'] }, root);
  assert.equal(m.lang, 'en');
  assert.equal(m.landing, path.resolve(root, '../site'));
  assert.equal(m.out, path.resolve(root, 'gc'));
  assert.deepEqual(m.related, ['../cli-rel']);
  assert.deepEqual(mergeConfig({}, { related: ['../a'] }, root).related, ['../a']);
});
test('tarama config dosyasındaki lang ve out değerini kullanır', () => {
  const d = tmp();
  fs.cpSync(path.resolve('tests/fixtures/seo-next'), d, { recursive: true });
  fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ lang: 'tr', out: 'gc-cikti' }));
  const env = { ...process.env, LANG: 'en_US.UTF-8' }; delete env.LC_ALL;
  const r = spawnSync(process.execPath, [path.resolve('bin/cli.js'), 'scan', '--root', d, '--quiet'], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(d, 'gc-cikti/scorecard.md'), 'utf8'), /skor kartı/);
  const b = spawnSync(process.execPath, [path.resolve('bin/cli.js'), 'brief', '--root', d], { encoding: 'utf8', env });
  assert.equal(b.status, 0, b.stderr);
  assert.match(b.stdout, /pusula/);
});
test('proje içindeki özel çıktı klasörü sonraki taramada kaynak sayılmaz', () => {
  const d = tmp();
  fs.cpSync(path.resolve('tests/fixtures/seo-next'), d, { recursive: true });
  fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ out: 'gc-cikti' }));
  const count = () => {
    const r = spawnSync(process.execPath, [path.resolve('bin/cli.js'), 'scan', '--root', d, '--quiet'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(fs.readFileSync(path.join(d, 'gc-cikti/code-map.json'), 'utf8')).workspace.file_count;
  };
  const first = count();
  assert.equal(count(), first);
});

test('config out proje dışını gösteremez; uyarı ve varsayılan', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ out: '../dis-klasor' }));
  const r = loadConfig(d);
  assert.equal(r.config.out, undefined);
  assert.ok(r.warnings.some((w) => /out/.test(w) && /proje kökü/.test(w)));
  for (const bad of ['/tmp/x', '..', '.']) {
    fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ out: bad }));
    assert.equal(loadConfig(d).config.out, undefined, bad);
  }
  fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ out: 'gc/out' }));
  assert.equal(loadConfig(d).config.out, 'gc/out');
});
test('config out sembolik bağla dışarı kaçamaz', () => {
  const d = tmp(); const dis = tmp();
  fs.symlinkSync(dis, path.join(d, 'kacis'));
  fs.writeFileSync(path.join(d, 'growth-compass.json'), JSON.stringify({ out: 'kacis/x' }));
  assert.equal(loadConfig(d).config.out, undefined);
});
