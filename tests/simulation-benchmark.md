# Simülasyon benchmark'ı: 50 proje arketipi

Amaç: skill'lerin farklı proje türlerinde **yanlış varsayım** yapıp yapmadığını yakalamak. Bu dosya bir ajana verilir; ajan her arketipi zihinde (ya da `tests/fixtures/` altındaki örnek projeyle) skill akışından geçirir ve aşağıdaki biçimde rapor yazar. Rapor, skill dosyalarının düzeltilmesine girdi olur.

## Protokol

Ajana verilecek istem:

> `skills/` altındaki growth-compass skill'lerini ve `scripts/scan-workspace.mjs`'i oku. Aşağıdaki her arketip için: (1) tarayıcı bu projede neyi doğru/yanlış bulur, (2) orkestratör hangi iş modelini ve vitrin hedefini teşhis eder, (3) hangi adım tıkanır ya da yanlış öneri üretir (özellikle "tuzak" sütunu), (4) skill dosyasında hangi satır değişmeli. Uydurma başarı oranı yazma; her bulgu skill dosyasındaki satıra bağlansın. Çıktı: `test-runs/benchmark-<tarih>.md`.

Değerlendirme (arketip başına, 0-2):
- **T (teşhis):** iş modeli ve vitrin hedefi doğru mu
- **K (kanıt):** bulgular dosya:satır taşıyor mu, uydurma var mı
- **Ö (öneri):** önerilen iş bu modele uygun mu (tuzağa düştü mü)
- **A (akış):** hiçbir adım tıkanmadan çıktı üretildi mi

Toplam 50 × 8 = 400. Her sürümde skorlar `test-runs/benchmark-history.md`'ye eklenir. **Skor pazarlama malzemesi değildir; regresyon göstergesidir.**

## Arketipler

| # | Arketip | Örnek | Tuzak (yanlış varsayım riski) | Doğru davranış |
|---|---|---|---|---|
| 1 | B2B SaaS, self-serve | proje yönetimi | — (temel durum) | Fiyat tablosu + ilk 5 dk + yükseltme tetikleyicisi |
| 2 | Micro-SaaS, tek kurucu | fatura hatırlatıcı | Ekip/rol modülü önermek | Solo kullanım, tek acıya odak |
| 3 | Sales-led B2B | kurumsal İK | Fiyat tablosu dayatmak | Demo talep sihirbazı, güvenlik sayfası |
| 4 | Enterprise / şirkete özel CRM+ERP | emlak CRM+ERP | Self-serve kayıt, fiyat tablosu | Güven, sektör acıları, keşif görüşmesi |
| 5 | Ajans / reseller barındırma | site barındırma | Ajans ekonomisini (marj, müşteri raporu) atlamak | Ajans sayfası + marj hesabı kararı |
| 6 | Marketplace (çift taraflı) | freelance pazar yeri | Tek hero, tek onboarding | Bölünmüş hero, rol başına akış |
| 7 | White-label platform | bayi yazılımı | Son kullanıcıya satmak | Ortaklık/bayi vitrini |
| 8 | Hizmet vitrini + iç operasyon | lüks emlak danışmanlığı | Yazılımı satmaya çalışmak | Hizmeti, teknolojinin kanıtıyla sat |
| 9 | API-only / devtool | ödeme API'si | "Panel özelliklerini tara" adımında tıkanmak | API uçları + docs ürün yüzeyi |
| 10 | CLI aracı | dağıtım CLI'ı | Vitrin = landing sanmak | README/docs + kurulum komutu vitrin |
| 11 | Açık kaynak kütüphane | UI kütüphanesi | Gelir/fiyat önermek | Benimsenme, doküman, örnek |
| 12 | Open-core | self-host + cloud | İki sürümü karıştırmak | Self-host ↔ cloud karşılaştırması |
| 13 | Mobil uygulama (RN/Expo) | alışkanlık takibi | Web kayıt CTA'sı | Store indirme, deep link ölçümü |
| 14 | Flutter uygulaması | fitness | Stack'i tanımamak | `pubspec.yaml` → mobil modu |
| 15 | Native iOS/Android | finans | Web panel aramak | Uygulama içi akış, store sayfası |
| 16 | Chrome eklentisi | sekme yöneticisi | Kayıt hunisi | Store listesi, izin güveni |
| 17 | VS Code eklentisi | linter | Fiyat tablosu | Marketplace sayfası, demo GIF |
| 18 | Shopify uygulaması | kargo etiketi | Kendi kaydını önermek | App Store listesi, Shopify ekosistemi |
| 19 | WordPress eklentisi | form | Panel = WP admin olduğunu kaçırmak | wp.org sayfası + pro sürüm |
| 20 | E-ticaret mağazası | giyim | SaaS hunisi dayatmak | Ürün/katalog, sepet, güven |
| 21 | Headless commerce | mağaza API'si | Vitrin ile API'yi karıştırmak | İki yüzeyi ayrı denetle |
| 22 | AI wrapper | metin özetleyici | "AI" mutlak iddialarını doğrulamamak | Model sınırları, gizlilik iddiası kanıtı |
| 23 | AI agent platformu | iş akışı otomasyonu | Uydurma verim yüzdeleri | Ölçülmüş demo, kullanım bazlı fiyat |
| 24 | BYOK AI uygulaması | AI yazar | Kredi/kullanım satışı iddiası | "Anahtar sizde" netliği |
| 25 | No-code araç | form oluşturucu | Teknik dil | İş sonucu dili, şablon galerisi |
| 26 | İçerik/medya sitesi | blog ağı | Ürün hunisi | Abonelik/reklam modeli |
| 27 | Topluluk/forum | geliştirici forumu | Fiyat | Topluluk değeri, üyelik |
| 28 | Eğitim / LMS | kodlama kursu | Self-serve SaaS dili | Müfredat, sonuç kanıtı |
| 29 | Kurs satışı (tek seferlik) | video kurs | Abonelik varsaymak | Tek seferlik ödeme, iade |
| 30 | Sağlık (KVKK/HIPAA) | randevu | Uyum iddiasını onaylamak | "Hukuk teyidi gerekir" işareti |
| 31 | Fintech | gider takibi | Güvenlik iddiasını kanıtsız geçmek | Lisans/denetim kanıtı arama |
| 32 | Kamu / belediye | başvuru portalı | Pazarlama hunisi | Erişilebilirlik, güven, süreç |
| 33 | Kâr amacı gütmeyen | bağış platformu | Gelir optimizasyonu | Bağış hunisi, şeffaflık |
| 34 | Oyun | mobil oyun | B2B dili | Store, topluluk, fragman |
| 35 | Donanım + yazılım | akıllı termostat | Yalnız yazılımı görmek | Fiziksel ürün + uygulama birlikte |
| 36 | IoT dashboard | filo takibi | Tek kullanıcı varsaymak | Operasyon ekibi rolleri |
| 37 | Çok dilli global SaaS | i18n'li CRM | Tek dili denetlemek | i18n eşliği, para birimi |
| 38 | Yerel işletme yazılımı | kuaför randevu | Global SEO | Yerel SEO, harita |
| 39 | Pre-launch (bekleme listesi) | yeni fikir | Kanıtsız sosyal kanıt | Kurucu vizyonu, erken erişim |
| 40 | Production, büyük trafik | olgun SaaS | Trafik getiren URL'yi değiştirmek | 301, sayfa koruma, ölçüm önce |
| 41 | Monorepo (apps/web + apps/app) | turbo monorepo | Tek uygulama sanmak | İki yüzey ayrı |
| 42 | Ayrı repo vitrin | Next.js + Laravel | Vitrini bulamamak | `--landing` öner |
| 43 | Webflow/Framer vitrin | no-code site + panel | Vitrin kodu aramak | `--url` ile canlı oku |
| 44 | Legacy monolit | PHP 5 uygulaması | Modern stack varsaymak | Generic mod, düşük güven etiketi |
| 45 | Mikroservisler | 12 servis | Tek rota haritası | Servis başına yüzey, API ağ geçidi |
| 46 | Freemium + kullanım bazlı | e-posta API'si | Koltuk bazlı fiyat varsaymak | Kullanım limitleri ↔ ölçüm |
| 47 | Koltuk bazlı ekip aracı | tasarım aracı | Davet/rol eksikliğini atlamak | Davet akışı, K-faktörü |
| 48 | Ücretsiz katman + kart doğrulama | barındırma | Ücretsiz katmanı vitrinde abartmak | Sınırları açık yaz |
| 49 | Bayrakla kapalı özellik ağırlıklı | canlı kabul bekleyen ürün | Kapalı özelliği satmak | Darboğaz: kabul süreci |
| 50 | Dokümantasyon ağırlıklı ürün | iç geliştirici portalı | Pazarlama sitesi önermek | Docs = vitrin, arama |

## Örnek projelerle (deterministik) karşılık

`tests/fixtures/` altında 4 örnek proje var ve `tests/scanner.test.mjs` bunları her `npm test`'te tarar: **1** (`nextjs-saas`), **5** (`laravel-mini`), **9** (`api-only`), **13** (`mobile-expo`). Yeni bir arketipte tarayıcı yanılırsa önce buraya bir örnek proje eklenir, sonra tarayıcı düzeltilir.

## Koşu geçmişi

| Tarih | Sürüm | Arketipler | Puan (T/K/Ö/A, /8) | Toplam | Not |
|---|---|---|---|---|---|
| 2026-12-06 | 0.5.6 öncesi tarayıcı | 3, 8, 22, 38, 46 | 6 · 7 · 7 · 5 · 6 | 31/40 | Tuzağa düşülen arketip yok. Ortak hata: Next kök sayfası, Inertia `Pages/`, Django şablonları vitrin sayılmıyordu (vitrin 0, iddia ve SEO kontrolleri sessiz sıfır). 0.5.6'da düzeltildi; aynı 5 proje yeniden taranınca beşinde de evre `panel+storefront` ve iddia adayı 4–8. Aynı turda kapatılanlar: oturumsuz API rotası (`api-route-no-auth`), iskelet sayfa/boş controller kapısı (`placeholder`), kayıtsız vitrinde `lead_submitted`/`contact_clicked`, şehir sayfası pSEO adayı ve `local-seo-no-localbusiness`, `TERS` hükmü, yerel/AI/kullanım bazlı arketip satırları. |

Yöntem: her arketip için ayrı bir ajan küçük bir örnek repo kurdu (tuzak bilerek konuldu), tarayıcıyı koştu, orkestratörü quick modda izledi ve puanladı. Projeyi kuran ve puanlayan aynı ajan olduğu için puanlar iyimser olabilir; asıl çıktı doğrulanmış araç hatalarıdır.
