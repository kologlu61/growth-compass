# v0.4.1 Ürün Türleri — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (kullanıcı native yürütmeyi seçti). Steps use checkbox syntax.

**Goal:** Tarayıcıya koddan, kanıtıyla `product_modes` (api, mobile, marketplace, i18n) ve tür başına kontrolleri (`mode_checks`) eklemek; ölçüm planını, sinyalleri ve skill akışını türe göre ayırmak; v0.4 son incelemesinin ertelenen bulgularını kapatmak.
**Architecture:** Yeni `scripts/lib/modes.mjs` (`detectModes`, `modeChecks`) `scan()` içinde rotalar, şema, roller, i18n ve panel kapsamından sonra çalışır. Tür olayları `tracking.mjs`'e `mode` alanıyla eklenir; `buildTrackingPlan` `modes` parametresi alır. Sinyaller `quickSignals` içinde `modeSignals` ile; kapsam kayıtları `panel_surfaces.coverage.skipped`'e `part: 'mode:<mode>'` ile eklenir.
**Tech Stack:** Node ≥20, ESM, `node:test`, sıfır bağımlılık.
**Spec:** `docs/superpowers/specs/2026-12-05-v041-urun-turleri-design.md`

## Global Constraints
- Sıfır bağımlılık; Node ≥20; her tespit fixture + test; önce kırmızı test.
- Türler birbirini dışlamaz. `api` ve `marketplace` en az **2 ayrı kanıt türü** ister; `personal_access_tokens` tek başına `api` kanıtı değildir; `admin`/`user` rol çifti pazaryeri tarafı değildir.
- Kontrol sonucu üç değerli: `var | yok | kontrol edilmedi`. `kontrol edilmedi` sinyal üretmez, `coverage.skipped`'e `{ part: 'mode:<mode>', reason }` yazılır.
- Sinyal önemleri: `api-no-quickstart` 2, `api-key-path-missing` 2, `mobile-no-deep-link` 1, `mobile-no-store-link` 2, `marketplace-one-sided-onboarding` 2, `i18n-no-hreflang` 1. `connectors/trusted-skills.json` `handoffs` sayısı 14 kalır.
- Ölçüm planı en fazla 8 uygulanabilir olay; kırpma sırası `invite_sent`, `payment_failed`, `subscription_canceled`, `landing_viewed`; API türünde `first_api_call`, `first_value_reached`'in yerine geçer (`first_value_reached` `applies: false`, `why: 'api türü: first_api_call'`).
- Her kanıt `dosya:satır` ya da dosya yolu; her yeni olay `TEMPLATE_EVENTS`'te.
- Fixture'lar genel/uydurma; özel test projelerinden kimlik/cümle/yol yok (commit öncesi `git grep`). Commit'lerde Claude yazar satırı yok.
- Sürüm `0.4.1` (package.json, plugin.json, marketplace.json `metadata.version`, `VERSION`). npm yayını yok.

## Review Focus
1. Sıradan bir Laravel SaaS (Sanctum, `api.php`'de birkaç rota, `admin/user` rolleri, tek dil) hiçbir tür almaz. Test: Task 4 `sıradan laravel saas tür almaz`.
2. Expo projesi vitrinsiz ise `store_links` `kontrol edilmedi` olur, `mobile-no-store-link` çıkmaz. Test: Task 5.
3. Tek dil dosyası ve `[locale]` olmayan proje `i18n` almaz; `tr_TR` + `tr` aynı dil sayılır. Test: Task 2 ve Task 4.
4. Tür olayları eklenince uygulanabilir olay sayısı 8'i aşmaz; kırpılanlar listede `applies: false` kalır. Test: Task 6.
5. API-only projede 07 panel bölümü yerine API ilk değer yolu önerilir; panel sinyali çıkmaz (v0.4 davranışı korunur). Test: Task 7 `api-only tür ve panel`.

---

### Task 1: v0.4 açıkları — desenler ve panel
**Files:** Modify `scripts/lib/panel-patterns.mjs`, `scripts/lib/panel.mjs`, `scripts/scan-workspace.mjs`; Test `tests/panel-review.test.mjs`.
**Interfaces:** Produces: aynı dışa aktarımlar; `UNSUPPORTED_TEMPLATE` genişler.
- [ ] **Testler (kırmızı):**
  - `patolojik içe aktarma ve metin hızlı`: `findEmpty(jsx, 'x => ' + 'empty '.repeat(80000))` ve 500 KB `import a, ` tekrarı için `adapter.imports` taraması < 1000 ms.
  - `freelancer ücretsiz değil`: `freePath` → `config/plans.php` `['freelancer' => ['price' => 9], 'pro' => ['price' => 19]]` → `'hayır'`.
  - `rails asset js şablon değil`: `adapterFor('app/assets/javascripts/vendor.js', { frameworks: ['Rails'] })` → `null`.
  - `yeni desteklenmeyen şablonlar`: `.astro .eex .mustache .phtml .templ .latte .tpl` her biri `UNSUPPORTED_TEMPLATE`'e uyar; `coverageOf` Angular yığınında `src/app/home/home.html` için `empty_states` kaydı yazar.
  - `landing reposunda panel taranmaz`: `--landing` ile tarama; landing çıktısında `panel_surfaces` yok ve `buildPanelSurfaces` landing için çağrılmaz (`scan(…, 'landing')` dalında koşul).
- [ ] Uygula: niceleyici sınırları ve satır başı çapası; `FREE_NAME = /(^|[-_\s])(free|trial|deneme|ücretsiz|ucretsiz)([-_\s]|$)/i`; JSX adaptör yolu `app/assets/` ve Rails yığınında `app/` altı `.js`'i dışlar; `UNSUPPORTED_TEMPLATE` genişler, Angular yığınında `src/app/**/*.html`; landing dalı atlanır.
- [ ] `npm test` yeşil; commit `scanner: v0.4 review leftovers (patterns, panel)`.

### Task 2: v0.4 açıkları — dil, auth, Rails blokları, lang hatası
**Files:** Modify `scripts/lib/terms.mjs`, `scripts/lib/panel.mjs`, `scripts/scan-workspace.mjs`, `scripts/lib/routes-extra.mjs`; Test `tests/panel-review.test.mjs`, `tests/routes-extra.test.mjs`.
**Interfaces:** Produces: `normLang(code) -> string` (`tr_TR`, `tr-TR` → `tr`) `terms.mjs`'ten dışa aktarılır; `i18n.languages` normalleşmiş kodlar; `i18n.unparsed: string[]` (0 anahtar veren lang dosyaları).
- [ ] **Testler (kırmızı):**
  - `bölge kodu normalleşir`: `normLang('tr_TR') === 'tr'`; `termDrift` vitrin `tr_TR`, panel `tr` → `skipped` yok.
  - `almanca türkçe sayılmaz`: `textLang` yalnız `'tr' | 'en' | null` döner. `textLang('Für Teams und Projekte')` → `null` (bilinmeyen dil terim sayımına girmez); `textLang('Projeler hazır')` → `'tr'`; `textLang('Projeleriniz hazir')` (aksansız) → `'tr'` (Türkçe ek listesi: `ler|lar|leri|ları|iniz|ınız|imiz|ımız`); `textLang('Unlimited backups')` → `'en'`.
  - `lang ayrıştırma hatası kapsamda`: `lang/tr/x.php` içeriği `<?php return array_merge($a, $b);` → `i18n.unparsed` içerir ve `panel_surfaces.coverage.skipped` `{ part: 'terms', reason: /okunamadı: lang\/tr\/x\.php/ }`.
  - `laravel auth kanıtsızsa null`: grup/middleware yok → `auth: null`; `->middleware('guest')` → `false`; `auth` → `true`.
  - `rails if-end auth kapsamını bitirmez`: `authenticate :user do\n  if Rails.env.production?\n    get 'x', to: 'a#b'\n  end\n  get 'y', to: 'a#c'\nend` → `/y` `auth: true`.
- [ ] Uygula: `normLang`; `textLang` kuralı; `detectI18n` normalleşme + `unparsed`; Laravel `auth` üç değerli; Rails yığını yalnız `do` bloklarını (`/\bdo\b(\s*\|[^|]*\|)?\s*$/`) itip `end`'de yalnız onları kapatır (`if/unless/case/begin/def` sayaçla eşleşir).
- [ ] Mevcut testler: `auth: false` bekleyen Laravel testleri `null`'a güncellenir (ruling ledger'a).
- [ ] `npm test` yeşil; commit `scanner: locale normalisation, tri-state laravel auth, rails blocks, lang parse coverage`.

### Task 3: v0.4 açıkları — uçtan uca testler
**Files:** Test `tests/panel-scan.test.mjs`; fixture eklentisi (geçici kopya üstünde).
- [ ] **Testler:** `scanDir` ile geçici kopyalarda:
  - `plan tablosunda limit olmayan sütun`: panel-mini kopyasına plans migration'ında `$table->foreignId('user_id')` + bir servis `if ($p->user_id !== $u->id) { abort(403); }` → `limit_moments` içinde `user_id` yok.
  - `kayıt dosyasında ikinci yönlendirme`: panel-mini `RegisteredUserController` kopyasına önce `public function upgrade() { return redirect()->route('billing.checkout'); }` eklenir, `store` `dashboard`'a döner → `after_signup` dashboard yolu.
  - `api çatısı altında desteklenmeyen şablon`: api-only kopyasına `views/index.ejs` → `coverage.skipped` `all` değil, `empty_states` ejs.
  - `tipli statik dizi`: nextjs-saas kopyasına `const tabs: Tab[] = [...]` + `tabs.map` panel sayfası → `empty_states` boş.
- [ ] Testler yeşil (Task 1–2 ve v0.4 düzeltmeleri bunları karşılar; biri kırmızıysa systematic-debugging). Commit `tests: end-to-end panel regressions`.

### Task 4: `detectModes` ve fixture'lar
**Files:** Create `scripts/lib/modes.mjs`, `tests/modes.test.mjs`, `tests/fixtures/api-only` eklentileri (`openapi.yaml`, `migrations/001_api_keys.sql` ya da Prisma `model ApiKey`, `README.md` quickstart), `tests/fixtures/marketplace-mini/` (package.json Next + Prisma; `prisma/schema.prisma`: `enum Role { BUYER SELLER }`, `model Listing { sellerId … }`, `model Payout`; `app/sell/page.tsx`, `app/signup/page.tsx`, `app/api/listings/route.ts` POST), `tests/fixtures/i18n-mini/` (Next; `messages/en.json`, `messages/tr_TR.json`; `app/[locale]/page.tsx`; vitrin düzeni hreflang'sız), `tests/fixtures/mobile-expo` eklentisi (`app.json` `scheme`).
**Interfaces:** Produces: `detectModes({ files, rd, routes, stack, schema, roles, i18n, panelCoverage }) -> Array<{ mode: 'api'|'mobile'|'marketplace'|'i18n', confidence: 'yüksek'|'orta', evidence: string[] }>`. Rol değerleri `roles[].values`'tan ve Prisma/TS enum'larından (`enum \w*Role\w* { … }`) okunur.
- [ ] **Testler (kırmızı):** `api-only → api yüksek` (openapi + ApiKey + API-only kapsamı); `mobile-expo → mobile yüksek`; `marketplace-mini → marketplace` (rol çifti + Listing + Payout = yüksek); `i18n-mini → i18n yüksek` (2 dil + `[locale]`); `sıradan laravel saas tür almaz` (`laravel-mini` + `personal_access_tokens` + `admin/user` rolü); `tek dil + bölge kodu i18n değil` (`lang/tr` + `lang/tr_TR` → 1 dil); `panel-mini tür almaz`.
- [ ] Uygula `detectModes` (spec bölüm 1 tablosu; kanıt türü başına en fazla 2 kanıt; deterministik sıra `api, mobile, marketplace, i18n`).
- [ ] `npm test` yeşil; commit `scanner: product mode detection`.

### Task 5: `modeChecks`
**Files:** Modify `scripts/lib/modes.mjs`; Test `tests/modes.test.mjs`.
**Interfaces:** Produces: `modeChecks({ modes, files, rd, routes, stack, marketingFiles, liveSite, i18n }) -> { [mode]: Array<{ check, status: 'var'|'yok'|'kontrol edilmedi', evidence: string|null, reason?: string }> }`. Rota adaptörü listesi `panel.mjs`'teki `ROUTE_ADAPTED` (dışa aktarılır).
- [ ] **Testler (kırmızı):** api-only: `quickstart var` (README kod bloğu `curl`), `key_path` `var` (`POST /api-keys`), `usage_metering` `yok`; api-only kopyasından README silinince `quickstart yok`; mobile-expo: `deep_links var` (`scheme`), `store_links` `kontrol edilmedi` (vitrin yok), `attribution yok`; marketplace-mini: `two_sided_onboarding var` (`/sell` + `/signup`), `first_listing var`; marketplace-mini kopyasından `app/sell` silinince `yok`; i18n-mini: `hreflang yok`, `storefront_parity` sonucu `i18n.parity`'den; i18n-mini düzenine `alternates: { languages` eklenince `var`; rota adaptörü olmayan yığında (`stack.frameworks: ['Phoenix']`) `key_path` `kontrol edilmedi`.
- [ ] Uygula (spec bölüm 2 tablosu).
- [ ] `npm test` yeşil; commit `scanner: per-mode checks`.

### Task 6: Tür olayları ve 8 olay sınırı
**Files:** Modify `scripts/lib/tracking.mjs`; Test `tests/tracking.test.mjs` (yoksa oluştur; varsa ekle).
**Interfaces:** Consumes `modes` (Task 4). Produces: `buildTrackingPlan({ …, modes = [] })`; olay öğesi `mode?: string`; `TEMPLATE_EVENTS` yeni 7 olayı içerir.
- [ ] **Testler (kırmızı):** `api türünde first_api_call` (aday: API guard/middleware dosyası; `first_value_reached` `applies: false`, `why` api türü); `marketplace olayları` (`seller_signed_up` adayı `/sell` ya da satıcı kayıt rotası, `first_listing_created` adayı listings POST); `mobile olayları` (`deep_link_opened` adayı `Linking`/`expo-linking` dosyası); `en fazla 8 uygulanabilir` (marketplace + mobile + revenue fixture'ında uygulanabilir sayısı ≤ 8, kırpılanların `why` 'en fazla 8 olay: öncelik'); `tür yoksa plan değişmez` (panel-mini planı önceki olay listesiyle aynı).
- [ ] Uygula: olay tanımları + `MODE_PATTERNS` (rota/dosya desenleri), seçim ve kırpma (spec bölüm 3).
- [ ] `npm test` yeşil; commit `tracking: per-mode funnel events, max 8`.

### Task 7: Tarayıcıya bağlama, sinyaller, özet
**Files:** Modify `scripts/scan-workspace.mjs`, `connectors/trusted-skills.json`; Test `tests/modes-scan.test.mjs`.
**Interfaces:** `workspace.product_modes`, `workspace.mode_checks`; özet bölümü `## Ürün türleri`; `quickSignals` → `modeSignals(w, add)`.
- [ ] **Testler (kırmızı):** marketplace-mini kopyasından `/sell` silinince `marketplace-one-sided-onboarding` (2); api-only README'siz kopya → `api-no-quickstart` (2); mobile-expo → `mobile-no-deep-link` yok (scheme var), `mobile-no-store-link` yok (vitrin yok), kapsamda `mode:mobile`; i18n-mini → `i18n-no-hreflang` (1); `api-only tür ve panel`: `product_modes` api, `panel_surfaces.coverage.skipped[0].part === 'all'`, panel sinyali yok; özet `## Ürün türleri` satırı; her yeni sinyal bir `handoffs[].signals`'ta, `handoffs.length === 14`.
- [ ] Uygula: `scan()` içinde `detectModes` + `modeChecks` (canlı site `--url` sonrası `store_links` yeniden değerlendirilir: ana akışta `liveSite` hazır olunca `modeChecks` tekrar çağrılır); kapsam kayıtları; sinyaller; devirler (`api-*`, `marketplace-*` → `cro`; `mobile-*` → `aso` devri varsa o, yoksa `cro`; `i18n-no-hreflang` → mevcut SEO devri).
- [ ] Saha: `~/projects/ozel-proje` salt okunur tarama → tür ve kontrol çıktısı ledger'a özetlenir (kimlik public repoya girmez).
- [ ] `npm test` yeşil; commit `scanner: product modes in workspace, signals and summary`.

### Task 8: Skill akışı, belgeler, sürüm 0.4.1
**Files:** Create `skills/00-compass-orchestrator/references/product-modes.md`; Modify `skills/00-compass-orchestrator/SKILL.md`, `references/output-contract.md` (`business_model.product_modes`), `skills/02-persona-and-onboarding/SKILL.md`, `skills/06-measurement-plan/SKILL.md`, `skills/07-panel-growth-surfaces/SKILL.md`, `README.md`, `README.tr.md`, `docs/01-kapsam-matrisi.md` (39 ✅; sıra tablosunda v0.4.x tamam), sürüm dosyaları; Test `tests/skills.test.mjs`.
- [ ] **Testler (kırmızı):** `tür tablosu` (`product-modes.md` dört türü ve her biri için "ilk değer", "KAPI 1", "02", "06", "07" içerir); `orkestratör türleri okur` (`/product_modes/` SKILL.md ve output-contract'ta); `02/06/07 tür adımı` (her birinde `product-modes.md` bağlantısı; 07'de `API ilk değer yolu`); `README 0.4.1 bölümü` (`product_modes`); `sürüm her yerde aynı` → `0.4.1`.
- [ ] Uygula (spec bölüm 5).
- [ ] `npm test` yeşil; `git grep` gizlilik denetimi; commit `skills: product modes flow, version 0.4.1`.
