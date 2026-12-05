import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLangPhp } from '../scripts/lib/terms.mjs';

test('parseLangPhp iç içe tek satır', () => {
  assert.deepEqual(parseLangPhp("<?php return ['a' => 'Bir', 'g' => ['b' => \"İki\"], 'x' => fn() => 1];"), { a: 'Bir', 'g.b': 'İki' });
  assert.deepEqual(parseLangPhp('bozuk <?php [[['), {});
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectTexts } from '../scripts/lib/panel.mjs';
import { scanDir } from './helpers.mjs';
import { stem, nounCandidates, termDrift, readGlossary, normLang, textLang } from '../scripts/lib/terms.mjs';
const tr = (...a) => a.map((text) => ({ text, lang: 'tr' }));
const en = (...a) => a.map((text) => ({ text, lang: 'en' }));

test('kök birleştirme', () => assert.deepEqual(nounCandidates(tr('Projeler hazır', 'Projelerinizi yönetin', 'proje'))[0], { term: 'proje', lang: 'tr', count: 3 }));
test('ayrılma eki', () => { assert.equal(stem('yedekten', 'tr'), 'yedek'); assert.equal(stem('yedekleriniz', 'tr'), 'yedek'); assert.equal(stem('projeler', 'tr'), 'proje'); });
test('ingilizceye türkçe ek uygulanmaz', () => { assert.equal(stem('upgrade', 'en'), 'upgrade'); assert.equal(stem('projects', 'en'), 'project'); assert.equal(stem('libraries', 'en'), 'library'); });
test('vitrin terimi panelde yok', () => {
  const r = termDrift({ storefrontTexts: tr('Otomatik yedek her gün', 'Yedek geri yükleme', 'proje yedek'), panelTexts: tr('Snapshot listesi', 'snapshot al', 'snapshot sil'), glossary: [] });
  assert.ok(r.missing_in_panel.includes('yedek')); assert.ok(r.panel_only.includes('snapshot')); assert.equal(r.event, 'first_value_reached');
});
test('sözlük eşi geçmiş sayılır', () => {
  const r = termDrift({ storefrontTexts: tr('Otomatik yedek her gün', 'Yedek geri yükleme', 'proje yedek'), panelTexts: tr('Snapshot listesi', 'snapshot al', 'snapshot sil'), glossary: [['yedek', 'snapshot']] });
  assert.ok(!r.missing_in_panel.includes('yedek'));
});
test('diller karışmaz', () => {
  const r = termDrift({ storefrontTexts: en('Unlimited backups', 'backups daily'), panelTexts: tr('Yedekler'), glossary: [] });
  assert.deepEqual(r.missing_in_panel, []);
});
test('vitrin metni yoksa terim denetimi atlanır', () => assert.equal(termDrift({ storefrontTexts: [], panelTexts: tr('x'), glossary: [] }).skipped, 'vitrin metni yok'));
test('bozuk sözlük yok sayılır', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-gl-'));
  fs.writeFileSync(path.join(d, 'glossary.yaml'), '::: [[[');
  assert.deepEqual(readGlossary(d), []);
  fs.writeFileSync(path.join(d, 'glossary.yaml'), '- storefront: yedek / panel: snapshot\n');
  assert.deepEqual(readGlossary(d), [['yedek', 'snapshot']]);
  assert.deepEqual(readGlossary(path.join(d, 'yok')), []);
});

test('normLang', () => { for (const c of ['tr_TR', 'tr-TR', 'TR']) assert.equal(normLang(c), 'tr'); });
test('bölge kodlu vitrin ortak dil sayılır', () => {
  const r = termDrift({ storefrontTexts: [{ text: 'Otomatik yedek her gün', lang: 'tr_TR' }, { text: 'Yedek geri yükleme', lang: 'tr_TR' }], panelTexts: [{ text: 'Snapshot listesi', lang: 'tr' }], glossary: [] });
  assert.equal(r.skipped, undefined);
});
test('textLang tahmini', () => {
  const t = [['Projeler hazır', 'tr'], ['Projeleriniz hazir', 'tr'], ['Görüntüle', 'tr'], ['Für Teams und Projekte', null], ['Unlimited backups', 'en'], ['Regular backups for sellers', 'en'], ['Popular plans', 'en']];
  for (const [x, l] of t) assert.equal(textLang(x), l, x);
});
test('dili bilinmeyen metin sayılmaz', () => assert.deepEqual(nounCandidates([{ text: 'Für Teams und Projekte' }]), []));

const proj = (files) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-i18n-'));
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  return d;
};
test('bölge ikizleri tek dil', () => {
  const a = scanDir(proj({ 'lang/tr/a.php': "<?php return ['x' => 'Merhaba'];", 'lang/tr_TR/a.php': "<?php return ['x' => 'Merhaba'];" })).i18n;
  assert.deepEqual(a.languages, ['tr']); assert.equal(a.locales.length, 2);
  const b = scanDir(proj({ 'lang/en_US/a.php': "<?php return ['x' => 'Hi'];", 'lang/en_GB/a.php': "<?php return ['x' => 'Hi'];" })).i18n;
  assert.equal(b.languages.length, 2);
});
test('lang ayrıştırma hatası kapsamda', () => {
  const w = scanDir(proj({ 'lang/tr/x.php': '<?php return array_merge($a, $b);', 'messages/en.json': '{ bozuk', 'lang/tr/empty.php': '<?php return [];', 'lang/tr/ok.php': "<?php return ['a' => 'Bir'];" }));
  assert.ok(w.i18n.unparsed.includes('lang/tr/x.php') && w.i18n.unparsed.includes('messages/en.json'));
  assert.ok(!w.i18n.unparsed.includes('lang/tr/empty.php'));
  assert.ok(w.panel_surfaces.coverage.skipped.some((s) => s.part === 'terms' && /okunamadı/.test(s.reason)));
});

test('textLang spec sırası', () => {
  for (const x of ['Ucretsiz deneyin', 'Hemen basla', 'Ekle', 'Ayarlar die değiştir']) assert.equal(textLang(x), 'tr', x);
  assert.equal(textLang('Los Angeles office'), 'en');
  assert.equal(textLang('Galleries'), 'en');
  assert.equal(textLang('Yeni proje yedek'), 'en');
  assert.equal(textLang('Projeleriniz'), 'tr');
  assert.equal(textLang('Привет мир'), null);
  assert.equal(textLang('Façade école'), null);
});
test('collectTexts bölge kodlu anahtar tr sayılır', () => {
  const t = collectTexts({ i18nRaw: { tr_TR: { home: { file: 'x', keys: { a: 'Otomatik yedek', b: 'Yedek geri' } } } }, marketingFiles: [], panelFiles: [], rd: () => null, stack: {} });
  assert.ok(t.storefront.length);
  assert.deepEqual(nounCandidates(t.storefront)[0].lang, 'tr');
});
