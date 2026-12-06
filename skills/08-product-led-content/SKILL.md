---
name: growth-compass-product-led-content
description: Use when turning what the product really ships into content: content seeds from code-map.json (undersold approved claims, newly shipped features, calculator/lead-magnet candidates, pSEO hub topics, screens where users get stuck) become evidence-backed briefs with one numbered fact-check round, a pre-publish checklist and a handoff to a writing skill. Uses only claims the registry allows; does not write the final copy. Part of growth-compass.
---

# 08 — Ürün odaklı içerik

Girdi: `code-map.json` → `workspace.content` (`seeds[]`, `existing`, `coverage.skipped`); `02-audience-pains.md` (kitleler, acılar, delil türleri); iddia kaydı; varsa `.agents/product-marketing.md`; yalnız growth-compass'ın **kendi** reposunda `docs/rakip-repolar.md`. Kullanıcı projesinde rakip bilgisi skill 04'ün işidir; burada rakip araştırması yapılmaz.
Çıktı: `.growth-context/08-content-briefs.md`

**Ne zaman:** İsteğe bağlı. Kullanıcı içerik istediğinde ya da `undersold` tohumu varsa önerilir (orkestratör "İçerik" adımı).

**Ana kural:** İçerik yalnız kanıtlı yeteneği anlatır; kayıtta yasak ya da koşullu olan iddia, kapısı açılmadan içeriğe girmez. Bu skill metin yazmaz, **brief** yazar; yazımı uzman skill'e devreder.

## Adım 0 — Kapsam ve tohum seçimi

- `workspace.content.coverage.skipped[]` (`part: 'content:<tür>'`) bakılamayan türleri söyler. Bunlar "tohum yok" değildir, kontrol edilmemiştir; raporda ayrı satır olarak yaz (ör. "iddia kaydı yok, `undersold` türü kontrol edilmedi").
- `seeds[]` sıralıdır (`undersold`, `shipped`, `calculator`, `pseo_hub`, `stuck_screen`). `truncated > 0` ise kesilen sayıyı yaz.
- Kullanıcıya en çok 5 tohum seçtir (ya da etkileşimsiz koşuda ICE'ye göre ilk 5). Seçilmeyenler listede kalır.

## Adım 1 — Kanıt turu (yazımdan önce, tek tur)

Seçilen tohumların bütün eksik bilgileri `«DOĞRULA: …»` işaretiyle toplanır (tanım: `../00-compass-orchestrator/references/output-contract.md`). İşaretler **tek bir numaralı soru listesi** olarak kullanıcıya sorulur: tohum başına dağınık soru yok.

- Her soru: ne eksik, hangi tohum, neden brief'in ona ihtiyacı var, tahmin yok.
- Cevaplanan madde brief'e kanıt olarak girer. Cevaplanmayan `«DOĞRULA: …»` brief'te kalır ve o tohumun **yazımı başlamaz**.
- Uydurma sayı, müşteri adı, alıntı ya da karşılaştırma yok. `audience_hint` `null` ise kitle 02'den gelir; 02'de yoksa `«DOĞRULA: …»`.

## Adım 2 — Brief (tohum başına)

| Alan | İçerik |
|---|---|
| Kitle | 02'deki kitle ve rol |
| Acı | 02'deki acı; kullanıcının kendi sözcükleriyle |
| Açı | tek cümle; neden şimdi bu içerik |
| Kanıt | `dosya:satır`, commit kimliği ya da kayıt satırı (tohumun `evidence[]` alanından) |
| İzinli iddialar | yalnız kayıtta **izinli** olanlar; yasak/koşullu iddia kapı açılana kadar girmez |
| Kanal uyarlaması | tohumun `channels[]` alanı: blog, sosyal, lead magnet, yardım, changelog |
| Çağrı (CTA) ve ölçüm | tek CTA; ölçüm bir **`impact-ledger` kartı önerisi** olarak yazılır (hipotez, metrik, pencere) ve skill 05 E bölümüne bağlanır; kartı CLI açar, elle yazılmaz |

Türe özgü yükümlülükler:

- **`undersold`:** kayıtta onaylı ama vitrinde olmayan cümle. Brief önce vitrine girmesini, sonra içeriği önerir; vitrin metni skill 01/03 işidir.
- **`shipped`:** commit'in dokunduğu yüzey dosyaları kanıttır. Commit konusu iddia sayılmaz; gerçek davranışı koddan oku.
- **`calculator`:** skill 04'teki simülasyon/hesaplayıcı karar kuralı uygulanır: değer kullanıcının girdisine bağlıysa **ve** formül girdileri kodda/config'te gerçekse "gerekli"; aksi halde brief yazılmaz, "şimdilik değil" yazılır.
- **`pseo_hub`:** brief pSEO sayfasının kendisini değil, **ona bağlanan rehber ya da karşılaştırma içeriğini** hedefler. pSEO sayfasını değiştirmek skill 05 B'nin işidir.
- **`stuck_screen`:** brief yardım/nasıl-yapılır içeriğini hedefler **ve** skill 07'nin boş durum düzeltmesine not düşer: aynı ekran için eylem düğmesi önerisi 07'de, içerik burada. İçerik düzeltmenin yerine geçmez.

## Adım 3 — Tekrar

Tohumda `duplicate_of` doluysa (mevcut içerikle eşleşme, `workspace.content.existing`), brief "**güncelle mi, yeni mi?**" sorusunu sahibine sorar (karar kapısı; etkileşimsiz koşuda `decisions.md`'de `BEKLİYOR`). Varsayılan öneri güncellemedir; gerekçe: aynı konuda iki sayfa birbiriyle yarışır.

## Adım 4 — Devir

Brief, tohumun `handoff` alanındaki uzman skill'e verilir (`../../connectors/trusted-skills.json`):

| `handoff` | Uzman |
|---|---|
| `content` | `marketing-skills:content-strategy`, `social`, `lead-magnets`, `copy-editing` |
| `free-tool` | `marketing-skills:free-tools` (skill 04 kuralı geçtiyse) |
| `seo` | skill 05 B + `seo-content-brief` / `seo-cluster` |

Kurulu olmayan skill yalnız önerilir. Uzman brief'in "izinli iddialar" sütununun dışına çıkamaz.

## Adım 5 — Yayın öncesi

Her taslak `../00-compass-orchestrator/references/pre-publish.md` listesinden geçer (boş dolgu ifadeler TR/EN, kanıtsız üstünlük, sayı ya da kanıt, tekrar). Taslak dosyası projede bir dosyaysa `growth-compass check --changed <dosya>` ile iddia kaydına karşı denetlenir; kayıtta olmayan ya da yasak iddia taslağı durdurur. Sonuç `08-content-briefs.md` sonunda "yayın öncesi" satırıdır: `GEÇTİ / DURDU (neden)`.

## Çıktı yapısı

`08-content-briefs.md`: 5 satırlık özet · kapsam (atlanan türler) · kanıt turu (soru listesi + cevaplar) · tohum başına brief · açık `«DOĞRULA: …»` maddeleri · devir listesi · önerilen `impact-ledger` kartları.
