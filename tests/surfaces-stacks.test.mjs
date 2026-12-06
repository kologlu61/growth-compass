import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanFull } from './helpers.mjs';

const mk = (files) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-surf-'));
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  return d;
};
const P = 'export default function Page() { return <main>x</main> }\n';

test('Next.js app router: kök sayfa, yasal ve docs sayfaları vitrin; grup paneli panel; Türkçe giriş auth', () => {
  const d = mk({
    'package.json': JSON.stringify({ dependencies: { next: '15', react: '19' } }),
    'src/app/page.tsx': P, 'src/app/privacy/page.tsx': P, 'src/app/terms/page.tsx': P, 'src/app/docs/quickstart/page.tsx': P, 'src/app/demo/page.tsx': P,
    'src/app/(app)/dashboard/page.tsx': P, 'src/app/giris/page.tsx': P,
  });
  const s = scanFull(d).map.workspace.surfaces;
  for (const f of ['src/app/page.tsx', 'src/app/privacy/page.tsx', 'src/app/terms/page.tsx', 'src/app/docs/quickstart/page.tsx', 'src/app/demo/page.tsx']) assert.ok(s.marketing.files.includes(f), f);
  assert.ok(s.panel.files.includes('src/app/(app)/dashboard/page.tsx'));
  assert.ok(s.auth.files.includes('src/app/giris/page.tsx'));
});

test('pages router kök index vitrin', () => {
  const d = mk({ 'package.json': JSON.stringify({ dependencies: { next: '14' } }), 'pages/index.tsx': P, 'pages/dashboard/index.tsx': P });
  const s = scanFull(d).map.workspace.surfaces;
  assert.ok(s.marketing.files.includes('pages/index.tsx'));
  assert.ok(s.panel.files.includes('pages/dashboard/index.tsx'));
});

test('Django şablonları yüzey sayılır: ana sayfa/fiyat vitrin, panel ve giriş ayrı; e-posta ve parça şablonları değil', () => {
  const d = mk({
    'requirements.txt': 'django\n',
    'salons/templates/index.html': '<h1>x</h1>', 'salons/templates/pricing.html': '<h1>x</h1>',
    'salons/templates/panel/calendar.html': '<h1>x</h1>', 'templates/registration/login.html': '<form></form>',
    'templates/emails/reminder.html': '<p>x</p>', 'templates/partials/nav.html': '<nav></nav>',
  });
  const s = scanFull(d).map.workspace.surfaces;
  assert.ok(s.marketing.files.includes('salons/templates/index.html'));
  assert.ok(s.marketing.files.includes('salons/templates/pricing.html'));
  assert.ok(s.panel.files.includes('salons/templates/panel/calendar.html'));
  assert.ok(s.auth.files.includes('templates/registration/login.html'));
  const all = Object.values(s).flatMap((x) => x.files || []);
  assert.ok(!all.includes('templates/emails/reminder.html') && !all.includes('templates/partials/nav.html'));
});

test('vitrin sayfasına gömülü mutlak iddialar iddia adayı olur; vitrin yoksa kapsam notu', () => {
  const d = mk({
    'package.json': JSON.stringify({ dependencies: { next: '15' } }),
    'src/app/page.tsx': 'export default function P(){return <main><h1>%100 doğru özet, saniyeler içinde</h1><p>Verileriniz asla saklanmaz, hiçbir zaman.</p><p>Yapay zekâ hata yapmaz ve her zaman doğru.</p></main>}\n',
  });
  const mc = scanFull(d).map.workspace.marketing_copy;
  const texts = mc.claim_candidates.filter((c) => c.source === 'hardcoded' && c.tags.includes('absolute')).map((c) => c.text);
  assert.ok(texts.some((t) => /%100/.test(t)), JSON.stringify(texts));
  assert.ok(texts.some((t) => /asla saklanmaz/.test(t)), JSON.stringify(texts));
  assert.ok(texts.some((t) => /hata yapmaz/.test(t)), JSON.stringify(texts));
  const e = mk({ 'package.json': JSON.stringify({ dependencies: { next: '15' } }), 'src/app/(app)/dashboard/page.tsx': 'export default function P(){return <main>x</main>}\n' });
  const mc2 = scanFull(e).map.workspace.marketing_copy;
  assert.ok(mc2.coverage.skipped.some((s) => s.part === 'claims:storefront'));
});

test('Inertia Pages/ (büyük harf) sayfa sayılır; hiç yüzey yoksa uyarı', () => {
  const d = mk({
    'composer.json': JSON.stringify({ require: { 'laravel/framework': '^11', 'inertiajs/inertia-laravel': '^1' } }),
    'resources/js/Pages/Welcome.jsx': 'export default function W(){return <h1>Portföy</h1>}\n',
    'resources/js/Pages/Portfoy/Show.jsx': 'export default function S(){return <h1>x</h1>}\n',
    'resources/js/Pages/Dashboard/Listings.jsx': 'export default function L(){return <h1>x</h1>}\n',
  });
  const s = scanFull(d).map.workspace.surfaces;
  assert.ok(s.marketing.files.includes('resources/js/Pages/Welcome.jsx'), JSON.stringify(s));
  assert.ok(s.panel.files.includes('resources/js/Pages/Dashboard/Listings.jsx'));
  const e = mk({ 'composer.json': JSON.stringify({ require: { 'laravel/framework': '^11' } }), 'routes/web.php': "<?php Route::get('/', fn() => 'x');\n" });
  const sig = scanFull(e).map.workspace.quick_signals.map((q) => q.id);
  assert.ok(sig.includes('no-surfaces'), JSON.stringify(sig));
});

test('roller: tek satırlık Prisma enum ve Laravel migration enum sütunu', async () => {
  const { extractRoles } = await import('../scripts/lib/modes.mjs');
  const map = {
    'prisma/schema.prisma': 'model User { id Int @id\n role Role }\nenum Role { OWNER HR_ADMIN HR_VIEWER MANAGER }\n',
    'database/migrations/2025_01_01_000001_create_users_table.php': "<?php\nSchema::create('users', function (Blueprint $t) {\n  $t->enum('role', ['admin', 'advisor'])->default('advisor');\n});\n",
  };
  const r = extractRoles(Object.keys(map), (f) => map[f]);
  assert.ok(r.some((x) => x.values.join() === 'OWNER,HR_ADMIN,HR_VIEWER,MANAGER'), JSON.stringify(r));
  assert.ok(r.some((x) => x.values.join() === 'admin,advisor'), JSON.stringify(r));
});
