import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './helpers.mjs';
import { dependencyKind } from '../scripts/lib/gates.mjs';

const w = scan('laravel-mini');
const g = w.gates.items;
const find = (key) => g.find((x) => x.key === key || x.key.endsWith(`.${key}`));

test('adı LaunchGuard olmayan üretim bekçisi bulunur', () => {
  const x = g.find((i) => i.kind === 'launch-guard' && i.key === 'LiveConfigCheck');
  assert.ok(x, JSON.stringify(g.filter((i) => i.kind === 'launch-guard').map((i) => i.key)));
});
test('env-bool *_enabled=false kapı sayılır', () => {
  const x = find('trial.enabled');
  assert.ok(x); assert.equal(x.kind, 'env-flag'); assert.equal(x.value, 'false');
});
test('enabled_stacks listesi stack-list', () => {
  const x = find('enabled_stacks');
  assert.ok(x); assert.equal(x.kind, 'stack-list'); assert.equal(x.value, 'php,python');
});
test("require_* true ve 'live' kapı değil", () => {
  assert.equal(find('require_verified_nodes'), undefined);
  assert.ok(!g.some((i) => i.kind === 'status' && i.value === 'live'));
});
test("yorum 'canlı kabul' + ödeme → waits_for_all iki tür", () => {
  const x = find('enabled_stacks');
  assert.ok(x.waits_for_all.includes('canlı-kabul') && x.waits_for_all.includes('ödeme-sağlayıcı'), x.waits_for_all.join(','));
});
test('kanıtsız → belirsiz; açık yorum → sahip-kararı', () => {
  assert.equal(find('beta_tools').waits_for, 'belirsiz');
  assert.equal(dependencyKind('cdn driver; sağlayıcı seçilmedi'), 'sahip-kararı');
  assert.equal(dependencyKind('flag x'), 'belirsiz');
});
test('her kapı waits_for_all taşır', () => assert.ok(g.every((i) => Array.isArray(i.waits_for_all) && i.waits_for_all[0] === i.waits_for)));
test("ürün öneki 'hosting' altyapı sayılmaz", () => {
  assert.equal(dependencyKind('HOSTING_TRIAL_ENABLED'), 'belirsiz');
  assert.equal(dependencyKind('backup host'), 'altyapı');
});
