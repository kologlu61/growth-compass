# Gelir modeli: seçenekler ve karar kuralları

Bu belge, kapsam matrisindeki madde 35'in karşılığıdır. Kaynak, kapsam analizindeki 22. turdaki "Nasıl para kazanırız?" sorusudur. Konuşma beş yol saymıştı: open-core, UI kit, affiliate, danışmanlık ve sponsorluk.

Belge kendi ilkemize uyar: **uydurma sayı yok.** Gelir, fiyat ya da dönüşüm tahmini yazılmaz. Her yol bir hipotezdir. Her hipotezin ölçülecek sinyali ve "yanılıyoruz eğer" satırı vardır. Karar, sinyal gelince verilir.

## Değişmeyen sınırlar

Hangi yol seçilirse seçilsin şunlar değişmez:

- **Çekirdek MIT kalır.** Tarayıcı, skill'ler, devir tablosu ve skor kartı açık kaynaktır. Ücretli bir şey çekirdekteki bir özelliği kapatarak ya da geri çekerek yapılmaz.
- **Kod makineden çıkmaz.** Tarayıcı ağa bağlanmaz ve telemetri göndermez. Ücretli bir katman olacaksa kullanıcının açıkça başlattığı ayrı bir araç olur; varsayılan akışa sızmaz.
- **Öneri tarafsızdır.** Devir tablosundaki (`connectors/trusted-skills.json`) bir skill ya da araç, para karşılığında öne alınmaz. Ücretli ilişki varsa öneride açıkça yazılır.
- **Kullanıcı verisi satılmaz.** Skor kartı yalnız sayı içerir; paylaşmak kullanıcının kararıdır.

## Seçenekler

| Yol | Ne satılır | Çekirdekle ilişkisi | Risk | Ölçülecek sinyal | Yanılıyoruz eğer |
|---|---|---|---|---|---|
| **Danışmanlık / kurulum** | Bir ürünün pusula denetimini birlikte yürütmek, karar kapılarını sahibiyle kapatmak, ilk ölçüm kartlarını kurmak | Çekirdeği olduğu gibi kullanır | Zaman ölçeklenmez; tek kişiye bağlı | Skor kartı ya da README üzerinden gelen, adı ve sorunu belli talepler | İlk 3 ay içinde somut bir talep gelmezse |
| **Sponsorluk** | GitHub Sponsors ya da Open Collective; karşılığında yalnız teşekkür ve yol haritasında öncelikli dinlenme | Çekirdeği değiştirmez | Gelir öngörülemez; sponsorun yönlendirme beklentisi | Yıldız ve kurulum sayısının sponsor sayısına oranı | Kullanım artarken sponsor gelmiyorsa |
| **Open-core (barındırılan katman)** | Ekipler için barındırılan pano: zaman içinde drift, birden çok repo, ölçüm defterinin ortak görünümü | Çekirdek yerel ve tam kalır; barındırılan katman yalnız kullanıcının yüklediği `code-map.json` özetini okur | "Açık kaynak tuzak" algısı; bakım yükü; veri sorumluluğu | Çoklu repo (`--related`) ve `check`/`brief` kancalarını düzenli kullanan ekip sayısı; ortak pano için açık istek | Ekipler yerel çıktıyla yetiniyor ve ortak görünüm istemiyorsa |
| **UI kit / şablon** | Pusulanın önerdiği bölüm sözleşmesine uyan vitrin bileşenleri (hero, kitle sayfası, fiyat, güven) | Çekirdekten bağımsız ürün | Pazar kalabalık; growth-compass'ın asıl değeri kod ↔ vitrin denetimi, şablon değil | Skill 03 çıktısından sonra "bunu hazır bileşenle kurmak istiyorum" talebi | Talep yoksa ya da şablon pusulanın tarafsızlığını gölgeliyorsa |
| **Affiliate** | Devir tablosundaki ücretli araçlara (analitik, e-posta, SEO servisi) yönlendirme komisyonu | Öneriye para karışır | Tarafsızlık ilkesine en çok dokunan yol | — | Varsayılan olarak **önerilmez**; yalnız açık işaretle ve önerinin sırası değişmeden |

## Önerilen sıra

1. **Şimdi (npm yayınından sonra):**
   - Sponsorluk sayfası ve README'de tek satır.
   - Danışmanlık için iletişim satırı.

   Maliyetleri düşüktür ve çekirdeğe dokunmazlar.
2. **Sinyal gelirse:** Open-core barındırılan pano. Önce `code-map.json` özetinin hangi alanlarının yükleneceği belgelenir (yalnız sayılar ve kullanıcının onayladığı alanlar). Bu bir kullanıcı kararıdır ve ayrı bir tasarım belgesi gerektirir.
3. **Beklemede:** UI kit. Yalnız skill 03 kullanıcılarından açık talep gelirse.
4. **Yapılmaz:** Gizli affiliate. Açık affiliate de devir tablosunun sırasını değiştiremez.

## Karar kapısı

Her yol için karar sahibine sorulur:
- `gerekli / gereksiz / şimdilik değil`;
- gerekçe;
- ölçülecek sinyal;
- gözlem penceresi.

Karar `impact-ledger` kartı olarak açılabilir (`growth-compass ledger add --hypothesis …`). Pencere bitince sinyal okunur, "yanılıyoruz eğer" satırına bakılır ve karar yeniden verilir.
