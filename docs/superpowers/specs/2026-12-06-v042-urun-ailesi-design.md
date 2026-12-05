# v0.4.2 "Ürün ailesi" — tasarım (onaylandı 2026-12-06; Fable plan incelemesi işlendi)

Kapsam matrisi madde 44. Sıra: v0.4.x'ten sonra, v0.5'ten önce (kullanıcı kararı, 2026-12-06).

## Niyet

Birçok ürün tek repo değildir. Bir içerik üretici aracı kullanıcıyı yayın platformuna taşır; bir mobil uygulama web panelinin eşidir; bir iç yönetim paneli müşteri ürününü besler; bir SDK ya da CLI platforma çağrı yapar. Büyüme bu repolar **arasındaki** geçişte kopar: köprü var ama ölçülmez, kullanıcı ikinci kez kayıt olur, ödeme duvarına yanlış ürünün içinde çarpar, iki ürün aynı şeye farklı ad verir, bir adımı kimse sahiplenmez.

Tarayıcı bugün ikinci repoyu yalnız `--landing` (vitrin) olarak okur. Bu dalga ikinci bir ürün reposunu **rolüyle** okur ve iki repo arasındaki boşlukları koddan, kanıtıyla çıkarır. Kurallar her ilişkili ürün çifti için geneldir.

## Hedefler

- `--related <dir>[:rol]` (tekrar edilebilir, en çok 3). Rol: `feeder`, `companion`, `admin`, `sdk`. Rol verilmezse kanıttan tahmin edilir.
- Her ilişkili repo tam taranır ve kendi `workspace` çıktısını alır; ana repo ile arasında `family` analizi yapılır.
- Yedi aile kontrolü: `bridge`, `contract`, `identity`, `handoff_tracking`, `paywall_path`, `terminology`, `panel_hops`. Sonuç `var | yok | kontrol edilmedi`.
- Altı yeni sinyal, mevcut devirlere bağlı (devir sayısı 15 kalır).
- Orkestratör ve skill akışında "ürün ailesi" adımı.

## Hedef dışı

- Canlı çağrı denemesi; yayın akışının çalışıp çalışmadığının doğrulanması (kurucuya sorulur).
- Huni sayıları, veritabanı okuma.
- İlişkili repolar arası çapraz analiz (her biri yalnız ana repoyla karşılaştırılır).
- Vaat ile yetenek arasında anlamsal yargı (tarayıcı kanıt işaretçisi verir; yargı ajanındır).

## Anti-hedefler

- Belirli bir ürün çiftine özel kural.
- Kanıt eksikliğini "yok" saymak. Bu dalganın ana riski **yanlış önem-2 sinyalidir**: iki sıradan, ilişkisiz ya da kendi arka ucu olan repo hiçbir aile sinyali almamalıdır.
- İlişkili reponun kendi sinyallerini ana sinyallere karıştırmak.
- Özel repoların adını, yolunu, metnini public repoya koymak; çıktıda mutlak yol.

## Yaklaşımlar

1. `--landing`'i genişletmek — reddedildi (landing yalnız vitrin metni okur).
2. **Tam tarama + `scripts/lib/family.mjs` (seçilen).** Her ilişkili repo `scan(dir, 'related')` ile taranır; aile modülü iki reponun **tek geçişte toplanmış olgularını** (`collectFacts`) karşılaştırır.
3. Monorepo gibi birleştirmek — reddedildi (ürün ayrımı kaybolur).

## Tasarım

### 0. Ortak kurallar

- Kanıt dışı klasörler v0.4.1 `isEvidencePath` ile aynı. Ayrıca derlenmiş/küçültülmüş dosyalar okunmaz: `.min.` içeren, `*.bundle.js`, `(^|/)public/(build|assets|js)/`, 5000 karakteri aşan satırı olan dosya.
- Kanıt öneki: ilişkili repolar `r1`, `r2`, `r3`; ana repo `p`. Kanıt `r1:src/api.ts:12` biçiminde.
- Kontrol edilemeyen her şey `family[i].coverage.skipped`'e `{ part: 'family:<kontrol>', reason }`.
- `yok` yalnız iki reponun ikisinde de kanıt yeri okunduysa VE köprü `var` ise verilir. `bridge` `var` değilse diğer tüm kontroller (`panel_hops` hariç) `kontrol edilmedi` olur: ilişkisi kanıtlanmamış iki repo için boşluk iddiası kurulmaz.
- Çıktıda mutlak yol yok: `related[i].root` ve özet etiketle (`r1 (<klasör adı>)`) yazılır.

### 1. CLI, tarama ve son işlem

- `parseRelatedArg(values)` → `[{ dir, role, role_source: 'kullanıcı' | null, error? }]`. Rol ayırıcı yalnız **son** `:` ve yalnız ardından geçerli rol adı geliyorsa (Windows `C:\x` bölünmez). Geçersiz rol → `error`, rol `null`. 4. ve sonrası reddedilir. Var olmayan klasör → `error`, atlanır. `--root` ile aynı ya da onun içinde olan klasör → `error`, atlanır.
- `scan(base, role, opts)`: global `LANDING` yerine `opts.hasLanding` parametresi; `role === 'related'` iken `false`.
- Ana tarama sonrası satır içi son işlemler (terim, tür kontrollerini sonuçlandırma, kapsam birleştirme, `_mode_hints`/`_evidence_tests` temizliği) `finalizeWorkspace(w, { landing, liveSite })` fonksiyonuna taşınır ve ilişkili taramalara da (landing/liveSite olmadan) uygulanır.
- `scan()` geçici olarak `_files` döndürür; `_storefront_texts`, `_panel_texts` ve `_files` `analyzeFamily` **sonrasına** kadar silinmez, yazmadan önce silinir.
- `quickSignals(primary, family)`; aile sinyalleri `family.mjs` içindeki `familySignals(family, add)` ile ana listeye eklenir. Aynı sinyal birden çok ilişkili repoda çıkarsa tek sinyal, birleşik kanıt.
- CLI özeti: en önemli 3 sinyalin altına tek satır aile durumu (`aile: r1 feeder — köprü var, 2 sinyal`).
- Özet: `## Ürün ailesi` bölümü.

### 2. Olgu toplama (`collectFacts(files, rd, { routes, stack, schema })`)

Repo başına **tek geçiş**; tüm kontroller bu olgulardan beslenir:
- `calls`: istemci çağrıları `{ method, raw, path, base, host, file, line }`.
  - JS/TS: `fetch(`, `axios.<m>(`, `<ident>.(get|post|put|patch|delete|request)(` (yalnız `<ident>` bir taban URL'ye bağlıysa: `axios.create({ baseURL })`, `new <X>({ baseUrl })`, `const <ident> = '<url>'`), `http.(get|post)(`, şablon `` `${BASE}/…` ``.
  - Dart: `dio.<m>(`, `http.<m>(Uri.parse('…'))`, `'$base/…'`, `'${base}/…'`. Python: `requests|httpx.<m>(`. PHP: `Http::<m>(`, Guzzle `->request(`/`->post(`. Go: `http.NewRequest(`, `http.Get(`. Kotlin/Java Retrofit: `@(GET|POST|PUT|PATCH|DELETE)("…")`. Ruby: `Faraday`, `HTTParty.<m>(`.
  - Bu dillerin dışında istemci kodu varsa kapsam: `family:bridge` "bu dil için istemci deseni yok (<dil>)".
- `bases`: taban URL bağları `{ name, value, host, path }` (env adı, sabit, istemci kurucu). Değeri olmayan env adı da kaydedilir.
- `analytics`: bağımlılık (package.json, pubspec.yaml, Gemfile, go.mod, composer.json, requirements, Podfile, build.gradle), sayfa snippet'i (gtag, Plausible, PostHog `init`, Vercel Analytics), çağrı sayısı (v0.3 `detectEvents` + Dart `logEvent`, Swift/Kotlin `logEvent`/`capture`/`track`), `disabled` kanıtı (bkz. §3), ortak anahtar ipucu (`identify(` ya da analitik çağrısı argümanında `user|account` kimliği).
- `errorCodes`: ödeme/limit hata kodu literalleri (bkz. §3 `paywall_path`).
- `opens`: dış bağlantı hedefleri (`href="http…"`, `openExternal(`, `window.open(`, `launchUrl(`, `Linking.openURL(`).
- `authDeps`: kimlik sağlayıcı bağımlılıkları (`@clerk/`, `auth0`, `firebase_auth|@firebase/auth|firebase-admin`, `@supabase/`, `amazon-cognito|aws-amplify`, `@workos`, `stytch`).
- `ownRoutes`: reponun kendi rotaları (v0.1 `detectRoutes`).

### 3. Aile kontrolleri

Her kontrol `{ check, status, evidence: string[], reason?, detail? }`.

**Host (`primaryHost`)**
Sıra: `--url` host'u → ana repo `.env.example`'da `APP_URL|SITE_URL|PUBLIC_URL|NEXT_PUBLIC_\w*URL` değeri → ilişkili repodaki bir taban bağının host'u, **yalnız** o bağla yapılan en az bir çağrı ana repo rotasıyla eşleşiyorsa. Yok sayılan host'lar: `localhost`, `127.0.0.1`, `0.0.0.0`, `*.test`, `*.local`, `example.(com|org|net)`, `*.example`. Bulunamazsa `null`.

**`bridge` — köprü**
- Aday çağrılar (ilişkili → ana):
  - mutlak URL'li çağrı: host ana host ise aday; değilse **üçüncü taraf**, hiçbir listeye girmez;
  - tabana bağlı çağrı: taban host'u ana host ise ya da taban host'suz/değersizse ve adı bilinen bir üçüncü taraf adı içermiyorsa (`stripe|github|openai|anthropic|google|aws|twilio|sendgrid|mailgun|slack|sentry|algolia|cloudinary|firebase|supabase`) aday;
  - tabansız göreli çağrı: yalnız çağıran repoda kendi sunucu rotası yoksa aday;
  - çağıranın **kendi rotasıyla** eşleşen çağrı aday değildir.
- `normPath`: `${x}`, `$x`, `#{x}`, `{x}`, `{x?}`, `:x`, `[x]`, `[...x]`, `[[...x]]`, `<int:x>`, `<x>` → `:p`; sorgu ve sondaki `/` atılır; küçük harf.
- Eşleme: aday yol ana rotayla aynıysa eşleşir; değilse **segment sınırında sonek** eşleşmesi, atılan önek tabanın yol kısmına ya da `/api`, `/api/v\d+`, `/v\d+`'ya eşitse (`detail.prefix`).
- `var`: ≥2 eşleşen yol, ya da 1 eşleşen yol ve ana host'a bağlı taban. `detail.matched`.
- `detail.unmatched`: yalnız eşleşen bir çağrıyla **aynı tabanı ya da host'u paylaşan** eşleşmeyen çağrılar (≤10).
- Ters yön (ana → ilişkili) aynı kuralla yalnız `detail.reverse_matched` olarak bilgi verir; `unmatched` üretmez.
- `var` değilse `kontrol edilmedi` ("eşleşen çağrı yok; bağlantı yapılandırmada ya da çalışma zamanında olabilir"). Asla `yok`.
- `detail.adapter_complete`: ana yığın `ROUTE_ADAPTED` içinde VE ana repoda rota üretimi eksik kalabilecek yapı yok: Express `.use('/…', router)` montajı, Laravel `Route::resource|apiResource`, Rails `resources|resource`, DRF `router.register`, Nest/Spring/Go (adaptör yok).

**`contract` — sözleşme**
- Aday: iki repoda aynı temel adlı `openapi*.{json,ya?ml}`, `swagger*.{json,ya?ml}`, `*contract*.json`, `*.schema.json`. Sözleşme dosyaları için `tests/` ve `fixtures/` istisnası (kanıt sayılır).
- Karşılaştırılan anahtar yolları: OpenAPI `paths.<yol>.<method>` ve `components.schemas.<ad>.properties.<alan>`; JSON Schema `properties.*` ve `required`; diğer JSON: iç içe anahtar yolları (dizi indeksleri `[]`). YAML sıfır bağımlılık: girinti tabanlı anahtar yolu çıkarıcı (yalnız eşleme anahtarları; akış stili `{}` / çok satırlı dize gövdesi atlanır). `info.*` hariç.
- İlişki şartı: ortak anahtar yolu oranı ≥ %50 ya da aynı `info.title`; değilse `kontrol edilmedi` ("aynı adlı ama ilgisiz sözleşme").
- `var`: fark yok. `yok`: fark var (`detail.only_primary`, `detail.only_related`, ≤10'ar). Okunamayan (512 KB üstü dahil) ya da ayrıştırılamayan dosya: `kontrol edilmedi` + gerekçe. Ortak dosya yok: `kontrol edilmedi`.

**`identity` — kimlik**
- `var` (yöntem `detail.method`): köprü eşleşmelerinde ana reponun kimlik uçlarından biri — tam segment eşleşmesiyle: `oauth`, `authorize`, `token` (yalnız `oauth/token`, `auth/token`, `/token` kök), `device` (yalnız `device/code`, `auth/device`, `device_authorization`), `sso`, `saml`, `login`, `signin`, `sign_in`, `session(s)`, `register`, `signup`, `sign_up`, `auth/*` altındaki yazma rotaları, `sanctum/token`, `magic-link`; YA DA iki repoda ortak bir kimlik sağlayıcı bağımlılığı (`authDeps`).
- `yok` ("ayrı hesap"): köprü `var` VE ilişkili repoda **sunucu tarafı** kayıt yazma rotası VE ilişkili repo şemasında `users|accounts` tablosu VE ana kimlik uçlarına çağrı yok VE ortak kimlik sağlayıcı yok.
- Diğer her durum: `kontrol edilmedi`.

**`handoff_tracking` — devir ölçümü**
- Taraf durumu:
  - `ölçülüyor`: analitik çağrısı > 0, ya da otomatik yakalama snippet'i/yapılandırması.
  - `kapalı`: açık devre dışı kanıtı — test dışı **kod** dosyasında (env dosyaları sayılmaz) adında `ANALYTICS|TELEMETRY|TRACKING` geçen bir bayrağın sabit `false` literaline atanması (ardından `??`, `||`, `process.env`, `env(`, `getenv` gelmemeli); ya da reponun **tek** `track`/`capture`/`logEvent` tanımının boş gövdeli olması.
  - `yok`: tarafın dilleri v0.3 olay okuyucusunca kapsanıyor (`ts|tsx|js|jsx|vue|php|py|dart`), analitik bağımlılığı ve snippet yok.
  - `bilinmiyor`: diğer (ör. bağımlılık var ama tanınan çağrı yok; kapsanmayan dil).
- `var`: iki taraf `ölçülüyor` VE ortak anahtar ipucu en az bir tarafta. `yok`: köprü `var` VE en az bir taraf `kapalı` ya da `yok`. Diğer: `kontrol edilmedi`.

**`paywall_path` — ödeme duvarı yolu**
- Hata kodu: ana repoda `code|error|type|reason|error_code` anahtarının değeri olan ya da bir istisna argümanı olan literal; büyük/küçük harf ve `PascalCase` normalize (`PLAN_LIMIT_REACHED`, `PlanLimitExceeded` → `plan_limit_reached`, `plan_limit_exceeded`); sözcüklerinden biri `limit|quota|trial|upgrade|card|plan|seat|paywall|subscription` VE v0.4 `NOT_LIMIT` (panel.mjs) dışında; `_id`, `_at`, `rate_limit`, `upload_limit`, `throttle` dışlanır.
- `var`: ilişkili repo bu kodlardan en az birini anıyor (`detail.handled`, `detail.unhandled` ≤10).
- `yok`: köprü `var`, ana repoda ≥1 hata kodu, ilişkili repo hiçbirini anmıyor VE ilişkili repoda genel `402`/`payment_required` işleme de yok. Genel 402 işleme varsa `kontrol edilmedi` ("genel 402 işleme var").
- Ana repoda hata kodu yok: `kontrol edilmedi`.

**`terminology` — terim**
- v0.4 `nounCandidates` iki reponun arayüz metinlerinden (panel + vitrin). Ortak dil yoksa `kontrol edilmedi`.
- Yargı şartı: her tarafta sayısı ≥2 olan ≥10 ad VE ≥3 ortak ad; değilse `kontrol edilmedi`.
- Köprü kaynak adları: eşleşen yolların anlamlı segmentleri (`/v2/boards/:p/exports` → `board`, `export`; sürüm, `api` ve `:p` segmentleri atılır; `normName` tekilleştirme).
- `yok`: ana repo arayüzünün kullandığı bir köprü kaynak adını ilişkili repo arayüzü hiç kullanmıyor ve sözlükteki eşanlamını da kullanmıyor (`detail.drift: [{ resource, primary_term, related_top }]`). `var`: tüm köprü kaynak adları ilişkili arayüzde geçiyor.
- Sözlük: iki reponun kendi `<repo>/.growth-context/glossary.yaml`'ı okunur, çiftler simetriktir.

**`panel_hops` — panele dönüşler (bilgi)**
- İlişkili reponun `opens` hedeflerinden ana host'a gidenler (`detail.targets` ≤15, yol normalize). Sinyal yok.
- `var` (≥1 hedef). Ana host `null` ya da hedef yok: `kontrol edilmedi` (gerekçe ayrı).

### 4. Rol tahmini (`suggestRole(relatedWs, relatedFacts, { bridge, bridgeWrites })`)

`analyzeFamily` içinde, köprüden sonra çalışır. Sıra (ilk eşleşen):
1. `companion`: ilişkili repoda v0.4.1 `mobile` türü.
2. `feeder`: masaüstü kabuğu (Electron, Tauri `src-tauri/tauri.conf.json`) ya da kendi panel sayfaları VAR, VE `bridgeWrites` (eşleşen POST/PUT/PATCH).
3. `admin`: ilişkili rotaların > %60'ı `admin|internal|backoffice|staff` altında.
4. `sdk`: `package.json` `bin`, v0.4.1 `SDK_MANIFEST` eşleşmesi ya da `private` olmayan paket + `exports`; VE köprü `var`.
5. Hiçbiri: `null`.

`role_source`: kullanıcı verdiyse `kullanıcı`; tahmin bulduysa `tahmin`; bulamadıysa `bilinmiyor`.

### 5. Sinyaller (ana `quick_signals`, `family-` önekiyle)

| Sinyal | Önem | Koşul | Devir |
|---|---|---|---|
| `family-route-missing` | 2 / 1 | `bridge: var` ve `detail.unmatched` dolu; 2 yalnız `adapter_complete` | `planning` |
| `family-contract-drift` | 2 / 1 | `contract: yok`; 2 yalnız `only_related` doluysa | `planning` |
| `family-second-signup` | 2 / 1 | `identity: yok`; 2 yalnız rol `feeder`/`companion` | `cro` |
| `family-handoff-untracked` | 2 | `handoff_tracking: yok` (ana reponun `no-conversion-events` sinyali varsa metinde anılır) | `analytics-setup` |
| `family-paywall-unhandled` | 1 | `paywall_path: yok` | `pricing` |
| `family-term-drift` | 1 | `terminology: yok` | `copywriting` |

- `role_source !== 'kullanıcı'` iken önem 2 → 1, metin "doğrula" ile biter.
- Mevcut devirlerin `signals` listelerine eklenir; devir sayısı 15.

### 6. Skill akışı

- `skills/00-compass-orchestrator/references/product-family.md`: dört rolün tablosu (ilk değer nerede başlar, devir nerede biter, hangi kontrol önemli), yedi kontrolün okunuşu, kurucu soruları (köprü bulunamadıysa nasıl bağlanıyor; yayın akışı canlıda çalışıyor mu; hangi terim doğru; `panel_hops` adımları kimin).
- Orkestratör: `state.json` → `business_model.product_family` (`[{ label, role, role_source }]`); rol `tahmin`/`bilinmiyor` ise sahibine sorar.
- 06: devir olayı önerisi (ilişkili tarafta "devir başlatıldı", ana tarafta "devir tamamlandı", ortak anahtar). Tarayıcı olay önermez.
- 07: "duvar hangi üründe" tablosu (`paywall_path`, `panel_hops`).

### 7. Fixture'lar (uydurma, genel)

- `family-core` (Express, **montajlı router** `app.use('/v2', router)` + düz rotalar; `/v2/boards`, `/v2/boards/:id/exports`, `/oauth/token`, `/register`; `{ code: 'plan_seat_limit' }` yanıtı; `openapi.yaml`; analitik yok) ↔ `family-tool` (masaüstü/CLI; `const api = axios.create({ baseURL: process.env.CORE_API_URL })`, `api.get('/v2/boards')`, `` api.post(`/v2/boards/${id}/exports`) ``, `api.get('/v2/teams')` (karşılıksız), `/oauth/token` çağrısı, `plan_seat_limit` ele alınıyor, `const ANALYTICS_ENABLED = false` + posthog import, `openapi.yaml` kopyasında bir şema alanı eksik, `${STRIPE_API}/v1/customers` çağrısı).
- `family-web` (Next) ↔ `family-mobile` (Expo; kendi sunucu klasörü `server/` ile Express `POST /signup` ve Prisma `User` modeli; ana kimlik ucunu çağırmaz). İkiz: `family-mobile-shared` (`/api/login` ve `/api/register` ana repoya POST eder → identity var).
- Adlar, yollar ve hata kodları uydurmadır.

## Kısıtlar

- Sıfır bağımlılık, Node ≥20, `node:test`, önce kırmızı test.
- Performans: repo başına tek olgu geçişi; ölçüt iki ≈10k dosyalı repo toplamı 15 sn altı.
- Gizlilik: saha denemesi `--out <geçici klasör>`; özel repolara yazılmaz; ad/yol/metin public repoya ve ledger'a girmez.
- Commit'lerde ve dosyalarda Claude yazar satırı yok. Sürüm `0.4.2`. npm yayını yok.

## Kurucuya bırakılanlar

- Köprü bulunamayan çiftte bağlantının nasıl kurulduğu; yayın akışının canlıda çalışıp çalışmadığı; doğru terim; `panel_hops` adımlarının sahibi; tahmin edilen rolün doğruluğu.
