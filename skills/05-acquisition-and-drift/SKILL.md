---
name: growth-compass-acquisition-drift
description: Use when connecting a product's code and storefront to traffic channels and keeping them aligned over time: SEO/programmatic-SEO opportunities from the data model, ad↔landing↔onboarding message match, conversion-event tracking audit, a non-blocking drift check after code changes, and an observation ledger for shipped changes. Part of growth-compass.
---

# 05 — Edinme kanalları ve drift

Girdi: `state.json`, `01`, `02`, `strategy-map.md`, `code-map.json` (analytics_events, routes, schema, flags), varsa canlı MCP verisi.
Çıktı: `.growth-context/05-acquisition-drift.md`

## A. Ölçüm olayları (önce bu — ölçemediğini optimize edemezsin)

- Huni olaylarının planı ve eksikleri **`skills/06-measurement-plan`**'dadır; burada tekrarlanmaz.
- Reklam pikseli / sunucu taraflı olay gönderimi var mı? KVKK/çerez rızasıyla uyumlu mu (rıza yoksa yükleniyor mu)?

## B. SEO

- **Programatik SEO fırsatı:** adayları `code-map.json` → `workspace.seo.pseo` alanından oku (varlık, rota, tablo/koleksiyon, `count` (koleksiyondaki dosya/öğe sayısı), `public`, `published`, `sitemap`, `jsonld_types`). Her aday için: kanıt, arama niyeti hipotezi `[HİPOTEZ]`, kalite riski (ince içerik: `count` ve tablonun alanları bağlamında; alanları şemadan oku).
  - `public: belirsiz` adayı **"doğrula"** olarak sun ve **sahibine sor** (herkese açık mı?); kanıtlı sayma.
  - Sinyaller: `pseo-unpublished-entity` (varlık var, herkese açık sayfa yok), `pseo-template-no-jsonld` (şablonda JSON-LD yok), `pseo-not-in-sitemap` (sitemap'te yok), `jsonld-claim-mismatch` (JSON-LD ↔ kod/vitrin uyumsuz).
- **Kanıt turu:** JSON-LD ya da SEO metni yazmadan önce bütün `«DOĞRULA: …»` maddelerini tek numaralı soru listesi olarak kullanıcıya sor (tanım: `../00-compass-orchestrator/references/output-contract.md`); cevaplanmayan işaret çıktıda kalır, o parça yayınlanmaz.
- **JSON-LD parçacığı:** yalnız kanıtlı değerlerle yaz; bilinmeyen değer `«DOĞRULA: …»` olur (uydurma yok). `aggregateRating` yalnız gerçek bir yorum kaynağı varsa önerilir.
- `jsonld-claim-mismatch` bulgusunu skill 01'in iddia denetimine kaynak olarak devret.
- Mevcut SEO sözleşmesi (başlık, açıklama, canonical, hreflang, şema, sitemap, llms.txt) — testle korunuyor mu?
- **GEO (yapay zekâ arama görünürlüğü):** tarayıcı `code-map.json` → `workspace.seo.geo` alanını verir: `{ llms_txt: <dosya yolu|null>, robots_txt: <dosya yolu|null>, ai_crawlers_blocked: ['GPTBot', …], ai_crawlers_allowed_explicitly: […], coverage: { skipped: [{part, reason}] } }`. Değerlendirme:
  - `llms_txt: null` → öneri olarak sun ve **karar kapısına** koy (içeriği sahibin onayıyla, yalnız kanıtlı sayfa/özetlerle yazılır). Dürüst çerçeve: **Google Search `llms.txt`'i kullanmaz**; bu, yapay zekâ ajanlarına yönelik opsiyonel bir kanaldır, sıralama vaadi yoktur.
  - `ai_crawlers_blocked` boş değilse: engel **bilinçli mi?** Sahibe sor (içerik eğitimde/aramada kullanılmasın isteği meşrudur; kazara engel görünürlüğü kapatır). Cevap gelmeden "düzelt" denmez.
  - Sayfa yapısal verisiyle (`jsonld_types`, pSEO adaylarının JSON-LD durumu) **birlikte** değerlendir: erişim izni olup yapısal veri/net yapı yoksa asıl açık odur.
  - Sinyaller: `geo-all-crawlers-blocked` (robots.txt `User-agent: *` için `Disallow: /`: arama motorları da göremez; açılış öncesi en acil madde) ve `geo-ai-crawlers-blocked` (yalnız AI botları engelli; bilinçli olabilir).
- **Yerel SEO:** `local-seo-no-localbusiness` sinyali şehir/konum sayfası adayı olup `LocalBusiness` (ya da alt türü: `HairSalon`, `RealEstateAgent`…) yapısal verisi olmadığında çıkar. Yerel arketipte öncelik: şehir sayfasının gerçek içeriği (yalnız şehir adı değişen ince sayfa değil), NAP (ad-adres-telefon) tutarlılığı, işletme profili (harita) sahipliği. Uzman devri: `seo-local`, `seo-maps`. Global/İngilizce içerik önerilmez; kitle yereldir.
  - `coverage.skipped` doluysa o parçalar elle tamamlanır; sessiz sıfır yok.
- Gerçek anahtar kelime verisi yalnız MCP/servis bağlıysa (GSC, DataForSEO…); yoksa niyet hipotezi `[HİPOTEZ]`.

## C. Reklam mesaj eşleşmesi

Kaynaklar: `live-telemetry.json`'ı yazan koşudaki Search Console sorguları (`connectors/search-console.md`) ve reklam başlıkları/hedef URL'leri (`connectors/ads.md`); bağlayıcı yoksa kullanıcının verdiği liste; o da yoksa bölüm ⚪ ("ölçüm boşluğu").

Eşleme zinciri: **sorgu/başlık ↔ iniş sayfası h1/hero (dosya:anahtar) ↔ iddia kaydı satırı ↔ kayıt sonrası ilk ekran.**

| kaynak | sorgu/başlık | iniş sayfası | kayıt satırı | hüküm | öneri |
|---|---|---|---|---|---|

Hüküm sözlüğü: `EŞLEŞİYOR` (aynı vaat, kayıtta izinli) · `KISMİ` (vaat var ama hero başka şeyi öne çıkarıyor) · `KOPUK` (sayfa sorgunun/başlığın vaadini hiç karşılamıyor ya da kayıtta yasak/koşullu) · `KİTLE UYUMSUZ` (doğru metin, hizmet edilemeyen kitle). En çok trafik alan 10 eşle sınırla. Kitle/acı başına ayrı iniş sayfası önerisi 02'deki acılardan gelir. Reklam metni ya da kampanya değişikliği **yalnız öneridir**: bağlayıcılar salt okunur.

## D. Drift kontrolü (engellemeyen)

Son taramadan beri değişen: rotalar, tablolar, bayraklar, plan limitleri, vitrin metinleri. Etkilenen iddia/sayfa listesi. Varsayılan **bilgi notu**; build kırmak yalnız kullanıcı `strict: true` derse. Üç katman:
- `growth-compass check` — tam karşılaştırma (önceki `code-map.json` ile): rotalar, tablolar, bayraklar, **kapılar**, plan limitleri, iddia adayları, hızlı sinyaller, süresi geçen `truth-overrides`.
- `growth-compass check --changed <dosyalar>` — yalnız değişen dosyalar, saniyenin altında: vitrin metninde kayıtta olmayan/yasak iddia, kapı/bayrak değişimi, plan migration'ı. Ajan kancası (Stop) bunu çağırır.
- PR: `action.yml` (base ↔ head) yorum yazar.

## E. Gözlem günlüğü (`impact-ledger.json`)

Yayına alınan her değişiklik bir kart: `id, tarih, değişiklik, hipotez, baseline (varsa ölçüm), gözlem penceresi, sonuç, güven (düşük/orta/yüksek), örneklem`. **Öncesi/sonrası nedensellik değildir**; sonuç "gözlem" olarak yazılır. Geri alma önerisi insan kararıdır, otomatik değildir.

Komutlar (kart dosyasını elle yazma):

- `growth-compass ledger add --task T-003 --hypothesis "…" --metric signed_up --window 14d` → kart; baseline `live-telemetry.json`'dan (yoksa "baseline yok").
- `growth-compass ledger observe [--threshold 0.05]` → penceresi dolan kartlara güncel değer. Sonuç: `GÖZLENDİ-ARTIŞ / GÖZLENDİ-DÜŞÜŞ / DEĞİŞİM YOK / VERİ YETERSİZ`. Güven: `düşük` (aynı dönemde >5 commit ya da baseline <30) / `orta`; `yüksek` verilmez.
- `growth-compass ledger list`.

`observe` öncesi `live-telemetry.json`'ı **yenile**: güncel pencere kart açılışından sonra başlamıyorsa ya da baseline penceresiyle aynı uzunlukta değilse sonuç `VERİ YETERSİZ` olur ve kart açık kalır.

İçerik brief'lerinin (skill 08) ölçümü de burada kart olur: 08'in önerdiği `impact-ledger` kartı aynı `ledger add` komutuyla açılır.

Metrik adı `tracking-plan.json` olay adı ya da `live-telemetry.json` metriğidir. Rapora "X, Y'yi artırdı" yazma; "X sonrası Y'de artış gözlendi (güven: düşük, aynı dönemde 12 commit)" yaz.

