import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { quickCheck } from '../scripts/lib/quick-check.mjs';
import { detectGates } from '../scripts/lib/gates.mjs';
import { registryCoverage, parseLedger } from '../scripts/lib/registry.mjs';
import { funnelOf } from '../scripts/lib/effort.mjs';
import { scanDir } from './helpers.mjs';

const REG = '# K\n\n### Sitede yazılmaz\n\n| Kimlik | Cümle | Neden | Kanıt | Durum |\n|---|---|---|---|---|\n| `canli-sohbet` | "imzalı webhook ile canlı bildirim gönderin" | kapalı | — | — |\n';
function qc(changedRel, content, extra = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-qc-'));
  fs.mkdirSync(path.join(root, '.agents'), { recursive: true });
  fs.writeFileSync(path.join(root, '.agents/reg.md'), REG);
  fs.mkdirSync(path.dirname(path.join(root, changedRel)), { recursive: true });
  fs.writeFileSync(path.join(root, changedRel), content);
  const codeMap = { workspace: { surfaces: { marketing: { files: [changedRel, ...(extra.marketing || [])] } }, context: { claim_registries: [{ file: '.agents/reg.md' }] }, gates: { items: [] } } };
  for (const [f, t] of Object.entries(extra.files || {})) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); }
  return quickCheck({ root, codeMap, changed: [changedRel] });
}

test('quick-check: kapılı yasak cümle uyarı değil, kapılı notu', () => {
  const n = qc('pages/Home.tsx', 'export default () => (<main>\n{flags.hooks && (\n<p>İmzalı webhook ile canlı bildirim gönderin</p>\n)}\n</main>);');
  assert.ok(!n.some((x) => x.level === 'warn'), JSON.stringify(n));
  assert.ok(n.some((x) => /kapılı/.test(x.text)));
});
test("quick-check: 'İ' ile başlayan kapısız yasak cümle uyarı verir", () => {
  const n = qc('pages/Home.tsx', 'export default () => (<main>\n<p>İmzalı webhook ile canlı bildirim gönderin</p>\n</main>);');
  assert.ok(n.some((x) => x.level === 'warn'), JSON.stringify(n));
});
test('quick-check: yardım ad alanı vitrin sayılır', () => {
  const n = qc('resources/js/locales/tr/help.json', JSON.stringify({ hooks: { body: 'İmzalı webhook ile canlı bildirim gönderin' } }), {});
  assert.ok(n.some((x) => x.level === 'warn'), JSON.stringify(n));
});

test('ölçüm kapısı varken no-conversion-events ikinci kez yazılmaz', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-mg-'));
  fs.cpSync('tests/fixtures/laravel-mini', dir, { recursive: true });
  fs.rmSync(path.join(dir, 'resources/js/pages/app/Welcome.tsx'));
  const w = scanDir(dir);
  const ids = w.quick_signals.map((q) => q.id);
  assert.ok(ids.includes('measurement-gated'));
  assert.ok(!ids.includes('no-conversion-events'), ids.join(','));
  assert.match(w.quick_signals.find((q) => q.id === 'measurement-gated').text, /olay gönderimi de yok/);
});

const cfg = (body) => detectGates(['config/app2.php'], () => `<?php\nreturn [\n${body}\n];`, () => 1).items;
test('env-flag adları: blog_enabled kapı; delivery/interactive kapı değil', () => {
  assert.ok(cfg("    'blog_enabled' => (bool) env('BLOG_ENABLED', false),").some((g) => g.key === 'blog_enabled'));
  assert.equal(cfg("    'delivery' => [\n        'express' => (bool) env('DELIVERY_EXPRESS', false),\n    ],").length, 0);
  assert.equal(cfg("    'interactive' => (bool) env('UI_INTERACTIVE', false),").length, 0);
});
test('allowed_mimes yığın listesi değil', () => assert.equal(cfg("    'allowed_mimes' => 'jpg,png',").length, 0));
test('özel karakterli bekçi dosya adı çökertmez', () => {
  const files = { 'src/Weird[LaunchGuard.ts': "throw new Error('not live')", 'src/a.ts': 'x' };
  assert.doesNotThrow(() => detectGates(Object.keys(files), (f) => files[f], () => 1));
});
test('kısa terim (CLI) satır 0 koşuluyla kapılı sayılmaz', () => {
  const code = '{flag && <Banner/>}\n<div/>\n<div/>\n<p>Our CLI tool ships today</p>';
  const r = registryCoverage({ registries: [{ rows: [{ id: 'kanallar', section: 'forbidden', sentences: ['Komut satırı, CLI aracı'], phrase: true, status: '', closed: false, file: 'r' }] }], storefrontTexts: [{ text: code, where: 'p.tsx' }], storefrontCode: [{ file: 'p.tsx', text: code }], ledgers: [] });
  assert.ok(r.forbidden_terms_on_site.some((x) => x.term === 'cli'), JSON.stringify(r));
});
test('CORE dar: borders.css, build.yml, composite.ts unknown; Order core', () => {
  assert.equal(funnelOf('resources/css/borders.css', []), 'unknown');
  assert.equal(funnelOf('.github/workflows/build.yml', []), 'unknown');
  assert.equal(funnelOf('src/lib/composite.ts', []), 'unknown');
  assert.equal(funnelOf('app/Services/Order/CreateOrder.php', []), 'core-value');
});
test('defter: büyük harfli kimlik ve küçük harfli işaret geçersiz listede', () => {
  const l = parseLedger('DOĞRULANDI: Upper-Id\nverified: kucuk-x\n', 'l.md');
  assert.deepEqual(l.verified_ids, []);
  assert.deepEqual(l.invalid_marks.map((x) => x.id).sort(), ['Upper-Id', 'kucuk-x']);
});
test('RoleType rol sayılır', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-rt-'));
  fs.cpSync('tests/fixtures/laravel-mini', dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'app/Enums/MemberRoleType.php'), "<?php\nenum MemberRoleType: string { case Admin = 'admin'; case Viewer = 'viewer'; }\n");
  assert.ok(scanDir(dir).roles.some((r) => /MemberRoleType/.test(r.file)));
});
test('skill metinleri: kapı türleri ve waits_for biçimi tutarlı', () => {
  const s01 = fs.readFileSync('skills/01-truth-and-limit-audit/SKILL.md', 'utf8');
  assert.match(s01, /env-flag/); assert.match(s01, /stack-list/);
  const oc = fs.readFileSync('skills/00-compass-orchestrator/references/output-contract.md', 'utf8');
  assert.match(oc, /"waits_for": "ödeme-sağlayıcı", "waits_for_all": \[/);
});
