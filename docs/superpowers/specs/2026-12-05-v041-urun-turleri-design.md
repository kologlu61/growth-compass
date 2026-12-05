# v0.4.1 "Ürün türleri" — tasarım (onaylandı 2026-12-05)

Kapsam matrisi madde 39'un kalanı: API-only / marketplace / mobil / i18n için tür başına akış farkı. Ayrıca v0.4 son incelemesinden ertelenen küçük bulgular bu dalgada kapanır.

## Niyet

v0.4.0 her projeye aynı huniyi uygular: vitrin → kayıt → ilk değer → ödeme. Gerçek ürünler farklı yürür:

- **API ürününde** ilk değer bir ekranda değil, ilk başarılı API çağrısında görülür. Vitrinin işi quickstart'tır.
- **Mobil uygulamada** kayıt mağazadan indirmeyle başlar. Web'den uygulamaya geçiş deep link ve mağaza bağlantısıyla taşınır.
- **Pazaryerinde** iki taraf vardır. Her biri ayrı kayıt ve ayrı ilk değerle gelir; tek taraflı onboarding pazarı boş bırakır.
- **Çok dilli üründe** vitrin her dilde aynı vaadi vermeli, arama motorları da dilleri ayırt edebilmeli (hreflang).

İş modeli tablosu (`business-archetypes.md`) bu farkları biliyor, ama yalnız ajanın okuduğu bir metin olarak. Tarayıcı türü tanımıyor; ölçüm planı ve panel adımları türden habersiz. Bu dalga türü **koddan, kanıtıyla** tespit eder ve akışı türe göre ayırır.

## Hedefler

1. **`product_modes`:** koddan dört tür adayı: `api`, `mobile`, `marketplace`, `i18n`. Her biri kanıt (`dosya:satır`) ve güvenle (`yüksek` / `orta`). Türler birbirini dışlamaz.
2. **`mode_checks`:** her tür için olmazsa olmaz kontroller. Her kontrolün sonucu `var`, `yok` ya da `kontrol edilmedi` olur ve kanıt taşır.
3. **Türe göre ölçüm olayları:** `tracking_plan` tür olaylarını ekler. En fazla 8 olay kuralı sürer; taşan olaylar öncelik sırasına göre düşer ve düşen olaylar yazılır.
4. **Sinyaller:** türe özel 6 sinyal (önem 1–2). Bilinmeyen bulgu değildir; `kontrol edilmedi` olan kontrol sinyal üretmez, yalnız kapsama yazılır.
5. **Skill akışı:** orkestratörde tür tablosu; 02 (onboarding), 06 (ölçüm) ve 07 (panel) tür başına kendi adımını uygular.
6. **v0.4 açıkları:** son incelemeden ertelenen küçük bulgular ve lang dosyası ayrıştırma hatasının kapsama yazılması.

## Hedef dışı

- Mağaza (App Store / Google Play) verisi çekmek ya da ASO denetimi. Yalnız koddaki ve vitrindeki bağlantılar okunur; ASO işi `marketing-skills:aso` devrine gider.
- API dokümanı yazmak, SDK üretmek.
- Pazaryeri likiditesi ya da fiyat önerisi.
- Çeviri yapmak. Yalnız eksik ve eşlik kontrolü yapılır.

## Anti-hedefler

- **Her Laravel projesine "API ürünü" demek.** Sanctum'un `personal_access_tokens` tablosu tek başına kanıt değildir.
- **Her rol tablosunu pazaryeri saymak.** `admin` / `user` iki taraf değildir.
- **Tek dil dosyası olan projeye "i18n" demek.**
- **Türü bilinmeyen kontrolü "yok" göstermek.** Sessiz sıfır yasağı v0.4'teki gibi sürer.

## Yaklaşımlar

| | Yaklaşım | Artısı | Eksisi |
|---|---|---|---|
| **A (seçildi)** | Tarayıcı tür adaylarını kanıtla çıkarır; skill'ler tür tablosuna göre adım değiştirir | Deterministik, test edilebilir; melez ürün (API + panel) doğal | Tespit sezgisel; yanlış pozitif riski. Eşik ve en az iki kanıt kuralıyla sınırlanır |
| B | Türü yalnız ajan belirler (KAPI 1'de sorar) | Kod basit | Test edilemez; ajan her koşuda başka karar verebilir; ölçüm planı türden habersiz kalır |
| C | Tek `mode` alanı (`saas` / `api` / `mobile`…) | Basit | Melez ürünleri taşıyamaz; birincil tür kararını tarayıcıya yükler |

**Seçim gerekçesi:** Kullanıcı "ekosistemden bağımsız, açık kapsam" istiyor. A, v0.4'ün adaptör + kapsam desenini sürdürür. Birincil tür (gelir motoru) yine KAPI 1'de ajanın sorusu olarak kalır.

## Tasarım

### 1. `scripts/lib/modes.mjs` — `detectModes`

Girdi: `files`, `rd`, `routes`, `stack`, `schema` (tablolar), `roles`, `i18n`, `panelCoverage`. Çıktı: `[{ mode, confidence, evidence: [] }]`.

| Tür | Kanıt türleri (en az 2 ayrı tür gerekir; `mobile` için 1 yeter) |
|---|---|
| `api` | openapi/swagger dosyası; SDK ya da istemci paketi (`sdk/`, `packages/*-sdk`, `clients/`); package.json `bin` (CLI); API anahtarı tablosu ya da modeli (`api_keys`, `ApiKey`, `api_tokens`; **`personal_access_tokens` tek başına sayılmaz**); API rotaları tüm rotaların %60'ından fazla; panel kapsamı `panel yok (API-only)` |
| `mobile` | yığında Expo / React Native / Flutter / yerel mobil klasörler (`ios/`, `android/`) |
| `marketplace` | rol değerlerinde iki taraf çifti (`buyer`/`seller`, `vendor`/`customer`, `host`/`guest`, `provider`/`client`, `driver`/`rider`, `freelancer`/`client`); listing tablosu ya da modeli (`listings`, `offers`, `gigs`, satıcı yabancı anahtarlı `products`: `vendor_id`, `seller_id`); ödeme dağıtımı (`payouts`, `commission`, Stripe Connect `transfers`, `application_fee`) |
| `i18n` | ≥2 dil (`i18n.languages`, bölge kodları normalleşmiş: `tr_TR` → `tr`); rotada dil parçası (`[locale]`, `[lang]`, `{locale}`, `:locale`, Django `i18n_patterns`, Rails `scope "(:locale)"`) |

Güven: `api` ve `marketplace` için 3+ kanıt türü `yüksek`, 2 kanıt türü `orta`. `mobile` her zaman `yüksek`. `i18n` için iki kanıt türü birden varsa `yüksek`, yalnız biri varsa `orta`.

### 2. `modeChecks` — tür başına kontroller

| Tür | Kontrol | `var` kanıtı | Ne zaman `kontrol edilmedi` |
|---|---|---|---|
| api | `quickstart` | README'de ya da `docs/` altında "Quickstart / Getting started / Hızlı başlangıç" başlığı ve altında `curl`, `http`, `fetch(` ya da SDK import içeren kod bloğu; docs sitesi dosyası (`docs/**/quickstart*`) | asla (repo içinde aranır) |
| api | `key_path` | API anahtarı oluşturan yazma rotası (`api-keys`, `tokens`, `personal-access-tokens`) ya da anahtar sayfası | rota adaptörü olmayan yığın |
| api | `usage_metering` | `usage`, `requests_count`, `metered` tablo, sütun ya da servis | asla |
| mobile | `deep_links` | `apple-app-site-association`, `assetlinks.json`, app.json `scheme` ya da `intentFilters`, AndroidManifest `<intent-filter>` (http/https), `associated-domains` | asla |
| mobile | `store_links` | vitrin dosyalarında ya da `--url` canlı sayfalarında `apps.apple.com` / `play.google.com` | vitrin yoksa |
| mobile | `attribution` | AppsFlyer, Adjust, Branch, Singular, Firebase Dynamic Links bağımlılığı | asla |
| marketplace | `two_sided_onboarding` | iki tarafın da kayıt ya da onboarding rotası veya sayfası (ör. `/sell`, `/vendor/register`, `/become-a-host` ile alıcı kaydı) | rota adaptörü olmayan yığın |
| marketplace | `first_listing` | listing oluşturan yazma rotası | rota adaptörü olmayan yığın |
| i18n | `hreflang` | düzen ya da head dosyasında `hreflang`, Next `alternates.languages`, `<link rel="alternate"` | vitrin yoksa |
| i18n | `storefront_parity` | mevcut `i18n.parity` boş (vitrin ad alanlarında) | lang dosyası okunmadıysa |

Çıktı: `mode_checks: { <mode>: [{ check, status, evidence }] }`. `kontrol edilmedi` olan her kontrol `coverage.skipped`'e `{ part: 'mode:<mode>', reason }` olarak da yazılır.

### 3. Türe göre ölçüm olayları

`tracking.mjs` olaylarına `mode` alanı taşıyan yeni olaylar eklenir:

| Tür | Olay | Huni | Aday yer |
|---|---|---|---|
| api | `api_key_created` | activation | `key_path` rotası |
| api | `first_api_call` | activation | API kimlik doğrulama middleware'i ya da guard'ı, ilk istek kaydı |
| mobile | `app_installed` | acquisition | attribution SDK init dosyası |
| mobile | `deep_link_opened` | acquisition | linking yapılandırması (`Linking`, `expo-linking`, `uni_links`, `app_links`) |
| marketplace | `seller_signed_up` | activation | satıcı kayıt rotası |
| marketplace | `first_listing_created` | activation | listing yazma rotası |
| marketplace | `first_transaction` | revenue | sipariş, ödeme ya da transfer işleyicisi |

**Seçim:** tür olayları temel olayların yanına eklenir. API türünde `first_api_call`, `first_value_reached`'in yerine geçer. Uygulanabilir olay sayısı 8'i aşarsa şu öncelik sırasıyla kırpılır: `invite_sent`, `payment_failed`, `subscription_canceled`, `landing_viewed`. Kırpılan olay `applies: false` ve `why: 'en fazla 8 olay: öncelik'` ile listede kalır. `TEMPLATE_EVENTS` tüm olayları içerir.

### 4. Sinyaller

| Sinyal | Önem | Koşul |
|---|---|---|
| `api-no-quickstart` | 2 | `api` türü (`orta`+) ve `quickstart: yok` |
| `api-key-path-missing` | 2 | `api` türü ve `key_path: yok` |
| `mobile-no-deep-link` | 1 | `mobile` türü ve `deep_links: yok` |
| `mobile-no-store-link` | 2 | `mobile` türü, vitrin var ve `store_links: yok` |
| `marketplace-one-sided-onboarding` | 2 | `marketplace` türü ve `two_sided_onboarding: yok` |
| `i18n-no-hreflang` | 1 | `i18n` türü, vitrin var ve `hreflang: yok` |

Devirler: `api-*` → `cro` (onboarding); `mobile-*` → `aso` devri (yeni `need` yok; ASO devri yoksa `cro`); `marketplace-*` → `cro`; `i18n-no-hreflang` → mevcut SEO devri. `need` sayısı artmaz.

### 5. Skill akışı

- **`references/product-modes.md` (yeni):** tür tablosu. Her tür için ilk değerin tanımı, KAPI 1 sorusu, 02/06/07'de değişen adım ve doğrulama yolu.
- **Orkestratör:** Adım 1 teşhisinde `product_modes` okunur ve `state.json` → `business_model.product_modes` alanına yazılır.
- **02:** "ilk 5 dakika" türe göre tanımlanır: API'de ilk çağrıya kadar, mobilde indirme → ilk açılış → ilk değer, pazaryerinde her taraf için ayrı.
- **06:** tür olaylarını kullanır.
- **07:** API-only projede panel yerine "API ilk değer yolu" bölümü yazar (anahtar → quickstart → ilk çağrı); pazaryerinde yüzey tablosu taraf başına ayrılır.

### 6. v0.4 açıkları (son incelemeden ertelenenler)

1. **Patolojik regex:** `IMPORTS` / `WORD_TEXT` niceleyicileri sınırlanır (`{0,2000}`); `IMPORTS` satır başına çapalanır.
2. **Dil kodları:** bölge kodu normalleşir (`tr_TR` → `tr`); `textLang` Türkçeyi yalnız Türkçeye özgü harflerle (`ğ ı ş İ`) ya da Türkçe sözcük listesiyle tanır, Almancanın `ü` / `ö` harfleri Türkçe sayılmaz.
3. **`FREE_NAME`:** ad parçası sınırlı (`freelancer` ücretsiz sayılmaz).
4. **`auth`:** Laravel/Django/Rails'te yalnız pozitif kanıt (`guest` middleware, `login_required` yokluğu değil) `false` verir; kanıt yoksa `null`.
5. **Rails blok yığını:** yalnız `do` ile açılan bloklar `end` ile kapanır; `if … end` kapsamı bitirmez.
6. **JSX adaptörü:** `app/assets/` altındaki dosyalar ve Rails yığınında `app/**/*.js` adaptöre girmez.
7. **`UNSUPPORTED_TEMPLATE`:** `.astro`, `.eex`, `.mustache`, `.phtml`, `.templ`, `.latte`, `.tpl` eklenir; Angular yığınında `*.html` (bileşen klasöründe) desteklenmeyen sayılır.
8. **Boşa iş:** `--landing` reposunda `buildPanelSurfaces` çalışmaz.
9. **Lang ayrıştırma hatası:** `return` içerip 0 anahtar veren lang dosyası `coverage.skipped`'e (`terms`) yazılır.
10. **Uçtan uca testler:** plan tablosunda limit olmayan sütun; kayıt dosyasında ikinci yönlendirme; API çatısı altında desteklenmeyen şablon; tipli statik dizi.

## Kısıtlar

- Sıfır bağımlılık (Node ≥20). Her yeni tespit fixture ve testle gelir.
- Fixture'lar genel ve uydurmadır; özel repo kimliği girmez (commit öncesi `git grep`).
- Kişisel veri yok; tarayıcı ağ çağrısı yapmaz (yalnız `--url`).
- Sürüm `0.4.1`. npm yayını yok (kullanıcı kararı: dalgalar ve saha denemeleri bitince).

## Kurucuya bırakılanlar

Kanıt desenlerinin tam regex'leri, fixture içerikleri, özet bölümünün biçimi, tür olaylarının dosya deseni sezgileri.
