# v0.4 Panel Büyüme Yüzeyleri — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (kullanıcı native yürütmeyi seçti). Steps use checkbox syntax.

**Goal:** Tarayıcıya **ekosistemden bağımsız** `workspace.panel_surfaces` (boş durumlar, limit anları, terim kayması, ilk ekran, güven girişleri, açık kapsam) ve onu doğrulayıp hükmeden `07-panel-growth-surfaces` skill'ini eklemek.
**Architecture:** Genel çekirdek + adaptörler. Şablon dili adaptörleri (`scripts/lib/panel-patterns.mjs`: liste / boş dal / eylem / metin desenleri), rota adaptörleri (`scripts/lib/routes-extra.mjs`: Django, Rails, SvelteKit, Nuxt; Laravel/Next/Express `scan-workspace.mjs`'te kalır), yönlendirme adaptörleri (`panel.mjs` içinde tablo). Çekirdek (`scripts/lib/panel.mjs`, `scripts/lib/terms.mjs`) adaptörden gelen eşleşmelerle çalışır ve neye **bakamadığını** `coverage` alanında yazar. Panel, landing ve `--url` taramasından sonra hesaplanır.
**Tech Stack:** Node ≥20, ESM, `node:test`, sıfır bağımlılık.
**Spec:** `docs/superpowers/specs/2026-12-05-v04-panel-buyume-yuzeyleri-design.md` (bölüm "Ekosistem kapsamı" kullanıcı kararıyla 2026-12-05 eklendi)

## Global Constraints
- Sıfır bağımlılık; Node ≥20; her tarayıcı özelliği fixture + test; önce kırmızı test.
- **Ekosistem genelliği:** hiçbir bölüm tek bir framework'e bağlı yazılmaz; desen her zaman bir adaptör tablosundan gelir. Desteklenen şablon dilleri: `jsx` (React, Inertia, Next, React Native/Expo), `vue` (Vue, Nuxt, Inertia-Vue), `svelte` (Svelte, SvelteKit), `blade`, `django` (Django/Jinja şablonları), `erb` (Rails), `dart` (Flutter). Rota/yönlendirme: Laravel, Next.js, Express, Django, Rails, SvelteKit, Nuxt.
- **Sessiz sıfır yasak:** desteklenmeyen ya da izlenemeyen her bölüm `coverage.skipped[]`'e `{ part, reason }` olarak yazılır; sayısı 0 olan bir bölüm ancak o bölüm gerçekten kontrol edildiyse 0'dır.
- `detectSurfaces` çıktısı **değişmez**; panel kümesi yalnız `panel.mjs` içinde genişler, her sayfa giriş nedenini (`why`) taşır.
- Her aday `evidence: "dosya:satır"` taşır; kanıtsız aday üretilmez.
- `free_path` üç değerli: `'evet' | 'hayır' | 'bilinmiyor'`; `bilinmiyor` iken `paywall-before-value` önem 1 "doğrula" notudur.
- Sinyaller ve önem: `panel-empty-no-action` (2), `limit-no-upgrade-path` (3), `paywall-before-value` (3; bilinmiyor → 1), `term-drift` (1), `panel-no-help` (1), `panel-coverage-gap` (1).
- Hüküm sözlüğü (yalnız skill): `SÜRDÜRÜYOR · ZAYIF · KOPUK · KAPILI`. Rapor en fazla 10 bulgu, kalanı sayı.
- Vitrinde kapalı/kayıtta yasak yetenek panelde "aç" diye önerilmez.
- Tarayıcı ağ çağrısı yapmaz; tarayıcı otomasyonu yok (canlı gezinti yalnız "canlıda doğrula" adımı).
- Fixture'lar genel/uydurma ("proje", "yedek", "fatura"); özel test projelerinden kimlik/cümle/yol yok (commit öncesi `git grep`).
- Commit'lerde Claude yazar satırı yok.

## Review Focus
1. Desteklenmeyen şablon dili (`.twig`, `.hbs`, `.cshtml`, `.liquid`) panel klasöründe → `coverage.skipped` `şablon dili desteklenmiyor: twig` yazar, `empty_states` "0 sorun" gibi görünmez, `panel-coverage-gap` çıkar. Test: Task 9 `desteklenmeyen şablon dili kapsam açığı olarak yazılır`.
2. Boş dal sayfada değil, sayfanın import ettiği **yerel** bileşende → yine bulunur (tek seviye). Test: Task 4 `içe aktarılan yerel bileşendeki boş dal sayılır`.
3. Kayıt yönlendirmesi çözülemez (closure, JSON dönen API, bilinmeyen yığın) → `after_signup: null`, `candidates[]`, `coverage.skipped` `kayıt yönlendirmesi izlenemedi`, `paywall-before-value` yok. Test: Task 6 `çözülemeyen kayıt yönlendirmesi`.
4. Regex'e özel karakterli hata anahtarı/sınıf adı → çökme yok (`includes`). Test: Task 5 `özel karakterli hata anahtarı çökertmez`.
5. Vitrin metni yok / sözlük bozuk / i18n biçimi okunmuyor (`.yml`, `.po`, `.arb`) → atlanır ve `coverage`'a yazılır, tarama sürer. Testler: Task 7 `vitrin metni yoksa terim denetimi atlanır`, `bozuk sözlük yok sayılır`; Task 9 `okunmayan i18n biçimi kapsamda`.

---

### Task 1: Laravel temelleri — rota adı/auth, PHP dil dosyaları, `panel-mini` fixture'ı, `.erb`
**Files:**
- Create: `tests/fixtures/panel-mini/` (composer.json `laravel/framework`, package.json `@inertiajs/react`+`react`, `routes/web.php`, `lang/tr/projects.php`, `lang/tr/marketing.php`, `resources/js/pages/marketing/Home.tsx`), `scripts/lib/terms.mjs` (bu görevde yalnız `parseLangPhp`), `tests/panel-scan.test.mjs`, `tests/terms.test.mjs`
- Modify: `scripts/scan-workspace.mjs` (`TEXT_EXT` += `.erb`, `.svelte` zaten var; `detectRoutes` Laravel kısmı; `detectI18n`)

**Interfaces:**
- Produces: route öğesi ek alanlar `name?: string` (aynı ifadede `->name('x')`; grup ad önekleri yok sayılır) ve `auth: boolean` (rota `Route::middleware([...auth|verified...])->…->group(function` ya da `Route::group(['middleware' => …], function` bloğunda veya aynı ifadede `->middleware('auth…')`). Next.js rotaları: yol parçalarında `(app)`, `(dashboard)`, `dashboard`, `account`, `settings` varsa `auth: true`. Express: `auth: false` (bilinmiyor; `coverage` Task 9'da).
- Produces: `parseLangPhp(text: string) -> Record<string,string>` — `'anahtar' => 'metin'`, iç içe `'grup' => [` → `grup.anahtar`; `"` tırnak da; ayrıştırılamayan satır atlanır; asla throw etmez.
- Produces: `detectI18n` `lang/<dil>/<ns>.php` dosyalarını `_raw[dil][ns] = { file, keys }` olarak ekler.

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
Route::get('/workspace', fn () => inertia('Workspace'))->middleware('auth')->name('workspace');
```
`lang/tr/projects.php`: `'empty' => 'Henüz proje yok'`, `'title' => 'Projeler'`, `'limits' => ['sites_exceeded' => 'Proje sınırına ulaştınız']`. `lang/tr/marketing.php`: `'hero' => 'Projelerinizi dakikalar içinde yayına alın'`, `'backup' => 'Her proje için otomatik yedek'`, `'restore' => 'Yedekten tek tıkla geri dönün'`.

- [ ] **Testler:**
  - `rota adı ve auth alanı` (panel-scan): `/app/projects` → `name === 'projects.index'`, `auth === true`; `/` → `auth === false`, `name` yok; `/workspace` → `auth === true`.
  - `lang PHP dosyaları i18n'e girer`: `w.i18n.namespaces.tr.projects.key_count === 3`.
  - `parseLangPhp` (terms): `"<?php return ['a' => 'Bir', 'g' => ['b' => \"İki\"], 'x' => fn() => 1];"` → `{ a: 'Bir', 'g.b': 'İki' }`; `'bozuk <?php [[['` → `{}`.
- [ ] Kırmızı → uygula → `npm test` yeşil (var olan 116 korunur) → commit `scanner: route names and auth flag, Laravel lang PHP files`.

### Task 2: Rota adaptörleri — Django, Rails, SvelteKit, Nuxt
**Files:** Create `scripts/lib/routes-extra.mjs`, `tests/routes-extra.test.mjs`, fixture `tests/fixtures/django-mini/`, `tests/fixtures/sveltekit-mini/`; Modify `scripts/scan-workspace.mjs` (`detectRoutes` sonuna dört adaptörün çıktısı eklenir).

**Interfaces:**
- Produces (hepsi `(files: string[], rd: (f) => string|null) -> Route[]`, Route = `{ method, path, file: 'dosya:satır'|dosya, kind: 'web'|'api', name?, auth: boolean, page?: string }`):
  - `djangoRoutes`: `urls.py` içinde `path('x/', view, name='n')` / `re_path`; `include('app.urls')` önekleri **tek seviye** birleşir; `app_name = 'p'` → ad `p:n`. `auth`: görünüm fonksiyonu `@login_required` ya da sınıf `LoginRequiredMixin` (görünüm adı `views.x` → aynı uygulamanın `views.py`'sinde aranır). `page`: görünümde `render(request, 'tpl.html')` → `templates/` altında dosya.
  - `railsRoutes`: `config/routes.rb` `get 'x', to: 'c#a', as: 'n'`, `resources :projects` (index/new/show yolları, ad `projects`, `new_project`), `authenticate :user do … end` bloğu → `auth: true`; ayrıca controller'da `before_action :authenticate_user!` → o controller'ın rotaları `auth: true`. `page`: `app/views/<controller>/<action>.html.erb` varsa.
  - `sveltekitRoutes`: `src/routes/**/+page.svelte` → yol (grup `(x)` parçaları atılır, `[id]` → `:id`); `+server.ts` → `kind: 'api'`. `auth`: yol grubu `(app)|(dashboard)|(auth-required)|(protected)` ya da üst klasörlerde `+layout.server.(ts|js)` içinde `redirect(` + `login`. `page` = dosyanın kendisi.
  - `nuxtRoutes`: `pages/**/*.vue` (Nuxt yığınında) → yol (`index` atılır, `[id]` → `:id`); `auth`: dosyada `definePageMeta({ … middleware: 'auth' … })` (dizi de). `page` = dosya.

Fixture `django-mini` (genel): `requirements.txt` `django`; `config/urls.py` `path('', include('projects.urls'))`, `path('accounts/signup/', views.signup, name='signup')`; `projects/urls.py` `app_name = 'projects'`, `path('projects/', views.project_list, name='list')`, `path('projects/new/', views.project_create, name='create')`; `projects/views.py` `@login_required def project_list(request): return render(request, 'projects/list.html', …)`; `templates/projects/list.html`. `sveltekit-mini`: `package.json` `@sveltejs/kit`; `src/routes/(app)/projects/+page.svelte`, `src/routes/(app)/onboarding/+page.svelte`, `src/routes/register/+page.server.ts`, `src/routes/+page.svelte` (vitrin).

- [ ] **Testler:**
  - `django adları ve login_required` (scan django-mini): `/projects/` → `name === 'projects:list'`, `auth === true`, `page === 'templates/projects/list.html'`.
  - `rails resources ve authenticate` (birim, bellek içi `rd`): `resources :projects` + `authenticate :user do` bloğunda → `/projects` ad `projects`, `/projects/new` ad `new_project`, `auth === true`; bloğun dışındaki `get 'pricing', to: 'pages#pricing', as: 'pricing'` → `auth === false`.
  - `sveltekit grupları` (scan sveltekit-mini): `/projects` → `auth === true`, `page` `src/routes/(app)/projects/+page.svelte`; `/` → `auth === false`.
  - `nuxt definePageMeta` (birim): `pages/projects/index.vue` içinde `definePageMeta({ middleware: ['auth'] })` → yol `/projects`, `auth === true`.
  - Var olan laravel/next/express rota testleri yeşil kalır.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: Django, Rails, SvelteKit and Nuxt route adapters`.

### Task 3: Şablon dili adaptörleri
**Files:** Create `scripts/lib/panel-patterns.mjs`, `tests/panel-patterns.test.mjs`

**Interfaces:**
- Produces: `TEMPLATE_ADAPTERS: Array<{ id: 'jsx'|'vue'|'svelte'|'blade'|'django'|'erb'|'dart', test: (file) => boolean, list: RegExp, empty: RegExp, action: RegExp, text: RegExp, imports: RegExp|null }>` ve `adapterFor(file: string) -> adapter|null`.
- Desenler (başlangıç; uygulayıcı genişletebilir, daraltamaz):
  - `jsx` (`.tsx|.jsx`, `.js` yalnız `screens|pages|app|components` altında): list `\.map\(|<FlatList|<SectionList|<Table|<DataTable`; empty `\.length\s*===\s*0|!\w+(\?\.)?\.length|isEmpty|<Empty\w*|ListEmptyComponent`; action `<Link|href=|route\(|<Button|router\.(visit|push)|navigation\.navigate|onPress=`.
  - `vue` (`.vue`): list `v-for=`; empty `v-if="!\w+(\?\.)?\.length|\.length\s*===\s*0|v-else|<Empty\w*`; action `<(router-)?link|<RouterLink|<NuxtLink|href=|navigateTo\(|route\(|<button`.
  - `svelte`: list `\{#each`; empty `\{:else\}|\.length\s*===\s*0`; action `href=|goto\(|<button|<a `.
  - `blade` (`.blade.php`): list `@foreach|@forelse`; empty `@empty|@if\s*\(\s*\$\w+->isEmpty|count\(\$\w+\)\s*===?\s*0`; action `href=|route\(|<button|<x-button`.
  - `django` (`templates/**.html`, `.jinja`, `.j2`): list `\{%\s*for\b`; empty `\{%\s*empty\s*%\}|\{%\s*if\s+not\s+\w+|\|length\s*==\s*0`; action `\{%\s*url\b|href=|<button`.
  - `erb` (`.html.erb`): list `\.each\b|render\s+@?\w+s\b`; empty `\.empty\?|\.blank\?|\.none\?|\.any\?`; action `link_to|button_to|href=|_path\b`.
  - `dart` (`.dart` `lib/` altında): list `ListView|GridView|\.map\(`; empty `\.isEmpty|\.length\s*==\s*0`; action `onPressed:|onTap:|Navigator\.|context\.(go|push)`.
  - `text`: dile göre gömülü görünür metin (JSX/Vue/Svelte/HTML `>metin<`, Dart `Text\('metin'\)`); `imports`: jsx/vue/svelte için göreli `import … from '(\.|@/)…'`, diğerleri `null`.
- Produces: `UNSUPPORTED_TEMPLATE = /\.(twig|hbs|handlebars|cshtml|razor|liquid|ejs|pug|njk)$/` (Task 9 kapsam için).

- [ ] **Testler (tablo güdümlü, her dil için bellek içi örnek):** `her şablon dili liste/boş/eylem desenini tanır` — her adaptör için bir örnek metinde `list`, `empty`, `action` eşleşir ve `adapterFor` doğru `id` döner: `a.tsx`→jsx, `screens/Home.js`→jsx, `x.vue`→vue, `+page.svelte`→svelte, `x.blade.php`→blade, `templates/x.html`→django, `x.html.erb`→erb, `lib/screens/x.dart`→dart, `x.twig`→`null`; `RN FlatList ListEmptyComponent boş dal sayılır`; `Flutter isEmpty ve onPressed`.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: template language adapters for panel patterns`.

### Task 4: Panel sayfa kümesi, boş durumlar, güven girişleri
**Files:** Create `scripts/lib/panel.mjs`, `tests/panel.test.mjs`; fixture sayfaları `panel-mini/resources/js/pages/app/{Projects,Backups,Invoices,ProjectCreate,Plans,Checkout}.tsx`, `pages/Workspace.tsx`, `resources/js/components/BackupList.tsx`, `resources/js/layouts/AppLayout.tsx`; `django-mini/templates/projects/list.html`, `templates/base_app.html`; `sveltekit-mini/src/routes/(app)/projects/+page.svelte`

**Interfaces:**
- Consumes: Task 1–2 rota alanları (`auth`, `page`), Task 3 `adapterFor`.
- Produces: `panelPages({ surfaces, routes, files, rd }) -> Array<{ file, why: 'panel-yüzeyi'|'auth-rota'|'panel-düzeni', adapter: string }>` — aday dosyalar = `adapterFor(file)` dönen ve test/stories olmayan dosyalar. Kümeye giriş: (a) `surfaces.panel`'de; (b) `auth:true` bir rotanın `page`'i ya da (Laravel) rota satırındaki `inertia('X')`/`Inertia::render('X')` → `pages/X.*`; (c) `AppLayout|AuthenticatedLayout|DashboardLayout` import eden / Django `{% extends "base_app.html" %}`/`"dashboard…"` / Rails `layout 'dashboard'` / yolda `(app)|(dashboard)|dashboard|account|settings|panel` (mobil: `app/(tabs)`, `screens/`, `lib/screens/`). Vitrin (`surfaces.marketing`) ve auth sayfaları hariç.
- Produces: `emptyStates(pages, { files, rd }) -> Array<{ page, adapter, lists: true, empty_branch: 'yok'|'var'|'var+eylem', evidence, event: 'first_value_reached' }>` — yalnız `list` eşleşen sayfalar. Boş dal: adaptörün `empty` deseni ya da i18n anahtarında/metinde `empty|no_|none|henüz|yok`. Eylem: boş dal satırının ±15 satırında `action`. Sayfada liste/boş dal yoksa adaptörün `imports` ile bulunan **yerel** bileşenlere tek seviye bakılır; kanıt bileşeni gösterir.
- Produces: `trustEntries({ files, rd, pages }) -> { help, support, status, security_2fa: boolean, evidence: string[], checked_files: number }` — taranan: düzen/menü dosyaları (`layouts?/`, ad `Sidebar|Nav|Menu|Header|AppLayout|AuthenticatedLayout`, Django `base*.html`, Rails `app/views/layouts/`, SvelteKit `+layout.svelte`, Nuxt `layouts/`). Desenler: help `help|yardim|docs|belgeler`, support `support|destek|contact|iletisim`, status `status|durum`, security_2fa `two.?factor|2fa|security|guvenlik` — yalnız bağlantı hedefinde (`href=`, `route(`, `{% url`, `link_to`, `goto(`, `navigate`) ya da çeviri çağrısı argümanında.

Fixture içerikleri: `Projects.tsx` `projects.map(…)` + `{projects.length === 0 && (<div><p>{t('projects.empty')}</p><Link href={route('projects.create')}>Yeni proje</Link></div>)}`. `Backups.tsx` `import BackupList from '../../components/BackupList'`; `BackupList.tsx` `<h2>Snapshotlar</h2>`, `items.map(…)`, `{items.length === 0 && <p>Henüz snapshot yok</p>}` (eylem yok; panel bilerek "snapshot" der — Task 7/9 terim kayması). `Invoices.tsx` `invoices.map(…)` boş dalsız. `Workspace.tsx` `import AppLayout from '@/layouts/AppLayout'`. `AppLayout.tsx` `<Link href={route('docs.index')}>Yardım</Link>`. Django `list.html` `{% extends "base_app.html" %}{% for p in projects %}…{% empty %}<p>Henüz proje yok</p><a href="{% url 'projects:create' %}">Yeni proje</a>{% endfor %}`. SvelteKit `+page.svelte` `{#each data.projects as p}…{:else}<p>Henüz proje yok</p>{/each}`.

- [ ] **Testler (`tests/panel.test.mjs`; işlevler doğrudan, `files` fixture yürüyüşü, `rd` `fs`):**
  - `panel kümesi giriş nedenini yazar`: panel-mini `Projects.tsx` `why === 'panel-yüzeyi'`; `Workspace.tsx` `why === 'auth-rota'`; `marketing/Home.tsx` yok.
  - `boş dal ve eylem`: Projects `'var+eylem'`; Invoices `'yok'`.
  - `içe aktarılan yerel bileşendeki boş dal sayılır`: Backups `'var'`, `evidence` `resources/js/components/BackupList.tsx:` ile başlar.
  - `django ve sveltekit boş dalları`: django-mini `list.html` `'var+eylem'`, `adapter === 'django'`; sveltekit-mini projects `'var'`, `adapter === 'svelte'`.
  - `güven girişleri`: panel-mini `{ help: true, support: false, status: false, security_2fa: false }`, `evidence[0]` `resources/js/layouts/AppLayout.tsx:` ile başlar.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: panel page set, empty states, trust entries across stacks`.

### Task 5: Limit anları (çok dilli)
**Files:** `scripts/lib/panel.mjs`, fixture `panel-mini/database/migrations/2026_01_01_000000_create_plans_table.php` (`plans`: `max_projects`, `backup_limit`), `panel-mini/app/Services/{ProjectLimiter,BackupScheduler}.php`, `panel-mini/resources/js/components/LimitNotice.tsx`, `django-mini/projects/limits.py`, `tests/panel.test.mjs`

**Interfaces:**
- Produces: `limitMoments({ files, rd, limitColumns: string[] }) -> Array<{ check, lang: 'php'|'js'|'py'|'rb'|'go', kind: 'exception'|'abort'|'validation'|'return', ui: 'yükseltme'|'genel-hata'|'bulunamadı', upgrade_route?, evidence, event: 'checkout_started' }>`
  - Kontrol satırı: arka uç dosyası (`.php|.ts|.js|.mjs|.py|.rb|.go`; test/migration/locales/seeders/fixtures ve şablon dosyaları hariç) satırında `limitColumns`'tan biri ya da `/limit|quota|max_|exceeded|over_limit|PlanLimit/i`; aynı satır ya da sonraki 3 satırda ret:

| kind | php | js/ts | py | rb | go |
|---|---|---|---|---|---|
| exception | `throw new` | `throw ` | `raise ` | `raise ` | — |
| abort | `abort(40[23]` | `res.status(40[23]`, `error(40[23]` (SvelteKit), `createError({ statusCode: 40[23]` | `PermissionDenied`, `HttpResponseForbidden`, `status=40[23]` | `head :(forbidden|payment_required)`, `status: :(forbidden|payment_required)` | `http.StatusForbidden|StatusPaymentRequired` |
| validation | `ValidationException` | `ValidationError` | `ValidationError` | `errors.add` | — |
| return | `return … (error|fail)` | `return … (error|fail)` | `return … (error|fail)` | — | `return … err` |
  - UI: ret satırındaki ilk tırnaklı argüman ve `new|raise X` sınıf adı, frontend/şablon dosyalarında (`adapterFor` dönenler) ve i18n anahtarlarında **`includes`** ile aranır. Bulunan satırın ±15 satırında `/pricing|billing|upgrade|plans|abonelik|yukselt/i` geçen bağlantı → `yükseltme` (`upgrade_route` = rota adı/yolu); bulundu ama yok → `genel-hata`; bulunamadı ve kind `abort|validation` → `genel-hata`; aksi `bulunamadı`.
  - `limitColumns` = `pricing.limit_enforcement.map(c => c.column)`.

Fixture: `ProjectLimiter.php` `if ($count >= $plan->max_projects) {` / `throw new PlanLimitExceeded('projects.limits.sites_exceeded');`. `LimitNotice.tsx` `t('projects.limits.sites_exceeded')` ve 3 satır altında `<Link href={route('billing.plans')}>`. `BackupScheduler.php` `if ($used >= $plan->backup_limit) { abort(403, 'Backup limit reached'); }`. `limits.py` `if count >= plan.max_projects:` / `raise PermissionDenied("Project limit reached")`.

- [ ] **Testler:**
  - `limit yükseltme yolu`: panel-mini `max_projects` → `kind 'exception'`, `ui 'yükseltme'`, `upgrade_route 'billing.plans'`.
  - `abort genel hata`: `backup_limit` → `kind 'abort'`, `ui 'genel-hata'`.
  - `python limit anı`: django-mini → `lang 'py'`, `kind 'abort'`, `ui 'genel-hata'`.
  - `ruby ve go ret desenleri` (bellek içi): `raise PlanLimitError if count >= plan.max_projects` → `kind 'exception'`, `lang 'rb'`; Go `if n > p.MaxProjects { http.Error(w, "limit", http.StatusPaymentRequired)` (limitColumns `['MaxProjects']`) → `kind 'abort'`.
  - `özel karakterli hata anahtarı çökertmez`: `throw new X('limits.max(sites)')` → `doesNotThrow`, `ui 'bulunamadı'`.
  - `ret olmayan karşılaştırma anı değil`: `nextjs-saas/app/dashboard/limits.ts` → 0 an.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: limit moments across languages`.

### Task 6: İlk ekran ve ödemesiz yol
**Files:** `scripts/lib/panel.mjs`, fixture `panel-mini/app/Http/Controllers/Auth/RegisteredUserController.php`, `panel-mini/config/plans.php`, `django-mini/accounts/views.py` (ya da `config/views.py`), `sveltekit-mini/src/routes/register/+page.server.ts`, `tests/panel.test.mjs`

**Interfaces:**
- Consumes: rota `name`/`path`/`page`; `gates.items`.
- Produces: `firstScreen({ files, rd, routes, gates }) -> { after_signup: string|null, file: string|null, via: string|null, candidates: string[], shows: { onboarding, primary_action, paywall: boolean }, free_path: 'evet'|'hayır'|'bilinmiyor', free_path_evidence: string|null, event: 'first_value_reached' }`
  - Kayıt işleyicisi: `post` (ya da dosya rotası) yol `/register|signup|sign-up|kayit|join/`. Laravel `[X::class,'m']` → `X.php`; Fortify `config/fortify.php` `'home'`; Django `name='signup'` görünümü ya da `LOGIN_REDIRECT_URL`; Rails Devise `after_sign_up_path_for` / `RegistrationsController`; SvelteKit `register/+page.server.ts`; Next `api/auth/register/route.ts` ya da `register/page.tsx`; Express `post('/register'` işleyicisi.
  - Yönlendirme adaptörleri (`REDIRECT_ADAPTERS`, `via` = adaptör adı): laravel `redirect()->route('ad')`, `to_route('ad')`, `redirect('/yol')`, `->intended(route('ad'))`, `RouteServiceProvider::HOME`; django `redirect('ad')`, `redirect('/yol')`, `reverse('ad')`, `LOGIN_REDIRECT_URL = '/yol'`; rails `redirect_to x_path` (→ rota adı `x`), `redirect_to '/yol'`; express `res.redirect('/yol')`; sveltekit `redirect(30\d, '/yol')`; nuxt `navigateTo('/yol')`; next `redirect('/yol')`, `router.push('/yol')`. Ad → `routes[].name`; yol → `routes[].path` (sondaki `/` normalize). Sayfa → rota `page` ya da Laravel `inertia('X')`.
  - Çözülemezse `after_signup: null`, `candidates` = işleyici dosyaları + adı `dashboard|home|welcome|onboarding` olan panel sayfaları.
  - `shows`: onboarding `onboarding|welcome|getting.?started|checklist|setup|kurulum` (ad ya da içerik); primary_action = adaptörün `action` deseni; paywall = `after_signup` ya da sayfadaki ilk bağlantı hedefi `/checkout|billing|subscribe|pricing|plans|odeme|abonelik/`.
  - `free_path` kaynakları: `database/seeders/*Plan*`, `db/seeds.rb`, `**/fixtures/*plan*.json` (test klasörleri hariç), `config/(plans|pricing|billing).*`, `settings.py` içindeki `PLANS =`. Kaynak yok → `'bilinmiyor'`. `free|trial|deneme|ücretsiz|ucretsiz` adlı plan ve açık (`is_active|active|enabled` doğru, `env('X', true)`, `True`, `true`) → `'evet'`; bayrağı kapalı (`false`, `env('X', false)`, `False`) ya da aynı anahtar `gates.items`'ta kapalı → `'hayır'`; böyle plan yok → `'hayır'`.

Fixture: Laravel controller `return redirect()->route('billing.checkout');`; `config/plans.php` `'free' => ['active' => (bool) env('FREE_PLAN_ENABLED', false), 'max_projects' => 1]`, `'pro' => ['active' => true]`. SvelteKit `+page.server.ts` `throw redirect(303, '/onboarding');`. Django `signup` görünümü `return redirect('projects:list')`.

- [ ] **Testler:**
  - `kayıt sonrası ödeme duvarı`: panel-mini → `after_signup === '/app/billing/checkout'`, `file` `pages/app/Checkout.tsx` ile biter, `via === 'laravel'`, `shows.paywall === true`, `free_path === 'hayır'`, `free_path_evidence` `config/plans.php:` ile başlar.
  - `sveltekit onboarding`: → `after_signup === '/onboarding'`, `via === 'sveltekit'`, `shows.onboarding === true`, `shows.paywall === false`, `free_path === 'bilinmiyor'`.
  - `django ad çözümü`: → `after_signup === '/projects/'`, `via === 'django'`.
  - `rails yol yardımcısı` (bellek içi, rota listesi verilerek): `redirect_to dashboard_path` + rota `{ name: 'dashboard', path: '/dashboard' }` → `'/dashboard'`.
  - `çözülemeyen kayıt yönlendirmesi`: nextjs-saas → `after_signup === null`, `candidates.length > 0`, `free_path === 'bilinmiyor'`.
  - `açık deneme planı` (bellek içi `config/plans.php` `'trial' => ['enabled' => true]`) → `'evet'`.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: first screen after signup and free path across stacks`.

### Task 7: Terim kayması
**Files:** `scripts/lib/terms.mjs`, `tests/terms.test.mjs`

**Interfaces:**
- Consumes: `norm` (`scripts/lib/text.mjs`).
- Produces: `nounCandidates(texts: string[], limit = 30) -> Array<{ term, count }>` — `norm` sonrası ≥4 harf; durak listesi (TR: `için ile veya daha çok tüm her gibi olan olarak sizin bizim kadar sonra önce şimdi hemen değil`; EN: `with your from that this have will more than into free start just`; sayılar); kök: `(ler|lar)(iniz|ınız|imiz|ımız|i|ı|in|ın|e|a|de|da|den|dan)?$`, sonra tekil `(yi|yı|yu|yü|nin|nın|den|dan|de|da)$` (kalan ≥4 harfse), EN `s$` (≥5 harf). Sıra: sayı azalan, alfabetik.
- Produces: `termDrift({ storefrontTexts, panelTexts, glossary }) -> { storefront_top, missing_in_panel: string[], panel_only: string[], skipped?: 'vitrin metni yok'|'panel metni yok' }` — `missing_in_panel`: vitrin ilk 30'da sayısı ≥2 ve panelde kökü hiç geçmeyen (sözlük eşinin panel karşılığı geçiyorsa geçmiş sayılır); `panel_only`: panelde ≥3, vitrinde yok; en fazla 10.
- Produces: `readGlossary(outDir) -> Array<[string,string]>` — `glossary.yaml` satırları `- storefront: X / panel: Y`; yok/bozuk → `[]`.

- [ ] **Testler:**
  - `kök birleştirme`: `nounCandidates(['Projeler hazır', 'Projelerinizi yönetin', 'proje'])[0]` → `{ term: 'proje', count: 3 }`.
  - `vitrin terimi panelde yok`: vitrin `['Otomatik yedek her gün', 'Yedek geri yükleme', 'proje yedek']`, panel `['Snapshot listesi', 'snapshot al', 'snapshot sil']` → `missing_in_panel` `'yedek'`, `panel_only` `'snapshot'` içerir.
  - `sözlük eşi geçmiş sayılır`: + `[['yedek','snapshot']]` → `missing_in_panel` `'yedek'` içermez.
  - `vitrin metni yoksa terim denetimi atlanır`: `skipped === 'vitrin metni yok'`.
  - `bozuk sözlük yok sayılır`: `"::: [[["` → `[]`.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: storefront-panel term drift`.

### Task 8: Tarayıcı entegrasyonu — `panel_surfaces`, sinyaller, özet
**Files:** `scripts/lib/panel.mjs` (`buildPanelSurfaces`), `scripts/scan-workspace.mjs`, `tests/panel-scan.test.mjs`

**Interfaces:**
- Produces: `buildPanelSurfaces({ surfaces, routes, files, rd, limitColumns, gates, stack, storefrontTexts, panelTexts, glossary }) -> { pages, empty_states, limit_moments, terms, first_screen, trust_entries, coverage, counts: { pages, empty_states, limit_moments } }` — `empty_states` ≤40, `limit_moments` ≤30; `counts` kırpmadan önce. (`coverage` içeriği Task 9.)
- `scan()` i18n `_raw` silinmeden `_storefront_texts` (vitrin ad alanları `STOREFRONT_NS_RE` — panel dosyalarında tam anahtarı kullanılanlar hariç — + vitrin sayfalarının adaptör `text` deseniyle gömülü metni) ve `_panel_texts` (diğer ad alanları + vitrinden panelde kullanılan anahtarlar + panel sayfalarının gömülü metni) üretir.
- Panel, `landing` ve `liveSite` taramasından **sonra** hesaplanır: `storefrontTexts` = `primary._storefront_texts` ∪ `landing?._storefront_texts` ∪ `liveSite.pages[]` (`title`, `headings`, `claim_candidates[].text`). Ardından `primary.panel_surfaces` atanır, sonra `quickSignals` (sıra değişir). İç alanlar yazmadan önce silinir.
- Sinyaller: `panel-empty-no-action` (2) `empty_branch !== 'var+eylem'` sayfa varsa (en fazla 5 ad); `limit-no-upgrade-path` (3) `ui !== 'yükseltme'` an varsa; `paywall-before-value` (3; `free_path === 'bilinmiyor'` → 1 ve metinde "doğrula") `shows.paywall && free_path !== 'evet'`; `term-drift` (1); `panel-no-help` (1) güven alanları hepsi `false` **ve** `checked_files > 0`.
- Özet `## Panel yüzeyleri`: sayfa sayısı (neden ve adaptöre göre), boş durum dağılımı, limit `ui` dağılımı, ilk ekran (`after_signup`, `via`, paywall, free_path), terimler (eksik ilk 5 ya da `skipped`), güven girişleri, **kapsam** (kontrol edilen adaptörler + atlananlar ve nedeni).

- [ ] **Testler:**
  - `panel_surfaces yazılır`: `scan('panel-mini').panel_surfaces` → `counts.pages >= 6`, `first_screen.shows.paywall === true`, `limit_moments.length === 2`.
  - `sinyaller`: `paywall-before-value` (3), `limit-no-upgrade-path` (3), `panel-empty-no-action` (2), `term-drift` (1) var; `panel-no-help` yok.
  - `terim kayması vitrin dil dosyasından`: `terms.missing_in_panel.includes('yedek')`.
  - `bilinmiyor iken önem 1`: panel-mini kopyasından `config/plans.php` silinip `scanDir` → `paywall-before-value` `severity === 1`, metin `/doğrula/`.
  - `çözülemeyen ilk ekranda ödeme duvarı sinyali yok`: `scan('nextjs-saas')` → `paywall-before-value` yok.
  - `--landing vitrin metni`: panel-mini kopyasından `lang/tr/marketing.php` silinip `--landing` olarak `nextjs-saas` verilir → `terms.skipped` yok.
  - `özet bölümü`: `code-map.summary.md` `## Panel yüzeyleri` içerir.
  - Var olan testler yeşil; sinyal sırası değişip `slice(0,3)` bekleyen test etkilenirse ruling.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: panel_surfaces, signals and summary`.

### Task 9: Açık kapsam — ekosistem ve mod farkları
**Files:** `scripts/lib/panel.mjs` (`coverageOf`), `scripts/scan-workspace.mjs` (sinyal), fixture `tests/fixtures/panel-mini-twig/` (yalnız `composer.json` `symfony/framework-bundle`, `templates/dashboard/projects.html.twig` liste içerir, `config/locales/tr.yml`), `tests/panel-scan.test.mjs`

**Interfaces:**
- Produces: `coverageOf({ files, stack, pages, firstScreen, terms, trust }) -> { stack: string[], adapters: { templates: string[], routes: string[], redirect: string|null }, skipped: Array<{ part: 'all'|'empty_states'|'limit_moments'|'first_screen'|'terms'|'trust_entries', reason: string }> }`
  - `part: 'all'`, reason `panel yok (API-only)`: panel sayfası 0 ve hiçbir adaptör dosyası yok ve yığında API çerçevesi var. Bu durumda diğer bölümler hesaplanmaz, panel sinyalleri üretilmez.
  - `empty_states`, reason `şablon dili desteklenmiyor: <uzantılar>`: `UNSUPPORTED_TEMPLATE` eşleşen dosya var.
  - `first_screen`, reason `kayıt yönlendirmesi izlenemedi`: `after_signup === null`.
  - `terms`, reason `i18n biçimi okunmadı: yml|po|arb|xliff` (bulunanlar): `config/locales/*.yml`, `locale/**/*.po`, `lib/l10n/*.arb`, `*.xlf` var; ayrıca `terms.skipped` varsa o neden.
  - `trust_entries`, reason `düzen/menü dosyası bulunamadı`: `checked_files === 0`.
  - Mobil yığın (`Expo|React Native|Flutter`): `adapters.templates` `jsx`/`dart` içerir; reason eklenmez sadece mobil diye.
- Sinyal `panel-coverage-gap` (1): `skipped`'ta `all` dışı en az bir öğe varsa; metin nedenleri listeler, "bu bölümler 0 değil, kontrol edilmedi: ajan elle doğrulasın".

- [ ] **Testler:**
  - `api-only panel yok`: `scan('api-only').panel_surfaces.coverage.skipped[0]` `{ part: 'all', reason: 'panel yok (API-only)' }`; `quick_signals` panel sinyali içermez.
  - `desteklenmeyen şablon dili kapsam açığı olarak yazılır`: `scan('panel-mini-twig')` → `skipped` `{ part: 'empty_states', reason: /twig/ }`; `panel-coverage-gap` var.
  - `okunmayan i18n biçimi kapsamda`: aynı fixture → `skipped` `{ part: 'terms', reason: /yml/ }`.
  - `mobil adaptör`: `scan('mobile-expo')` → `coverage.adapters.templates` `'jsx'` içerir, çökme yok.
  - `çözülemeyen yönlendirme kapsamda`: nextjs-saas → `skipped` `first_screen` öğesi var.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: explicit panel coverage, no silent zeros`.

### Task 10: Skill 07, tasarım brief'i, orkestratör, sürüm
**Files:** Create `skills/07-panel-growth-surfaces/SKILL.md`, `templates/team/design-brief.md`; Modify `connectors/trusted-skills.json`, `skills/00-compass-orchestrator/SKILL.md`, `skills/00-compass-orchestrator/references/output-contract.md`, `docs/01-kapsam-matrisi.md` (madde 43 ✅, 39 durumu), `package.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` (`metadata.version`), `scripts/scan-workspace.mjs` (`VERSION = '0.4.0'`), `tests/skills.test.mjs`

**İçerik kararları:**
- Frontmatter `name: growth-compass-panel-surfaces`. Girdi `panel_surfaces`, `tracking_plan`, `02-audience-pains.md`, `01` hükümleri, `strategy-map.md`. Adımlar: **önce `coverage` oku** (atlanan bölümleri ajan kendi okumasıyla tamamlar ve raporda "tarayıcı kapsamı dışı, elle doğrulandı" diye işaretler) → adayları doğrula (koşullu render; yeni hesapta gerçekten boş mu — yalnız kullanıcının kendi verisini listeleyen ekran) → hüküm → öneri → ölçüm bağı (her bulgu bir `tracking_plan` olayı) → devir.
- Hüküm sözlüğü `SÜRDÜRÜYOR / ZAYIF / KOPUK / KAPILI` (KAPILI: öneri kapının sahibine, `waits_for`). En fazla 10 bulgu. Vitrinde kapalı/kayıtta yasak yetenek önerilmez. Yığına özgü örnek yok; örnekler genel ("liste ekranı", "kayıt işleyicisi").
- Çıktı `.growth-context/07-panel-surfaces.md`: Yönetici özeti · Kapsam (tarayıcı + elle) · Yüzey tablosu `| yüzey | ekran (dosya:satır) | hüküm | kanıt | ölçüm olayı | ICE | öneri |` · İlk ekran yolu (kayıt → ilk ekran → ilk değer; ödemesiz yol; `bilinmiyor` ise sahibe soru) · Terim sözlüğü önerisi (`glossary.yaml` satırları) · Canlıda doğrula (rota + beklenen durum; yalnız kullanıcının sohbette adını verdiği test ortamında, test hesabıyla) · Tasarım devri. Görevler `TASKS.md`'ye, her biri `growth-compass ledger add --metric <olay>` önerisiyle.
- `design-brief.md`: ekran, kullanıcının o andaki durumu, vitrin vaadi (kayıt satırı kimliği), mevcut davranış (kanıt), istenen sonraki adım, ölçüm olayı, kısıtlar (kapalı yetenek önerilmez; görsel kararlar uzman skill'de), yığın (`coverage.stack`).
- `trusted-skills.json`: `panel-ux` → `['impeccable','frontend-design:frontend-design']`, sinyaller `panel-empty-no-action`, `panel-no-help`, `term-drift`; `onboarding` → `['marketing-skills:onboarding']`, `paywall-before-value`; `paywalls` → `['marketing-skills:paywalls']`, `limit-no-upgrade-path` (her biri `when`, `source`).
- Orkestratör: `Adım 4c Panel yüzeyleri → 07-panel-surfaces.md (skills/07-...) (Aktivasyon ya da Gelir en zayıf 3 halkadaysa quick modda da; ≤10 bulgu; coverage.skipped elle tamamlanır)`.

- [ ] **Testler (`tests/skills.test.mjs`):**
  - `07 skill adı, hüküm sözlüğü, kapsam ve devir`: `name === 'growth-compass-panel-surfaces'`; metin `SÜRDÜRÜYOR`, `KOPUK`, `KAPILI`, `coverage`, `07-panel-surfaces.md`, `design-brief.md`, `/canlıda doğrula/i` içerir; `templates/team/design-brief.md` var.
  - `orkestratör 07'yi çağırır`: orchestrator `/07-panel-growth-surfaces/`; output-contract `07-panel-surfaces.md`.
  - `panel sinyalleri devre bağlı`: `paywall-before-value`, `limit-no-upgrade-path`, `panel-empty-no-action` her biri bir `handoffs[].signals`'ta.
  - `sürüm her yerde aynı` → `0.4.0`.
- [ ] Kırmızı → yaz → `npm test` yeşil → `git grep` sızıntı kontrolü → commit `v0.4.0: panel growth surfaces skill, design brief, orchestrator step`.
