# Reklam (Meta Ads · Google Ads)

Pusula: **Edinme (ücretli) × Vitrin**. Soru: reklam mesajı iniş sayfasının ve iddia kaydının söylediğiyle aynı mı (05-C), harcama hangi huni adımına dönüşüyor?

## Tanıma (MCP araç adı desenleri)
Meta: `ads_get_ad_accounts`, `ads_get_ad_entities`, `ads_get_creatives` (ad içinde `meta`/`ads_`). Google Ads: adında `google_ads` / `googleads` ve `search|report|list|get`. Yoksa ⚪.

## Canlılık sorgusu (en ucuz, tek deneme, ≈30 sn)
Reklam hesabı listesi. Birden çok hesap varsa kullanıcıya hangisi diye sorma: koşuda hepsini listele, `decisions.md`'ye soru yaz.

## Salt okunur sorgular
- Aktif kampanya/reklam başlıkları ve hedef URL'ler (mesaj eşleşmesi için; en çok 20).
- Pencere içi harcama, tıklama, dönüşüm (hesap düzeyinde toplam).
- Dönüşüm olayı tanımları: `tracking-plan.json` olaylarıyla aynı adı taşıyor mu?

## Pusula hücresi ↔ metrik
`acquisition × storefront`: `paid_spend` (para birimi), `paid_clicks`, `paid_conversions`. Başlık ↔ iniş sayfası eşleri 05-C tablosuna gider.

## Yazılan alanlar
`sources[] = {name:"meta-ads"|"google-ads", tool, ok}`; toplu sayılar.

## Yasak
Kampanya/reklam/kitle/katalog/piksel oluşturma, etkinleştirme, güncelleme, silme, bütçe değişikliği; özel kitle (kişisel veri) okumak. Öneri yalnız rapora yazılır.
