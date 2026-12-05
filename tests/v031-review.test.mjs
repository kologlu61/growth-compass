import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registryCoverage, parseLedger } from '../scripts/lib/registry.mjs';
import { detectGates, dependencyKind } from '../scripts/lib/gates.mjs';
import { funnelOf } from '../scripts/lib/effort.mjs';
import { scan } from './helpers.mjs';

const forbidden = (sentence) => ({ rows: [{ id: 'yasak', section: 'forbidden', sentences: [sentence], status: '', closed: false, file: 'r:1' }] });

test('alakasız && kapı sayılmaz: gerçek aşırı vaat önemli listede kalır', () => {
  const code = 'export default function H({ user }) {\n  return (<main>\n    {user && <Nav/>}\n    <div />\n    <h1>Sınırsız proje açın, hiçbir sınır yok</h1>\n  </main>);\n}';
  const r = registryCoverage({ registries: [forbidden('Sınırsız proje açın, hiçbir sınır yok')], storefrontTexts: [{ text: code, where: 'pages/H.tsx' }], storefrontCode: [{ file: 'pages/H.tsx', text: code }], ledgers: [] });
  assert.equal(r.on_site_not_approved.length, 1); assert.equal(r.on_site_gated.length, 0);
});
test('üçlü işlemli (loading ? …) alakasız satır kapı sayılmaz', () => {
  const code = '<main>\n{loading ? (<Spinner/>) : null}\n<p>Sınırsız proje açın, hiçbir sınır yok</p>\n</main>';
  const r = registryCoverage({ registries: [forbidden('Sınırsız proje açın, hiçbir sınır yok')], storefrontTexts: [{ text: code, where: 'p.tsx' }], storefrontCode: [{ file: 'p.tsx', text: code }], ledgers: [] });
  assert.equal(r.on_site_gated.length, 0);
});
test('regex özel karakterli i18n anahtarı taramayı çökertmez; yaprak eşleşmesi tam anahtarı tercih eder', () => {
  const code = "const a = t('other.title');\n{x && <p>{t('other.title')}</p>}";
  assert.doesNotThrow(() => registryCoverage({ registries: [forbidden('Sınırsız proje açın, hiçbir sınır yok')], storefrontTexts: [{ text: 'Sınırsız proje açın, hiçbir sınır yok', where: 'm.json#faq.1) Trafik' }], storefrontCode: [{ file: 'p.tsx', text: code }], ledgers: [] }));
  const r = registryCoverage({ registries: [forbidden('Sınırsız proje açın, hiçbir sınır yok')], storefrontTexts: [{ text: 'Sınırsız proje açın, hiçbir sınır yok', where: 'm.json#home.title' }], storefrontCode: [{ file: 'p.tsx', text: code }], ledgers: [] });
  assert.equal(r.on_site_not_approved.length, 1, 'başka anahtarın (other.title) koşulu bu cümleyi kapılamaz');
});
test('Promise reject ve konsol komutu üretim bekçisi değil', () => {
  const files = { 'src/lib/api.ts': "if (process.env.NODE_ENV === 'production') {}\nexport const f = () => new Promise((resolve, reject) => reject(new Error('x')));\nthrow new Error('boom');", 'app/Console/Commands/ResetDemo.php': "<?php if (app()->environment('production')) { throw new RuntimeException('must not run in production'); }" };
  const g = detectGates(Object.keys(files), (f) => files[f], () => 1);
  assert.equal(g.items.filter((x) => x.kind === 'launch-guard').length, 0, JSON.stringify(g.items));
});
test('UNVERIFIED / NOT VERIFIED doğrulanmış sayılmaz', () => {
  const l = parseLedger('| `kimlik-a` | UNVERIFIED |\n| `kimlik-b` | NOT VERIFIED |\n| `kimlik-c` | VERIFIED |\n', 'l.md');
  assert.deepEqual(l.verified_ids, ['kimlik-c']);
});
test('robots.txt ve llms.txt edinme', () => {
  assert.equal(funnelOf('public/robots.txt', []), 'acquisition');
  assert.equal(funnelOf('public/llms.txt', []), 'acquisition');
});
test('GrowthMetrics ve AttributionParams huni izi; analytics_debug ölçüm kapısı değil', () => {
  const w = scan('laravel-mini');
  const f = w.state_traces.funnel_or_metrics.join(' ');
  assert.match(f, /GrowthMetrics/); assert.match(f, /AttributionParams/);
  assert.ok(!w.state_traces.measurement_gates.some((g) => /debug/.test(g.key)));
});
test('SMS_API_KEY dış sağlayıcı', () => assert.equal(dependencyKind('SMS_API_KEY'), 'dış-sağlayıcı'));
