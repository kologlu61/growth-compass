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

## LinkedIn Ads (B2B)
B2B / satış odaklı / kurumsal modellerde ücretli edinme çoğu zaman LinkedIn'dedir. Tanıma: adında `linkedin` ve `ads|campaign|report|analytics` geçen araçlar. Aynı kurallar: **salt okunur**, canlılık sorgusu hesap listesi (tek deneme, ≈30 sn), yalnız hesap düzeyinde toplu harcama/tıklama/dönüşüm ve en çok 20 kampanya başlığı + hedef URL; `sources[] = {name:"linkedin-ads", tool, ok}`, hücre `acquisition × storefront` (`paid_spend`, `paid_clicks`, `paid_conversions`). Yasak: kampanya/kitle/dönüşüm kuralı oluşturma-güncelleme-silme, bütçe değişikliği; eşleşen kitle ve potansiyel müşteri (lead form) kayıtları ve kişi/şirket listeleri (kişisel veri) okumak.

## "Bozuk izleme" sorgusu
Reklam harcanıyor ama dönüşüm olayı reklam paneline ulaşmıyorsa harcama ölçülemez. Tek deneme, salt okunur:
1. `tracking-plan.json`'daki her dönüşüm olayı için reklam panelinde **son 7 günde** en az bir sinyal (olay sayısı > 0) alınıp alınmadığına bak (Meta: piksel/veri seti olay durumu; Google/LinkedIn: dönüşüm eylemi durumu).
2. Reklam panelinde tanımlı olup plandaki olay adlarıyla **eşleşmeyen** dönüşümleri listele (ad farkı, planda olmayan olay).
3. Sonuç tablosu: `olay · panelde tanımlı mı · son 7 gün sinyal (var/yok/bilinmiyor) · not`. Rakam yalnız panelin verdiği sayıdır; sayı alınamazsa `bilinmiyor`, tahmin yazılmaz.

Sonuç `skills/06-measurement-plan`'a gider: sinyal almayan ya da adı eşleşmeyen olay "bozuk izleme" bulgusudur ve ölçüm planına düzeltme görevi olarak girer (düzeltmeyi bağlayıcı yapmaz; yazma yasağı geçerli).
