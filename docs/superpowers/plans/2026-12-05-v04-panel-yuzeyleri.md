# v0.4 Panel Büyüme Yüzeyleri — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (kullanıcı native yürütmeyi seçti). Steps use checkbox syntax.

**Goal:** Tarayıcıya **ekosistemden bağımsız** `workspace.panel_surfaces` (boş durumlar, limit anları, terim kayması, ilk ekran, güven girişleri, açık kapsam) ve onu doğrulayıp hükmeden `07-panel-growth-surfaces` skill'ini eklemek.
**Architecture:** Genel çekirdek + adaptörler. Şablon dili adaptörleri (`scripts/lib/panel-patterns.mjs`), rota adaptörleri (`scripts/lib/routes-extra.mjs`: Django, Rails, SvelteKit, Nuxt; Laravel/Next/Express `scan-workspace.mjs`'te kalır), yönlendirme adaptörleri (`panel.mjs` tablosu). Çekirdek (`scripts/lib/panel.mjs`, `scripts/lib/terms.mjs`) adaptör eşleşmeleriyle çalışır ve neye **bakamadığını** `coverage`'a izin listesi mantığıyla yazar. Terimler dışındaki her şey `scan()` içinde, terimler landing ve `--url` taramasından sonra hesaplanır.
**Tech Stack:** Node ≥20, ESM, `node:test`, sıfır bağımlılık.
**Spec:** `docs/superpowers/specs/2026-12-05-v04-panel-buyume-yuzeyleri-design.md` (bölüm "Ekosistem kapsamı" kullanıcı kararı)
**Plan incelemesi:** Fable incelemesi (2026-12-05) bulguları bu sürüme işlendi.

## Global Constraints
- Sıfır bağımlılık; Node ≥20; her tarayıcı özelliği fixture + test; önce kırmızı test.
- **Ekosistem genelliği:** desenler daima adaptör tablosundan; tek framework'e özgü kural çekirdekte yok. Şablon dilleri: `jsx` (React, Inertia, Next, React Native/Expo), `vue` (Vue, Nuxt, Inertia-Vue), `svelte`, `blade`, `django` (yalnız Django/Flask yığınında), `erb`, `dart`. Rota/yönlendirme: Laravel, Next.js, Express, Django, Rails, SvelteKit, Nuxt.
- **Sessiz sıfır yasak (izin listesi):** bir bölüm ancak ilgili adaptör o projeye uygulandıysa "kontrol edildi" sayılır; aksi her durumda `coverage.skipped[]`'e `{ part, reason }` yazılır.
- Rota `auth` üç değerli: `true | false | null` (`null` = bilinmiyor).
- `detectSurfaces` çıktısı **değişmez**; panel kümesi `panel.mjs` içinde, her sayfa `why` taşır (öncelik: `panel-yüzeyi` > `auth-rota` > `panel-düzeni` > `mobil-ekran`).
- Her aday `evidence: "dosya:satır"` taşır; her yüzey öğesi `tracking_plan` şablonunda var olan bir `event` taşır.
- `free_path` ve limit `ui` bilinmezliği bulgu değildir: `bilinmiyor`/`bulunamadı` → önem 1 "doğrula" notu + kapsam kaydı.
- Sinyaller: `panel-empty-no-action` (2), `limit-no-upgrade-path` (3; yalnız `ui: 'genel-hata'` ve `confidence: 'plan'`; `bulunamadı` → 1), `paywall-before-value` (3; `free_path: bilinmiyor` → 1), `term-drift` (1), `panel-no-help` (1), `panel-coverage-gap` (1).
- Hüküm sözlüğü (yalnız skill): `SÜRDÜRÜYOR · ZAYIF · KOPUK · KAPILI`. Rapor ≤10 bulgu, kalanı sayı. Kapalı/yasak yetenek panelde önerilmez.
- Tarayıcı ağ çağrısı yapmaz; tarayıcı otomasyonu yok.
- Fixture'lar genel/uydurma; özel test projelerinden kimlik/cümle/yol yok (commit öncesi `git grep`). Commit'lerde Claude yazar satırı yok.

## Review Focus
1. Desteklenmeyen şablon dili ya da adaptörsüz framework (Twig, Angular, Phoenix, Go şablonları, Remix, Astro…) → `coverage.skipped` + `panel-coverage-gap`; hiçbir bölüm "0 sorun" görünmez. Test: Task 10.
2. Statik diziler (`tabs.map`, `options.map`) boş durum bulgusu üretmez. Test: Task 5 `statik dizi listesi sayılmaz`.
3. Genel limit sözcükleri (`->limit(10)`, `memory_limit`, `max_length`, rate limit) önem 3 üretmez. Test: Task 6 `plan bağlamı olmayan limit düşük güvenli`.
4. Kayıt yönlendirmesi çözülemez → `after_signup: null`, kapsam kaydı, ödeme duvarı sinyali yok. Test: Task 7.
5. Vitrin metni yok / sözlük bozuk / okunmayan i18n biçimi → atlanır ve kapsama yazılır. Testler: Task 9, Task 10.

---

### Task 1: Laravel temelleri — rota adı/auth, PHP dil dosyaları, `panel-mini`, `.erb`
**Files:** Create `tests/fixtures/panel-mini/` (composer.json `laravel/framework`, package.json `@inertiajs/react`+`react`, `routes/web.php`, `lang/tr/{projects,marketing,validation}.php`, `resources/js/pages/marketing/Home.tsx`), `scripts/lib/terms.mjs` (yalnız `parseLangPhp`), `tests/panel-scan.test.mjs`, `tests/terms.test.mjs`; Modify `scripts/scan-workspace.mjs` (`TEXT_EXT` += `.erb`, `.heex`, `.twig`; `detectRoutes` Laravel; `detectI18n`), `tests/helpers.mjs` (`scanDir(dir, extraArgs = [])`).

**Interfaces:**
- Route ek alanlar: `name?: string` — rota çağrısından başlayıp **parantez dengesi 0'da** ilk `;`'e kadar ifade içinde `->name('x')` (closure içi `;` sayılmaz); grup ad önekleri yok sayılır. `auth: boolean|null` — `Route::middleware('auth…')` (dize ya da dizi; `auth`, `auth:*`, `verified`), `Route::group(['middleware' => …])`, ifade içinde `->middleware(…auth…)` → `true`; Laravel'de aksi `false`. Next.js yolunda `(app)|(dashboard)|dashboard|account|settings` → `true`, aksi `null`. Express → `null`.
- Route ek alan `page?: string` (Laravel): rota ifadesinde `inertia('X')`/`Inertia::render('X')` → `resources/js/pages/X.(tsx|jsx|vue)`; `Route::view('/x', 'a.b')` → `resources/views/a/b.blade.php`; `[C::class, 'm']` → `C.php`'de `m` yönteminin gövdesinde `Inertia::render('X')`/`inertia('X')`/`view('a.b')`; Livewire `Route::get('/x', Comp::class)` → `resources/views/livewire/<kebab>.blade.php`.
- `parseLangPhp(text) -> Record<string,string>` — küçük belirteçleyici (tek/çift tırnaklı dize, `=>`, `[`/`]`, `array(`/`)`, `,`); iç içe → `grup.anahtar`; dize olmayan değer atlanır; asla throw etmez.
- `detectI18n`: `lang/<dil>/<ns>.php` → `_raw[dil][ns]`; `validation|auth|passwords|pagination` ad alanları `_raw`'a girer ama Task 9 metin derleminden hariç.

`panel-mini/routes/web.php`:
```php
<?php
Route::get('/', fn () => inertia('marketing/Home'));
Route::post('/register', [RegisteredUserController::class, 'store'])->name('register');
Route::middleware(['auth', 'verified'])->prefix('app')->group(function () {
    Route::get('/projects', fn () => inertia('app/Projects'))->name('projects.index');
    Route::get('/projects/create', fn () => inertia('app/ProjectCreate'))->name('projects.create');
    Route::get('/backups', fn () => inertia('app/Backups'))->name('backups.index');
    Route::get('/invoices', fn () => inertia('app/Invoices'))->name('invoices.index');
    Route::get('/billing/plans', fn () => inertia('app/Plans'))->name('billing.plans');
    Route::get('/billing/checkout', fn () => inertia('app/Checkout'))->name('billing.checkout');
});
Route::get('/workspace', function () { $x = 1; return inertia('Workspace'); })->middleware('auth')->name('workspace');
```
`lang/tr/projects.php`: `'empty' => 'Henüz proje yok'`, `'title' => 'Projeler'`, `'limits' => ['sites_exceeded' => 'Proje sınırına ulaştınız']`. `lang/tr/marketing.php`: `'hero' => 'Projelerinizi dakikalar içinde yayına alın'`, `'backup' => 'Her proje için otomatik yedek'`, `'restore' => 'Yedekten tek tıkla geri dönün'`. `lang/tr/validation.php`: `'required' => 'Alan zorunludur'`. `marketing/Home.tsx`: `<h1>Otomatik yedek</h1><p>Yedekleriniz her gece alınır</p>`.

- [ ] **Testler:** `rota adı, auth ve sayfa` (`/app/projects` → `name 'projects.index'`, `auth true`, `page` `resources/js/pages/app/Projects.tsx`; `/` → `auth false`; `/workspace` → `auth true`, `name 'workspace'` — closure içi `;`); `lang PHP dosyaları i18n'e girer` (`namespaces.tr.projects.key_count === 3`); `parseLangPhp iç içe tek satır` (`"<?php return ['a' => 'Bir', 'g' => ['b' => \"İki\"], 'x' => fn() => 1];"` → `{ a: 'Bir', 'g.b': 'İki' }`; `'bozuk <?php [[['` → `{}`); `Route::view ve controller sayfası` (bellek içi `rd`: `Route::view('/help', 'pages.help')` → `page` `resources/views/pages/help.blade.php`).
- [ ] Kırmızı → uygula → `npm test` yeşil (116 korunur) → commit `scanner: route names, auth and page for Laravel, lang PHP files`.

### Task 2: Rota adaptörleri — Django ve Rails
**Files:** Create `scripts/lib/routes-extra.mjs`, `tests/routes-extra.test.mjs`, fixture `tests/fixtures/django-mini/`; Modify `scripts/scan-workspace.mjs` (`detectRoutes` sonuna adaptör çıktıları).

**Interfaces:** her adaptör `(files: string[], rd: (f) => string|null, stack) -> Route[]`, Route = `{ method, path, file, kind, name?, auth: boolean|null, page? }`; yalnız yığında ilgili framework varsa çalışır.
- `djangoRoutes`: `urls.py` `path('x/', view, name='n')` / `re_path`; `include('app.urls')` öneki **tek seviye**; `app_name = 'p'` → `p:n`; `method: 'any'`. Görünüm çözümü: `views.f` → aynı klasördeki `views.py`, ya da `from <mod> import views` → `<mod>/views.py`. `auth`: `@login_required` / `LoginRequiredMixin` → `true`, aksi `false`. `page`: görünümde `render(request, 'tpl')` → `templates/tpl` (proje kökü ya da uygulama `templates/`).
- `railsRoutes`: `config/routes.rb` `get 'x', to: 'c#a', as: 'n'`; `resources :projects` (`/projects` ad `projects`, `/projects/new` ad `new_project`, `/projects/:id` ad `project`); `authenticate :user do … end` → `true`; controller `before_action :authenticate_user!` → o controller'ın rotaları `true`; aksi `false`. `page`: `app/views/<c>/<a>.html.erb`.

Fixture `django-mini`: `requirements.txt` `django`; `config/urls.py` `from . import views` + `path('', include('projects.urls'))`, `path('accounts/signup/', views.signup, name='signup')`; `config/views.py` `def signup(request): … return redirect('projects:list')`; `projects/urls.py` `app_name = 'projects'`, `path('projects/', views.project_list, name='list')`, `path('projects/new/', views.project_create, name='create')`; `projects/views.py` `@login_required def project_list(request): return render(request, 'projects/list.html', {...})`; `templates/projects/list.html`, `templates/base_app.html`.

- [ ] **Testler:** `django adları, login_required, sayfa` (scan django-mini: `/projects/` → `name 'projects:list'`, `auth true`, `page 'templates/projects/list.html'`; `/accounts/signup/` → `name 'signup'`); `rails resources ve authenticate` (bellek içi: `/projects` `projects`, `/projects/new` `new_project`, `auth true`; blok dışı `get 'pricing', to: 'pages#pricing', as: 'pricing'` → `auth false`); `yığın yoksa adaptör çalışmaz` (Django yığını olmayan projede `urls.py` → rota yok).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: Django and Rails route adapters`.

### Task 3: Rota adaptörleri — SvelteKit ve Nuxt
**Files:** `scripts/lib/routes-extra.mjs`, `tests/routes-extra.test.mjs`, fixture `tests/fixtures/sveltekit-mini/`.

**Interfaces:**
- `sveltekitRoutes`: `src/routes/**/+page.svelte` → yol (`(x)` grupları atılır, `[id]` → `:id`); `+server.(ts|js)` → `kind 'api'`; `auth`: grup `(app)|(dashboard)|(protected)|(auth-required)` ya da üst klasörde `+layout.server.(ts|js)` içinde `redirect(` + `login` → `true`, aksi `null`. `page` = dosya.
- `nuxtRoutes`: `pages/**/*.vue` → yol (`index` atılır, `[id]` → `:id`); `definePageMeta({ … middleware: 'auth' | ['auth', …] })` → `true`, aksi `null`.

Fixture `sveltekit-mini`: `package.json` `@sveltejs/kit`; `src/routes/+page.svelte` (vitrin), `src/routes/(app)/projects/+page.svelte`, `src/routes/(app)/onboarding/+page.svelte`, `src/routes/register/+page.server.ts`, `src/routes/(app)/+layout.svelte`.

- [ ] **Testler:** `sveltekit grupları` (`/projects` → `auth true`, `page` `src/routes/(app)/projects/+page.svelte`; `/` → `auth null`); `nuxt definePageMeta` (bellek içi, Nuxt yığını: `pages/projects/index.vue` dizi biçimli middleware → `/projects`, `auth true`).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: SvelteKit and Nuxt route adapters`.

### Task 4: Şablon dili adaptörleri
**Files:** Create `scripts/lib/panel-patterns.mjs`, `tests/panel-patterns.test.mjs`

**Interfaces:**
- `TEMPLATE_ADAPTERS: Array<{ id, test(file, stack) -> boolean, list, empty, action, text, imports }>`, `adapterFor(file, stack) -> adapter|null`, `UNSUPPORTED_TEMPLATE` (Task 10).
- Desenler (başlangıç; uygulayıcı genişletebilir, daraltamaz; hepsi testli):
  - `jsx` (`.tsx|.jsx`; `.js` yalnız `screens|pages|app` altında): list `\.map\(|<FlatList|<SectionList|<Table|<DataTable`; empty `\.length\s*===\s*0|\.length\s*<\s*1|!\w+(\?\.)?\.length|\.length\s*>\s*0\s*\?|\.length\s*\?|count\s*===\s*0|isEmpty|<Empty\w*|ListEmptyComponent`; action `<Link|href=|route\(|<Button|router\.(visit|push)|navigation\.navigate|onPress=`.
  - `vue`: list `v-for=`; empty `v-if="!\w+(\?\.)?\.length|v-if="\w+(\?\.)?\.length\s*===\s*0|<Empty\w*` (`v-else` **sayılmaz**); action `<(router-)?link|<RouterLink|<NuxtLink|href=|navigateTo\(|route\(|<button`.
  - `svelte`: list `\{#each`; empty `\{:else\}` **yalnız** en yakın açık blok `{#each` ise, ya da `\.length\s*===\s*0`; action `href=|goto\(|<button|<a `.
  - `blade`: list `@foreach|@forelse`; empty `@empty|@unless\s*\(\s*\$\w+->(count|isNotEmpty)|->isEmpty\(\)|count\(\$\w+\)\s*===?\s*0|->isNotEmpty\(\)[\s\S]{0,400}?@else`; action `href=|route\(|<button|<x-button|wire:click`.
  - `django` (yalnız Django/Flask yığınında `templates/**.html`, `.jinja`, `.j2`): list `\{%\s*for\b`; empty `\{%\s*empty\s*%\}|\{%\s*if\s+not\s+\w+|\|length\s*==\s*0|\{%\s*if\s+\w+\s*%\}[\s\S]{0,400}?\{%\s*else\s*%\}` (for bloğunu saran); action `\{%\s*url\b|href=|<button`.
  - `erb`: list `\.each\b|render\s+@?\w+s\b`; empty `\.empty\?|\.blank\?|\.none\?` (`.any?` **sayılmaz**); action `link_to|button_to|href=|_path\b`.
  - `dart` (`lib/` altında): list `ListView|GridView|\.map\(`; empty `\.isEmpty|\.length\s*==\s*0`; action `onPressed:|onTap:|Navigator\.|context\.(go|push)`.
  - Sözcük tabanlı boş dal (`empty|none|no_|henüz|yok`) **yalnız** çeviri çağrısı argümanında (`t('…')`, `__('…')`, `$t('…')`, `{% trans %}`, `t(:…)`) ya da görünür metinde, sözcük sınırıyla; CSS sınıfı (`border-none`, `empty:hidden`) sayılmaz.
  - `text`: görünür metin (`>metin<`, Dart `Text\('metin'\)`); `imports`: jsx/vue/svelte göreli/`@/` import, diğerleri `null`.

- [ ] **Testler:** `her şablon dili liste/boş/eylem desenini tanır` (tablo güdümlü: `a.tsx` jsx, `screens/Home.js` jsx, `x.vue` vue, `+page.svelte` svelte, `x.blade.php` blade, Django yığınında `templates/x.html` django, yığın yokken `templates/x.html` → `null`, `x.html.erb` erb, `lib/screens/x.dart` dart, `x.twig` → `null`); `yanlış boş dal sayılmaz` (`v-else`, `{#if a}…{:else}` (each yok), `.any?`, `class="border-none"` → empty eşleşmez); `doğru boş dal kaçmaz` (`items.length > 0 ? <L/> : <E/>`, `@unless($items->count())`, Django `{% if items %}{% for … %}{% else %}`).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: template language adapters for panel patterns`.

### Task 5: Panel sayfa kümesi, boş durumlar, güven girişleri
**Files:** Create `scripts/lib/panel.mjs`, `tests/panel.test.mjs`; fixture sayfaları `panel-mini/resources/js/pages/app/{Projects,Backups,Invoices,ProjectCreate,Plans,Checkout,Settings}.tsx`, `pages/Workspace.tsx`, `resources/js/components/BackupList.tsx`, `resources/js/layouts/AppLayout.tsx`, `resources/js/lib/nav.ts`; `django-mini/templates/projects/list.html`, `templates/base_app.html`; `sveltekit-mini/src/routes/(app)/projects/+page.svelte`, `(app)/+layout.svelte`.

**Interfaces:**
- `panelPages({ surfaces, routes, files, rd, stack }) -> Array<{ file, why, adapter }>` — adaylar: `adapterFor` dönen, `components?/` dışı, test/stories olmayan dosyalar. Giriş (öncelik sırasıyla tek `why`): `panel-yüzeyi` (`surfaces.panel`); `auth-rota` (`auth === true` rotanın `page`'i); `panel-düzeni` (`AppLayout|AuthenticatedLayout|DashboardLayout` import, `<x-app-layout>`, `@extends('layouts.app')`, Django `{% extends "base_app…"|"dashboard…" %}`, Rails `layout 'dashboard'`, yolda `(app)|(dashboard)|dashboard|account|settings|panel`); `mobil-ekran` (Expo/RN/Flutter yığınında `app/**` (`(auth)`, `+not-found`, `_layout` hariç), `screens/**`, `lib/screens/**`). Vitrin ve auth yüzeyleri hariç.
- `emptyStates(pages, { files, rd, stack }) -> Array<{ page, adapter, empty_branch: 'yok'|'var'|'var+eylem', evidence, event: 'first_value_reached' }>` — yalnız gerçek koleksiyon listeleyen sayfalar: `list` eşleşir **ve** alıcı aynı dosyada yerel sabit dizi değildir (`const X = [` / `X = [` ile tanımlı, ya da ad `tabs|links|options|columns|steps|menu|nav\w*|breadcrumbs`). Eylem: boş dal satırından **ileriye 8 satır** içinde ve boş dal bloğu kapanmadan `action`. Sayfada yoksa `imports` ile yerel bileşenlere tek seviye; kanıt bileşeni gösterir.
- `trustEntries({ files, rd, stack }) -> { help, support, status, security_2fa, evidence: string[], checked_files: number, event: 'subscription_canceled' }` — taranan: `layouts?/`, ad (büyük/küçük harf duyarsız) `sidebar|nav|menu|header|applayout|authenticatedlayout`, Django `base*.html`, Rails `app/views/layouts/`, SvelteKit `+layout.svelte`, Nuxt `layouts/`. Desenler (help `help|yardim|docs|belgeler`, support `support|destek|contact|iletisim`, status `status|durum`, security_2fa `two.?factor|2fa|security|guvenlik`) bağlantı hedefinde (`href=`, `route(`, `{% url`, `link_to`, `goto(`, `navigate`, veri menüsünde `href:`/`to:`/`path:`) ya da çeviri çağrısında.

Fixture: `Projects.tsx` `projects.map(…)` + `{projects.length === 0 && (<div><p>{t('projects.empty')}</p><Link href={route('projects.create')}>Yeni proje</Link></div>)}`. `Backups.tsx` `import BackupList from '../../components/BackupList'`; `BackupList.tsx` `<h2>Snapshotlar</h2>`, `items.map(…)`, `{items.length === 0 && <p>Henüz snapshot yok</p>}`. `Invoices.tsx` `invoices.map(…)` boş dalsız. `Settings.tsx` `const tabs = ['Genel', 'Güvenlik']; … tabs.map(…)`. `Workspace.tsx` `import AppLayout from '@/layouts/AppLayout'`. `AppLayout.tsx` `import { nav } from '@/lib/nav'`; `nav.ts` `export const nav = [{ label: 'Yardım', href: '/docs' }]`. Django `list.html` `{% extends "base_app.html" %}{% for p in projects %}…{% empty %}<p>Henüz proje yok</p><a href="{% url 'projects:create' %}">Yeni proje</a>{% endfor %}`. SvelteKit `{#each data.projects as p}…{:else}<p>Henüz proje yok</p>{/each}`.

- [ ] **Testler:** `panel kümesi giriş nedenini yazar` (Projects `panel-yüzeyi`; Workspace `auth-rota`; marketing/Home yok; BackupList kümede yok); `boş dal ve eylem` (Projects `var+eylem`; Invoices `yok`); `içe aktarılan yerel bileşendeki boş dal sayılır` (Backups `var`, kanıt `resources/js/components/BackupList.tsx:`); `statik dizi listesi sayılmaz` (Settings yok); `django ve sveltekit boş dalları` (django list `var+eylem`/`django`; svelte projects `var`/`svelte`); `veri menüsündeki güven girişi` (panel-mini `help true`, diğerleri `false`, kanıt `resources/js/lib/nav.ts:`).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: panel page set, empty states, trust entries across stacks`.

### Task 6: Limit anları (çok dilli)
**Files:** `scripts/lib/panel.mjs`, fixture `panel-mini/database/migrations/2026_01_01_000000_create_plans_table.php` (`plans`: `max_projects`, `backup_limit`), `panel-mini/app/Services/{ProjectLimiter,BackupScheduler,ReportQuery}.php`, `panel-mini/resources/js/components/LimitNotice.tsx`, `django-mini/projects/limits.py`, `tests/panel.test.mjs`

**Interfaces:**
- `limitMoments({ files, rd, limitColumns, stack }) -> Array<{ check: { symbol, line: string }, lang, kind, ui, upgrade_route?, confidence: 'plan'|'düşük', evidence, event: 'checkout_started' }>`
  - **Bir an = bir ret satırı** (aynı ret satırını tetikleyen birden çok sembol tek an). Arka uç dosyaları: `.php|.ts|.js|.mjs|.py|.rb|.go`; test/migration/`lang`/locales/seeders/fixtures ve şablon dosyaları hariç. Kontrol satırı: `limitColumns` ya da `/quota|exceeded|over_limit|PlanLimit|max_\w+|\w+_limit\b/i`, **hariç** `->limit\(|\.limit\(|memory_limit|max_length|max_execution|rate|throttle|upload|per_page`. Ret: kontrol satırı ya da sonraki 3 satır.
  - `kind` (öncelik validation > abort > exception > return):

| kind | php | js/ts | py | rb | go |
|---|---|---|---|---|---|
| validation | `ValidationException` | `ValidationError` | `ValidationError` | `errors.add` | — |
| abort | `abort(40[23]` | `res.status(40[23]`, `error(40[23]`, `createError({ statusCode: 40[23]` | `PermissionDenied`, `HttpResponseForbidden`, `status=40[23]` | `head :(forbidden\|payment_required)`, `status: :(forbidden\|payment_required)` | `StatusForbidden\|StatusPaymentRequired` |
| exception | `throw new` | `throw ` | `raise ` | `raise ` | — |
| return | `return … (error\|fail)` | aynı | aynı | — | `return … err` |
  - `confidence: 'plan'` — `limitColumns` eşleşmesi ya da ±3 satırda `plan|subscription|tier|quota`; aksi `'düşük'` (sinyale girmez).
  - UI: ret satırındaki ilk tırnaklı argüman ve sınıf adı (genel adlar `Exception|Error|ValidationError|RuntimeException|HttpException` ve <4 karakter **aranmaz**) frontend/şablon dosyalarında (`adapterFor` dönen) ve i18n değer/anahtarlarında `includes` ile aranır. **Herhangi** bir isabetin ±15 satırında `/pricing|billing|upgrade|plans|abonelik|yukselt/i` geçen bağlantı → `yükseltme` (`upgrade_route` = rota adı/yolu); isabet var, bağlantı yok → `genel-hata`; isabet yok ve kind `abort|validation` → `genel-hata`; aksi `bulunamadı`.

Fixture: `ProjectLimiter.php` `if ($count >= $plan->max_projects) {` / `throw new PlanLimitExceeded('projects.limits.sites_exceeded');`. `LimitNotice.tsx` `t('projects.limits.sites_exceeded')`, 3 satır altında `<Link href={route('billing.plans')}>`. `BackupScheduler.php` `if ($used >= $plan->backup_limit) { abort(403, 'Backup limit reached'); }`. `ReportQuery.php` `$rows = $q->limit(10)->get(); if (!$rows) { throw new RuntimeException('empty'); }`. `limits.py` `if count >= plan.max_projects:` / `raise PermissionDenied("Project limit reached")`.

- [ ] **Testler:** `limit yükseltme yolu` (`check.symbol 'max_projects'` → `kind exception`, `ui yükseltme`, `upgrade_route 'billing.plans'`, `confidence plan`); `abort genel hata` (`backup_limit` → `abort`, `genel-hata`); `panel-mini tam iki an` (`length === 2`; ReportQuery yok); `python limit anı` (django-mini → `lang py`, `kind abort` (`raise PermissionDenied` hem exception hem abort eşleşir; öncelik abort), `ui genel-hata`); `ruby ve go ret desenleri` (bellek içi: `raise PlanLimitError if count >= plan.max_projects` → `exception`/`rb`; Go `if n > p.MaxProjects { http.Error(w, "limit", http.StatusPaymentRequired)` + limitColumns `['MaxProjects']` → `abort`); `plan bağlamı olmayan limit düşük güvenli` (bellek içi `if ($x > $max_items) { throw new LogicException('too many'); }` → `confidence 'düşük'`); `özel karakterli hata anahtarı çökertmez` (`throw new X('limits.max(sites)')` → `doesNotThrow`); `ret olmayan karşılaştırma anı değil` (`nextjs-saas/app/dashboard/limits.ts` → 0).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: limit moments across languages`.

### Task 7: İlk ekran (kayıt sonrası yönlendirme)
**Files:** `scripts/lib/panel.mjs`, fixture `panel-mini/app/Http/Controllers/Auth/RegisteredUserController.php`, `sveltekit-mini/src/routes/register/+page.server.ts`, `tests/panel.test.mjs`

**Interfaces:**
- `firstScreen({ files, rd, routes, stack }) -> { after_signup: string|null, file: string|null, via: string|null, candidates: string[], shows: { onboarding, primary_action, paywall: boolean }, event: 'first_value_reached' }`
  - Kayıt işleyicisi: rota `name` ya da yolu `/register|signup|sign-up|kayit|join/` (yöntem `post|any|page|handler`). Laravel `[X::class,'m']` → `X.php`; Fortify `config/fortify.php` `'home'`; Django görünümü (Task 2 çözümü) ya da `LOGIN_REDIRECT_URL`/`ACCOUNT_SIGNUP_REDIRECT_URL`; Rails `after_sign_up_path_for` / `RegistrationsController`; SvelteKit `register/+page.server.ts`; Next `api/auth/register/route.ts`, `register/page.tsx`, next-auth `callbackUrl`; Express `post('/register'` işleyicisi.
  - `REDIRECT_ADAPTERS` (`via`): laravel `redirect()->route('ad')`, `to_route('ad')`, `redirect('/yol')`, `->intended(route('ad'))`, `RouteServiceProvider::HOME`; django `redirect('ad'|'/yol')`, `reverse('ad')`, `*_REDIRECT_URL = '/yol'`; rails `redirect_to x_path` (→ ad `x`), `redirect_to '/yol'`; express `res.redirect('/yol')`; sveltekit `redirect(30\d, '/yol')`; nuxt `navigateTo('/yol')`; next `redirect('/yol')`, `router.(push|replace)('/yol')`, `callbackUrl: '/yol'`; ortak `window.location(.href)? = '/yol'`, `navigation.(navigate|replace|reset)`. Ad → `routes[].name`; yol → `routes[].path` (sondaki `/` normalize). Sayfa → rota `page`.
  - Çözülemezse `after_signup: null`, `candidates` = işleyici dosyaları + adı `dashboard|home|welcome|onboarding` olan panel sayfaları.
  - `shows`: onboarding `onboarding|welcome|getting.?started|checklist|setup|kurulum` (ad/içerik); primary_action = adaptör `action`; paywall = `after_signup` ya da sayfanın ilk bağlantı hedefi `/checkout|billing|subscribe|pricing|plans|odeme|abonelik/`.

Fixture: Laravel controller `return redirect()->route('billing.checkout');`; SvelteKit `throw redirect(303, '/onboarding');`.

- [ ] **Testler:** `kayıt sonrası ödeme duvarı` (panel-mini → `after_signup '/app/billing/checkout'`, `file` `pages/app/Checkout.tsx` ile biter, `via 'laravel'`, `shows.paywall true`); `sveltekit onboarding` (`'/onboarding'`, `via 'sveltekit'`, `onboarding true`, `paywall false`); `django ad çözümü` (`'/projects/'`, `via 'django'`); `rails yol yardımcısı` (bellek içi `redirect_to dashboard_path` + rota `{ name: 'dashboard', path: '/dashboard' }` → `'/dashboard'`); `çözülemeyen kayıt yönlendirmesi` (nextjs-saas → `null`, `candidates.length > 0`).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: first screen after signup across stacks`.

### Task 8: Ödemesiz yol (`free_path`)
**Files:** `scripts/lib/panel.mjs`, fixture `panel-mini/config/plans.php`, `tests/panel.test.mjs`

**Interfaces:**
- `freePath({ files, rd, gates }) -> { value: 'evet'|'hayır'|'bilinmiyor', evidence: string|null }` (Task 9'da `first_screen.free_path`/`free_path_evidence` olarak birleşir).
  - Kaynaklar: `database/seeders/*Plan*`, `db/seeds.rb`, `**/fixtures/*plan*.json` (test klasörleri hariç), `config/(plans|pricing|billing).*`, `settings.py` `PLANS =`. Kaynak **plan sıralamıyorsa** (≥2 plan adı/anahtarı yoksa) ya da kaynak yoksa → `bilinmiyor`.
  - `free|trial|deneme|ücretsiz|ucretsiz` adlı plan + açık (`is_active|active|enabled` doğru, `env('X', true)`, `True`) ya da `trial_days|trialDays|trial_period_days` > 0 → `evet`; böyle plan var ama kapalı (`false`, `env('X', false)`, `False`) ya da `gates.items`'ta anahtarı plan adını içeren ve `value === 'false'`/`kind 'env-flag'` olan kapı → `hayır`; plan sıralanıyor ama ücretsiz/deneme yok → `hayır`.

Fixture: `config/plans.php` `'free' => ['active' => (bool) env('FREE_PLAN_ENABLED', false), 'max_projects' => 1]`, `'pro' => ['active' => true]`.

- [ ] **Testler:** `kapalı ücretsiz plan` (panel-mini → `hayır`, kanıt `config/plans.php:`); `plan sıralamayan billing ayarı bilinmiyor` (bellek içi `config/billing.php` `['currency' => 'usd']` → `bilinmiyor`); `deneme günü evet` (`'pro' => ['trial_days' => 14], 'team' => [...]` → `evet`); `kaynak yok` (nextjs-saas → `bilinmiyor`).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: free path tri-state`.

### Task 9: Terim kayması
**Files:** `scripts/lib/terms.mjs`, `tests/terms.test.mjs`

**Interfaces:**
- `textLang(text, hint?) -> 'tr'|'en'` — ipucu (i18n dili) varsa o; yoksa `[çğıöşüÇĞİÖŞÜ]` → `tr`, aksi `en`.
- `stem(word, lang)`: tr → sırayla, kalan ≥4 harf oldukça: iyelik+çoğul zinciri `(ler|lar)?(imiz|ımız|iniz|ınız|leri|ları)?(i|ı|u|ü|e|a|de|da|te|ta|den|dan|ten|tan|nin|nın|in|ın|yi|yı)?$` atılır (çoğul tek başına da: `projeler → proje`); en → `ies$→y`, `s$` (≥5 harf); TR ekleri İngilizceye uygulanmaz.
- `nounCandidates(items: Array<{text, lang}>, limit = 30) -> Array<{ term, lang, count }>` — `norm`, ≥4 harf, durak listesi (TR: `için ile veya daha çok tüm her gibi olan olarak sizin bizim kadar sonra önce şimdi hemen değil tıkla`; EN: `with your from that this have will more than into free start just click`), sayılar hariç; dil başına sayım; sıra sayı azalan, alfabetik.
- `termDrift({ storefrontTexts, panelTexts, glossary }) -> { storefront_top, missing_in_panel: string[], panel_only: string[], skipped?: 'vitrin metni yok'|'panel metni yok', event: 'first_value_reached' }` — karşılaştırma **dil başına**, kök eşitliğiyle (alt dize değil). `missing_in_panel`: vitrinde sayısı ≥2 ve aynı dilde panel metni varken panelde kökü hiç geçmeyen; sözlük eşinin panel karşılığı geçiyorsa geçmiş sayılır. `panel_only`: panelde ≥3, vitrinde yok; ≤10; bilgi amaçlı (sinyale girmez).
- `readGlossary(outDir) -> Array<[string,string]>` — `- storefront: X / panel: Y`; yok/bozuk → `[]`.

- [ ] **Testler:** `kök birleştirme` (`[{text:'Projeler hazır',lang:'tr'},{text:'Projelerinizi yönetin',lang:'tr'},{text:'proje',lang:'tr'}]` → ilk `{ term: 'proje', count: 3 }`); `ayrılma eki` (`stem('yedekten','tr') === 'yedek'`, `stem('yedekleriniz','tr') === 'yedek'`); `ingilizceye türkçe ek uygulanmaz` (`stem('upgrade','en') === 'upgrade'`, `stem('projects','en') === 'project'`); `vitrin terimi panelde yok` (vitrin "Otomatik yedek her gün", "Yedek geri yükleme", "proje yedek"; panel "Snapshot listesi", "snapshot al", "snapshot sil" → `missing_in_panel` `yedek`, `panel_only` `snapshot`); `sözlük eşi geçmiş sayılır`; `diller karışmaz` (vitrin en "Unlimited backups backups", panel tr "Yedekler" → `missing_in_panel` boş, en panel metni yok); `vitrin metni yoksa terim denetimi atlanır`; `bozuk sözlük yok sayılır` (`"::: [[["` → `[]`).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: storefront-panel term drift per language`.

### Task 10: Açık kapsam (izin listesi)
**Files:** `scripts/lib/panel.mjs` (`coverageOf`), `scripts/lib/panel-patterns.mjs` (`UNSUPPORTED_TEMPLATE`, adaptör kapsam tabloları), fixture `tests/fixtures/panel-mini-twig/` (`composer.json` `symfony/framework-bundle`, `templates/dashboard/projects.html.twig`, `translations/messages.tr.yml`, `src/Controller/ProjectController.php`), `tests/panel-scan.test.mjs`

**Interfaces:**
- `coverageOf({ files, stack, pages, routes, firstScreen, terms, trust }) -> { stack: string[], adapters: { templates: string[], routes: string[], redirect: string|null, limits: string[] }, skipped: Array<{ part: 'all'|'pages'|'empty_states'|'limit_moments'|'first_screen'|'terms'|'trust_entries', reason }> }`
  - `adapters.templates`: tüm aday dosyalarda eşleşen adaptör kimlikleri (yalnız kümedeki sayfalarda değil).
  - `all` / `panel yok (API-only)`: yığında yalnız API çerçevesi (Express/Fastify/Hono/NestJS/FastAPI/Flask, `api` arketipi) ve hiçbir adaptör dosyası yok → diğer bölümler hesaplanmaz, panel sinyalleri yok.
  - `pages` / `panel sayfası bulunamadı (<frameworkler>)`: API-only değil ve `pages.length === 0`.
  - `empty_states` / `şablon dili desteklenmiyor: <uzantılar>`: `UNSUPPORTED_TEMPLATE` = `\.(twig|hbs|handlebars|cshtml|razor|liquid|ejs|pug|njk|heex|leex|haml|slim|tmpl|gohtml|jsp|ftl|component\.html)$` eşleşen dosya var; ayrıca yığın bilinmezken `templates/*.html` → `html şablonu (yığın belirsiz)`.
  - `first_screen` (ve rota auth): yığında rota adaptörü olmayan framework (Remix, Astro, Angular, Symfony, Phoenix, Spring, ASP.NET, Fastify, Hono, NestJS, FastAPI, Flask, Expo Router, Go) → `rota adaptörü yok: <ad>`; `after_signup === null` → `kayıt yönlendirmesi izlenemedi`.
  - `limit_moments` / `limit adaptörü yok: <dil>`: `stack.languages`'ta tabloda olmayan dil (java, kotlin, csharp, elixir, rust, swift).
  - `terms`: `config/locales/*.yml`, `translations/*.yml`, `locale/**/*.po`, `lib/l10n/*.arb`, `*.xlf` → `i18n biçimi okunmadı: <biçimler>`; `terms.skipped` varsa o.
  - `trust_entries` / `düzen/menü dosyası bulunamadı`: `checked_files === 0`.
- Sinyal `panel-coverage-gap` (1): `all` dışı `skipped` varsa; metin: "bu bölümler 0 değil, kontrol edilmedi: ajan elle doğrulasın" + nedenler.

- [ ] **Testler:** `api-only panel yok` (`scan('api-only')` → `skipped[0]` `{ part: 'all', reason: 'panel yok (API-only)' }`, panel sinyali yok); `desteklenmeyen şablon dili kapsam açığı olarak yazılır` (`panel-mini-twig` → `empty_states` `/twig/`, `first_screen` `/Symfony/`, `panel-coverage-gap` var); `okunmayan i18n biçimi kapsamda` (aynı → `terms` `/yml/`); `mobil ekranlar` (`scan('mobile-expo')` → `adapters.templates` `jsx` içerir, `pages[0].why === 'mobil-ekran'`); `çözülemeyen yönlendirme kapsamda` (nextjs-saas → `first_screen` öğesi).
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: explicit panel coverage, no silent zeros`.

### Task 11: Tarayıcı entegrasyonu — `panel_surfaces`, sinyaller, özet
**Files:** `scripts/lib/panel.mjs` (`buildPanelSurfaces`), `scripts/scan-workspace.mjs`, `tests/panel-scan.test.mjs`

**Interfaces:**
- `buildPanelSurfaces({ surfaces, routes, files, rd, limitColumns, gates, stack }) -> { pages, empty_states, limit_moments, first_screen (free_path dahil), trust_entries, coverage, counts }` — **`scan()` içinde** (dosya listesi ve `read` elde iken) çağrılır; `empty_states` ≤40, `limit_moments` ≤30, `counts` kırpmadan önce.
- Aynı yerde metin derlemleri: `_storefront_texts: Array<{text, lang}>` (vitrin ad alanları `STOREFRONT_NS_RE` — panel sayfalarında tam anahtarı geçenler hariç — + vitrin sayfalarının adaptör `text` metni) ve `_panel_texts` (diğer ad alanları; `validation|auth|passwords|pagination` hariç; vitrinden panelde kullanılan anahtarlar; panel sayfalarının gömülü metni).
- Landing ve `--url` taramasından sonra: `storefrontTexts` = `primary` ∪ `landing` ∪ `liveSite.pages[]` (`title`, `headings`, `claim_candidates[].text`); `primary.panel_surfaces.terms = termDrift(...)`; `coverageOf` terim kısmıyla güncellenir; sonra `quickSignals` (sıra değişir); iç alanlar yazmadan silinir.
- Sinyaller: `panel-empty-no-action` (2) — `why` `panel-yüzeyi|auth-rota` olan sayfalarda `empty_branch !== 'var+eylem'` (≤5 ad); `limit-no-upgrade-path` — `ui 'genel-hata'` ve `confidence 'plan'` → 3, yalnız `bulunamadı` → 1 "doğrula"; `paywall-before-value` — `shows.paywall && free_path !== 'evet'`, `bilinmiyor` → 1 "doğrula"; `term-drift` (1) — vitrin sayısı ≥3 olan en az bir `missing_in_panel` terimi; `panel-no-help` (1) — dört alan `false` ve `checked_files > 0`; `panel-coverage-gap` (Task 10).
- Özet `## Panel yüzeyleri`: sayfalar (neden ve adaptöre göre), boş durum dağılımı, limit (`ui` × `confidence`), ilk ekran (`after_signup`, `via`, paywall, free_path), terimler (eksik ilk 5 / `skipped`), güven, **kapsam** (adaptörler + atlananlar).

- [ ] **Testler:** `panel_surfaces yazılır` (panel-mini → `counts.pages >= 7`, `first_screen.shows.paywall true`, `first_screen.free_path 'hayır'`, `limit_moments.length === 2`); `sinyaller` (`paywall-before-value` 3, `limit-no-upgrade-path` 3, `panel-empty-no-action` 2, `term-drift` 1 var; `panel-no-help`, `panel-coverage-gap` yok); `terim kayması` (`terms.missing_in_panel.includes('yedek')` — vitrin "yedek" 4 kez: marketing.php ×2 + Home.tsx ×2); `bilinmiyor iken önem 1` (panel-mini kopyası, `config/plans.php` silinir → `paywall-before-value` `severity 1`, `/doğrula/`); `çözülemeyen ilk ekranda ödeme duvarı sinyali yok` (nextjs-saas); `--landing yalnız-landing terimi` (`scanDir(copy, ['--landing', nextjsDir])` → `terms.storefront_top.some(t => t.term === 'unlimited')`); `her yüzey olayı ölçüm planında var` (`panel_surfaces` içindeki tüm `event` değerleri `tracking.mjs` şablon olay adlarında); `özet bölümü` (`## Panel yüzeyleri`); var olan testler yeşil.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: panel_surfaces, signals and summary`.

### Task 12: Skill 07, tasarım brief'i, orkestratör, belgeler, sürüm
**Files:** Create `skills/07-panel-growth-surfaces/SKILL.md`, `templates/team/design-brief.md`; Modify `connectors/trusted-skills.json`, `skills/00-compass-orchestrator/SKILL.md`, `skills/00-compass-orchestrator/references/output-contract.md`, `README.md`, `README.tr.md` (varsa; skill listesi), `docs/01-kapsam-matrisi.md` (43 ✅; 39 notu; 13 ve 14 notlarına "panel içeriği: 07"), `package.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` (`metadata.version`), `scripts/scan-workspace.mjs` (`VERSION = '0.4.0'`), `tests/skills.test.mjs`

**İçerik kararları:**
- Frontmatter `name: growth-compass-panel-surfaces`. Girdi `panel_surfaces`, `tracking_plan`, `02-audience-pains.md`, `01` hükümleri, `strategy-map.md`. Adımlar: **önce `coverage`** (atlanan bölümleri ajan kendi okumasıyla tamamlar, raporda "tarayıcı kapsamı dışı, elle doğrulandı" işaretler) → adayları doğrula (koşullu render; yeni hesapta gerçekten boş mu — yalnız kullanıcının kendi verisini listeleyen ekran; `confidence: 'düşük'` limitler ve `bulunamadı` UI elle) → hüküm → öneri → ölçüm bağı → devir.
- Hüküm sözlüğü `SÜRDÜRÜYOR / ZAYIF / KOPUK / KAPILI` (KAPILI: öneri kapının sahibine, `waits_for`). ≤10 bulgu. Kapalı/yasak yetenek önerilmez. Örnekler yığından bağımsız.
- Çıktı `.growth-context/07-panel-surfaces.md`: Yönetici özeti · Kapsam (tarayıcı + elle) · Yüzey tablosu `| yüzey | ekran (dosya:satır) | hüküm | kanıt | ölçüm olayı | ICE | öneri |` · İlk ekran yolu (kayıt → ilk ekran → ilk değer; ödemesiz yol; `bilinmiyor` → sahibe soru) · Terim sözlüğü önerisi (`glossary.yaml`) · Canlıda doğrula (rota + beklenen durum; yalnız kullanıcının sohbette adını verdiği test ortamında, test hesabıyla) · Tasarım devri. Görevler `TASKS.md`'ye, her biri `growth-compass ledger add --metric <olay>` önerisiyle.
- `design-brief.md`: ekran, kullanıcının o andaki durumu, vitrin vaadi (kayıt satırı kimliği), mevcut davranış (kanıt), istenen sonraki adım, ölçüm olayı, kısıtlar, yığın (`coverage.stack`).
- `trusted-skills.json`: yeni ihtiyaç açılmaz; var olan girişlere sinyal eklenir — `visual-design` ← `panel-empty-no-action`, `panel-no-help`, `term-drift`; `cro` ← `paywall-before-value`; `pricing` ← `limit-no-upgrade-path`. `cro` girişinin `skills` listesine `marketing-skills:onboarding`, `pricing` girişine `marketing-skills:paywalls` eklenir (yoksa).
- Orkestratör: `Adım 4c Panel yüzeyleri → 07-panel-surfaces.md (skills/07-...) (Aktivasyon ya da Gelir en zayıf 3 halkadaysa quick modda da; ≤10 bulgu; coverage.skipped elle tamamlanır)`.

- [ ] **Testler:** `07 skill adı, hüküm sözlüğü, kapsam ve devir` (`name`; `SÜRDÜRÜYOR`, `KOPUK`, `KAPILI`, `coverage`, `07-panel-surfaces.md`, `design-brief.md`, `/canlıda doğrula/i`; şablon dosyası var); `orkestratör 07'yi çağırır` (orchestrator `/07-panel-growth-surfaces/`, output-contract `07-panel-surfaces.md`); `panel sinyalleri devre bağlı` (beş panel sinyalinin her biri bir `handoffs[].signals`'ta; `need` sayısı artmamış); `README skill listesi 07'yi içerir`; `sürüm her yerde aynı` → `0.4.0`.
- [ ] Kırmızı → yaz → `npm test` yeşil → `git grep` sızıntı kontrolü → commit `v0.4.0: panel growth surfaces skill, design brief, orchestrator step`.
