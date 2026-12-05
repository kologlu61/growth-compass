# Ürün

## 10. Site iddia listesi

### 10.1 Sitede yazılır

| Kimlik | Cümle | Sınır | Kanıt | Durum |
|---|---|---|---|---|
| `client-report` | "Her müşteriniz için aylık özet raporunu tek tıkla paylaşın." | — | ReportTest | Açık |
| `bulk-redeploy` | "Seçtiğiniz projeleri birlikte yeniden başlatın." | — | BulkTest | Açık |
| `destek` | "Panelden yardım talebi oluşturur, ekran görüntüsü eklersiniz." | — | HelpTest | Açık |
| `uyari` | "Projeniz durursa size kısa mesajla haber veririz." | — | WatchTest | Açık |
| `veri-bolgesi` | "Projeleriniz yurt içindeki sunucularda çalışır." | — | defter: DOĞRULANDI | Açık |
| `kapali-ozellik` | "Bu özellik henüz kapalı olan bir şeyi anlatıyor." | — | — | Kapalı |

### 10.2 Koşullu

| Kimlik | Cümle | Koşul | Kanıt | Durum |
|---|---|---|---|---|
| `canli-sohbet` | "Uzmanlarımızla panelden canlı sohbet edin." | bayrak açıkken | — | Kapalı |

### 10.3 Sitede yazılmaz

| Kimlik | Cümle | Neden | Kanıt | Durum |
|---|---|---|---|---|
| `sinirsiz` | "Sınırsız proje açın, hiçbir sınır yok." | Limit var | plans | — |
| `imzali-webhook` | İmzalı webhook ve anahtar döndürme | Dış kanallar kapalı | — | — |
| `toplu-kanallar` | Git önizleme, komut satırı aracı, Slack/Discord bildirimleri | bayraklar kapalı | — | — |
