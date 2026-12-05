import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { readLedger, addCard, observe } from '../scripts/lib/ledger.mjs';

const tel = (value, from = '2026-01-01', to = '2026-01-14') => ({ generated_at: `${to}T00:00:00Z`, window: { from, to }, sources: [{ name: 'pa', tool: 't', ok: true }], cells: { 'activation × panel': [{ metric: 'signed_up', value, unit: 'olay', source: 'pa', window: { from, to } }] } });
const base = (t = tel(100)) => addCard([], { task: 'T-003', hypothesis: 'h', metric: 'signed_up', windowDays: 14, now: new Date('2026-01-15T00:00:00Z'), telemetry: t });
const later = new Date('2026-02-01T00:00:00Z');
const fresh = (v) => tel(v, '2026-01-15', '2026-01-28');
const none = () => 0;

test('baseline telemetry\'den alınır', () => {
  const c = base();
  assert.equal(c.id, 'L-001'); assert.equal(c.status, 'AÇIK'); assert.equal(c.observe_after, '2026-01-29');
  assert.deepEqual(c.baseline, { value: 100, source: 'pa', window: { from: '2026-01-01', to: '2026-01-14' } });
});
test('telemetry yoksa baseline null', () => assert.equal(base(null).baseline, null));
test('pencere dolmadan observe değiştirmez', () => {
  assert.deepEqual(observe([base()], { now: new Date('2026-01-20T00:00:00Z'), telemetry: tel(200), threshold: 0.05, confounders: none }), []);
});
test('+10% → GÖZLENDİ-ARTIŞ, orta', () => {
  const [c] = observe([base()], { now: later, telemetry: fresh(110), threshold: 0.05, confounders: () => 2 });
  const o = c.observations.at(-1);
  assert.equal(o.result, 'GÖZLENDİ-ARTIŞ'); assert.equal(o.confidence, 'orta'); assert.equal(c.status, 'GÖZLENDİ');
  assert.equal(o.note, 'Gözlemdir, nedensellik değildir.');
});
test('-10% → GÖZLENDİ-DÜŞÜŞ', () => assert.equal(observe([base()], { now: later, telemetry: fresh(90), threshold: 0.05, confounders: none })[0].observations[0].result, 'GÖZLENDİ-DÜŞÜŞ'));
test('+3% → DEĞİŞİM YOK', () => assert.equal(observe([base()], { now: later, telemetry: fresh(103), threshold: 0.05, confounders: none })[0].observations[0].result, 'DEĞİŞİM YOK'));
test('baseline yok → VERİ YETERSİZ, çökmez', () => {
  const [c] = observe([base(null)], { now: later, telemetry: tel(100), threshold: 0.05, confounders: none });
  assert.equal(c.observations[0].result, 'VERİ YETERSİZ');
});
test('confounders 8 → düşük', () => assert.equal(observe([base()], { now: later, telemetry: fresh(150), threshold: 0.05, confounders: () => 8 })[0].observations[0].confidence, 'düşük'));
test('küçük örneklem (<30) → düşük', () => assert.equal(observe([base(tel(10))], { now: later, telemetry: fresh(20), threshold: 0.05, confounders: none })[0].observations[0].confidence, 'düşük'));
test('kimlik sırası L-001, L-002', () => {
  const a = base(); const b = addCard([a], { task: 'T-4', hypothesis: 'h', metric: 'x', windowDays: 7, now: later, telemetry: null });
  assert.equal(b.id, 'L-002');
});

const tmpRepo = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-led-'));
  const g = (...a) => execFileSync('git', ['-C', d, ...a], { stdio: 'ignore' });
  g('init', '-q'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'init');
  fs.mkdirSync(path.join(d, '.growth-context'));
  return d;
};
const cli = (d, ...a) => spawnSync(process.execPath, ['bin/cli.js', 'ledger', ...a, '--root', d], { encoding: 'utf8' });

test('bozuk impact-ledger.json → errors, cli exit 1, dosya değişmez', () => {
  const d = tmpRepo(); const f = path.join(d, '.growth-context', 'impact-ledger.json');
  fs.writeFileSync(f, '{bozuk');
  assert.ok(readLedger(path.join(d, '.growth-context')).errors.length);
  const r = cli(d, 'add', '--task', 'T-1', '--hypothesis', 'h', '--metric', 'm', '--window', '14d');
  assert.equal(r.status, 1);
  assert.equal(fs.readFileSync(f, 'utf8'), '{bozuk');
});
test('sembolik bağ ledger okunmaz', () => {
  const d = tmpRepo(); const real = path.join(d, 'x.json'); fs.writeFileSync(real, '{"cards":[]}');
  fs.symlinkSync(real, path.join(d, '.growth-context', 'impact-ledger.json'));
  assert.match(readLedger(path.join(d, '.growth-context')).errors[0], /sembolik/);
});
test('cli ledger add + list uçtan uca', () => {
  const d = tmpRepo();
  const a = cli(d, 'add', '--task', 'T-003', '--hypothesis', 'Boş durum ekranı kayıt→ilk değeri artırır', '--metric', 'signed_up', '--window', '14d');
  assert.equal(a.status, 0, a.stderr + a.stdout);
  const j = JSON.parse(fs.readFileSync(path.join(d, '.growth-context', 'impact-ledger.json'), 'utf8'));
  assert.equal(j.cards[0].id, 'L-001'); assert.equal(j.cards[0].baseline, null);
  const l = cli(d, 'list');
  assert.match(l.stdout, /L-001/); assert.match(l.stdout, /baseline yok/);
  const o = cli(d, 'observe');
  assert.equal(o.status, 0);
});
test('cli --window bozuksa exit 1', () => assert.equal(cli(tmpRepo(), 'add', '--task', 'T', '--hypothesis', 'h', '--metric', 'm', '--window', 'iki hafta').status, 1));

test('bayat telemetri (pencere kart açılışından önce) → VERİ YETERSİZ', () => {
  const [c] = observe([base()], { now: later, telemetry: tel(100), threshold: 0.05, confounders: none });
  assert.equal(c.observations[0].result, 'VERİ YETERSİZ');
  assert.equal(c.status, 'AÇIK');
});
test('farklı uzunlukta pencere → VERİ YETERSİZ', () => {
  const [c] = observe([base()], { now: later, telemetry: tel(200, '2026-01-16', '2026-01-31'), threshold: 0.05, confounders: none });
  assert.equal(c.observations[0].result, 'VERİ YETERSİZ');
});
test('bozuk kart → errors, çökme yok', () => {
  const d = tmpRepo(); fs.writeFileSync(path.join(d, '.growth-context', 'impact-ledger.json'), '{"cards":[null,{"id":"L-001"}]}');
  assert.ok(readLedger(path.join(d, '.growth-context')).errors.length >= 2);
  const r = cli(d, 'list'); assert.equal(r.status, 1); assert.doesNotMatch(r.stderr, /TypeError/);
});
