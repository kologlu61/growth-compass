# v0.3 "Canlı veri" — tasarım (onaylandı 2026-12-05: yaklaşım A, tarafsız araç listesi)

## Niyet

v0.2.1, kodla ve belgelerle **ne olduğunu** gösteriyor; **ne olduğunun sonucunu** göstermiyor. İlk saha testinde Pusula'nın Ölçüm sütunu her satırda ⚪/🔴 çıktı. Bu tek projeye özgü değil: erken aşamadaki ürünlerin çoğunda ürün içi dönüşüm olayı yok. Ölçüm olmadan:

- "en zayıf halka" ancak kodun yapısından tahmin edilir, akışın kendisinden değil;
- `impact-ledger` boş kalır (önce/sonra karşılaştıracak sayı yok);
- reklam ve SEO önerileri sezgiye dayanır.

v0.3'ün amacı: **ölçüm boşluğunu kapatmayı aracın birinci işi yapmak**, ardından var olan canlı veriyi (Search Console, analitik, ödeme, reklam) salt okunur ve zaman sınırlı biçimde haritaya bağlamak.

## Hedefler

1. **Ölçüm planı üretimi:** koddan, iş modeline göre olması gereken huni olaylarını ve **kodda tam nereye** ekleneceklerini (dosya:satır) çıkarmak. Deterministik kısım tarayıcıda, yorum skill'de.
2. **Olay denetimi:** var olan olayları plana karşı denetlemek (eksik, yanlış yerde, çift, rızasız yüklenen piksel).
3. **Bağlayıcı protokolleri:** servis başına salt okunur sorgu tarifi + `live-telemetry.json` şeması; bağlayıcı yoksa ⚪, takılırsa atla.
4. **`impact-ledger`:** yayına alınan değişikliği karta bağlayan CLI (`ledger add / observe`); sonuç "gözlem", nedensellik değil.
5. **Mesaj eşleşmesi:** reklam/arama sorgusu ↔ iniş sayfası ↔ iddia kaydı.

## Hedef dışı

- Analitik aracı kurmak ya da hesabı açmak (yalnız öneri + kod parçası; kurulum kullanıcıda).
- Reklam/kampanya/ayar **değiştirmek** (bağlayıcılar salt okunur).
- Uydurma kıyas (sektör ortalaması) — kaynak ve tarih yoksa `[HİPOTEZ]`.
- Skor kartının bir "uyum yüzdesi" vermesi (yalnız sayımlar).

## Anti-hedefler (çalışsa bile başarısızlık sayılır)

- Ölçüm planının 40 olaylık bir liste olması: plan **en fazla 8 huni olayı** ile başlar, her biri bir Pusula hücresine bağlıdır.
- Canlı veri çekmenin koşuyu kilitlemesi (v0.1'de Search Console 30 dakika takıldı).
- Kişisel veri: telemetri yalnız toplu sayılar, kullanıcı kimliği/e-posta asla.

## Yaklaşımlar

| | Yaklaşım | Artısı | Eksisi |
|---|---|---|---|
| **A (önerilen)** | **Ölçüm önce:** ölçüm planı + olay denetimi + ledger; bağlayıcılar ikinci dalga | Her projede işe yarar (açılış öncesi projede bile); ledger'ın beslenecek verisi olur; deterministik kısmı test edilebilir | İlk dalgada "canlı sayı" görünmez |
| B | Bağlayıcı önce: GSC/Meta/analitik verisini haritaya çek | Hemen sayı görünür | Açılış öncesi projede veri yok; olay yoksa analitik bağlayıcısı boş döner; MCP sunucu adları/araçları ortama göre değişir, kırılgan |
| C | Görünürlük önce: skor kartı + SEO/pSEO | Aracın kendi tanıtımına yarar | Kullanıcının ürününe değer katmadan aracın vitrinini büyütür |

**Seçim gerekçesi (A):** Pusula'nın en sık kırmızı hücresi ölçüm; bağlayıcılar ölçülmeyen şeyi dolduramaz. B'nin değerli kısmı (Search Console) A'nın ikinci dalgasına girer.

## Tasarım (A)

### 1. Tarayıcı: `tracking_plan` (deterministik)

Arketipe göre şablon huni olayları (`scripts/lib/tracking.mjs`):

| Huni | Olay (öneri adı) | Koddaki aday yer (nasıl bulunur) |
|---|---|---|
| Edinme | `landing_viewed` (UTM ile) | vitrin düzeni / ortak layout dosyası |
| Kayıt | `signed_up` | kayıt rotasının controller/handler'ı (`register`, `signup` rotaları) |
| Aktivasyon | `first_value_reached` (ürüne özel: ilk dağıtım, ilk proje, ilk API çağrısı) | onboarding durum izi (`state_traces.activation`), "ilk" kelimeli servisler |
| Gelir | `checkout_started`, `subscription_started`, `payment_failed` | ödeme sağlayıcı callback/webhook işleyicisi, `plans` kullanan servis |
| Elde tutma | `returned_day_7` (sunucu tarafı hesap), `churned` | abonelik iptal yolu |
| Tavsiye | `invite_sent`, `invite_accepted` | davet rotaları/servisleri |

Çıktı: her olay için `{ event, funnel, cell, candidates: [dosya:satır], confidence, exists: bool }`. Var olan olaylar `analytics_events` ile eşleşir.

**Neden deterministik:** aday yer bulma rota adı + servis adı + webhook deseniyle yapılır; ajan yalnız doğrular ve ürüne özel "ilk değer" olayını adlandırır.

### 2. Skill: `05-A` yeniden yazımı → `06-measurement-plan` (yeni skill)

- Girdi: `tracking_plan`, `state_traces`, `strategy-map.md`.
- Çıktı: `.growth-context/06-measurement-plan.md` + `tracking-plan.json`:
  - en fazla 8 olay, her biri: ad, tetik (dosya:satır), özellikler (kişisel veri yok), Pusula hücresi, hangi kararı besleyeceği;
  - stack'e göre kod parçası (PostHog/Plausible/GA4 sunucu tarafı; `stack-tools` önerisiyle uyumlu);
  - rıza: çerez/KVKK — piksel rızasız yükleniyor mu (vitrin layout'unda script etiketi + rıza bileşeni arama).
- Görevler `TASKS.md`'ye; her olay bir kabul testi taşır ("kayıt olunca `signed_up` bir kez gönderilir").

### 3. Bağlayıcı protokolleri (`connectors/<servis>.md`)

Her dosya: hangi MCP araç adlarıyla tanınır (ad listesi; ortamda yoksa ⚪), en ucuz canlılık sorgusu, salt okunur sorgular, Pusula hücresine eşleme, `live-telemetry.json` alanı, zaman sınırı.

İlk dalga: `search-console.md` (Edinme × Vitrin: sorgu ↔ sayfa ↔ iddia), `posthog.md` (Aktivasyon/Gelir hunisi), `stripe.md` / `iyzico.md` (Gelir; yalnız toplu), `meta-ads.md` + `google-ads.md` (Edinme ücretli; mesaj eşleşmesi).

`live-telemetry.json` şeması: `{ generated_at, window: {from,to}, sources: [{ name, tool, ok, error? }], cells: { "<huni × katman>": [ { metric, value, unit, source, window } ] } }` — her sayı kaynak + pencere taşır.

### 4. `impact-ledger` CLI

- `growth-compass ledger add --task T-003 --hypothesis "..." --metric signed_up --window 14d` → kart; baseline `live-telemetry.json`'dan (yoksa "baseline yok").
- `growth-compass ledger observe` → penceresi dolan kartlara güncel değeri yazar; sonuç sözlüğü: `GÖZLENDİ-ARTIŞ / GÖZLENDİ-DÜŞÜŞ / DEĞİŞİM YOK / VERİ YETERSİZ`; güven = örneklem + pencere + aynı dönemde başka değişiklik var mı (git log'dan).
- Asla "X değişikliği Y'yi artırdı" yazılmaz.

### 5. Mesaj eşleşmesi (05-C yenilenir)

Search Console sorguları ve reklam başlıkları ↔ iniş sayfası h1/hero ↔ iddia kaydı satırı. Hüküm: `EŞLEŞİYOR / KISMİ / KOPUK / KİTLE UYUMSUZ`.

## Sonraki dalga (v0.3.x, bu tasarımın dışında)

**Panel büyüme yüzeyleri (`07-panel-growth-surfaces`, ölçümden hemen sonra — kullanıcı kararı 2026-12-05):** boş durum ekranları, limit/yükseltme anları, vitrin ↔ panel terim tutarlılığı (i18n'den deterministik), ilk 5 dakika ekran içeriği, panel içi güven/destek girişleri. Görsel tasarım `impeccable`/`frontend-design`'a kanıtlı brief'le devredilir. Ardından: skor kartı (yalnız sayımlar, SVG rozet), pSEO aday varlıkları ve JSON-LD, ürün odaklı içerik, API/marketplace/mobil mod akış farkları.

## Kısıtlar

- Sıfır bağımlılık (Node ≥20), tüm yeni tarayıcı özellikleri fixture + testli.
- Bağlayıcı çağrıları ajan tarafında; tarayıcı ağ çağrısı yapmaz (yalnız `--url`).
- Kişisel veri yok; telemetri dosyası yalnız toplu sayı.

## Kararlaştırılacaklar (kullanıcı)

1. Yaklaşım A mı? (öneri: A)
2. Varsayılan analitik önerisi: PostHog (olay + funnel + flag, self-host seçeneği) mi, tarafsız liste mi? (öneri: tarafsız liste, ilk sırada stack'e uyan)

## Kurucuya bırakılanlar

Olay adlandırma biçimi (`snake_case` geçmiş zaman), `tracking.mjs`'in rota/servis eşleme sezgileri, bağlayıcı dosyalarındaki MCP araç adı listeleri.
