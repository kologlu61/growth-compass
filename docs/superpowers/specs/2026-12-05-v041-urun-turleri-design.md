# v0.4.1 "Ürün türleri" — tasarım (onaylandı 2026-12-05; Fable incelemesi işlendi)

Kapsam matrisi madde 39'un kalanı: API-only / marketplace / mobil / i18n için tür başına akış farkı. Ayrıca v0.4 son incelemesinden ertelenen küçük bulgular bu dalgada kapanır.

## Niyet

v0.4.0 her projeye aynı huniyi uygular: vitrin → kayıt → ilk değer → ödeme. Gerçek ürünler farklı yürür:

- **API ürününde** ilk değer bir ekranda değil, ilk başarılı API çağrısında görülür. Vitrinin işi quickstart'tır.
- **Mobil uygulamada** kayıt mağazadan indirmeyle başlar. Web'den uygulamaya geçiş deep link ve mağaza bağlantısıyla taşınır.
- **Pazaryerinde** iki taraf vardır. Her biri ayrı kayıt ve ayrı ilk değerle gelir; tek taraflı onboarding pazarı boş bırakır.
- **Çok dilli üründe** vitrin her dilde aynı vaadi vermeli, arama motorları da dilleri ayırt edebilmeli (hreflang).

İş modeli tablosu (`business-archetypes.md`) bu farkları biliyor, ama yalnız ajanın okuduğu bir metin olarak. Tarayıcı türü tanımıyor; ölçüm planı ve panel adımları türden habersiz. Bu dalga türü **koddan, kanıtıyla** tespit eder ve akışı türe göre ayırır.

## Hedefler

1. **`product_modes`:** koddan dört tür adayı (`api`, `mobile`, `marketplace`, `i18n`), her biri kanıt ve güven (`yüksek` / `orta`) taşır. Türler birbirini dışlamaz. Kanıt okunamayan yerde tür tespiti kapsama yazılır.
2. **`mode_checks`:** her tür için olmazsa olmaz kontroller. Her kontrolün sonucu `var`, `yok` ya da `kontrol edilmedi` olur ve kanıt taşır.
3. **Türe göre ölçüm olayları:** tam bir öncelik sırasıyla en fazla 8 uygulanabilir olay.
4. **Sinyaller:** 6 türe özel sinyal. Önem 2 yalnız `yüksek` güvenli türde verilir; `orta`da önem 1 ve metin "doğrula" ile biter.
5. **Skill akışı:** orkestratörde tür tablosu. 02, 06 ve 07 tür başına kendi adımını izler.
6. **v0.4 açıkları:** son incelemeden ertelenen bulgular, ek olarak sahada doğrulanmış bir önem-3 yanlış pozitif (`plan-limit-unreferenced`).

## Hedef dışı

- Mağaza verisi çekmek ya da ASO denetimi. Koddaki ve vitrindeki bağlantılar okunur; ASO işi yeni `aso` devrine (`marketing-skills:aso`) gider.
- API dokümanı yazmak, SDK üretmek, pazaryeri likiditesi, çeviri yapmak.

## Anti-hedefler

- **Sıradan bir SPA ya da mobil arka ucuna "API ürünü" demek.** API rotaları, openapi dosyası ve Sanctum birlikte bile yetmez.
- **Affiliate programı olan bir SaaS'a ya da ERP'ye "pazaryeri" demek.**
- **Tek dil dosyası olan projeye "i18n" demek;** `tr` ile `tr_TR`'yi iki dil saymak.
- **Repo dışında yaşayan bir şeyi (doküman sitesi, mağaza bağlantısı, çatının ürettiği hreflang) "yok" göstermek.**
- **Fixture, örnek ya da test klasöründeki dosyayı tür kanıtı saymak.**

## Yaklaşımlar

| | Yaklaşım | Artısı | Eksisi |
|---|---|---|---|
| **A (seçildi)** | Tarayıcı tür adaylarını kanıtla çıkarır; skill'ler tür tablosuna göre adım değiştirir | Deterministik, test edilebilir; melez ürün doğal | Tespit sezgisel; güçlü/zayıf kanıt sınıfları ve zorunlu kanıtla sınırlanır |
| B | Türü yalnız ajan belirler (KAPI 1'de sorar) | Kod basit | Test edilemez; ölçüm planı türden habersiz kalır |
| C | Tek `mode` alanı | Basit | Melez ürünleri taşıyamaz |

Birincil tür (gelir motoru) yine KAPI 1'de ajanın sorusu olarak kalır.

## Tasarım

### 0. Ortak kurallar

- **Kanıt dışı klasörler:** `(^|/)(tests?|__tests__|spec|fixtures?|examples?|samples?|e2e|node_modules|vendor|dist|build)/` altındaki hiçbir dosya tür kanıtı ya da kontrol kanıtı değildir.
- **Ad normalleştirme:** tablo ve model adları karşılaştırmadan önce `camelCase → snake_case`, küçük harf ve tekile/çoğula duyarsız (`ApiKey`, `api_keys` → `api_key`).
- **Sütunlar:** `detectSchema` yalnız tablo adı verir; sütunlar `columnsOf(table, rd)` ile tablonun oluşturulduğu dosyadaki kendi bloğundan okunur (Laravel migration `Schema::create('x', …)` bloğu, Prisma `model X { … }`, Django `class X(models.Model)` gövdesi, SQL `CREATE TABLE x (…)`).

### 1. `scripts/lib/modes.mjs` — `detectModes`

Çıktı: `{ modes: [{ mode, confidence, evidence: [] }], unchecked: [{ mode, reason }] }`. Tür başına kanıt türü başına en fazla 2 kanıt; sıra `api, mobile, marketplace, i18n`.

**api** — kanıtlar iki sınıftır.
- **Güçlü:**
  - müşteriye anahtar veren tablo ya da model (`api_key`, `api_token`, `access_key`). `personal_access_tokens` sayılmaz; `provider | service | vendor | encrypted_key` sütunu taşıyan tablo da sayılmaz (üçüncü taraf anahtar deposu).
  - yayımlanan SDK: `sdk/`, `sdks/`, `packages/*-sdk/` ya da `clients/<dil>/`, içinde paket manifesti (`package.json`, `pyproject.toml`, `setup.py`, `go.mod`, `*.gemspec`, `composer.json`). Yalın `clients/` sayılmaz.
  - repo içi API dokümanı: `docs/**/quickstart*`, `docs/api/**`.
- **Zayıf:**
  - openapi ya da swagger dosyası.
  - UI'sız API yüzeyi: panel kapsamı `panel yok (API-only)` YA DA `kind === 'api'` rotaları tüm rotaların %60'ından fazla. İkisi tek bir kanıt türüdür.
  - CLI: package.json `bin`, `[project.scripts]`, `cmd/`.
- **Tür verilmesi:** en az 2 ayrı kanıt türü ve en az biri güçlü.
- **Güven:** ≥3 tür ve ≥2 güçlü → `yüksek`; aksi → `orta`.

**mobile** — tek kanıt yeter, güven her zaman `yüksek`. Kanıt herhangi bir derinlikte olabilir (kanıt dışı klasörler hariç):
- Expo ya da React Native yığını;
- `pubspec.yaml` ve içinde `flutter:` SDK bağımlılığı (Dart sunucu paketi sayılmaz);
- `AndroidManifest.xml` ya da `*.xcodeproj/project.pbxproj`.

**marketplace** — **taraf çifti zorunludur.** Taraf çifti şunlardan biridir:
- rol değerlerinde `buyer/seller`, `vendor/customer`, `merchant/shopper`, `driver/rider`, `freelancer/client`, `host/guest`, `provider/client`;
- tablo ya da model çifti: `buyers + sellers`, `hosts + guests`, `vendors + customers`;
- satıcı bayrağı sütunu (`is_seller`, `is_vendor`, `is_host`).

Rol değerleri şu kaynaklardan okunur: `detectRoles`; Prisma, TS ya da PHP enum'ları; Python `TextChoices` / `choices=`; Rails `enum role:`; Dart `enum`.

`host/guest`, `provider/client` ve `vendor/customer` çifti tek başına yetmez; destekleyici bir kanıt ister. Destekleyici kanıtlar:
- listing tablosu ya da modeli (`listings`, `gigs`, `ads`, `ilanlar`; `offers` yalnız satıcı yabancı anahtarıyla);
- satıcı yabancı anahtarlı ürün tablosu (`products.vendor_id`, `products.seller_id`; `columnsOf` ile). Uygulama notu: `vendors + customers` çiftinde `vendor_id` destek sayılmaz — ERP'de bu sütun çiftin kendi ilişkisidir ("erp pazaryeri değil" testi);
- ödeme dağıtımı (`payouts`, `application_fee`; `transfers` yalnız aynı dosyada `stripe` ya da `connect` geçiyorsa; `commission` yalnız satıcı yabancı anahtarlı tabloda).

Güven: taraf çifti + ≥2 destekleyici → `yüksek`; aksi → `orta`.

**i18n** — kanıtlar:
1. **≥2 dil.** Dosyalar tam yerel koduna göre kovalanır (`tr_TR` → `tr-TR`). `i18n.locales` ham listedir. `i18n.languages`'te yalın kod ve bölge ikizi birleşir: `tr` + `tr-TR` bir dil, `en-US` + `en-GB` iki dil. Dil sayımı ayrıştırma istemez; okunmayan biçimler dosya adından sayılır:
   - `config/locales/<xx>.yml`
   - `locale/<xx>/LC_MESSAGES/*.po`
   - `l10n/app_<xx>.arb`
   - `messages_<xx>.properties`
   - `values-<xx>/strings.xml`
   - `<xx>.lproj/`
2. **Rotada dil parçası:** `[locale]`, `[lang]`, `{locale}`, `:locale`, Django `i18n_patterns`, Rails `scope "(:locale)"`.

Güven: iki kanıt türü → `yüksek`; biri → `orta`.

**unchecked (kapsam):**
- Şema adaptörü yok (`schema.length === 0` ve yığında Rails, Phoenix, Spring, NestJS, Flask, FastAPI, Go ya da ASP.NET) → `api` ve `marketplace` için `tür tespiti kısmi: şema okunamadı (<yığın>)`.
- Dil dosyaları ayrıştırılamayan biçimdeyse ve dil sayısı yalnız dosya adından geliyorsa → `i18n` için `parity okunamadı (<biçim>)`.

### 2. `modeChecks` — tür başına kontroller

Çıktı: `{ [mode]: [{ check, status, evidence, reason? }] }`. `kontrol edilmedi` olan her kontrol `coverage.skipped`'e `{ part: 'mode:<mode>', reason }` olarak yazılır.

**api**

- **`quickstart`**
  - `var`: README'de ya da `docs/` altında "Quickstart", "Getting started", "Hızlı başlangıç" ya da "API" başlığı ve altında bir kod bloğu. Blok `curl `, `fetch(`, `requests.(get|post)`, `Authorization:`, `Bearer `, `x-api-key` ya da SDK import'u içermeli. `localhost` URL'i sayılmaz.
  - `kontrol edilmedi`: repoda `docs/` yok, README'de API başlığı yok ve `--url` verilmedi ("doküman ayrı repoda olabilir").
- **`key_path`**
  - `var`: anahtar oluşturan bir yazma rotası (`api-keys`, `api_keys`, `tokens`, `access-keys`) ya da dosya adı (`ApiKey*Controller`, `api-keys/route.ts`, `apiKeys.*`). Next handler'ında yazma anlamı dosyadan okunur: `export (async )?function (POST|PUT|PATCH)`.
  - `yok`: yalnız yığındaki tüm web çatıları `ROUTE_ADAPTED` içindeyse, `routes.length > 0` ise ve Express'te çözülmemiş `.use('/…', router)` montajı yoksa.
  - `kontrol edilmedi`: diğer her durum.
- **`usage_metering`**
  - `var`: tam sözcük olarak `usage`, `usages`, `api_usage`, `request_logs`, `requests_count` ya da `metered` tablo, sütun ya da dosya adı. `disk_usage` gibi bileşikler sayılmaz.
  - Bu kontrole bağlı sinyal yok.

**mobile**

- **`deep_links`**
  - `var`: `apple-app-site-association`, `assetlinks.json`, app.json `scheme` ya da `intentFilters`, AndroidManifest `<intent-filter>` (http/https ya da özel şema), `associated-domains`, Flutter `uni_links` / `app_links`.
- **`store_links`**
  - `var`: test dışı metin dosyalarında (config ve i18n dahil) mağaza URL'i (`apps.apple.com`, `itunes.apple.com`, `play.google.com/store`), `apple-itunes-app` meta ya da rozet dosya adı (`app-store-badge`, `google-play-badge`); ya da `liveSite` sayfalarında aynı bağlantılar.
  - `kontrol edilmedi`: vitrin yok (bkz. 2.1) ya da `.env.example`'da `APP_STORE_URL` / `PLAY_STORE_URL` adı var.
- **`attribution`**
  - `var`: AppsFlyer, Adjust, Branch, Singular ya da Firebase Dynamic Links bağımlılığı.
  - Bu kontrole bağlı sinyal yok.

**marketplace**

- **`two_sided_onboarding`**
  - `var`: satıcı tarafı rota ya da sayfası (`sell`, `seller`, `vendor`, `host`, `become-a-*`, `partners?/apply`, `satici`, `magaza-ac`, `ilan-ver`) YA DA kayıt işleyicisinin veya sayfasının satıcı rol değerini anması.
  - `kontrol edilmedi`: kayıt rotası bulunamadı ya da rota adaptörü yok.
- **`first_listing`**
  - `var`: listing yazma rotası.
  - `key_path` ile aynı `yok` / `kontrol edilmedi` kuralı geçerli.

**i18n**

- **`hreflang`**
  - `var`: test dışı kod dosyalarında `/hreflang|hrefLang|alternates\s*:\s*\{[^}]*languages|xhtml:link/`. Yalın `rel="alternate"` sayılmaz. `liveSite` sayfalarında `hreflang` değeri de sayılır.
  - `kontrol edilmedi`: vitrin yok ya da `next-intl` middleware'i veya `@nuxtjs/i18n` var ("çatı otomatik üretir; canlıda doğrula").
- **`storefront_parity`**
  - Kaynak: `i18n.parity_issues`, vitrin ad alanlarında.
  - `kontrol edilmedi`: vitrin ad alanı yok ya da `i18n.unparsed` / okunmayan biçim var.

**2.1 Vitrin var:** `surfaces.marketing` dolu, ya da `--landing` verildi, ya da hatasız `liveSite` var.

**2.2 Canlı ve landing:** `modeChecks` `scan()` içinde bir kez çalışır. Ana akışta `finalizeModeChecks(primary, { landing, liveSite })` yalnız `store_links` ve `hreflang`'i yeniden değerlendirir. Girdileri:
- `scan()`'in döndürdüğü `_mode_hints: { store_links: string[], hreflang: string[] }`; hem primary hem landing için, yazmadan önce silinir.
- `liveSite.pages[].store_links` ve `.hreflang`: `live-site.mjs`'teki `extractPage`, ham HTML'den mağaza href'lerini, `apple-itunes-app` meta etiketini ve `hreflang` değerlerini çıkarır.

Landing taramasında `detectModes` yalnız `i18n` için çalışır ve sonucu primary ile birleşir.

### 3. Türe göre ölçüm olayları

Tür olayları yalnız tür tespit edilmişse listeye girer:

| Tür | Olay | Huni | Katman | Aday yer |
|---|---|---|---|---|
| api | `api_key_created` | activation | panel | `key_path` rotası ya da dosyası |
| api | `first_api_call` | activation | backend | API kimlik doğrulama middleware'i ya da guard'ı |
| mobile | `app_installed` | acquisition | storefront | attribution SDK başlatma dosyası |
| mobile | `deep_link_opened` | acquisition | panel | linking yapılandırması (`Linking`, `expo-linking`, `uni_links`, `app_links`) |
| marketplace | `seller_signed_up` | activation | panel | satıcı kayıt rotası |
| marketplace | `first_listing_created` | activation | panel | listing yazma rotası |
| marketplace | `first_transaction` | revenue | backend | sipariş, ödeme ya da transfer işleyicisi |

**Yer değiştirme kuralları:**
- **api:** `first_api_call`, `first_value_reached`'in yerine geçer. Bu durumda `first_value_reached` `applies: false` olur, `why: 'api türü: first_api_call'`.
- **marketplace:** `first_listing_created`, `first_value_reached`'in yerine geçer. Plan tablosu yoksa `first_transaction` da `subscription_started`'ın yerine geçer.

**Kırpma** tam bir öncelik sırasıdır; ilk düşen başta:

`invite_sent, payment_failed, subscription_canceled, deep_link_opened, landing_viewed, api_key_created, seller_signed_up, checkout_started, app_installed`

- **Hiç düşmeyenler:** `signed_up`, ilk değer olayı (`first_value_reached` / `first_api_call` / `first_listing_created`) ve gelir olayı (`subscription_started` / `first_transaction`).
- `exists: true` olan olay da kırpılmaz.
- Kırpılan olay listede kalır: `applies: false`, `why: 'en fazla 8 olay: öncelik'`.

**Eş anlamlılar ve kod dosyaları:**
- Her yeni olay bir `SYNONYMS` girdisi alır.
- `first_value_reached` regex'i `apicall`, `listing` ve `transaction` ile başlayan adları dışlar.
- Tür adaylarında `isCode`, `.dart`, `.swift` ve `.kt` dosyalarını da kabul eder.

### 4. Sinyaller

Önem 2 yalnız tür güveni `yüksek` iken verilir. Güven `orta` ise aynı sinyal önem 1 olur ve metin "doğrula" ile biter.

| Sinyal | Önem (yüksek / orta) | Koşul | Devir (`need`) |
|---|---|---|---|
| `api-no-quickstart` | 2 / 1 | `quickstart: yok` | `cro` |
| `api-key-path-missing` | 2 / 1 | `key_path: yok` | `cro` |
| `mobile-no-deep-link` | 1 | `deep_links: yok` | `aso` (yeni, 15. devir) |
| `mobile-no-store-link` | 2 | `store_links: yok` (vitrin var) | `aso` |
| `marketplace-one-sided-onboarding` | 2 / 1 | `two_sided_onboarding: yok` | `cro` |
| `i18n-no-hreflang` | 1 | `hreflang: yok` | `i18n` |

Yeni devir `{ need: 'aso', when: 'Mobil mağaza ve uygulamaya geçiş', skills: ['marketing-skills:aso'] }` ile devir sayısı 15 olur.

`panel-coverage-gap`, `part` değeri `mode` ile başlayan kayıtları saymaz. Bu kayıtlar özetin `## Ürün türleri` bölümünde "kontrol edilmedi" satırı olarak çıkar.

### 5. Skill akışı

- **`references/product-modes.md` (yeni):** Dört türün her biri için:
  - ilk değerin tanımı;
  - KAPI 1 sorusu;
  - 02, 06 ve 07'de değişen adım;
  - doğrulama yolu.

  `business-archetypes.md` bu dosyaya bağlantı verir.
- **Orkestratör:** Adım 1 teşhisinde `product_modes` okunur ve `state.json` → `business_model.product_modes` alanına yazılır. Tür tespiti kısmi kalmışsa (`modes` kapsam kaydı) ajan türü sahibine sorar.
- **02:** "ilk 5 dakika" türe göre tanımlanır:
  - API: ilk çağrıya kadar;
  - mobil: indirme → ilk açılış → ilk değer;
  - pazaryeri: her taraf için ayrı.
- **06:** tür olaylarını kullanır.
- **07:**
  - API-only projede panel yerine "API ilk değer yolu" bölümü yazar: anahtar → quickstart → ilk çağrı.
  - Pazaryerinde yüzey tablosu taraf başına ayrılır.

### 6. v0.4 açıkları

1. **Patolojik regex:** `IMPORTS` ve `WORD_TEXT` niceleyicileri `{0,300}` ile sınırlanır. `IMPORTS` `(?:^|[;>])[ \t]*import` ile çapalanır.
2. **Dil kodu ve dil tahmini:**
   - `normLang` bölge kodunu atar.
   - `counts()` dili `normLang` ile normalleştirir ve dili `null` olan metni atlar.
   - `textLang` kuralları, sırayla:
     1. `[ğışİĞŞ]` → `tr`;
     2. Latin dışı ya da `[äßéèêàâîôûñåøãõ]` → `null`;
     3. ASCII'ye katlanmış Türkçe sözcük listesi (`ve, icin, ile, bir, bu, daha, hemen, ucretsiz, hazir, yok, olarak, ekle, olustur`) ya da ≥7 harfli sözcükte `leriniz|lariniz|lerimiz|larimiz` → `tr`;
     4. `[çöü]` varsa: `für|und|der|das|mit|nicht|pour|avec|não|för` geçiyorsa `null`, geçmiyorsa `tr`;
     5. aksi → `en`.
3. **`isFreeName(name)`:** ad camelCase'e ve harf dışı karakterlere göre sözcüklere bölünür (`İ → i`, küçük harf). Sözcüklerden biri `free`, `freemium`, `trial`, `deneme`, `ücretsiz` ya da `ucretsiz` ise plan ücretsizdir.
4. **`auth` üç değerli:**
   - Laravel: `guest` grubu ya da satır içi middleware → `false`; `auth`, `verified`, `auth:*`, `can:`, `password.confirm` → `true`; aksi → `null`.
   - Django: `@login_required` ya da Mixin → `true`; `AllowAny` ya da `@login_not_required` → `false`; aksi → `null`.
   - Rails: `skip_before_action :authenticate_*` → `false`; `before_action` ya da `authenticate do` → `true`; aksi → `null`.
5. **Rails blokları:** yığına yalnız `do` blokları ile satır başında `if`, `unless`, `case`, `begin`, `while`, `until`, `def`, `class`, `module` açılışları girer (son ek `x if y` girmez). Her `end` en üstteki öğeyi kapatır; yalnız `do` öğeleri auth ya da önek taşır.
6. **JSX adaptörü:** `app/assets/` ve Rails yığınında `app/**/*.js` adaptöre girmez.
7. **`isUnsupportedTemplate(f, stack)`:**
   - Eklenen uzantılar: `.astro`, `.eex`, `.mustache`, `.phtml`, `.templ`, `.latte`, `.tpl`.
   - `(^|/)(emails?|mail(ers?)?|notifications|charts?|helm|k8s|deploy|infra)/` altı sayılmaz.
   - Vitrin dosyaları sayılmaz.
   - Angular yığınında `src/app/**/*.html` dosyaları `angular` olarak etiketlenir.
8. **Landing:** `role === 'landing'` iken `buildPanelSurfaces` atlanır; `collectTexts` `panelFiles: []` ile çalışır.
9. **Lang hatası:** 0 anahtar veren ya da JSON ayrıştırma hatası veren dil dosyası `i18n.unparsed`'e girer. `return [];` biçimindeki dosyalar bunun dışındadır. Bu dosyalar `coverage.skipped`'e (`terms`) yazılır.
10. **`plan-limit-unreferenced`:** `detectPricing` sütun süzgeci `planLimitColumn` olur. Sahada doğrulandı: `account_id`, `discount_percent` ve `country` önem 3 veriyordu.
11. **Uçtan uca testler:**
    - plan tablosunda limit olmayan sütun;
    - kayıt dosyasında ikinci yönlendirme;
    - API çatısı altında desteklenmeyen şablon;
    - `STATIC_NAME` dışı adla tipli statik dizi.

## Kısıtlar

- **Bağımlılık ve test:** sıfır bağımlılık (Node ≥20); her yeni tespit fixture ve testle gelir.
- **Fixture'lar:** genel ve uydurma; özel repo kimliği girmez.
- **Saha taraması:** `--out` daima geçici bir klasör; özel repoya yazılmaz.
- **Gizlilik ve ağ:** kişisel veri yok; tarayıcı ağ çağrısı yapmaz (yalnız `--url`).
- **Sürüm:** `0.4.1`. npm yayını yok (kullanıcı kararı).

## Kurucuya bırakılanlar

Regex ayrıntıları, fixture içerikleri, özet biçimi.
