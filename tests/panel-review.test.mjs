// v0.4 son inceleme bulgularından regresyon testleri (genel girdiler).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { limitMoments, firstScreen, freePath, emptyStates, coverageOf, isFreeName } from '../scripts/lib/panel.mjs';
import { adapterFor, findEmpty, isUnsupportedTemplate } from '../scripts/lib/panel-patterns.mjs';
import { parseLangPhp, termDrift, glossaryBroken } from '../scripts/lib/terms.mjs';

const mk = (o) => ({ files: Object.keys(o), rd: (f) => o[f] ?? null });
const LAR = { frameworks: ['Laravel'], languages: ['php'] };

// C1
test('sahiplik kontrolü plan limiti değildir', () => {
  const C = mk({ 'app/Http/Controllers/PostController.php': "<?php\nclass PostController {\n  public function update($request, $post) {\n    if ($post->user_id !== $request->user()->id) { abort(403); }\n  }\n}" });
  const r = limitMoments({ ...C, limitColumns: ['user_id', 'country', 'discount', 'user'], stack: LAR });
  assert.equal(r.filter((m) => m.confidence === 'plan').length, 0, JSON.stringify(r));
});
test('prisma ilişki alanı plan limiti değildir', () => {
  const C = mk({ 'src/lib/auth.ts': "export function guard(user) {\n  if (!user) { return new Response('Forbidden', { status: 403 }); }\n  if (!user) throw new Error('no user');\n}" });
  assert.equal(limitMoments({ ...C, limitColumns: ['user', 'userId'], stack: { languages: ['javascript/typescript'] } }).filter((m) => m.confidence === 'plan').length, 0);
});
test('gerçek limit sütunu karşılaştırmayla plan sayılır', () => {
  const C = mk({ 'app/Services/L.php': "<?php\nif ($count >= $plan->max_projects) {\n  abort(403);\n}" });
  assert.equal(limitMoments({ ...C, limitColumns: ['max_projects', 'user_id'], stack: LAR })[0]?.confidence, 'plan');
});
// C2
test('alan anahtarı iğne olmaz, ilgisiz menü yükseltme sayılmaz', () => {
  const C = mk({
    'app/Services/L.php': "<?php\nif ($count >= $plan->max_projects) {\n  throw ValidationException::withMessages(['name' => __('projects.limit_reached')]);\n}",
    'resources/js/components/UserMenu.tsx': "export default () => (<div>\n<span>{user.name}</span>\n<Link href=\"/billing\">Fatura</Link>\n</div>);",
  });
  assert.notEqual(limitMoments({ ...C, limitColumns: ['max_projects'], stack: LAR })[0].ui, 'yükseltme');
});
test('kısa anahtar dizisinin arası iğne olmaz', () => {
  const C = mk({
    'app/Services/L.php': "<?php\nif ($count >= $plan->max_projects) {\n  abort(403, ['x' => 'y']);\n}",
    'resources/js/pages/A.tsx': "const f = (a) => a;\n<Link href=\"/billing\">x</Link>",
  });
  assert.notEqual(limitMoments({ ...C, limitColumns: ['max_projects'], stack: LAR })[0].ui, 'yükseltme');
});
test('çeviri anahtarı yükseltme bağlantısıyla eşleşir', () => {
  const C = mk({
    'app/Services/L.php': "<?php\nif ($count >= $plan->max_projects) {\n  throw ValidationException::withMessages(['name' => __('projects.limit_reached')]);\n}",
    'resources/js/components/LimitNotice.tsx': "export default () => (<div>\n<p>{t('projects.limit_reached')}</p>\n<Link href={route('billing.plans')}>Yükselt</Link>\n</div>);",
  });
  assert.equal(limitMoments({ ...C, limitColumns: ['max_projects'], stack: LAR })[0].ui, 'yükseltme');
});
// I6
test('çok sayıda limit anı ve ön yüz dosyası hızlı', () => {
  const o = {};
  for (let i = 0; i < 200; i++) o[`app/Services/S${i}.php`] = Array.from({ length: 4 }, (_, k) => `if ($n >= $plan->max_items) {\n  throw new LimitHit${i}x${k}('limit.key${i}_${k}');\n}`).join('\n');
  for (let i = 0; i < 1500; i++) o[`resources/js/pages/P${i}.tsx`] = Array.from({ length: 60 }, (_, k) => `const v${k} = (a) => a + ${k}; // satır`).join('\n');
  const t0 = Date.now(); limitMoments({ ...mk(o), limitColumns: ['max_items'], stack: LAR });
  assert.ok(Date.now() - t0 < 4000, `${Date.now() - t0} ms`);
});
// I7
test('yorumdaki planned/explanation/quota plan güveni vermez', () => {
  const C = mk({ 'app/Services/R.php': "<?php\n// see explanation in docs, provider daily quota exceeded\nif ($rows > $max_rows) {\n  abort(403);\n}" });
  assert.equal(limitMoments({ ...C, limitColumns: [], stack: LAR })[0]?.confidence, 'düşük');
});
// I1
const signupRoutes = (file, line) => [{ method: 'post', path: '/signup', file: `${file}:${line}`, auth: null }, { method: 'get', path: '/dashboard', page: 'views/dashboard.ejs', auth: null }];
test('express: aynı dosyadaki önceki yönlendirme kayıt sonrası değildir', () => {
  const C = mk({ 'server.js': "app.get('/upgrade', (req, res) => {\n  res.redirect('/billing/checkout');\n});\napp.post('/signup', async (req, res) => {\n  await createUser(req.body);\n  res.redirect('/dashboard');\n});" });
  assert.equal(firstScreen({ ...C, routes: signupRoutes('server.js', 4), stack: { frameworks: ['Express'] } }).after_signup, '/dashboard');
});
test('django: önceki görünümdeki yönlendirme kayıt sonrası değildir', () => {
  const C = mk({ 'app/urls.py': "urlpatterns = [\n    path('signup/', views.signup, name='signup'),\n]", 'app/views.py': "def upgrade(request):\n    return redirect('/billing/checkout')\n\n\ndef signup(request):\n    form.save()\n    return redirect('/dashboard')\n" });
  assert.equal(firstScreen({ ...C, routes: [{ method: 'any', path: '/signup/', name: 'signup', file: 'app/urls.py:2' }], stack: { frameworks: ['Django'] } }).after_signup, '/dashboard');
});
test('ilk ekranın ilk bağlantısı ödeme ise ödeme duvarı sayılmaz', () => {
  const C = mk({ 'app/register/route.ts': "export async function POST() { return redirect('/dashboard'); }", 'app/dashboard/page.tsx': "export default () => (<div>\n<p>Deneme süreniz bitiyor</p>\n<Link href=\"/billing\">Abone ol</Link>\n<ProjectList />\n</div>);" });
  const r = firstScreen({ ...C, routes: [{ method: 'page', path: '/dashboard', page: 'app/dashboard/page.tsx' }], stack: { frameworks: ['Next.js'] } });
  assert.equal(r.after_signup, '/dashboard'); assert.equal(r.shows.paywall, false);
});
test('plan sıralamayan billing anahtarları hayır değil bilinmiyor', () => {
  const r = freePath({ ...mk({ 'config/billing.php': "<?php return ['stripe' => ['key' => env('STRIPE_KEY')], 'webhook' => ['secret' => env('X')]];" }), gates: { items: [] } });
  assert.equal(r.value, 'bilinmiyor');
});
test('kodda deneme süresi evet', () => {
  const r = freePath({ ...mk({ 'config/plans.php': "<?php return ['basic' => ['price' => 5], 'pro' => ['price' => 9]];", 'app/Http/Controllers/SubscribeController.php': "<?php\n$user->newSubscription('default', $price)->trialDays(14)->create($pm);" }), gates: { items: [] } });
  assert.equal(r.value, 'evet');
});
// I2
test('sunucu şablonlu express API-only değildir', () => {
  const c = coverageOf({ files: ['server.js', 'views/dashboard.ejs'], rd: () => "res.render('dashboard')", stack: { frameworks: ['Express'], languages: ['javascript/typescript'] }, pages: [], firstScreen: { after_signup: null }, terms: null, trust: { checked_files: 0 } });
  assert.ok(!c.skipped.some((s) => s.part === 'all'), JSON.stringify(c.skipped));
  assert.ok(c.skipped.some((s) => s.part === 'empty_states' && /ejs/.test(s.reason)));
});
// I3
const es = (file, text, stack) => emptyStates([{ file }], { ...mk({ [file]: text }), stack });
const JSXS = { frameworks: ['Next.js'] };
for (const [name, src] of [
  ['tipli yerel dizi', "const sections: Section[] = [{ a: 1 }];\nexport default () => <ul>{sections.map((s) => <li>{s.a}</li>)}</ul>;"],
  ['büyük harfli sabit', "import { PLANS } from '@/lib/plans';\nexport default () => <ul>{PLANS.map((p) => <li>{p}</li>)}</ul>;"],
  ['menuItems', "export default ({ menuItems }) => <ul>{menuItems.map((p) => <li>{p}</li>)}</ul>;"],
  ['Children.map', "export default ({ children }) => <ul>{React.Children.map(children, (c) => <li>{c}</li>)}</ul>;"],
  ['weekdays', "export default ({ weekdays }) => <ul>{weekdays.map((d) => <li>{d}</li>)}</ul>;"],
]) test(`statik jsx: ${name}`, () => assert.deepEqual(es('app/dashboard/page.tsx', src, JSXS), []));
test('vue sayı aralığı iskelet', () => assert.deepEqual(es('pages/dashboard.vue', '<template><div v-for="n in 3" :key="n">x</div></template>', { frameworks: ['Nuxt'] }), []));
test('blade sabit dizi', () => assert.deepEqual(es('resources/views/settings.blade.php', "@foreach (['profile', 'security'] as $tab)\n<a>{{ $tab }}</a>\n@endforeach", LAR), []));
test('django form alanları', () => assert.deepEqual(es('templates/app/new.html', '{% for field in form %}{{ field }}{% endfor %}', { frameworks: ['Django'] }), []));
test('rails hata mesajları', () => assert.deepEqual(es('app/views/projects/new.html.erb', '<% @project.errors.full_messages.each do |m| %><li><%= m %></li><% end %>', { frameworks: ['Rails'] }), []));
test('gerçek koleksiyon hâlâ bulunur', () => assert.equal(es('app/dashboard/page.tsx', "export default ({ projects }) => <ul>{projects.map((p) => <li>{p.name}</li>)}</ul>;", JSXS)[0]?.empty_branch, 'yok'));
// I4
test('tanınmayan arka uç dili limit kapsamında', () => {
  const c = coverageOf({ files: ['build.sbt', 'app/controllers/Plans.scala', 'app/views/index.scala.html'], rd: () => '', stack: { frameworks: [], languages: [] }, pages: [], firstScreen: { after_signup: null }, terms: null, trust: { checked_files: 0 } });
  assert.ok(c.skipped.some((s) => s.part === 'limit_moments' && /scala/.test(s.reason)), JSON.stringify(c.skipped));
});
test('mobil yerel klasörleri limit kapsamı açığı sayılmaz', () => {
  const c = coverageOf({ files: ['package.json', 'ios/App/AppDelegate.swift', 'android/app/src/Main.kt', 'app/index.tsx'], rd: () => '', stack: { frameworks: ['Expo (mobile)'], languages: ['javascript/typescript'] }, pages: [{ file: 'app/index.tsx' }], firstScreen: { after_signup: null }, terms: null, trust: { checked_files: 1 } });
  assert.ok(!c.skipped.some((s) => s.part === 'limit_moments'), JSON.stringify(c.skipped));
});
test('izlenemeyen ilk ekranda ödeme duvarı bilinmiyor', () => assert.equal(firstScreen({ ...mk({ 'a.ts': '' }), routes: [], stack: {} }).shows.paywall, null));
test('ortak dil yoksa terim denetimi atlanır', () => {
  const r = termDrift({ storefrontTexts: [{ text: 'Unlimited backups daily', lang: 'en' }, { text: 'backups everywhere', lang: 'en' }], panelTexts: [{ text: 'Yedekler', lang: 'tr' }], glossary: [] });
  assert.equal(r.skipped, 'ortak dil yok');
});
test('biçimi bozuk sözlük işaretlenir', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-gb-'));
  assert.equal(glossaryBroken(d), false);
  fs.writeFileSync(path.join(d, 'glossary.yaml'), 'yedek: snapshot\n');
  assert.equal(glossaryBroken(d), true);
  fs.writeFileSync(path.join(d, 'glossary.yaml'), '# boş\n- storefront: yedek / panel: snapshot\n');
  assert.equal(glossaryBroken(d), false);
});
// I5
test('yorumdaki kesme işareti lang dosyasını bozmaz', () => {
  assert.deepEqual(parseLangPhp("<?php\n# don't\nreturn ['a' => 'B'];"), { a: 'B' });
  assert.deepEqual(parseLangPhp("<?php\n/* it's ours */\nreturn ['empty' => 'Henüz yok'];"), { empty: 'Henüz yok' });
});
test('kayıt işleyicisi yardımcı metoda devrederse izlenir', () => {
  const C = mk({ 'routes/web.php': "<?php\nRoute::post('/register', [RegisterController::class, 'store']);", 'app/Http/Controllers/Auth/RegisterController.php': "<?php\nclass RegisterController {\n    public function store($request) {\n        $user = $this->create($request);\n        return $this->registered($user);\n    }\n    public function upgrade() {\n        return redirect('/billing/checkout');\n    }\n    private function registered($user) {\n        return redirect()->route('verification.notice');\n    }\n}" });
  const routes = [{ method: 'post', path: '/register', file: 'routes/web.php:2', auth: false }, { method: 'get', path: '/email/verify', name: 'verification.notice', auth: true }];
  assert.equal(firstScreen({ ...C, routes, stack: LAR }).after_signup, '/email/verify');
});
test('django: tek satırlık urlpatterns içinde doğru görünüm seçilir', () => {
  const C = mk({ 'accounts/urls.py': "urlpatterns=[path('upgrade/', views.upgrade, name='upgrade'), path('signup/', views.signup, name='signup')]", 'accounts/views.py': "def upgrade(request):\n    return redirect('/billing/checkout/')\n\ndef signup(request):\n    return redirect('/app/')\n" });
  assert.equal(firstScreen({ ...C, routes: [{ method: 'any', path: '/accounts/signup/', name: 'accounts:signup', file: 'accounts/urls.py:1' }], stack: { frameworks: ['Django'] } }).after_signup, '/app/');
});

// v0.4.1 Görev 1: v0.4 açıkları
// Paralel test yükünde ölçüm gürültüsü için en iyi üç deneme (üstel patlama yine yakalanır).
const fast = (fn) => { let ms = Infinity; for (let i = 0; i < 3 && ms >= 300; i++) { const t = Date.now(); fn(); ms = Math.min(ms, Date.now() - t); } assert.ok(ms < 300, `${ms} ms`); };
test('patolojik girdiler hızlı', () => {
  const jsx = adapterFor('app/dashboard/page.tsx', { frameworks: ['Next.js'] });
  fast(() => findEmpty(jsx, 'x => ' + 'empty '.repeat(80000)));
  fast(() => findEmpty(jsx, ('x => ' + 'empty ').repeat(80000).replace(/ x/g, '\nx')));
  const one = 'import a, '.repeat(50000); const lines = 'import a, \n'.repeat(50000);
  fast(() => [...one.matchAll(jsx.imports)]);
  fast(() => [...lines.matchAll(jsx.imports)]);
});
test('import deseni gerçek import satırını bulur', () => {
  const jsx = adapterFor('app/dashboard/page.tsx', { frameworks: ['Next.js'] });
  const m = [...("import A from './a';\nimport { B } from '@/b';\nconst x = <p>y</p>; import C from './c'").matchAll(jsx.imports)].map((x) => x[1]);
  assert.deepEqual(m, ['./a', '@/b', './c']);
});
test('ücretsiz ad sözcük sınırı', () => {
  for (const n of ['freelancer', 'carefree', 'trialing']) assert.equal(isFreeName(n), false, n);
  for (const n of ['freeTier', 'FreePlan', 'Starter (Free)', 'freemium', 'ÜCRETSİZ', 'pro-trial', 'free']) assert.equal(isFreeName(n), true, n);
});
test('rails asset js şablon değil', () => {
  const R = { frameworks: ['Rails'] };
  assert.equal(adapterFor('app/assets/javascripts/vendor.js', R), null);
  assert.equal(adapterFor('app/javascript/x.js', R), null);
  assert.equal(adapterFor('app/dashboard/page.tsx', { frameworks: ['Next.js'] })?.id, 'jsx');
});
test('yeni desteklenmeyen şablonlar', () => {
  for (const e of ['astro', 'eex', 'mustache', 'phtml', 'templ', 'latte', 'tpl']) assert.equal(isUnsupportedTemplate(`app/views/home.${e}`, {}), e);
  for (const f of ['emails/welcome.mustache', 'charts/app/templates/_helpers.tpl', 'mailers/x.html.eex']) assert.equal(isUnsupportedTemplate(f, {}), null, f);
  assert.equal(isUnsupportedTemplate('src/app/home/home.html', { frameworks: ['Angular'] }), 'angular');
  assert.equal(isUnsupportedTemplate('src/app/home/home.html', { frameworks: ['Vue'] }), null);
  assert.equal(isUnsupportedTemplate('app/views/home.astro', {}, { marketing: ['app/views/home.astro'] }), null);
  const base = { rd: () => '', pages: [], firstScreen: { after_signup: null }, terms: null, trust: { checked_files: 0 } };
  const c = coverageOf({ ...base, files: ['src/pages/app.astro', 'lib/web/x.html.eex'], stack: { frameworks: ['Phoenix'], languages: [] } });
  assert.ok(c.skipped.some((s) => s.part === 'empty_states' && /astro/.test(s.reason)), JSON.stringify(c.skipped));
  const api = coverageOf({ ...base, files: ['server.js', 'emails/welcome.mustache'], stack: { frameworks: ['Express'], languages: ['javascript/typescript'] } });
  assert.ok(api.skipped.some((s) => s.part === 'all'), JSON.stringify(api.skipped));
});

test('planLimitColumn: boyut son ekleri limit, kimlik/indirim/ülke değil', async () => {
  const { planLimitColumn } = await import('../scripts/lib/panel.mjs');
  for (const c of ['storage_gb', 'disk_mb', 'bandwidth_tb', 'max_projects', 'seats', 'users_limit']) assert.equal(planLimitColumn(c), true, c);
  for (const c of ['account_id', 'discount_percent', 'country', 'created_at', 'user_id', 'users', 'projects', 'item_count']) assert.equal(planLimitColumn(c), false, c);
});

test('yapılandırma .tpl dosyaları arayüz şablonu değil', () => {
  for (const f of ['ops/server/daemon.json.tpl', 'deploy/edge.yaml.tpl', 'infra/guard.nft.tpl', 'etc/app.conf.tpl', 'src/x/app.env.tpl', 'scripts/run.sh.tpl']) assert.equal(isUnsupportedTemplate(f, {}), null, f);
  assert.equal(isUnsupportedTemplate('templates/home.tpl', {}), 'tpl');
});
