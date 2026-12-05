import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateTelemetry, readTelemetry } from '../scripts/lib/telemetry.mjs';

const tpl = () => JSON.parse(fs.readFileSync('templates/live-telemetry.json', 'utf8'));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gc-tel-'));
const cli = (dir, ...a) => spawnSync(process.execPath, ['bin/cli.js', ...a, '--root', dir, '--out', dir], { encoding: 'utf8' });

test('geçerli şablon ok', () => {
  const r = validateTelemetry(tpl());
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
});

test('email anahtarı reddedilir', () => {
  const t = tpl(); t.sources[0].email = 'a@b.c';
  const r = validateTelemetry(t);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('kişisel veri anahtarı: email')));
});

test('iç içe user_id metriği reddedilir', () => {
  const t = tpl(); const k = Object.keys(t.cells)[0];
  t.cells[k].push({ metric: 'user_id', value: 1, unit: 'adet', source: t.sources[0].name, window: t.window });
  assert.ok(validateTelemetry(t).errors.some((e) => e.includes('kişisel veri anahtarı: user_id')));
});

test('kaynakta olmayan source hata', () => {
  const t = tpl(); const k = Object.keys(t.cells)[0];
  t.cells[k][0].source = 'yok-boyle-kaynak';
  assert.ok(validateTelemetry(t).errors.some((e) => e.includes('yok-boyle-kaynak')));
});

test('NaN value hata', () => {
  const t = tpl(); const k = Object.keys(t.cells)[0];
  t.cells[k][0].value = 'çok';
  assert.equal(validateTelemetry(t).ok, false);
});

test('readTelemetry sembolik bağı okumaz', () => {
  const d = tmp(); const real = path.join(d, 'real.json');
  fs.writeFileSync(real, JSON.stringify(tpl()));
  fs.symlinkSync(real, path.join(d, 'live-telemetry.json'));
  const r = readTelemetry(d);
  assert.equal(r.data, null);
  assert.ok(r.errors[0].includes('sembolik'));
});

test('readTelemetry dosya yoksa boş, hatasız', () => {
  const r = readTelemetry(tmp());
  assert.equal(r.file, null); assert.deepEqual(r.errors, []);
});

test('cli telemetry check exit 1 / 0', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'live-telemetry.json'), JSON.stringify(tpl()));
  assert.equal(cli(d, 'telemetry', 'check').status, 0);
  const t = tpl(); t.sources[0].email = 'x';
  fs.writeFileSync(path.join(d, 'live-telemetry.json'), JSON.stringify(t));
  const r = cli(d, 'telemetry', 'check');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /kişisel veri/);
});

test('her servis bağlayıcısı 6 başlığı içerir', () => {
  const H = ['Tanıma', 'Canlılık sorgusu', 'Salt okunur sorgular', 'Pusula hücresi', 'Yazılan alanlar', 'Yasak'];
  const files = fs.readdirSync('connectors').filter((f) => f.endsWith('.md') && f !== 'mcp-telemetry.md');
  assert.deepEqual(files.sort(), ['ads.md', 'payments.md', 'product-analytics.md', 'search-console.md']);
  for (const f of files) { const t = fs.readFileSync(path.join('connectors', f), 'utf8'); for (const h of H) assert.match(t, new RegExp(`^## ${h}`, 'm'), `${f}: ${h}`); }
});
