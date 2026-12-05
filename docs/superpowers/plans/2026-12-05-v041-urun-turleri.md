# v0.4.1 Ürün Türleri — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (kullanıcı native yürütmeyi seçti). Steps use checkbox syntax.

**Goal:** Tarayıcıya koddan, kanıtıyla `product_modes` (api, mobile, marketplace, i18n) ve tür başına kontrolleri (`mode_checks`) eklemek; ölçüm planını, sinyalleri ve skill akışını türe göre ayırmak; v0.4 son incelemesinin ertelenen bulgularını kapatmak.
**Architecture:** Yeni `scripts/lib/modes.mjs` (`detectModes`, `modeChecks`, `finalizeModeChecks`, yardımcılar `isEvidencePath`, `normName`, `columnsOf`). `scan()` sırası: panel → `detectModes` → `modeChecks` → `buildTrackingPlan({ …, modes })`. Canlı site ve landing sonrası `finalizeModeChecks` yalnız `store_links` ve `hreflang`'i yeniden değerlendirir. Kapsam kayıtları `panel_surfaces.coverage.skipped`'e `part: 'modes' | 'mode:<mode>'` ile eklenir; `panel-coverage-gap` bunları saymaz.
**Tech Stack:** Node ≥20, ESM, `node:test`, sıfır bağımlılık.
**Spec:** `docs/superpowers/specs/2026-12-05-v041-urun-turleri-design.md`
**Plan incelemesi:** Fable (2026-12-05) — C1–C6, I1–I17, M1–M9 bu sürüme işlendi. I10 kararı: 15. devir `aso`.
**Ledger:** `.superpowers/sdd/2026-12-05-v041-urun-turleri/progress.md`

## Global Constraints
- Sıfır bağımlılık; Node ≥20; her tespit fixture + test; önce kırmızı test.
- Kanıt dışı klasörler (`tests?|__tests__|spec|fixtures?|examples?|samples?|e2e|node_modules|vendor|dist|build`) tür ya da kontrol kanıtı değildir.
- `api`: ≥2 kanıt türü, en az biri güçlü (anahtar tablosu — `personal_access_tokens` ve üçüncü taraf anahtar deposu hariç —, manifestli SDK, repo içi API dokümanı). `marketplace`: taraf çifti zorunlu; zayıf çiftler (`host/guest`, `provider/client`, `vendor/customer`) destekleyici kanıt ister. `admin/user` çifti değildir.
- Kontrol sonucu `var | yok | kontrol edilmedi`. Repo dışında yaşayabilen şey (doküman, mağaza bağlantısı, çatının ürettiği hreflang) `yok` değil `kontrol edilmedi` olur.
- Sinyal önemi (yüksek / orta güven): `api-no-quickstart` 2/1, `api-key-path-missing` 2/1, `mobile-no-deep-link` 1, `mobile-no-store-link` 2, `marketplace-one-sided-onboarding` 2/1, `i18n-no-hreflang` 1. `orta`da metin "doğrula" ile biter. Devirler 15 (`aso` eklenir).
- Ölçüm: ≤8 uygulanabilir olay; tam kırpma sırası spec §3; `signed_up`, ilk değer olayı, gelir olayı ve `exists: true` olanlar kırpılmaz; tür olayı yalnız tür tespit edildiyse listede.
- Saha taraması daima `--out <geçici klasör>`; özel repoya yazılmaz ve kimliği public repoya girmez (commit öncesi `git grep`). Commit'lerde Claude yazar satırı yok.
- Sürüm `0.4.1`. npm yayını yok.

## Review Focus
1. SPA/mobil arka ucu (API rotaları + openapi + Sanctum, anahtar tablosu yok) `api` almaz. Test: Task 5 `spa arka ucu api değil`.
2. Affiliate/ERP şeması (`offers`, `payouts`, `commissions`, `vendors`, `customers`, admin/user) `marketplace` almaz. Test: Task 6 `affiliate saas pazaryeri değil`, `erp pazaryeri değil`.
3. Kanıt kaynağı okunamayan yığında boş `product_modes` kapsama yazılır; fixture/örnek klasörü kanıt sayılmaz. Test: Task 6 `rails pazaryeri: tür yok ama kapsamda`, Task 5 `fixture klasöründeki kanıt sayılmaz`.
4. Repo dışında yaşayan şey `kontrol edilmedi` olur; önem 2 yalnız `yüksek` güvenle. Test: Task 7 `vitrinsiz/doksuz kontrol edilmedi`, Task 9 `orta güven önem 1`.
5. Her tür bileşiminde uygulanabilir olay ≤ 8. Test: Task 8 `8 sınırı her bileşimde`.

---

### Task 1: v0.4 açıkları — desenler, ücretsiz ad, landing
**Files:** Modify `scripts/lib/panel-patterns.mjs`, `scripts/lib/panel.mjs`, `scripts/scan-workspace.mjs`; Test `tests/panel-review.test.mjs`, `tests/panel-scan.test.mjs`.
**Interfaces:** Produces `isUnsupportedTemplate(f, stack) -> string|null` (etiket: uzantı ya da `angular`), `isFreeName(name) -> boolean` (`panel.mjs`'ten dışa aktarılır). `UNSUPPORTED_TEMPLATE` geriye uyum için kalır.
- [ ] **Testler (kırmızı):**
  - `patolojik girdiler hızlı`: `findEmpty(jsx, 'x => ' + 'empty '.repeat(80000))`, aynı girdi `\n` ayrımlı, ve 500 KB `import a, ` (tek satır ve satır ayrımlı) üzerinde `adapter.imports` taraması — her biri < 300 ms.
  - `ücretsiz ad sözcük sınırı`: `isFreeName` `freelancer`, `carefree`, `trialing` → false; `freeTier`, `FreePlan`, `Starter (Free)`, `freemium`, `ÜCRETSİZ`, `pro-trial`, `free` → true.
  - `rails asset js şablon değil`: `adapterFor('app/assets/javascripts/vendor.js', { frameworks: ['Rails'] })` ve `adapterFor('app/javascript/x.js', { frameworks: ['Rails'] })` → null; `adapterFor('app/dashboard/page.tsx', { frameworks: ['Next.js'] })` hâlâ jsx.
  - `yeni desteklenmeyen şablonlar`: `.astro .eex .mustache .phtml .templ .latte .tpl` uygulama yolunda etiket döner; `emails/welcome.mustache`, `charts/app/templates/_helpers.tpl`, `mailers/x.html.eex` → null; Angular yığınında `src/app/home/home.html` → `angular`; `coverageOf` bu dosyalarla `empty_states` kaydı yazar, e-posta şablonu `serverViews` saymaz.
  - `landing panel taramaz`: `--landing nextjs-saas` ile `code-map.json` → `landing.panel_surfaces === undefined`; mevcut `--landing yalnız-landing terimi` testi yeşil kalır.
- [ ] Uygula: niceleyiciler `{0,300}`; `IMPORTS` `(?:^|[;>])[ \t]*import` çapası; `isFreeName` (spec §6.3) `freePath`'te `FREE_NAME` yerine; JSX yol kuralı; `isUnsupportedTemplate` (spec §6.7), `coverageOf` ve `serverViews` onu kullanır (vitrin dosyaları hariç, `surfaces` parametresiyle); `scan(base, role)` `role === 'landing'` iken `buildPanelSurfaces` atlar ve `collectTexts({ …, panelFiles: [] })` çağırır.
- [ ] `npm test` yeşil; commit `scanner: v0.4 leftovers (pattern bounds, free name, templates, landing)`.

### Task 2: v0.4 açıkları — dil kodu, dil tahmini, lang hatası
**Files:** Modify `scripts/lib/terms.mjs`, `scripts/scan-workspace.mjs` (`detectI18n`), `scripts/lib/panel.mjs` (`collectTexts`); Test `tests/terms.test.mjs`, `tests/panel-review.test.mjs`.
**Interfaces:** Produces `normLang(code) -> string` (`tr_TR`, `tr-TR` → `tr`); `i18n.locales: string[]` (ham, `tr_TR` → `tr-TR`), `i18n.languages: string[]` (yalın+bölge ikizi birleşik: `tr`+`tr-TR` → `tr`; `en-US`+`en-GB` ayrı kalır), `i18n.unparsed: string[]`. `i18n.namespaces` ve `parity_issues` locale kovasıyla (artık `pt-BR`/`pt-PT` birleşmez).
- [ ] **Testler (kırmızı):**
  - `normLang`: `tr_TR`, `tr-TR`, `TR` → `tr`.
  - `bölge kodlu vitrin ortak dil sayılır`: `termDrift` vitrin `{lang:'tr_TR'}`, panel `{lang:'tr'}` → `skipped` yok.
  - `textLang` (spec §6.2): `'Projeler hazır'` → tr; `'Projeleriniz hazir'` → tr; `'Görüntüle'` → tr; `'Für Teams und Projekte'` → null; `'Unlimited backups'` → en; `'Regular backups for sellers'` → en; `'Popular plans'` → en.
  - `dili bilinmeyen metin sayılmaz`: `nounCandidates([{ text: 'Für Teams und Projekte' }])` → `[]`.
  - `bölge ikizleri tek dil`: fixture-dışı geçici proje `lang/tr/a.php` + `lang/tr_TR/a.php` → `i18n.languages` `['tr']`, `i18n.locales` iki öğe; `lang/en_US/a.php` + `lang/en_GB/a.php` → iki dil.
  - `lang ayrıştırma hatası kapsamda`: `lang/tr/x.php` = `<?php return array_merge($a, $b);` ve `messages/en.json` = `{ bozuk` → `i18n.unparsed` ikisini içerir; `lang/tr/empty.php` = `<?php return [];` içermez; tarama sonucu `panel_surfaces.coverage.skipped` `{ part: 'terms', reason: /okunamadı/ }`.
- [ ] Uygula; `counts()` `normLang` uygular, `null` dilli metni atlar.
- [ ] `npm test` yeşil; commit `scanner: locale buckets, language guess rules, lang parse coverage`.

### Task 3: v0.4 açıkları — üç değerli auth, Rails blokları
**Files:** Modify `scripts/scan-workspace.mjs` (`laravelAuthGroups`, Laravel `auth`), `scripts/lib/routes-extra.mjs`; Test `tests/panel-scan.test.mjs`, `tests/routes-extra.test.mjs`.
**Interfaces:** Route `auth: true | false | null` kuralları spec §6.4. Tek kod tüketicisi `panel.mjs` (`r.auth === true`) — davranış değişmez.
- [ ] **Testler (kırmızı):** `laravel guest grubu false` (`Route::middleware('guest')->group(…)`); `laravel kanıtsız null`; `laravel can: ve password.confirm true`; `django kanıtsız null`, `AllowAny false`; `rails kanıtsız null`, `skip_before_action false`; `rails if-end auth kapsamını bitirmez` (`authenticate :user do\n  if x\n    get 'a', to: 'p#a'\n  end\n  get 'b', to: 'p#b'\nend` → `/b` true); `rails son ek if blok açmaz` (`get 'c', to: 'p#c' if x` satırından sonra kapsam sürer).
- [ ] Güncellenecek mevcut beklentiler: `tests/panel-scan.test.mjs:11`, `tests/routes-extra.test.mjs:12`, `:19` (`false` → `null`); her biri ledger'a `Task 3: Ruling:` satırı.
- [ ] Uygula; `npm test` yeşil; commit `scanner: tri-state route auth, rails block stack`.

### Task 4: v0.4 açıkları — plan sütunu süzgeci, uçtan uca testler
**Files:** Modify `scripts/scan-workspace.mjs` (`detectPricing` limit sütun süzgeci → `planLimitColumn`); Test `tests/panel-scan.test.mjs`.
- [ ] **Testler (kırmızı önce):** `limit olmayan plan sütunu sinyal vermez` (panel-mini geçici kopyası, plans migration'ına `account_id`, `discount_percent`, `country` → `plan-limit-unreferenced` bu sütunları anmaz; `limit_moments`'ta `user_id` yok).
- [ ] **Uçtan uca (geçici kopyalar):** `kayıt dosyasında ikinci yönlendirme` (panel-mini kayıt controller'ına `store`'dan önce `upgrade()` → billing; `store` dashboard → `after_signup` dashboard yolu); `api çatısı altında desteklenmeyen şablon` (api-only + `views/index.ejs` → kapsam `all` değil, `empty_states` ejs); `tipli statik dizi` (nextjs-saas panel sayfası `const shownPlans: Row[] = [...]` + `shownPlans.map` → `empty_states` boş).
- [ ] Uygula; `npm test` yeşil; commit `scanner: plan limit column filter, end-to-end panel regressions`.

### Task 5: Tür tespiti I — yardımcılar, api, mobile
**Files:** Create `scripts/lib/modes.mjs`, `tests/modes.test.mjs`; fixture eklentileri: `tests/fixtures/api-only/` (`openapi.yaml`, `prisma/schema.prisma` `model ApiKey { id String @id  userId String  hashedKey String }`, `sdks/node/package.json`, `README.md` quickstart `curl` bloğu, `src/keys.js` `app.post('/api-keys', …)`), `tests/fixtures/mobile-expo/app.json` (`expo.scheme`). `tests/scanner.test.mjs:68` beklentisi 3 olur (ruling).
**Interfaces:** Produces `isEvidencePath(f)`, `normName(s)` (`ApiKeys` → `api_key`), `columnsOf(table, schema, rd) -> string[]`, `detectModes({ files, rd, routes, stack, schema, roles, i18n, panelCoverage }) -> { modes, unchecked }`.
- [ ] **Testler (kırmızı):** `api-only → api yüksek` (anahtar modeli + SDK + doküman/openapi + API-only); `spa arka ucu api değil` (Express `/api/*` rotaları + `openapi.yaml` + `personal_access_tokens`); `byo anahtar tablosu api değil` (`api_keys` sütunları `provider`, `encrypted_key` + openapi); `cli + openapi yetmez` (`bin` + openapi, güçlü yok); `fixture klasöründeki kanıt sayılmaz` (`tests/fixtures/x/openapi.yaml` + `examples/sdk/package.json`); `mobile-expo → mobile yüksek`; `alt klasör flutter mobile` (`apps/mobile/pubspec.yaml` `flutter:` SDK); `dart sunucu paketi mobile değil` (pubspec `flutter:` yok); `yerel android mobile` (`app/src/main/AndroidManifest.xml`); `columnsOf` Laravel/Prisma/Django/SQL birer örnek.
- [ ] Uygula; `npm test` yeşil; commit `scanner: mode detection (api, mobile)`.

### Task 6: Tür tespiti II — marketplace, i18n, kısmi kapsam
**Files:** Modify `scripts/lib/modes.mjs`, `scripts/scan-workspace.mjs` (`detectRoles` kaynakları: Prisma/TS/PHP enum, Python `TextChoices`/`choices=`, Rails `enum role:`, Dart `enum`); Create `tests/fixtures/marketplace-mini/` (Next + Prisma: `enum Role { BUYER SELLER }`, `model Listing { sellerId String }`, `model Payout`; `app/sell/page.tsx`, `app/signup/page.tsx`, `app/api/listings/route.ts` `export async function POST`), `tests/fixtures/i18n-mini/` (Next: `messages/en.json`, `messages/tr.json` vitrin ad alanıyla, `app/[locale]/page.tsx`, `app/[locale]/layout.tsx` hreflang'sız, vitrin sayfası); Test `tests/modes.test.mjs`.
- [ ] **Testler (kırmızı):** `marketplace-mini → marketplace yüksek`; `affiliate saas pazaryeri değil` (`offers`, `payouts`, `commissions`, rol `admin/user`); `erp pazaryeri değil` (`vendors`, `customers`, `products.vendor_id`, rol yok); `host/guest tek başına yetmez` (yalnız rol çifti → tür yok; + `listings` → `orta`); `python TextChoices rol çifti` okunur; `i18n-mini → i18n yüksek`; `tek dil + bölge ikizi i18n değil`; `yml dilleri dosya adından` (`config/locales/en.yml`, `tr.yml` + Rails → i18n `orta`, `unchecked` i18n parity); `rails pazaryeri: tür yok ama kapsamda` (Rails yığını, şema yok → `unchecked` api ve marketplace); `sıradan laravel saas tür almaz` (`laravel-mini` + `personal_access_tokens` + admin/user) ve `panel-mini tür almaz`.
- [ ] Uygula; `npm test` yeşil; commit `scanner: mode detection (marketplace, i18n, partial coverage)`.

### Task 7: Tür kontrolleri ve canlı/landing ipuçları
**Files:** Modify `scripts/lib/modes.mjs`, `scripts/lib/live-site.mjs` (`extractPage`: `store_links`, `hreflang`), `scripts/lib/panel.mjs` (`ROUTE_ADAPTED` dışa aktarılır); Test `tests/modes.test.mjs`, `tests/scanner.test.mjs` (yerel HTTP sunucu deseniyle).
**Interfaces:** Produces `modeChecks({ modes, files, rd, routes, stack, marketingFiles, hasStorefront, i18n }) -> { checks, hints: { store_links, hreflang } }`; `finalizeModeChecks(checks, { hints: [primary, landing], liveSite, hasStorefront }) -> checks`.
- [ ] **Testler (kırmızı):** api-only: `quickstart var`, `key_path var`, `usage_metering yok`; `vitrinsiz/doksuz kontrol edilmedi` (README API başlıksız, `docs/` yok → `quickstart` kontrol edilmedi; mobile-expo vitrinsiz → `store_links` kontrol edilmedi); `localhost quickstart sayılmaz`; `express montajlı router key_path kontrol edilmedi` (`app.use('/keys', r)`); `phoenix key_path kontrol edilmedi`; mobile-expo `deep_links var`; `store link config dosyasında var` (vitrin + `config/app.ts` play.google.com); `env adı varsa kontrol edilmedi`; marketplace-mini `two_sided_onboarding var`, `first_listing var` (Next POST dosyadan); `app/sell` silinmiş kopya → `yok`; `tek kayıt sayfası rol seçici var` (signup sayfası `SELLER` anıyor); i18n-mini `hreflang yok`; `alternates languages var`; `next-intl middleware kontrol edilmedi`; `storefront_parity` kaynağı `i18n.parity_issues`; `canlı sayfadan store link ve hreflang` (`extractPage` + `finalizeModeChecks`).
- [ ] Uygula; `npm test` yeşil; commit `scanner: per-mode checks with live and landing hints`.

### Task 8: Tür olayları ve 8 olay sınırı
**Files:** Modify `scripts/lib/tracking.mjs`; Test `tests/tracking-unit.test.mjs` (sentetik girdi).
**Interfaces:** `buildTrackingPlan({ …, modes = [] })`; olay öğesi `mode?`; `TEMPLATE_EVENTS` 15 olay; yeni olayların `SYNONYMS` girdileri; `first_value_reached` regex'i `apicall|listing|transaction` dışlar; tür adaylarında `isCode` `.dart|.swift|.kt` kabul eder.
- [ ] **Testler (kırmızı):** `api türünde first_api_call` (aday guard/middleware; `first_value_reached` `applies:false`, `why` api türü); `marketplace olayları` (`seller_signed_up` `/sell`, `first_listing_created` listings POST, `first_value_reached` yerine; plan tablosu yoksa `first_transaction` `subscription_started` yerine); `mobile olayları` (`deep_link_opened` `expo-linking` dosyası; Flutter `.dart` adayı); `tür yoksa plan değişmez` (`tests/tracking.test.mjs:10`'daki 8 ad aynen); `eş anlam regex çakışmaz` (`first_api_call` adlı var olan olay `first_value_reached` ile eşleşmez); `8 sınırı her bileşimde` (16 tür alt kümesi × gelir var/yok × davet var/yok → uygulanabilir ≤ 8; `signed_up`, ilk değer, gelir olayı daima uygulanır; `exists: true` olan olay kırpılmaz).
- [ ] Uygula (spec §3); `npm test` yeşil; commit `tracking: per-mode funnel events, strict max 8`.

### Task 9: Tarayıcıya bağlama, sinyaller, devirler, özet, saha
**Files:** Modify `scripts/scan-workspace.mjs`, `connectors/trusted-skills.json` (15. devir `aso`), `tests/skills.test.mjs:83` (14 → 15, ruling); Test `tests/modes-scan.test.mjs`.
**Interfaces:** `workspace.product_modes: { modes, unchecked }`, `workspace.mode_checks`; özet `## Ürün türleri`; `quickSignals` → `modeSignals(w, add)`; `panel-coverage-gap` `part` `mode` ile başlayan kayıtları saymaz.
- [ ] **Testler (kırmızı):** her sinyal için bir "çıkar" bir "çıkmaz" testi (geçici kopyalar): `api-no-quickstart` (README'siz api-only / api-only), `api-key-path-missing` (`src/keys.js`'siz kopya / api-only), `mobile-no-deep-link` (scheme'siz mobile-expo / mobile-expo), `mobile-no-store-link` (mobile-expo + vitrin sayfası, bağlantısız / bağlantılı), `marketplace-one-sided-onboarding` (`app/sell`'siz / tam), `i18n-no-hreflang` (i18n-mini / hreflang'lı kopya); `orta güven önem 1` (api `orta` kopya → önem 1 ve metin "doğrula"); `api-only tür ve panel` (`product_modes.modes[0].mode === 'api'`, kapsam `all`, panel sinyali yok); `mod kaydı panel açığı sayılmaz` (yalnız `mode:*` kaydı varken `panel-coverage-gap` yok); `sıra: ölçüm planı türü görür` (api-only `tracking_plan` `first_api_call` içerir); özet `## Ürün türleri` (tür, güven, kontrol edilmedi satırı); her yeni sinyal bir devirde, devir sayısı 15.
- [ ] Uygula; `--landing` için i18n birleşimi; `_mode_hints` yazmadan silinir.
- [ ] Saha: `node scripts/scan-workspace.mjs --root ~/projects/ozel-proje --out /tmp/claude-1000/s/659618842736/scratchpad/cn-modes --quiet` (salt okunur); tür/kontrol özeti ledger'a kimliksiz yazılır; beklenmeyen tür ya da önem-2 sinyal systematic-debugging ile incelenir.
- [ ] `npm test` yeşil; commit `scanner: product modes in workspace, signals, handoffs and summary`.

### Task 10: Skill akışı, belgeler, sürüm 0.4.1
**Files:** Create `skills/00-compass-orchestrator/references/product-modes.md`; Modify `skills/00-compass-orchestrator/SKILL.md`, `references/output-contract.md` (`business_model.product_modes`), `references/business-archetypes.md` (bağlantı), `skills/02-persona-and-onboarding/SKILL.md`, `skills/06-measurement-plan/SKILL.md`, `skills/07-panel-growth-surfaces/SKILL.md`, `README.md`, `README.tr.md`, `docs/01-kapsam-matrisi.md` (39 ✅; sıra tablosunda v0.4.x tamam), sürüm dosyaları; Test `tests/skills.test.mjs`.
- [ ] **Testler (kırmızı):** `tür tablosu` (`product-modes.md` dört türü ve her biri için `ilk değer`, `KAPI 1`, `02`, `06`, `07` içerir); `orkestratör türleri okur` (`/product_modes/` SKILL.md ve output-contract'ta; kısmi tespitte sahibine sorma kuralı); `archetypes bağlantısı`; `02/06/07 tür adımı` (her birinde `product-modes.md`; 07'de `API ilk değer yolu` ve pazaryerinde taraf başına tablo); `README 0.4.1 bölümü` (`product_modes` iki README'de); `sürüm her yerde aynı` → `0.4.1`.
- [ ] Uygula (spec §5); `npm test` yeşil; `git grep` gizlilik denetimi; commit `skills: product modes flow, version 0.4.1`.
