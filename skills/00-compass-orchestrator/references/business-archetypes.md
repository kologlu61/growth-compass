# İş modeli arketipleri: beklenen modüller ve vitrin hedefi

Her satır bir **beklenti**, kural değil. Kodda yoksa bulgu olur ("beklenen modül eksik"); kullanıcı reddederse `truth-overrides.yaml`'a gerekçesiyle yazılır. Etki ICE ile puanlanır; yüzde verilmez.

| Arketip | Tanıma sinyalleri (kod) | Vitrin hedefi | Panelde beklenen modüller | Vitrinde beklenen | Fiyat tablosu |
|---|---|---|---|---|---|
| **Self-serve SaaS (PLG)** | public kayıt rotası, plans tablosu, kart/ödeme akışı, deneme/ücretsiz katman | Kayıt | Kayıt sonrası ilk 5 dk akışı, boş durum ekranları, örnek veri, yükseltme tetikleyicisi (limit uyarısı), plan limitlerinin kodda zorlanması | Hero vaat + ölçülmüş kanıt, fiyat, SSS itirazları, ücretsiz başla | Evet, veritabanı/config'ten |
| **Sales-led B2B** | demo/contact formu **ve** public kayıt yok; yanında organization/team + çok rollü üyelik, SSO/2FA (tek sahipli `memberships` ya da `teams` tablosu tek başına sales-led sinyali değildir) | Demo/teklif | Takım daveti, rol yönetimi, denetim kaydı, veri dışa aktarma | Vaka/kanıt, güvenlik sayfası, demo talep sihirbazı (nitelendirme soruları), canlı iletişim | Çoğu zaman "teklif al" |
| **Enterprise / şirkete özel (CRM+ERP)** | çok sayıda iç modül (cari, stok, sözleşme), şirket özel alanlar, public kayıt yok | Güven + nitelikli talep | Yetki matrisi, raporlama, entegrasyonlar | Sektör uzmanlığı, 4-5 operasyonel acı, güvenlik/KVKK, keşif görüşmesi | Hayır |
| **Ajans / bayi (reseller)** | clients/customers alt kiracı, raporlama, devir, toplu işlem | Kayıt + ajans hikâyesi | Müşteri gruplama, müşteri raporu, müşteriye önizleme/onay linki, devir, beyaz etiket (varsa) | Marj/gelir hesabı, ajans sayfası, taşıma yardımı | Evet + ajans ekonomisi |
| **Marketplace (çift taraflı)** | iki ayrı rol (alıcı/satıcı), listing, komisyon | İki ayrı kayıt | Rol başına ayrı onboarding | Bölünmüş hero, rol başına alt sayfa | Taraf başına |
| **White-label** | tenant branding, custom domain, theme tabloları | Demo/ortaklık | Marka ayarları, alt hesaplar | "Kendi markanızla", çok şube | Teklif |
| **Hizmet vitrini (iç operasyon + portal)** | iç panel (yalnız ekip rolleri: admin/danışman) + dışa açık portföy/ilan, public kayıt yok | Hizmeti satmak (yazılımı değil) | Portal, talep formu → CRM, talep/randevu durumu, ekip raporu | Hizmetin kanıtı (portföy, danışman, sonuç), teknolojinin arka plan kanıtı, doğrudan iletişim (WhatsApp/telefon/randevu) | Hayır |
| **Yerel işletme yazılımı** | şehir/ilçe alanı ya da şehir sayfaları, randevu/rezervasyon, SMS/WhatsApp hatırlatma, tek ülke/dil | Kayıt ya da demo (işletme sahibine) | Takvim, personel, hatırlatma, işletme profili | Şehir sayfaları (yerel SEO: NAP, `LocalBusiness` JSON-LD, harita/Google Business Profile), sektör dili, doğrudan iletişim | Evet (aylık, yerel para birimi) |
| **AI wrapper / AI özelliği ağırlıklı** | model sağlayıcı SDK'sı (openai, anthropic, google-genai…), kredi/token tablosu, istem şablonları | Kayıt + deneme | Kredi/kullanım ölçümü, limit → yükseltme, çıktı geri bildirimi, veri saklama ayarı | Model sınırlarının dürüst anlatımı, örnek çıktı, **veri nereye gidiyor/ne kadar saklanıyor** (kodla doğrulanmış), mutlak doğruluk iddiası yok | Evet (kredi/kullanım) |
| **Freemium + kullanım bazlı** | plan tablosunda kota sütunları (ay başına istek/e-posta/GB), kullanım sayacı tablosu, API anahtarı | Kayıt (ücretsiz katman) | Kota sayacı, limit anında yükseltme yolu, kullanım grafiği, fatura | Ücretsiz katman sınırlarının açık yazımı, kullanım hesaplayıcı, docs = vitrin | Kullanım bazlı (koltuk değil) |
| **API / devtool** | openapi, SDK, CLI, API anahtarı tablosu, panel UI yok/az | Kayıt + doküman | API anahtarı, kullanım ölçümü, log | Kod örneği, docs, quickstart | Kullanım bazlı |
| **Mobil uygulama** | expo/react-native/flutter/ios/android | İndirme | Deep link, mağaza attribution | Store rozetleri, QR | Store içi |
| **Barındırma / altyapı** | deploy, domain, ssl, server tabloları | Kayıt | Yayın akışı, log, geri alma, durum sayfası, alan adı/DNS | Hız kanıtı (ölçülmüş), güven/yalıtım, taşıma rehberi | Evet |

## Her arketip için sorulacak "olmazsa olmaz" soru

- PLG: *Kayıt olan kişi ilk 5 dakikada ilk değeri nerede görüyor? Kanıtı hangi rota/ekran?*
- B2B/Enterprise: *Karar verici satın almadan önce kime ulaşıyor ve ne kadar sürede?*
- Ajans: *Ajans bu ürünle müşterisine ne gösterir ve ne kadar kazanır?*
- Marketplace: *Hangi taraf önce gelmeli (tavuk-yumurta)?*
- Devtool: *İlk başarılı API çağrısına kaç adım var?*
- Mobil: *Web'den indirmeye geçiş nasıl ölçülüyor?*
- Hizmet vitrini: *Ziyaretçi ilk temasa (form, WhatsApp, telefon) kaç adımda geçiyor ve o talep panelde kimin önüne düşüyor?*
- Yerel işletme: *Hangi şehir/ilçe aramalarında görünmek gerekiyor ve işletme profili (harita) kimde?*
- AI wrapper: *Kullanıcının verisi hangi sağlayıcıya gidiyor, ne kadar saklanıyor ve vitrin bunu doğru söylüyor mu?*
- Kullanım bazlı: *Kullanıcı kotaya dayandığı anda ne görüyor ve yükseltme kaç tık?*

Tür (API, mobil, pazaryeri, i18n) kod kanıtıyla ayrıca tespit edilir ve akışı değiştirir: bkz. [`product-modes.md`](product-modes.md).

## Melez ürünler

Gerçek ürünlerin çoğu birden çok arketipi birleştirir (ör. self-serve kayıt + ajans + barındırma). Teşhis:

1. `archetype_primary` = **gelir motoru**: parayı kim, hangi akıştan ödüyor? KAPI 1'de bu sorulur.
2. `archetype_secondary[]` = destekleyen modeller. Her birinin beklenen modülleri ayrı kontrol listesiyle işaretlenir (`state.json → business_model.expected_modules`), ama öncelik birincilin listesindedir.
3. Arketipler çatışıyorsa (ör. PLG "ücretsiz başla" vs ajans "deneme sitesi") bu bir bulgudur: hangi kitle hangi kapıdan girer, iki kapı da açık mı?

## Kitle ↔ desteklenen yığın uyumu

Vitrin bir kitleyi çağırıyorsa (sayfa, karşılaştırma, rakip alternatifi), o kitlenin **en yaygın ihtiyacı** kodda açık olmalı. Örnek: ajanslar çoğunlukla WordPress kurar; WordPress kapalıysa ajans sayfası ve "X alternatifi" sayfaları `KİTLE UYUMSUZ` adayıdır. Her çağrılan kitle için: en yaygın 3 ihtiyaç → kodda açık mı (kanıt) → değilse kitle sırası ya da sayfa metni değişmeli.
