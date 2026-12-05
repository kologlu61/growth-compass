# İş modeli arketipleri: beklenen modüller ve vitrin hedefi

Her satır bir **beklenti**, kural değil. Kodda yoksa bulgu olur ("beklenen modül eksik"); kullanıcı reddederse `truth-overrides.yaml`'a gerekçesiyle yazılır. Etki ICE ile puanlanır; yüzde verilmez.

| Arketip | Tanıma sinyalleri (kod) | Vitrin hedefi | Panelde beklenen modüller | Vitrinde beklenen | Fiyat tablosu |
|---|---|---|---|---|---|
| **Self-serve SaaS (PLG)** | public kayıt rotası, plans tablosu, kart/ödeme akışı, deneme/ücretsiz katman | Kayıt | Kayıt sonrası ilk 5 dk akışı, boş durum ekranları, örnek veri, yükseltme tetikleyicisi (limit uyarısı), plan limitlerinin kodda zorlanması | Hero vaat + ölçülmüş kanıt, fiyat, SSS itirazları, ücretsiz başla | Evet, veritabanı/config'ten |
| **Sales-led B2B** | organization/team tabloları, rol/izin, SSO/2FA, demo/contact formu | Demo/teklif | Takım daveti, rol yönetimi, denetim kaydı, veri dışa aktarma | Vaka/kanıt, güvenlik sayfası, demo talep sihirbazı (nitelendirme soruları), canlı iletişim | Çoğu zaman "teklif al" |
| **Enterprise / şirkete özel (CRM+ERP)** | çok sayıda iç modül (cari, stok, sözleşme), şirket özel alanlar, public kayıt yok | Güven + nitelikli talep | Yetki matrisi, raporlama, entegrasyonlar | Sektör uzmanlığı, 4-5 operasyonel acı, güvenlik/KVKK, keşif görüşmesi | Hayır |
| **Ajans / bayi (reseller)** | clients/customers alt kiracı, raporlama, devir, toplu işlem | Kayıt + ajans hikâyesi | Müşteri gruplama, müşteri raporu, müşteriye önizleme/onay linki, devir, beyaz etiket (varsa) | Marj/gelir hesabı, ajans sayfası, taşıma yardımı | Evet + ajans ekonomisi |
| **Marketplace (çift taraflı)** | iki ayrı rol (alıcı/satıcı), listing, komisyon | İki ayrı kayıt | Rol başına ayrı onboarding | Bölünmüş hero, rol başına alt sayfa | Taraf başına |
| **White-label** | tenant branding, custom domain, theme tabloları | Demo/ortaklık | Marka ayarları, alt hesaplar | "Kendi markanızla", çok şube | Teklif |
| **Hizmet vitrini (iç operasyon + portal)** | iç panel + dışa açık portföy/ilan | Hizmeti satmak (yazılımı değil) | Portal, talep formu → CRM | Hizmetin kanıtı, teknolojinin arka plan kanıtı | Hayır |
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

Tür (API, mobil, pazaryeri, i18n) kod kanıtıyla ayrıca tespit edilir ve akışı değiştirir: bkz. [`product-modes.md`](product-modes.md).

## Melez ürünler

Gerçek ürünlerin çoğu birden çok arketipi birleştirir (ör. self-serve kayıt + ajans + barındırma). Teşhis:

1. `archetype_primary` = **gelir motoru**: parayı kim, hangi akıştan ödüyor? KAPI 1'de bu sorulur.
2. `archetype_secondary[]` = destekleyen modeller. Her birinin beklenen modülleri ayrı kontrol listesiyle işaretlenir (`state.json → business_model.expected_modules`), ama öncelik birincilin listesindedir.
3. Arketipler çatışıyorsa (ör. PLG "ücretsiz başla" vs ajans "deneme sitesi") bu bir bulgudur: hangi kitle hangi kapıdan girer, iki kapı da açık mı?

## Kitle ↔ desteklenen yığın uyumu

Vitrin bir kitleyi çağırıyorsa (sayfa, karşılaştırma, rakip alternatifi), o kitlenin **en yaygın ihtiyacı** kodda açık olmalı. Örnek: ajanslar çoğunlukla WordPress kurar; WordPress kapalıysa ajans sayfası ve "X alternatifi" sayfaları `KİTLE UYUMSUZ` adayıdır. Her çağrılan kitle için: en yaygın 3 ihtiyaç → kodda açık mı (kanıt) → değilse kitle sırası ya da sayfa metni değişmeli.
