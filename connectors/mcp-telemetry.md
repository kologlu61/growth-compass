# Canlı telemetri (opsiyonel MCP)

growth-compass MCP olmadan tam çalışır (Seviye 0). MCP'ler yalnız **salt okunur** veri çeker; reklam/kampanya/ayar değiştirmez.

Algılama: tarayıcı yalnız config dosyalarındaki sunucu **adlarını** görür (`.mcp.json` vb.). Gerçek erişimi ajan, kendi araç listesine bakarak doğrular.

| Seviye | Bağlantılar | Doldurduğu harita hücreleri |
|---|---|---|
| 0 | yok | — (⚪ hücreler "ölçüm boşluğu" bulgusu olur) |
| 1 | Search Console · ürün analitiği (PostHog/Mixpanel/GA4) ya da salt-okunur DB · ödeme (Stripe/iyzico/LemonSqueezy) | Edinme (organik), Aktivasyon, Gelir |
| 2 | + Google Ads · Meta Ads · anahtar kelime servisi (DataForSEO/Ahrefs/Semrush) | Ücretli edinme, mesaj eşleşmesi, gerçek arama hacmi |

Çekilen veri `.growth-context/live-telemetry.json`'a özet olarak yazılır (kişisel veri yok, toplu sayılar). Her sayı kaynak + tarih aralığı taşır.
