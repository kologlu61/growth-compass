import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './helpers.mjs';

const pm = scan('panel-mini');
const route = (w, p) => w.routes.web.find((r) => r.path === p);

test('rota adı, auth ve sayfa', () => {
  const r = route(pm, '/app/projects');
  assert.equal(r.name, 'projects.index'); assert.equal(r.auth, true); assert.equal(r.page, 'resources/js/pages/app/Projects.tsx');
  assert.equal(route(pm, '/').auth, null); assert.equal(route(pm, '/').name, undefined);
  const ws = route(pm, '/workspace'); assert.equal(ws.auth, true); assert.equal(ws.name, 'workspace');
});
test('lang PHP dosyaları i18n e girer', () => assert.equal(pm.i18n.namespaces.tr.projects.key_count, 3));

test('Route::view, controller ve Livewire sayfası', async () => {
  const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
  const { scanDir } = await import('./helpers.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-lv-'));
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  w('composer.json', '{ "require": { "laravel/framework": "^11.0" } }');
  w('routes/web.php', "<?php\nRoute::view('/help', 'pages.help');\nRoute::get('/home', [HomeController::class, 'index']);\nRoute::get('/counter', ProjectCounter::class)->middleware('auth:sanctum');\n");
  w('app/Http/Controllers/HomeController.php', "<?php class HomeController { public function index() { return view('dashboard.home'); } public function other() { return view('x'); } }");
  w('resources/views/pages/help.blade.php', '<p>help</p>'); w('resources/views/dashboard/home.blade.php', '<p>home</p>'); w('resources/views/livewire/project-counter.blade.php', '<p>c</p>');
  const r = scanDir(dir).routes.web; const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/help').page, 'resources/views/pages/help.blade.php');
  assert.equal(at('/home').page, 'resources/views/dashboard/home.blade.php');
  assert.equal(at('/counter').page, 'resources/views/livewire/project-counter.blade.php');
  assert.equal(at('/counter').auth, true);
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanDir } from './helpers.mjs';
import { TEMPLATE_EVENTS } from '../scripts/lib/tracking.mjs';

const ps = pm.panel_surfaces;
const sig = (w, id) => w.quick_signals.find((q) => q.id === id);
const copy = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `gc-${name}-`)); fs.cpSync(path.join('tests/fixtures', name), d, { recursive: true }); return d; };

test('panel_surfaces yazılır', () => {
  assert.ok(ps.counts.pages >= 7, JSON.stringify(ps.pages));
  assert.equal(ps.first_screen.shows.paywall, true); assert.equal(ps.first_screen.free_path, 'hayır');
  assert.equal(ps.limit_moments.length, 2);
});
test('panel sinyalleri', () => {
  assert.equal(sig(pm, 'paywall-before-value')?.severity, 3);
  assert.equal(sig(pm, 'limit-no-upgrade-path')?.severity, 3);
  assert.equal(sig(pm, 'panel-empty-no-action')?.severity, 2);
  assert.equal(sig(pm, 'term-drift')?.severity, 1);
  assert.equal(sig(pm, 'panel-no-help'), undefined); assert.equal(sig(pm, 'panel-coverage-gap'), undefined);
});
test('terim kayması', () => assert.ok(ps.terms.missing_in_panel.includes('yedek'), JSON.stringify(ps.terms)));
test('bilinmiyor iken önem 1', () => {
  const d = copy('panel-mini'); fs.rmSync(path.join(d, 'config/plans.php'));
  const s = sig(scanDir(d), 'paywall-before-value'); assert.equal(s.severity, 1); assert.match(s.text, /doğrula/);
});
test('çözülemeyen ilk ekranda ödeme duvarı sinyali yok', () => assert.equal(sig(scan('nextjs-saas'), 'paywall-before-value'), undefined));
test('--landing yalnız-landing terimi', () => {
  const d = copy('panel-mini');
  const w = scanDir(d, ['--landing', path.resolve('tests/fixtures/nextjs-saas')]);
  assert.ok(w.panel_surfaces.terms.storefront_top.some((t) => t.term === 'unlimited'));
});
test('landing panel taramaz', () => {
  const d = copy('panel-mini');
  scanDir(d, ['--landing', path.resolve('tests/fixtures/nextjs-saas')]);
  const cm = JSON.parse(fs.readFileSync(path.join(d, '.growth-context/code-map.json'), 'utf8'));
  assert.equal(cm.landing.panel_surfaces, undefined); assert.ok(cm.workspace.panel_surfaces.pages.length > 0);
});
test('api-only panel yok, panel sinyali yok', () => {
  const w = scan('api-only');
  assert.deepEqual(w.panel_surfaces.coverage.skipped[0], { part: 'all', reason: 'panel yok (API-only)' });
  assert.ok(!w.quick_signals.some((q) => /^(panel|paywall|limit-no|term-drift)/.test(q.id)));
});
test('twig kapsam açığı sinyali', () => assert.equal(sig(scan('panel-mini-twig'), 'panel-coverage-gap')?.severity, 1));
test('her yüzey olayı ölçüm planında var', () => {
  const names = new Set(TEMPLATE_EVENTS.map((e) => e.event));
  const evs = JSON.stringify(ps).match(/"event":"[^"]+"/g).map((x) => x.slice(9, -1));
  for (const e of evs) assert.ok(names.has(e), e);
});
test('özet bölümü', () => {
  const d = copy('panel-mini'); scanDir(d);
  assert.match(fs.readFileSync(path.join(d, '.growth-context/code-map.summary.md'), 'utf8'), /## Panel yüzeyleri/);
});

test('laravel auth üç değerli: guest false, kanıtsız null, can/password.confirm true', async () => {
  const { scanDir } = await import('./helpers.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-lvauth-'));
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  w('composer.json', '{ "require": { "laravel/framework": "^11.0" } }');
  w('routes/web.php', "<?php\nRoute::middleware('guest')->group(function () {\n    Route::get('/login', fn () => view('login'));\n});\nRoute::get('/plain', fn () => view('plain'));\nRoute::get('/inline-guest', fn () => view('g'))->middleware('guest');\nRoute::middleware(['can:manage'])->group(function () {\n    Route::get('/manage', fn () => view('m'));\n});\nRoute::get('/secure', fn () => view('s'))->middleware('password.confirm');\nRoute::get('/throttled', fn () => view('t'))->middleware('throttle:6,1');\n");
  const r = scanDir(dir).routes.web; const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/login').auth, false);
  assert.equal(at('/inline-guest').auth, false);
  assert.equal(at('/plain').auth, null);
  assert.equal(at('/throttled').auth, null);
  assert.equal(at('/manage').auth, true);
  assert.equal(at('/secure').auth, true);
});

test('limit olmayan plan sütunu sinyal vermez', () => {
  const d = copy('panel-mini');
  const mig = path.join(d, 'database/migrations/2026_01_01_000000_create_plans_table.php');
  fs.writeFileSync(mig, fs.readFileSync(mig, 'utf8').replace("$table->string('name');", "$table->string('name');\n    $table->unsignedInteger('account_id');\n    $table->unsignedInteger('discount_percent');\n    $table->string('country');\n    $table->unsignedInteger('user_id');\n    $table->unsignedInteger('storage_gb');"));
  fs.writeFileSync(path.join(d, 'app/Services/SeatCheck.php'), "<?php\nclass SeatCheck { function f($x, $plan) {\n if ($x->user_id > $plan->user_id) { throw new PlanLimitException('Plan limitine ulastiniz, yukseltin'); }\n } }\n");
  const w = scanDir(d);
  const s = sig(w, 'plan-limit-unreferenced');
  for (const c of ['account_id', 'discount_percent', 'country']) assert.ok(!(s?.evidence || '').includes(c), `${c}: ${JSON.stringify(s)}`);
  assert.ok(s.evidence.includes('plans.storage_gb'), JSON.stringify(s));
  assert.ok(!w.panel_surfaces.limit_moments.some((m) => m.check.symbol === 'user_id'));
});
test('kayıt dosyasında ikinci yönlendirme', () => {
  const d = copy('panel-mini');
  const f = path.join(d, 'app/Http/Controllers/Auth/RegisteredUserController.php');
  const t = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, t.replace('    public function store', "    public function upgrade()\n    {\n        return redirect()->route('billing.checkout');\n    }\n\n    public function store").replace("redirect()->route('billing.checkout');\n    }\n}", "redirect('/dashboard');\n    }\n}"));
  const fsr = scanDir(d).panel_surfaces.first_screen;
  assert.match(String(fsr.after_signup), /dashboard/); assert.equal(fsr.shows.paywall, false);
});
test('api çatısı altında desteklenmeyen şablon', () => {
  const d = copy('api-only');
  fs.mkdirSync(path.join(d, 'views'), { recursive: true }); fs.writeFileSync(path.join(d, 'views/index.ejs'), '<h1>Merhaba</h1>');
  const sk = scanDir(d).panel_surfaces.coverage.skipped;
  assert.ok(!sk.some((s) => s.part === 'all'), JSON.stringify(sk));
  assert.ok(sk.some((s) => s.part === 'empty_states' && /ejs/.test(s.reason)), JSON.stringify(sk));
});
test('tipli statik dizi', () => {
  const d = copy('nextjs-saas');
  fs.writeFileSync(path.join(d, 'app/dashboard/page.tsx'), "type Row = { n: string };\nconst shownPlans: Row[] = [{ n: 'a' }, { n: 'b' }];\nexport default function Dashboard() { return <ul>{shownPlans.map((p) => <li key={p.n}>{p.n}</li>)}</ul>; }\n");
  assert.deepEqual(scanDir(d).panel_surfaces.empty_states, []);
});
