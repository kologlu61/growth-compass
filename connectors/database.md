# Veritabanı (salt okunur: Postgres · Supabase · MySQL)

Pusula: **Aktivasyon · Gelir**. Soru: ürün analitiği yokken ya da ona ek olarak, gerçek hesap sayıları plan dağılımını ve aktivasyonu doğruluyor mu?

## Tanıma (MCP araç adı desenleri)
Adında `postgres`, `supabase`, `mysql`, `database`, `sql` geçen ve `query|read|select|list_tables|describe` içeren araçlar. Yalnız **salt okunur** bağlantı ya da rol kabul edilir; yazma yetkisi olan bağlantı görülürse kullanıcıya bir satırla bildirilir ve ajan yalnız `SELECT count(...)` türü sorgu çalıştırır. Yoksa ⚪.

## Canlılık sorgusu (en ucuz, tek deneme, ≈30 sn)
Tablo listesi ya da `select 1`. Yanıt yoksa kaynak bu koşuda bırakılır. **Üretim veritabanına yazma yok**; mümkünse okuma kopyası (replica) ya da hazırlık ortamı tercih edilir.

## Salt okunur sorgular
Yalnız **toplu sayım** sorguları (satır düzeyinde veri yok), her biri sorgu başına en çok ≈30 sn (ortam desteklemiyorsa `statement_timeout` ya da `LIMIT` ile sınırla; zaman aşımı olursa o sorgu bırakılır):
- **Plan dağılımı:** plan adı başına hesap sayısı (`group by plan`).
- **Aktivasyon adımı:** `06-measurement-plan` aktivasyon olayına denk gelen koşula ulaşmış hesap sayısı (ör. ilk kaynağı oluşturmuş hesap sayısı); koşulun tablosu/sütunu şemadan okunur, uydurulmaz.
- **Kayıt:** son 30 günde oluşturulan hesap sayısı (ve istenirse haftalık toplam).

Sorgular `code-map.json` şemasındaki gerçek tablo ve sütun adlarıyla kurulur; şemada yoksa sorgu yazılmaz, o hücre ⚪ kalır.

## Pusula hücresi ↔ metrik
`activation × panel`, `revenue × panel`: metrik adları olay adlarıyla aynıdır (`signed_up`, `first_value_reached`) ya da `accounts_by_plan_<plan>`; birim `hesap`. Her sayı `window` ve `source` (tablo adı, sorgu türü) taşır. Sonuç **`live-telemetry.json`'a toplu sayı olarak** yazılır; `telemetry check` kişisel veri anahtarını reddeder.

## Yazılan alanlar
`sources[] = {name:"database", tool, ok}`; yalnız toplu sayılar. Sorgu metni dosyaya yazılmaz (şema ayrıntısı sızabilir); rapora yalnız "ne sayıldı" yazılır.

## Yasak
**Satır düzeyinde** veri (tek hesap/kullanıcı kaydı, `select *`, `limit` ile örnek satır); kişisel alanlar (e-posta, ad, telefon, adres, IP, kimlik/token, ödeme bilgisi) herhangi bir `select`, `group by` ya da `where` içinde bile; `insert/update/delete/alter/drop/truncate`, migration, yetki değiştirme; üretim veritabanına yazma; bağlantı dizesi ya da gizli anahtarları dosyaya/rapora yazma. Küçük gruplar (ör. <5 hesap) kimliği ele verebilir: böyle bir sayı "<5" olarak yazılır.
