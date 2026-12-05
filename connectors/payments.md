# Ödeme (Stripe · iyzico · LemonSqueezy · Paddle)

Pusula: **Gelir**. Soru: vitrindeki fiyat/plan gerçekte satılıyor mu, ödeme nerede düşüyor?

## Tanıma (MCP araç adı desenleri)
Adında `stripe`, `iyzico`, `lemon`, `paddle` geçen ve `list|get|search|retrieve|balance` içeren araçlar. Yoksa ⚪ (çoğu proje için normal; salt okunur DB görünümü alternatif).

## Canlılık sorgusu (en ucuz, tek deneme, ≈30 sn)
Hesap/ürün listesi (tek sayfa, limit 1).

## Salt okunur sorgular
- Pencere içi yeni abonelik sayısı, iptal sayısı, başarısız ödeme sayısı (yalnız toplam).
- Plan/fiyat başına aktif abonelik sayısı (fiyat kimliği ↔ kodda `plans` tablosu satırı eşlemesi).
- Para birimi bazında brüt tahsilat toplamı (opsiyonel; tek sayı).

## Pusula hücresi ↔ metrik
`revenue × backend`: `subscription_started`, `payment_failed`, `subscription_canceled` (olay adlarıyla aynı, birim `adet`; ledger bu adla eşler), `gross_revenue` (birim: para birimi kodu). Plan dağılımı `revenue × panel`: `active_subscriptions_<plan>`.

## Yazılan alanlar
`sources[] = {name:"payments", tool, ok}`; toplu sayılar.

## Yasak
Müşteri/kart/fatura düzeyinde veri, iade/iptal/ücret oluşturma, ürün/fiyat değiştirme. Kart ya da hesap numarası asla.
