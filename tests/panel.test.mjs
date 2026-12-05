import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { panelPages, emptyStates, trustEntries } from '../scripts/lib/panel.mjs';
import { scan } from './helpers.mjs';

function ctx(name) {
  const root = path.resolve('tests/fixtures', name);
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const r = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) walk(r); else files.push(r); } };
  walk('');
  const w = scan(name);
  const rd = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return null; } };
  return { files, rd, stack: w.stack, routes: w.routes.web, surfaces: w.surfaces };
}
const PM = ctx('panel-mini');
const pmPages = panelPages(PM);
const byFile = (list, end) => list.find((x) => (x.file || x.page).endsWith(end));

test('panel kümesi giriş nedenini yazar', () => {
  assert.equal(byFile(pmPages, 'pages/app/Projects.tsx').why, 'panel-yüzeyi');
  assert.equal(byFile(pmPages, 'pages/Workspace.tsx').why, 'auth-rota');
  assert.equal(byFile(pmPages, 'marketing/Home.tsx'), undefined);
  assert.equal(byFile(pmPages, 'components/BackupList.tsx'), undefined);
});
const pmEmpty = emptyStates(pmPages, PM);
test('boş dal ve eylem', () => {
  assert.equal(byFile(pmEmpty, 'app/Projects.tsx').empty_branch, 'var+eylem');
  assert.equal(byFile(pmEmpty, 'app/Invoices.tsx').empty_branch, 'yok');
});
test('içe aktarılan yerel bileşendeki boş dal sayılır', () => {
  const b = byFile(pmEmpty, 'app/Backups.tsx');
  assert.equal(b.empty_branch, 'var'); assert.match(b.evidence, /^resources\/js\/components\/BackupList\.tsx:\d+$/);
});
test('statik dizi listesi sayılmaz', () => assert.equal(byFile(pmEmpty, 'app/Settings.tsx'), undefined));
test('django ve sveltekit boş dalları', () => {
  const D = ctx('django-mini'); const d = byFile(emptyStates(panelPages(D), D), 'projects/list.html');
  assert.equal(d.empty_branch, 'var+eylem'); assert.equal(d.adapter, 'django');
  const S = ctx('sveltekit-mini'); const s = byFile(emptyStates(panelPages(S), S), '(app)/projects/+page.svelte');
  assert.equal(s.empty_branch, 'var'); assert.equal(s.adapter, 'svelte');
});
test('veri menüsündeki güven girişi', () => {
  const t = trustEntries(PM);
  assert.deepEqual([t.help, t.support, t.status, t.security_2fa], [true, false, false, false]);
  assert.match(t.evidence[0], /^resources\/js\/lib\/nav\.ts:\d+$/);
  assert.ok(t.checked_files > 0);
});

import { limitMoments } from '../scripts/lib/panel.mjs';
const lm = (C, cols) => limitMoments({ ...C, limitColumns: cols });
test('limit anları: panel-mini', () => {
  const m = lm(PM, ['max_projects', 'backup_limit']);
  assert.equal(m.length, 2, JSON.stringify(m));
  const p = m.find((x) => x.check.symbol === 'max_projects');
  assert.equal(p.kind, 'exception'); assert.equal(p.ui, 'yükseltme'); assert.equal(p.upgrade_route, 'billing.plans'); assert.equal(p.confidence, 'plan'); assert.equal(p.lang, 'php');
  const b = m.find((x) => x.check.symbol === 'backup_limit');
  assert.equal(b.kind, 'abort'); assert.equal(b.ui, 'genel-hata'); assert.equal(b.upgrade_route, undefined);
  assert.equal(p.event, 'checkout_started');
});
test('python limit anı', () => {
  const D = ctx('django-mini'); const m = lm(D, []);
  assert.equal(m.length, 1); assert.equal(m[0].lang, 'py'); assert.equal(m[0].kind, 'abort'); assert.equal(m[0].ui, 'genel-hata');
});
const memCtx = (o) => ({ files: Object.keys(o), rd: (f) => o[f] ?? null, stack: { frameworks: [] } });
test('ruby ve go ret desenleri', () => {
  const r = lm(memCtx({ 'app/models/project.rb': 'def check\n  raise PlanLimitError if count >= plan.max_projects\nend' }), []);
  assert.equal(r[0].kind, 'exception'); assert.equal(r[0].lang, 'rb');
  const g = lm(memCtx({ 'internal/limits.go': 'if n > p.MaxProjects {\n  http.Error(w, "limit", http.StatusPaymentRequired)\n}' }), ['MaxProjects']);
  assert.equal(g[0].kind, 'abort'); assert.equal(g[0].lang, 'go');
});
test('plan bağlamı olmayan limit düşük güvenli', () => {
  const m = lm(memCtx({ 'app/X.php': "<?php\nif ($x > $max_items) { throw new LogicException('too many'); }" }), []);
  assert.equal(m[0].confidence, 'düşük');
});
test('özel karakterli hata anahtarı çökertmez', () => {
  let m; assert.doesNotThrow(() => { m = lm(memCtx({ 'app/X.php': "<?php\nif ($n > $plan->max_sites) { throw new X('limits.max(sites)'); }", 'resources/js/a.tsx': 'x' }), ['max_sites']); });
  assert.equal(m[0].ui, 'bulunamadı');
});
test('ret olmayan karşılaştırma anı değil', () => {
  const N = ctx('nextjs-saas'); assert.equal(lm(N, ['projectLimit', 'seatLimit']).length, 0);
});

import { firstScreen } from '../scripts/lib/panel.mjs';
test('kayıt sonrası ödeme duvarı', () => {
  const s = firstScreen(PM);
  assert.equal(s.after_signup, '/app/billing/checkout'); assert.match(s.file, /pages\/app\/Checkout\.tsx$/);
  assert.equal(s.via, 'laravel'); assert.equal(s.shows.paywall, true); assert.equal(s.event, 'first_value_reached');
});
test('sveltekit onboarding', () => {
  const s = firstScreen(ctx('sveltekit-mini'));
  assert.equal(s.after_signup, '/onboarding'); assert.equal(s.via, 'sveltekit');
  assert.equal(s.shows.onboarding, true); assert.equal(s.shows.paywall, false);
});
test('django ad çözümü', () => {
  const s = firstScreen(ctx('django-mini'));
  assert.equal(s.after_signup, '/projects/'); assert.equal(s.via, 'django');
});
test('rails yol yardımcısı', () => {
  const C = { files: ['app/controllers/users/registrations_controller.rb'], rd: () => 'class Users::RegistrationsController < Devise::RegistrationsController\n  def after_sign_up_path_for(resource)\n    dashboard_path\n  end\nend', stack: { frameworks: ['Rails'] }, routes: [{ method: 'post', path: '/users', name: 'user_registration', auth: false }, { method: 'get', path: '/dashboard', name: 'dashboard', auth: true }] };
  const s = firstScreen(C); assert.equal(s.after_signup, '/dashboard'); assert.equal(s.via, 'rails');
});
test('çözülemeyen kayıt yönlendirmesi', () => {
  const s = firstScreen(ctx('nextjs-saas'));
  assert.equal(s.after_signup, null); assert.ok(s.candidates.length > 0);
});

import { freePath } from '../scripts/lib/panel.mjs';
const fp = (o, gates = []) => freePath({ files: Object.keys(o), rd: (f) => o[f] ?? null, gates: { items: gates } });
test('kapalı ücretsiz plan', () => {
  const r = freePath({ ...PM, gates: { items: [] } });
  assert.equal(r.value, 'hayır'); assert.match(r.evidence, /^config\/plans\.php:\d+$/);
});
test('plan sıralamayan billing ayarı bilinmiyor', () => assert.equal(fp({ 'config/billing.php': "<?php return ['currency' => 'usd'];" }).value, 'bilinmiyor'));
test('deneme günü evet', () => assert.equal(fp({ 'config/plans.php': "<?php return ['pro' => ['trial_days' => 14], 'team' => ['price' => 50]];" }).value, 'evet'));
test('açık deneme planı', () => assert.equal(fp({ 'config/plans.php': "<?php return ['trial' => ['enabled' => true], 'pro' => []];" }).value, 'evet'));
test('kapı kapalı ücretsiz plan', () => assert.equal(fp({ 'config/plans.php': "<?php return ['free' => ['max' => 1], 'pro' => []];" }, [{ key: 'plans.free.enabled', value: 'false', kind: 'literal-flag' }]).value, 'hayır'));
test('kaynak yok', () => assert.equal(freePath({ ...ctx('nextjs-saas'), gates: { items: [] } }).value, 'bilinmiyor'));

import { coverageOf } from '../scripts/lib/panel.mjs';
const cov = (name) => { const C = ctx(name); const pages = panelPages(C); return coverageOf({ ...C, pages, firstScreen: firstScreen(C), terms: null, trust: trustEntries(C) }); };
const skip = (c, part) => c.skipped.filter((s) => s.part === part).map((s) => s.reason).join(' | ');
test('api-only panel yok', () => assert.deepEqual(cov('api-only').skipped[0], { part: 'all', reason: 'panel yok (API-only)' }));
test('desteklenmeyen şablon dili kapsam açığı olarak yazılır', () => {
  const c = cov('panel-mini-twig');
  assert.match(skip(c, 'empty_states'), /twig/); assert.match(skip(c, 'first_screen'), /Symfony/); assert.match(skip(c, 'pages'), /panel sayfası bulunamadı/);
});
test('okunmayan i18n biçimi kapsamda', () => assert.match(skip(cov('panel-mini-twig'), 'terms'), /yml/));
test('mobil ekranlar', () => {
  const C = ctx('mobile-expo'); const pages = panelPages(C);
  assert.equal(pages[0]?.why, 'mobil-ekran');
  const c = coverageOf({ ...C, pages, firstScreen: firstScreen(C), terms: null, trust: trustEntries(C) });
  assert.ok(c.adapters.templates.includes('jsx'));
});
test('çözülemeyen yönlendirme kapsamda', () => assert.match(skip(cov('nextjs-saas'), 'first_screen'), /kayıt yönlendirmesi izlenemedi/));
test('tam desteklenen projede kapsam açığı yok', () => {
  const c = cov('panel-mini');
  assert.deepEqual(c.skipped, []); assert.ok(c.adapters.routes.includes('Laravel')); assert.equal(c.adapters.redirect, 'laravel');
});
test('adaptörsüz dil limit kapsamında', () => {
  const c = coverageOf({ files: ['pom.xml', 'src/main/java/App.java'], rd: () => '', stack: { frameworks: ['Spring'], languages: ['java'] }, pages: [], routes: [], firstScreen: { after_signup: null }, terms: null, trust: { checked_files: 0 } });
  assert.match(skip(c, 'limit_moments'), /java/); assert.match(skip(c, 'first_screen'), /Spring/);
});

test('rota parametresindeki registration kayıt sayılmaz', () => {
  const C = { files: ['routes/web.php', 'app/Http/Controllers/EventController.php'], rd: (f) => (f.endsWith('EventController.php') ? "<?php class EventController { public function confirm() { return redirect()->route('events.index'); } }" : "<?php\nRoute::post('/app/events/{registration}/confirm', [EventController::class, 'confirm']);"), stack: { frameworks: ['Laravel'] }, routes: [{ method: 'post', path: '/app/events/{registration}/confirm', name: 'events.confirm', file: 'routes/web.php:2', auth: true }, { method: 'get', path: '/app/events', name: 'events.index', auth: true }] };
  assert.equal(firstScreen(C).after_signup, null);
});
test('kayıt sayfasına geri dönüş ilk ekran değildir', () => {
  const C = { files: ['routes/web.php', 'app/Http/Controllers/Auth/RegisterController.php'], rd: (f) => (f.endsWith('RegisterController.php') ? "<?php class RegisterController { public function store() { if (!$ok) { return redirect()->route('register')->withErrors([]); } return redirect()->route('dashboard'); } }" : "<?php\nRoute::post('/register', [RegisterController::class, 'store']);"), stack: { frameworks: ['Laravel'] }, routes: [{ method: 'get', path: '/register', name: 'register', auth: false }, { method: 'post', path: '/register', file: 'routes/web.php:2', auth: false }, { method: 'get', path: '/dashboard', name: 'dashboard', auth: true }] };
  assert.equal(firstScreen(C).after_signup, '/dashboard');
});
test('genel ücretsiz katman bayrağı kapalıysa hayır', () => {
  assert.equal(fp({ 'config/plans.php': "<?php return ['free-starter' => ['is_free' => true], 'pro' => ['price' => 5]];" }, [{ key: 'billing.free_tier.enabled', kind: 'env-flag', value: null, file: 'config/billing.php:3' }]).value, 'hayır');
});
