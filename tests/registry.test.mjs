import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './helpers.mjs';

const c = scan('laravel-mini').registry_coverage;

test('cümlesiz yasak satır anahtar ifadeyle ayrıştırılır ve yardım sayfasında bulunur', () => {
  const x = c.on_site_not_approved.find((r) => r.id === 'imzali-webhook');
  assert.ok(x, JSON.stringify(c.on_site_not_approved));
  assert.match(x.where, /Help\.tsx/);
});
test('kapılı koşullu cümle on_site_gated, on_site_not_approved değil', () => {
  assert.ok(c.on_site_gated.some((r) => r.id === 'canli-sohbet'), JSON.stringify(c.on_site_gated));
  assert.ok(!c.on_site_not_approved.some((r) => r.id === 'canli-sohbet'));
});
test('kapısız yasak cümle önemli listede kalır', () => assert.deepEqual(c.on_site_not_approved.map((r) => r.id).sort(), ['imzali-webhook', 'sinirsiz']));
test('approved_not_on_site en iyi eşleşen yeri yazar', () => {
  const x = c.approved_not_on_site.find((r) => r.id === 'client-report');
  assert.ok('best_where' in x);
});
test('kayıt satır sayısı bölümlere göre', () => assert.deepEqual(c.by_section, { allowed: 6, conditional: 1, forbidden: 3 }));
test("büyük 'İ' ile başlayan sözcük kırılmaz", async () => {
  const { registryCoverage } = await import('../scripts/lib/registry.mjs');
  const r = registryCoverage({ registries: [{ rows: [{ id: 'x', section: 'forbidden', sentences: ['İmzalı webhook gönderimi'], status: '', closed: false, file: 'r:1' }] }], storefrontTexts: [{ text: 'imzalı webhook gönderimi yapılır', where: 'a' }], storefrontCode: [], ledgers: [] });
  assert.equal(r.on_site_not_approved.length, 1);
});
test('paket yasak satırın terimi vitrinde kapısız geçiyorsa forbidden_terms_on_site', () => {
  const x = c.forbidden_terms_on_site.find((r) => r.id === 'toplu-kanallar');
  assert.ok(x, JSON.stringify(c.forbidden_terms_on_site));
  assert.equal(x.term, 'slack'); assert.match(x.where, /Help\.tsx/);
});

test("ğ'li defter kimliği kesilmez", () => assert.ok(c.verified_not_in_registry.some((x) => x.id === 'yedeğe-alma'), JSON.stringify(c.verified_not_in_registry)));
test('madde imli işaret geçersiz sayılır ve listelenir', async () => {
  const { parseLedger } = await import('../scripts/lib/registry.mjs');
  const l = parseLedger('- DOĞRULANDI: veri-bolgesi\nDOĞRULANDI: a-b\n', 'd.md');
  assert.deepEqual(l.verified_ids, ['a-b']);
  assert.deepEqual(l.invalid_marks.map((x) => x.id), ['veri-bolgesi']);
});
test('kayıt doğrulandı diyor ama defterde geçerli işaret yok', () => {
  const x = c.registry_claims_evidence_missing.find((r) => r.id === 'veri-bolgesi');
  assert.ok(x); assert.ok(x.invalid_mark, 'geçersiz biçimli işaret belirtilir');
});
test('koşul cümlesi ("defterde DOĞRULANDI olmadan geçemez") kanıt iddiası sayılmaz', async () => {
  const { registryCoverage } = await import('../scripts/lib/registry.mjs');
  const row = (id, evidence) => ({ id, section: 'allowed', sentences: [], status: 'Açık', evidence, closed: false, file: 'r' });
  const r = registryCoverage({ registries: [{ rows: [row('a', 'Süre yazılmaz (defterde DOĞRULANDI kimliği olmadan geçemez)'), row('b', 'defter: DOĞRULANDI')] }], storefrontTexts: [], storefrontCode: [], ledgers: [{ file: 'l', verified_ids: [], invalid_marks: [] }] });
  assert.deepEqual(r.registry_claims_evidence_missing.map((x) => x.id), ['b']);
});
