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
import { stem, nounCandidates, termDrift, readGlossary } from '../scripts/lib/terms.mjs';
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
