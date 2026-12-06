# Ürün ailesi: ilişkili repolar arası akış

Tarama `--related <klasör>[:rol]` (tekrar edilebilir, en çok 3; rol: `feeder`, `companion`, `admin`, `sdk`) ile verilen her repoyu tam tarar ve ana repoyla karşılaştırır. Çıktı `code-map.json` → `family[]` (ilişkili repoların kendi taramaları `related[]`): `label` (`r1`…), `role`, `role_source` (`kullanıcı | tahmin | bilinmiyor`), `checks[]` (`check`, `status`, `evidence`, `reason?`, `detail?`) ve `coverage.skipped[]`. Durum: `var | yok | kontrol edilmedi`. Özetteki `## Ürün ailesi` bölümü aynı veridir. İlişkili reponun kendi sinyalleri ana sinyallere karışmaz; kanıt öneki ilişkili repoda `r1:`, `r2:`…, ana repoda `p:`.

**Genel kurallar**
- `bridge` (iki repo arasındaki çağrı bağı) `var` değilse `panel_hops` dışındaki tüm kontroller `kontrol edilmedi` olur: ilişkisi kanıtlanmamış iki repo için boşluk iddiası kurulmaz. `bridge` hiçbir zaman `yok` olmaz; bağlantı yapılandırmada ya da çalışma zamanında olabilir.
- Yalnız köprüsü kanıtlanmış kontroller "yok" diyebilir. `kontrol edilmedi` "yok" değildir: önce `--url` ile canlıyı oku, olmazsa **sahibine sor**; varsayma.
- Rol `kullanıcı` vermediyse (`tahmin` ya da `bilinmiyor`) önem 2 sinyaller 1'e düşer ve metin "doğrula" ile biter. Rolü **sahibine sor** (KAPI 1); tahmini doğrulanmış sayma.
- Tarayıcı vaat ile yetenek arasında anlamsal yargı vermez; kanıt işaretçisi verir, yargı ajanındır.
- Sonuç `state.json` → `business_model.product_family` alanına yazılır.

## Roller

| Rol | İlk değer nerede başlar | Devir nerede biter | En önemli kontroller |
|---|---|---|---|
| `feeder` (besleyen: araç, masaüstü uygulama, içerik üretici) | Besleyen üründe, ana ürüne bir şey yazmadan önce | Ana üründe kullanıcı çıktıyı ilk kez kullandığında | `bridge`, `identity`, `handoff_tracking` |
| `companion` (eş: mobil uygulama, web panelin eşi) | Eş üründe ya da ana üründe; hangisi önce geliyorsa | İki ürün aynı hesabı ve aynı veriyi gördüğünde | `identity`, `terminology`, `contract` |
| `admin` (iç yönetim paneli) | Müşteriye görünmez; değer ana ürünün sağlığındadır | Ana ürünün kullanıcıya dönük ekranı değiştiğinde | `contract`, `bridge` |
| `sdk` (SDK, CLI, istemci kitaplığı) | İlk başarılı çağrıda | Anahtar, sürüm ve hata kodu sözleşmesinde | `bridge`, `contract`, `paywall_path` |

## Kontroller

| Kontrol | Ne söyler | `yok` ne demek |
|---|---|---|
| `bridge` | İlişkili repo ana repoyu çağırıyor mu (eşleşen yol, taban host) | Üretmez; yalnız `var` ya da `kontrol edilmedi`. `detail.unmatched`: aynı tabanı paylaşan ama karşılığı olmayan çağrı |
| `contract` | İki repoda aynı sözleşme dosyası (OpenAPI, JSON Schema) | Aynı adlı, ilişkili sözleşmelerin anahtar yolları ayrışıyor |
| `identity` | Aynı hesap mı (kimlik uçları ya da ortak sağlayıcı) | Ayrı hesap: ilişkili repo kendi kayıt rotasına ve kullanıcı tablosuna sahip |
| `handoff_tracking` | Devir her iki tarafta ölçülüyor mu | Köprü var ve bir taraf kapalı ya da ölçümsüz |
| `paywall_path` | Ana reponun ödeme/limit hata kodları ilişkili repoda ele alınıyor mu | Kodlar var, ilişkili repo hiçbirini ve genel 402'yi ele almıyor |
| `terminology` | İki arayüz aynı kaynağa aynı adı veriyor mu | Ana arayüzün kullandığı kaynak adını ilişkili arayüz hiç kullanmıyor |
| `panel_hops` | İlişkili repo kullanıcıyı ana panele nerede gönderiyor | Üretmez (bilgi); adımları kimin sahiplendiğini sor |

## Sinyaller

| Sinyal | Devir | Okunuşu |
|---|---|---|
| `family-route-missing` | `planning` | İlişkili repo ana repoda karşılığı olmayan yol çağırıyor; önem 2 yalnız ana yığın rota adaptörlü ve rota üretimi eksik kalabilecek yapı yoksa |
| `family-contract-drift` | `planning` | Sözleşme kopyaları ayrışmış; önem 2 yalnız ilişkili tarafta fazlalık varsa |
| `family-second-signup` | `cro` | Kullanıcı ikinci kez kayıt oluyor; önem 2 yalnız rol `feeder` ya da `companion` ise |
| `family-handoff-untracked` | `analytics-setup` | Devir ölçülmüyor; ana repoda `no-conversion-events` varsa metin anar |
| `family-paywall-unhandled` | `pricing` | Ödeme duvarı hata kodu ilişkili üründe karşılanmıyor |
| `family-term-drift` | `copywriting` | İki ürün aynı kaynağa farklı ad veriyor |

Sinyaller mevcut devirlerin listesine eklenir; devir sayısı 15'te kalır.

## Kurucu soruları (KAPI 1)

- **Köprü bulunamadıysa:** "Bu iki ürün birbirine nasıl bağlanıyor (API, paylaşılan veritabanı, e-posta, elle)?" Cevap kod dışındaysa `kontrol edilmedi` kalır, "yok" yazılmaz.
- **Yayın akışı:** "Besleyen üründen ana ürüne yayın akışı canlıda çalışıyor mu?" Tarayıcı canlı çağrı denemez; bu sorunun cevabı sahibindedir.
- **Terim:** "İki üründe hangi ad doğru?" Karar sahibindir; sonucu `glossary.yaml`'a ya da copywriting devrine yaz.
- **panel_hops:** "Kullanıcı ilişkili üründen panele düştüğünde bu adımları kim sahipleniyor?"
- **Rol:** rol `tahmin` ya da `bilinmiyor` ise "Bu repo ana ürünün nesi?" diye sor.

## Adımlara taşıma

- **Orkestratör:** `product_family` = `[{ label, role, role_source }]`; her aile sinyalini ilgili devre bağla (tablo yukarıda).
- **02:** ilk 5 dakika ilişkili üründe başlıyorsa iki ürünü tek yol olarak yaz; devir adımı ayrı satır.
- **06:** devir olayı çifti (ilişkili tarafta "devir başlatıldı", ana tarafta "devir tamamlandı", ortak anahtar); ayrıntı 06 skill'inde. Tarayıcı olay önermez.
- **07:** "duvar hangi üründe" tablosu (`paywall_path`, `panel_hops`); ayrıntı 07 skill'inde.
- **Doğrulama:** canlı denemeler yalnız kullanıcının sohbette adını verdiği test ortamında, test hesabıyla.
