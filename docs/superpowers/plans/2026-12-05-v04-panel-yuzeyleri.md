# v0.4 Panel Büyüme Yüzeyleri — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (kullanıcı native yürütmeyi seçti). Steps use checkbox syntax.

**Goal:** Tarayıcıya `workspace.panel_surfaces` (boş durumlar, limit anları, terim kayması, ilk ekran, güven girişleri) ve onu doğrulayıp hükmeden `07-panel-growth-surfaces` skill'ini eklemek.
**Architecture:** Saf işlevler iki yeni modülde: `scripts/lib/panel.mjs` (sayfa kümesi, boş durum, limit, ilk ekran, güven) ve `scripts/lib/terms.mjs` (Laravel lang PHP ayrıştırma, isim adayları, terim kayması, sözlük). `scan-workspace.mjs` rotalara `name`/`auth` ekler, PHP dil dosyalarını i18n'e katar ve paneli **landing ve `--url` taramasından sonra** hesaplar; sinyaller ve özet bölümü oradan. Skill 07 adayları doğrular; görsel iş `design-brief.md` ile devredilir.
**Tech Stack:** Node ≥20, ESM, `node:test`, sıfır bağımlılık.
**Spec:** `docs/superpowers/specs/2026-12-05-v04-panel-buyume-yuzeyleri-design.md`

## Global Constraints
- Sıfır bağımlılık; Node ≥20; her tarayıcı özelliği fixture + test; önce kırmızı test.
- Fixture'lar genel/uydurma ("proje", "yedek", "fatura"); özel test projelerinden kimlik/cümle/yol yok (commit öncesi `git grep`).
- `detectSurfaces` çıktısı **değişmez**; panel kümesi yalnız `panel.mjs` içinde genişler, her sayfa giriş nedenini (`why`) taşır.
- Her aday `evidence: "dosya:satır"` taşır; kanıtsız aday üretilmez.
- `free_path` üç değerli: `'evet' | 'hayır' | 'bilinmiyor'`; `bilinmiyor` iken `paywall-before-value` önem 1 "doğrula" notudur.
- Sinyaller ve önem: `panel-empty-no-action` (2), `limit-no-upgrade-path` (3), `paywall-before-value` (3; free_path bilinmiyor → 1), `term-drift` (1), `panel-no-help` (1).
- Hüküm sözlüğü (yalnız skill): `SÜRDÜRÜYOR · ZAYIF · KOPUK · KAPILI`. Rapor en fazla 10 bulgu, kalanı sayı.
- Vitrinde kapalı/kayıtta yasak yetenek panelde "aç" diye önerilmez.
- Tarayıcı ağ çağrısı yapmaz; tarayıcı otomasyonu yok (canlı gezinti yalnız "canlıda doğrula" adımı olarak listelenir).
- Commit'lerde Claude yazar satırı yok.

## Review Focus
1. Boş dal liste sayfasında değil, sayfanın import ettiği **yerel** bileşende (`./components/ProjectList`) → `empty_branch` yine bulunmalı (tek seviye). Test: Task 2 `içe aktarılan yerel bileşendeki boş dal sayılır`.
2. Kayıt rotası closure (`fn () => null`) ya da yönlendirme çözülemez → `after_signup: null`, `candidates[]` dolu, çökme yok, `paywall-before-value` üretilmez. Test: Task 4 `çözülemeyen kayıt yönlendirmesi`.
3. Limit mesaj anahtarı/sınıf adı regex'e özel karakter içerir (`limits.max(sites)`) → çökme yok (kaçışlı arama ya da `includes`). Test: Task 3 `özel karakterli hata anahtarı çökertmez`.
4. Vitrin metni hiç yok (yalnız panel, `--landing`/`--url` yok) → `terms.skipped: 'vitrin metni yok'`, `term-drift` yok. Test: Task 5 `vitrin metni yoksa terim denetimi atlanır`.
5. `glossary.yaml` bozuk/boş → yok sayılır, tarama sürer. Test: Task 5 `bozuk sözlük yok sayılır`.

---

### Task 1: Tarayıcı temelleri — rota adı/auth, PHP dil dosyaları, `panel-mini` fixture'ı
**Files:**
- Create: `tests/fixtures/panel-mini/` (composer.json `laravel/framework`, package.json `@inertiajs/react`+`react`, `routes/web.php`, `lang/tr/projects.php`, `lang/tr/marketing.php`, `resources/js/pages/marketing/Home.tsx`), `scripts/lib/terms.mjs` (yalnız `parseLangPhp` bu görevde), `tests/panel-scan.test.mjs`
- Modify: `scripts/scan-workspace.mjs` (`detectRoutes`, `detectI18n`), `tests/helpers.mjs` (gerekmez; `scan('panel-mini')` var)

**Interfaces:**
- Produces: route öğesi ek alanlar `name?: string` (aynı ifadede `->name('x')`; grup ad önekleri yok sayılır), `auth: boolean` (rota `middleware(['auth'|'verified'…])` grubunda — `Route::middleware([...])->…->group(function` ya da `Route::group(['middleware' => …], function` — veya aynı ifadede `->middleware('auth…')`; Next.js'te yol `(app)`/`(dashboard)`/`dashboard` içeriyorsa `true`).
- Produces: `parseLangPhp(text: string) -> Record<string,string>` — `'anahtar' => 'metin'` satırları, iç içe `'grup' => [` dizileri noktalı anahtara (`grup.anahtar`); `"` tırnak da; ayrıştırılamayan satır atlanır, asla throw etmez.
- Produces: `detectI18n` `lang/<dil>/<ns>.php` dosyalarını `_raw[dil][ns] = { file, keys }` olarak ekler (JSON ile aynı biçim).

`panel-mini/routes/web.php` (bu görevin hepsi; sonraki görevler sayfa/servis ekler):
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
`lang/tr/projects.php`: `'empty' => 'Henüz proje yok'`, `'title' => 'Projeler'`, iç içe `'limits' => ['sites_exceeded' => 'Proje sınırına ulaştınız']`. `lang/tr/marketing.php`: `'hero' => 'Projelerinizi dakikalar içinde yayına alın'`, `'backup' => 'Her proje için otomatik yedek'`, `'deploy' => 'Tek tıkla yayına alma, proje başına alan adı'`.

- [ ] **Testler (`tests/panel-scan.test.mjs`):**
  - `rota adı ve auth alanı`: `w.routes.web.find(r => r.path === '/app/projects')` → `name === 'projects.index'`, `auth === true`; `/` → `auth === false`, `name` yok; `/workspace` → `auth === true`, `name === 'workspace'`.
  - `lang PHP dosyaları i18n'e girer`: `w.i18n.namespaces.tr.projects.key_count === 3`.
  - Birim (`tests/terms.test.mjs`): `parseLangPhp("<?php return ['a' => 'Bir', 'g' => ['b' => \"İki\"], 'x' => fn() => 1];")` → `{ a: 'Bir', 'g.b': 'İki' }`; `parseLangPhp('bozuk <?php [[[')` → `{}`.
- [ ] Kırmızı (`node --test tests/panel-scan.test.mjs tests/terms.test.mjs` → FAIL: `name` undefined / modül yok) → uygula → `npm test` yeşil (mevcut 116 test korunur) → commit `scanner: route names and auth flag, Laravel lang PHP files`.

### Task 2: Panel sayfa kümesi, boş durumlar, güven girişleri
**Files:**
- Create: `scripts/lib/panel.mjs`, `tests/panel.test.mjs`; fixture sayfaları `panel-mini/resources/js/pages/app/{Projects,Backups,Invoices,ProjectCreate,Plans,Checkout}.tsx`, `pages/Workspace.tsx`, `resources/js/components/BackupList.tsx`, `resources/js/layouts/AppLayout.tsx`

**Interfaces:**
- Consumes: Task 1 route alanları.
- Produces: `panelPages({ surfaces, routes, files, rd }) -> Array<{ file: string, why: 'panel-yüzeyi'|'auth-rota'|'panel-düzeni' }>` — `surfaces.panel` + `surfaces.other` içinde (a) `auth:true` rotanın satırındaki `inertia('X')`/`Inertia::render('X')` → `pages/X.(tsx|jsx|vue)`, (b) `AppLayout|AuthenticatedLayout|DashboardLayout` import eden sayfalar. Sıra: dosya adına göre; tekrar yok.
- Produces: `emptyStates(pages, { files, rd }) -> Array<{ page, lists: boolean, empty_branch: 'yok'|'var'|'var+eylem', evidence, event: 'first_value_reached' }>` — yalnız `lists:true` sayfalar döner. Liste: `.map(`, `v-for`, `@foreach`, `@forelse`, `<Table`, `<DataTable`. Boş dal: `.length === 0`, `!x.length`, `isEmpty`, `@empty`, `v-if="!…length"`, `<EmptyState`/`<Empty`, metinde/anahtarda `empty|no_|none|henüz|yok`. Eylem: boş dal satırının ±15 satırında `<Link`, `href=`, `route(`, `<Button`, `router.visit`. Sayfada yoksa sayfanın **göreli** (`./`, `../`, `@/components`) import ettiği bileşenlere tek seviye bakılır; kanıt bileşen dosyasını gösterir.
- Produces: `trustEntries({ files, rd, pages }) -> { help: boolean, support: boolean, status: boolean, security_2fa: boolean, evidence: string[] }` — taranan dosyalar: `layouts?/` altı ve adı `Sidebar|Nav|Menu|Header|AppLayout|AuthenticatedLayout` içeren bileşenler. Desenler: help `help|yardim|docs|belgeler`, support `support|destek|contact|iletisim`, status `status|durum`, security_2fa `two.?factor|2fa|security|guvenlik` — yalnız `href=`, `route(`, `t(`/`__(` argümanı içinde.

Fixture içerikleri (genel):
- `Projects.tsx`: `projects.map(…)`; `{projects.length === 0 && (<div><p>{t('projects.empty')}</p><Link href={route('projects.create')}>Yeni proje</Link></div>)}`.
- `Backups.tsx`: `import BackupList from '../../components/BackupList'`; liste ve boş dal bileşende: başlık `<h2>Snapshotlar</h2>`, `items.map(…)`, `{items.length === 0 && <p>Henüz snapshot yok</p>}` (eylem yok). Panel tarafı bilerek "yedek" yerine "snapshot" der (Task 6 terim kayması).
- `Invoices.tsx`: `invoices.map(…)`, boş dal yok.
- `Workspace.tsx`: `import AppLayout from '@/layouts/AppLayout'`; liste yok.
- `AppLayout.tsx`: `<Link href={route('docs.index')}>Yardım</Link>`; destek/durum/2FA yok.

- [ ] **Testler (`tests/panel.test.mjs`, `scan('panel-mini')` üzerinden `w.panel_surfaces` Task 6'ya kadar yok; bu görevde işlevleri doğrudan çağır: `files` = fixture yürüyüşü, `rd` = `fs.readFileSync`):**
  - `panel kümesi giriş nedenini yazar`: `Projects.tsx` `why === 'panel-yüzeyi'`; `Workspace.tsx` `why === 'auth-rota'` (rota `->middleware('auth')`); `marketing/Home.tsx` kümede yok.
  - `boş dal ve eylem`: Projects → `'var+eylem'`; Invoices → `'yok'`.
  - `içe aktarılan yerel bileşendeki boş dal sayılır`: Backups → `'var'`, `evidence` `components/BackupList.tsx:` ile başlar.
  - `Vue ve Blade boş dalları`: bellek içi `rd` ile `v-for="p in items"` + `v-if="!items.length"` → `'var'`; `@forelse($items as $i) … @empty <a href="{{ route('x.create') }}">` → `'var+eylem'`.
  - `güven girişleri`: `{ help: true, support: false, status: false, security_2fa: false }`, `evidence[0]` `layouts/AppLayout.tsx:` ile başlar.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: panel page set, empty states, trust entries`.

### Task 3: Limit anları
**Files:** `scripts/lib/panel.mjs`, fixture `panel-mini/database/migrations/2026_01_01_000000_create_plans_table.php` (`plans`: `max_projects`, `backup_limit`), `app/Services/ProjectLimiter.php`, `app/Services/BackupScheduler.php`, `resources/js/components/LimitNotice.tsx`, `tests/panel.test.mjs`

**Interfaces:**
- Produces: `limitMoments({ files, rd, limitColumns: string[], routes }) -> Array<{ check: string, kind: 'exception'|'abort'|'validation'|'return', ui: 'yükseltme'|'genel-hata'|'bulunamadı', upgrade_route?: string, evidence: string, event: 'checkout_started' }>`
  - Kontrol: arka uç dosyası (`.php|.ts|.js|.py`; test/migration/locales/seeders hariç; frontend sayfa/bileşen hariç) satırında `limitColumns`'tan biri ya da `/limit|quota|max_|exceeded|over_limit|PlanLimit/i`, ve aynı satır ya da sonraki 3 satırda `throw ` (exception), `abort(402|403` (abort), `ValidationException` (validation), `return … (error|errors|fail)` (return). `check` = eşleşen sembol.
  - UI: istisnadaki sınıf adı (`new X(`) ve ilk tırnaklı argüman (mesaj/anahtar) frontend dosyalarında (`.tsx|.jsx|.vue|.blade.php` + i18n JSON/lang PHP anahtarları) `includes` ile aranır (regex değil). Bulunan satırın ±15 satırında `/pricing|billing|upgrade|plans|abonelik|yukselt/i` içeren `href=`/`route(` → `yükseltme` (`upgrade_route` = o rota adı/yolu); bulundu ama yok → `genel-hata`; bulunamadı ve kind `abort|validation` → `genel-hata`; aksi `bulunamadı`.
  - `limitColumns` = `pricing.limit_enforcement.map(c => c.column)`.

Fixture: `ProjectLimiter.php`: `if ($count >= $plan->max_projects) {` / `throw new PlanLimitExceeded('projects.limits.sites_exceeded');`. `LimitNotice.tsx`: `t('projects.limits.sites_exceeded')` ve 3 satır altında `<Link href={route('billing.plans')}>`. `BackupScheduler.php`: `if ($used >= $plan->backup_limit) { abort(403, 'Backup limit reached'); }`.

- [ ] **Testler:**
  - `limit yükseltme yolu`: `max_projects` anı `kind === 'exception'`, `ui === 'yükseltme'`, `upgrade_route === 'billing.plans'`.
  - `abort genel hata`: `backup_limit` anı `kind === 'abort'`, `ui === 'genel-hata'`, `upgrade_route` yok.
  - `özel karakterli hata anahtarı çökertmez`: bellek içi `throw new X('limits.max(sites)')` → `doesNotThrow`, `ui === 'bulunamadı'`.
  - `return olmayan karşılaştırma anı değil`: `nextjs-saas/app/dashboard/limits.ts` (`return count < plan.projectLimit`) → 0 an.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: limit moments and upgrade path`.

### Task 4: İlk ekran ve ödemesiz yol
**Files:** `scripts/lib/panel.mjs`, fixture `panel-mini/app/Http/Controllers/Auth/RegisteredUserController.php`, `config/plans.php`, `tests/panel.test.mjs`

**Interfaces:**
- Consumes: Task 1 `routes[].name`, Task 2 `panelPages`; `gates.items` (v0.3.1).
- Produces: `firstScreen({ files, rd, routes, gates }) -> { after_signup: string|null, file: string|null, candidates: string[], shows: { onboarding: boolean, primary_action: boolean, paywall: boolean }, free_path: 'evet'|'hayır'|'bilinmiyor', free_path_evidence: string|null, event: 'first_value_reached' }`
  - Kayıt işleyicisi: `post` rota, yol `/register|signup|sign-up|kayit/`; `[X::class, 'm']` → `X.php`; Next `app/api/auth/register/route.ts` ya da `(auth)/register/page.tsx`; Fortify ise `config/fortify.php` `'home' =>`.
  - Yönlendirme izi (yalnız doğrudan): `redirect()->route('ad')`, `to_route('ad')`, `redirect('/yol')`, `redirect()->intended(route('ad'))`, `RouteServiceProvider::HOME` (sabit değeri), `router.push('/yol')`, `redirect('/yol')` (Next). Ad → `routes[].name`; yol → `routes[].path`. Sayfa → rota satırındaki `inertia('X')` ya da Next `app/<yol>/page.tsx`. Çözülemezse `after_signup: null`, `candidates` = işleyici dosyaları + `/dashboard|home|welcome|onboarding/` adlı panel sayfaları.
  - `shows.onboarding`: dosya adı/içerik `onboarding|welcome|getting.?started|checklist|setup|kurulum`; `primary_action`: `<Link|<Button|href=`; `paywall`: `after_signup` ya da sayfadaki ilk `href`/`route(` hedefi `/checkout|billing|subscribe|pricing|plans|odeme|abonelik/`.
  - `free_path`: plan verisi kaynağı = `database/seeders/*Plan*` ya da `config/(plans|pricing|billing).*`. Kaynak yoksa `'bilinmiyor'`. Kaynakta `free|trial|deneme|ücretsiz|ucretsiz` adlı plan **ve** açık (`is_active|active|enabled` `true` ya da `env('X', true)`) → `'evet'`; plan var ama bayrağı `false`/`env('X', false)` ya da aynı anahtar `gates.items`'ta kapalı → `'hayır'`; böyle plan yok → `'hayır'`. `free_path_evidence` = dosya:satır.

Fixture: controller `return redirect()->route('billing.checkout');`; `config/plans.php`: `'free' => ['active' => (bool) env('FREE_PLAN_ENABLED', false), 'max_projects' => 1]`, `'pro' => ['active' => true]`.

- [ ] **Testler:**
  - `kayıt sonrası ödeme duvarı`: panel-mini → `after_signup === '/app/billing/checkout'`, `file` `pages/app/Checkout.tsx` ile biter, `shows.paywall === true`, `free_path === 'hayır'`, `free_path_evidence` `config/plans.php:` ile başlar.
  - `çözülemeyen kayıt yönlendirmesi`: nextjs-saas (`route.ts` JSON döner) → `after_signup === null`, `candidates.length > 0`, `free_path === 'bilinmiyor'`.
  - `açık deneme planı`: bellek içi `config/plans.php` `'trial' => ['enabled' => true]` → `'evet'`.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: first screen after signup and free path`.

### Task 5: Terim kayması
**Files:** `scripts/lib/terms.mjs`, `tests/terms.test.mjs`

**Interfaces:**
- Consumes: `norm` (`scripts/lib/text.mjs`).
- Produces: `nounCandidates(texts: string[], limit = 30) -> Array<{ term: string, count: number }>` — `norm` sonrası ≥4 harf, durak listesi (TR: `için ile veya daha çok tüm her gibi olan olarak sizin bizim kadar sonra önce şimdi hemen`; EN: `with your from that this have will more than into free start`; ayrıca sayılar), kök: `(ler|lar)(i|ı|in|ın|e|a|de|da|den|dan)?$` ve yaygın tekil ekler `(yi|yı|yu|yü|nin|nın|de|da)$` atılır (kök ≥4 harf kalıyorsa); EN `s$` (≥5 harf). Sıra: sayı azalan, sonra alfabetik.
- Produces: `termDrift({ storefrontTexts: string[], panelTexts: string[], glossary: Array<[string,string]> }) -> { storefront_top: Array<{term,count}>, missing_in_panel: string[], panel_only: string[], skipped?: string }` — `storefrontTexts` boşsa `{ storefront_top: [], missing_in_panel: [], panel_only: [], skipped: 'vitrin metni yok' }`. `missing_in_panel`: vitrin ilk 30'da sayısı ≥2 olup panelde kökü hiç geçmeyen (sözlük çiftinin panel karşılığı geçiyorsa geçmiş sayılır). `panel_only`: panelde sayısı ≥3, vitrinde hiç yok; en fazla 10.
- Produces: `readGlossary(outDir: string) -> Array<[string,string]>` — `.growth-context/glossary.yaml` satırları `- storefront: X / panel: Y`; dosya yok/bozuk → `[]`, asla throw etmez.

- [ ] **Testler:**
  - `kök birleştirme`: `nounCandidates(['Projeler hazır', 'Projelerinizi yönetin', 'proje'])[0]` → `{ term: 'proje', count: 3 }` (kök kuralı "projelerinizi" için `(ler)(iniz…)` ekini de atacak biçimde: `(ler|lar)(iniz|ınız|imiz|ımız|i|ı|in|ın|e|a|de|da|den|dan)?$`).
  - `vitrin terimi panelde yok`: storefront `['Otomatik yedek her gün', 'Yedek geri yükleme', 'proje yedek']`, panel `['Snapshot listesi', 'snapshot al', 'snapshot sil']` → `missing_in_panel` `'yedek'` içerir; `panel_only` `'snapshot'` içerir.
  - `sözlük eşi geçmiş sayılır`: aynı girdi + `glossary [['yedek','snapshot']]` → `missing_in_panel` `'yedek'` içermez.
  - `vitrin metni yoksa terim denetimi atlanır`: `termDrift({ storefrontTexts: [], panelTexts: ['x'], glossary: [] }).skipped === 'vitrin metni yok'`.
  - `bozuk sözlük yok sayılır`: geçici klasörde `glossary.yaml` = `"::: [[["` → `readGlossary` `[]`.
- [ ] Kırmızı → uygula → `npm test` yeşil → commit `scanner: storefront-panel term drift`.

### Task 6: Tarayıcı entegrasyonu — `panel_surfaces`, sinyaller, özet
**Files:** `scripts/lib/panel.mjs` (`buildPanelSurfaces`), `scripts/scan-workspace.mjs`, `tests/panel-scan.test.mjs`

**Interfaces:**
- Consumes: Task 2–5 işlevleri.
- Produces: `buildPanelSurfaces({ surfaces, routes, files, rd, limitColumns, gates, storefrontTexts, panelTexts, glossary }) -> { pages: Array<{file,why}>, empty_states, limit_moments, terms, first_screen, trust_entries, counts: { pages, empty_states, limit_moments } }` — `empty_states` en fazla 40, `limit_moments` en fazla 30 öğe; `counts` kırpmadan önceki sayılar.
- `scan()` içinde i18n `_raw` silinmeden iki iç alan üretilir: `_storefront_texts` (vitrin ad alanları `STOREFRONT_NS_RE` anahtarları — panel dosyalarında tam anahtarı kullanılanlar hariç — + vitrin sayfalarının gömülü metni) ve `_panel_texts` (diğer ad alanları + vitrin ad alanından panel dosyalarında kullanılan anahtarlar + panel sayfalarının gömülü metni). Anahtar kullanımı: panel dosyasında `'ns.anahtar'`, `"ns.anahtar"` ya da `'anahtar'` geçer.
- Paneli hesaplama yeri: `landing` ve `liveSite` taramasından **sonra**; `storefrontTexts` = `primary._storefront_texts` ∪ `landing?._storefront_texts` ∪ (`liveSite.pages[]` → `title`, `headings`, `claim_candidates[].text`); `panelTexts` = `primary._panel_texts`. Sonra `primary.panel_surfaces` atanır, ardından `quickSignals` çağrılır (bu sıralama değişikliği gerekli). İç alanlar yazmadan önce silinir.
- Sinyaller (`quickSignals`): `panel-empty-no-action` (2) `empty_branch !== 'var+eylem'` olan sayfa varsa (metinde sayfa listesi, en fazla 5); `limit-no-upgrade-path` (3) `ui !== 'yükseltme'` an varsa; `paywall-before-value` (3) `first_screen.shows.paywall && free_path !== 'evet'`, `free_path === 'bilinmiyor'` ise önem 1 ve metin "doğrula" içerir; `term-drift` (1) `missing_in_panel.length > 0`; `panel-no-help` (1) `trust_entries` dört alanı da `false`.
- Özet (`summaryMd`): `## Panel yüzeyleri` bölümü — sayfa sayısı (nedenlere göre), boş durum dağılımı (`yok/var/var+eylem`), limit anları (`ui` dağılımı), ilk ekran (`after_signup`, paywall, free_path), terimler (eksik ilk 5 ya da `skipped`), güven girişleri.
- `trusted-skills.json` sinyal bağları Task 7'de.

- [ ] **Testler (`tests/panel-scan.test.mjs`):**
  - `panel_surfaces yazılır`: `scan('panel-mini').panel_surfaces` → `counts.pages >= 6`, `first_screen.shows.paywall === true`, `limit_moments.length === 2`.
  - `sinyaller`: id'ler `paywall-before-value` (önem 3), `limit-no-upgrade-path` (3), `panel-empty-no-action` (2), `term-drift` (1) içerir; `panel-no-help` içermez (help var).
  - `çözülemeyen ilk ekranda ödeme duvarı sinyali yok`: `scan('nextjs-saas').quick_signals` `paywall-before-value` içermez; `panel_surfaces.first_screen.free_path === 'bilinmiyor'`.
  - `bilinmiyor iken önem 1`: panel-mini kopyasından `config/plans.php` silinip `scanDir` → `paywall-before-value` `severity === 1`, metin `/doğrula/` içerir.
  - `terim kayması vitrin dil dosyasından`: panel-mini `panel_surfaces.terms.missing_in_panel.includes('yedek') === true` (vitrin `lang/tr/marketing.php` "yedek" der, panel "snapshot").
  - `özet bölümü`: `code-map.summary.md` `## Panel yüzeyleri` içerir.
  - `--landing vitrin metni`: `nextjs-saas`'ı `--landing` olarak panel-mini'yle tara (`execFileSync(SCAN, ['--root', dir, '--landing', landingDir, '--quiet'])`) → `panel_surfaces.terms.skipped` yok.
  - Var olan testler yeşil kalır (sinyal sırası değişirse yalnız `slice(0,3)` beklentisi olan testler etkilenir; etkilenirse ruling).
- [ ] Kırmızı → uygula → `npm test` yeşil → panel-mini dışında `git grep` sızıntı kontrolü → commit `scanner: panel_surfaces, signals and summary`.

### Task 7: Skill 07, tasarım brief'i, orkestratör, sürüm
**Files:**
- Create: `skills/07-panel-growth-surfaces/SKILL.md`, `templates/team/design-brief.md`
- Modify: `connectors/trusted-skills.json`, `skills/00-compass-orchestrator/SKILL.md`, `skills/00-compass-orchestrator/references/output-contract.md`, `docs/01-kapsam-matrisi.md`, `package.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` (`metadata.version`), `scripts/scan-workspace.mjs` (`VERSION = '0.4.0'`), `tests/skills.test.mjs`

**İçerik kararları:**
- Skill frontmatter `name: growth-compass-panel-surfaces`; girdi `panel_surfaces`, `tracking_plan`, `02-audience-pains.md`, `01` hükümleri, `strategy-map.md`; adımlar: doğrula (koşullu render, yeni hesapta gerçekten boş mu — yalnız kullanıcının kendi verisini listeleyen ekran) → hüküm → öneri → ölçüm bağı (her bulgu bir `tracking_plan` olayı) → devir. Hüküm sözlüğü `SÜRDÜRÜYOR / ZAYIF / KOPUK / KAPILI` (KAPILI: öneri kapının sahibine, `waits_for`). En fazla 10 bulgu. Vitrinde kapalı/kayıtta yasak yetenek önerilmez. Çıktı `.growth-context/07-panel-surfaces.md`: Yönetici özeti · Yüzey tablosu `| yüzey | ekran (dosya:satır) | hüküm | kanıt | ölçüm olayı | ICE | öneri |` · İlk ekran yolu (kayıt → ilk ekran → ilk değer; ödemesiz yol; `free_path: bilinmiyor` ise sahibe soru) · Terim sözlüğü önerisi (`glossary.yaml` satırları) · Canlıda doğrula (rota + beklenen durum; yalnız kullanıcının sohbette adını verdiği test ortamında, test hesabıyla) · Tasarım devri. Görevler `TASKS.md`'ye, her biri `growth-compass ledger add --metric <olay>` önerisiyle.
- `design-brief.md` alanları: ekran, kullanıcının o andaki durumu, vitrin vaadi (kayıt satırı kimliği), mevcut davranış (kanıt), istenen sonraki adım, ölçüm olayı, kısıtlar (kapalı yetenek önerilmez; görsel kararlar uzman skill'de).
- `trusted-skills.json` yeni girişler: `{ need: 'panel-ux', skills: ['impeccable','frontend-design:frontend-design'], signals: ['panel-empty-no-action','panel-no-help','term-drift'] }`, `{ need: 'onboarding', skills: ['marketing-skills:onboarding'], signals: ['paywall-before-value'] }`, `{ need: 'paywalls', skills: ['marketing-skills:paywalls'], signals: ['limit-no-upgrade-path'] }` (her biri `when`, `source` alanlarıyla).
- Orkestratör akışına: `Adım 4c Panel yüzeyleri → 07-panel-surfaces.md (skills/07-...) (Aktivasyon ya da Gelir en zayıf 3 halkadaysa quick modda da; ≤10 bulgu)`.
- Kapsam matrisi: yeni madde "Panel büyüme yüzeyleri (07)" v0.4; "Ekosistem" maddesi korunur.

- [ ] **Testler (`tests/skills.test.mjs`):**
  - `07 skill adı, hüküm sözlüğü ve devir`: frontmatter `name === 'growth-compass-panel-surfaces'`; metin `SÜRDÜRÜYOR`, `KOPUK`, `KAPILI`, `07-panel-surfaces.md`, `design-brief.md`, `canlıda doğrula` (i) içerir; `templates/team/design-brief.md` var.
  - `orkestratör 07'yi çağırır`: orchestrator SKILL.md `/07-panel-growth-surfaces/`; output-contract `07-panel-surfaces.md` içerir.
  - `panel sinyalleri devre bağlı`: `trusted-skills.json` içinde `paywall-before-value`, `limit-no-upgrade-path`, `panel-empty-no-action` sinyallerinin her biri en az bir `handoffs[].signals`'ta.
  - Var olan `sürüm her yerde aynı` testi `0.4.0` ile yeşil.
- [ ] Kırmızı → yaz → `npm test` yeşil → `git grep` sızıntı kontrolü → commit `v0.4.0: panel growth surfaces skill, design brief, orchestrator step`.
