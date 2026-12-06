# Canlı telemetri (opsiyonel MCP)

growth-compass MCP olmadan tam çalışır (Seviye 0). MCP'ler yalnız **salt okunur** veri çeker; reklam/kampanya/ayar değiştirmez.

Algılama: tarayıcı yalnız config dosyalarındaki sunucu **adlarını** görür (`.mcp.json` vb.). Gerçek erişimi ajan, kendi araç listesine bakarak doğrular.

| Seviye | Bağlantılar | Doldurduğu harita hücreleri |
|---|---|---|
| 0 | yok | — (⚪ hücreler "ölçüm boşluğu" bulgusu olur) |
| 1 | Search Console · ürün analitiği (PostHog/Mixpanel/GA4) ya da salt-okunur DB ([database.md](database.md)) · destek aracı ([support.md](support.md)) · ödeme (Stripe/iyzico/LemonSqueezy) | Edinme (organik), Aktivasyon, Gelir |
| 2 | + Google Ads · Meta Ads · anahtar kelime servisi ([keyword-research.md](keyword-research.md); DataForSEO/Ahrefs/Semrush) · LinkedIn Ads ([ads.md](ads.md)) | Ücretli edinme, mesaj eşleşmesi, gerçek arama hacmi |

Servis tarifleri: [search-console.md](search-console.md) · [product-analytics.md](product-analytics.md) · [payments.md](payments.md) · [ads.md](ads.md) · [keyword-research.md](keyword-research.md) · [support.md](support.md) · [database.md](database.md). Şablon: `templates/live-telemetry.json`; doğrulama: `growth-compass telemetry check`.

Çekilen veri `.growth-context/live-telemetry.json`'a özet olarak yazılır (kişisel veri yok, toplu sayılar). Her sayı kaynak + tarih aralığı taşır.

## Zaman sınırı ve hata kuralları (zorunlu)

- Her MCP çağrısı **tek deneme**, en fazla ≈30 sn. Ajan ortamı zaman aşımı desteklemiyorsa önce en ucuz çağrıyı (ör. özellik/mülk listesi) dene; yanıt gelmezse o kaynağı bu koşuda bırak.
- Yanıtsız/hatalı kaynak: hücre ⚪, `state.json → live_telemetry.errors[] = { tool, error, at }`. Akış **asla** beklemez.
- Config'te adı geçen ama bağlanamayan sunucu (ör. bağlantı kapandı) bulgu değildir; `errors[]`'a yazılır ve kullanıcıya bir satırla bildirilir.
