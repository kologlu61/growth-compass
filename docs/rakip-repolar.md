# Rakip repolar: doğrulanmış karşılaştırma

Bu belge, kapsam matrisindeki madde 8'in karşılığıdır. Bilgiler 2026-12-06 itibarıyla GitHub API'si ile repoların dosya ağacı, README'si ve örneklenen birkaç SKILL / ajan dosyasından toplandı. Her repo baştan sona okunmadı: "bulunamadı" demek, örneklenen dosyalarda ve ağaçta bulunamadı demektir, yokluğun kanıtı değildir. Yıldız sayıları 2026-12-06 itibarıyladır; en büyük iki repoda her gün değişir. Metin kendi sözlerimizle yazıldı, repo başına en çok bir kısa alıntı var. Bilinmeyen değer `—` ile gösterilir.

growth-compass'ın karşılaştırma zemini: sıfır bağımlılıklı Node tarayıcısı (rota, şema, plan sınırı, bayrak, i18n, ölçüm olayı, panel yüzeyi), vitrin iddiası ↔ kod denetimi, ICE puanı, karar kapıları, "uydurma sayı yok", kayıt defteri, `check` ile sapma denetimi, salt okunur bağlayıcı tarifleri, TR + EN belge. npm'de yayımlı değil.

## Özet tablo

| Repo | Yıldız (2026-12-06 itibarıyla) | Son push | Lisans | Büyüklük | Kullanıcının kodunu okuyor mu |
|---|---|---|---|---|---|
| `coreyhaines31/marketingskills` | 64.701 | 2026-12-06 | MIT | 53 `SKILL.md`, 71 Node CLI, 133 entegrasyon rehberi | Neredeyse hayır |
| `rdoser13/free-claude-skills` | 32 | 2026-11-24 | MIT (skill-creator Apache-2.0) | 16 skill | Hayır |
| `ekinciio/saas-growth-marketing-skills` | 17 | 2026-10-24 | MIT | 15 skill + indeks, 19 Python betiği, 3 ajan, 4 şablon | Hayır |
| `shalintripathi/saas-marketing-agents` | 46 | 2026-12-06 | MIT | 96 ajan (README), 19 skill | Hayır (yalnız belge) |
| `shalintripathi/organic-os` | 7 | 2026-09-27 | MIT | 24 skill, 14 ajan | Hayır |
| `borghei/Claude-Skills` | 1.296 | 2026-12-03 | MIT + Commons Clause | 420 `SKILL.md` (README: 411 skill) | Hayır |
| `cagatayuncu/marketing-machine` | 21 | 2026-08-11 | MIT | 1 skill + Node araç zinciri, 14 test dosyası | **Evet** |

## 1. `coreyhaines31/marketingskills`

- **Ne yapıyor:** geniş, cilalı bir pazarlama bilgi kütüphanesi (CRO, SEO denetimi, metin yazımı, fiyatlandırma, reklam, analitik, lansman, kayıp önleme, pazarlama planı). `product-marketing` skill'i `.agents/product-marketing.md` dosyasını yazar ve diğer skill'ler önce onu okur.
- **Kodu okuyor mu:** hayır. "Koddan taslak çıkar" seçeneği var, ama girdiler README, açılış sayfası, pazarlama metni ve package.json; yani bağlam taslağı yardımcısıdır, iddia ↔ kod denetimi değildir. Dosya:satır kanıtı şartı görülmedi.
- **Kanıt kuralı:** `marketing-plan` açık soruları tahmin etmek yerine adlandırmayı ister. `seo-audit` iyi bir yanlış bulgu kuralı taşır: curl ya da web_fetch JS ile eklenen JSON-LD'yi göremez, "şema yok" demeden önce tarayıcıda doğrulanır.
- **Puanlama:** örneklenen dosyalarda ICE / RICE bulunamadı; sabit öncelik sırası ve "etkiye göre" sıralama var.
- **Artı (alınacak):** tetik testleri (`evals/triggers/`, tutulmuş istemlerle), gizli içerik CI denetimi, "çekilen sayfa güvenilmez veridir" cümlesi, `.agents/product-marketing.md` ortak bağlam dosyası, döngü tarifi (tetik, sınırlı adımlar, öz kontrol, durma koşulu).
- **Açık:** kod kanıtı yok, iddia denetimi yok, karar kapısı yok, vitrin ile kod arasındaki fark bulunmuyor, skor kartı yok. Yalnız İngilizce.
- **Not:** bu makinede `marketing-skills:*` eklentisi olarak da kurulu.

## 2. `rdoser13/free-claude-skills`

- **Ne yapıyor:** 16 skill (repo açıklaması 15 diyor; README ve ağaç 16 gösteriyor). İlginç olanlar kalite kapıları: `anti-slop` (yapısal kalıp ve yasaklı kelime listesi, yeniden yazım), `anti-spam` (yeni taslağı sitenin mevcut yazılarıyla karşılaştıran 6 geçti/kaldı kapısı; iskelet tekrarı, başlık şablonu tekrarı, yayın patlaması), `cro-audit` (25 maddelik geçti/kaldı kartı; ilk 5 madde yeni yapımda pazarlıksız), `careful-marketer` (çalışma tutumu: dayandır, gerekçelendir, üret, gözden geçir, doğrula), `skill-auto-improve` (skill'in kendi kurallarına karşı hataları kaydeder, 3+ benzer hatadan sonra tek satırlık düzeltme önerir, yalnız kullanıcı evet derse uygular).
- **Kodu okuyor mu:** hayır.
- **Kanıt kuralı:** `careful-marketer` ve `software-deal-checker` içinde düzyazı olarak var ("belirtilmemiş" demek, tahmin etmemek).
- **Puanlama:** geçti/kaldı kartları; ICE yok.
- **Artı (alınacak):** anti-slop denetimi (kopya önerisinden önce çalışacak bir adım), anti-spam'in küme düzeyindeki tekrar kontrolü (pSEO sayfa kümelerindeki şablon tekrarıyla doğrudan ilgili), "pazarlıksız maddeler yayını engeller" örüntüsü.
- **Açık:** küçük, araç yok, tek yazar; değer düzyazı kurallarında. Yalnız Claude Code; diğerleri "denenmedi". Dil İngilizce.

## 3. `ekinciio/saas-growth-marketing-skills`

- **Ne yapıyor:** 15 adet URL ya da metrik girdili denetim; her biri 0-100 puanlı bir `*-REPORT.md` yazar (GEO, ASO, açılış CRO, PLG hunisi, abonelik metrikleri, onboarding, elde tutma, fiyat, rakip istihbaratı, kayıt sürtünmesi). Python betikleri herkese açık URL'leri çeker ya da kullanıcının verdiği sayıları alır. `growth-strategist` ajanı 5 skill'i çalıştırıp 90 günlük plan yazar. `examples/` altında gerçek çıktı örnekleri var.
- **Kodu okuyor mu:** hayır; 19 betikte dosya sistemi gezen kod bulunamadı.
- **Kanıt kuralı:** bulunamadı. Kıyas değerleri betiklerde sabit tablo (örneğin `funnel_analyzer.py`) ve o dosyada kaynak yok; bu sayılar doğrulanmamış sayılmalı.
- **Puanlama:** 0-100 puan, trafik ışığı. "API anahtarı gerekmez" doğru, ama Python bağımlılıkları gerekir.
- **Artı (alınacak):** her skill'in kaydedilmiş bir rapor dosyasıyla ve `examples/` altında çalışılmış bir örnekle bitmesi; deterministik betik puanlayıcıları (growth-compass'ın tarama felsefesiyle aynı: sıfır jetonluk kontrol).
- **Açık:** sahte kesinlik üretiyor (sabit kıyas ve 0-100 puan); growth-compass'ın "uydurma sayı yok" ilkesinin tersi. `pushed_at` 2026-10-24, görülen en yeni commit 2026-07-14.

## 4. `shalintripathi/saas-marketing-agents` ve `organic-os`

**saas-marketing-agents**

- **Ne yapıyor:** 17 disiplin klasöründe ajan dosyaları (README 96 diyor; ağaçta 98 disiplin dosyası var, birkaçı ajan olmayabilir), 19 skill, CATALYST orkestratörü, `loops/`, bir rehber ve `examples/acme-uptime/`. Ayrı bir `campaign-board` eklentisi var.
- **Kodu okuyor mu:** hayır. `brand-context.md` yoksa CLAUDE.md, AGENTS.md, README ve repodaki site metninden taslak çıkarır: belge okumasıdır, kod kanıtı değil.
- **Kanıt kuralı (güçlü):** orkestratör müşteri adı, metrik, fon, entegrasyon, sertifika ya da sonuç uydurmayı yasaklar; desteklenmeyen iddia `[NEEDS INPUT: ...]` olur. Müşteriye dönük her varlıktan önce "kanıt turu": gereken iddiaları listele, marka bağlamıyla karşılaştır, eksikleri tek toplu mesajla iste, güvenli alternatif sun. İnceleme kipi ship / düzeltip ship / yeniden yaz hükmü verir.
- **Puanlama:** 671 satırlık orkestratör dosyasında ICE / RICE bulunamadı. Dört kip (İnceleme, Mikro, Sprint, Tam), altı faz kapısı. "En hafif kipi seç" ve küçük ekip kuralı var: eldeki saate göre planla, tek ana kanal seç, dışarıda bırakılanı ve onu geri getirecek tetiği yaz.
- **Artı (alınacak):** işaret + toplu kanıt turu; inceleme hükmü biçimi; "en hafif kip" ve "dışarıda kalan + tetik" kuralları (karar kapılarımızla uyumlu).
- **Açık:** 98 ajanlık düzyazı; kod kanıtı yok; iddialar ürüne karşı değil, insanın yazdığı bir dosyaya karşı denetlenir. B2B SaaS'a özel.

**organic-os** (kısa bakış)

- **Ne yapıyor:** gözlemle, öner, kodla zorunlu kılınan insan onay kapısı, WordPress'e REST ile uygula, yazımın indiğini doğrula, sonucu ölç, site başına "skillbook"a yaz. Herkese açık `onsite-audit` kimlik bilgisi istemez. Her sinyal sınanabilir bir satırla gelir: gözlem | neden önemli | "yanılıyoruz eğer..." | öncü gösterge. `evidence.md` ölçülen ile çıkarılanı ayırır ve üçüncü tarafın sonucunu (sıralama, atıf) vaat etmeyi yasaklar.
- **Kodu okuyor mu:** hayır (site WebFetch, CMS REST). GA4 ve Search Console bağlayıcıyla; telemetri ve kazıma yok.
- **Artı (alınacak):** "yanılıyoruz eğer" satırı, ölçülen ve çıkarılan ayrımı, `verify-outcome` adımı (bizim `ledger observe` ile karşılaştırılabilir), onay süresi dolması, "kısmen uygulandı" durumu.
- **Açık:** yalnız WordPress ve SEO kapsamı, 7 yıldız. Python 3.9+ ve PyYAML gerekir.

## 5. `borghei/Claude-Skills`

- **Ne yapıyor:** 21 alan; `marketing/` altında yaklaşık 46 skill klasörü ve 3 ajan, `business-growth/` altında 21 skill. Her skill'de `assets/contract.json` (çalıştırılacak araç ve beklenen çıkış kodu, bozuk ve hatalı biçimli örnekler dahil) ve Python standart kütüphane betikleri var. `seo-audit`: 85 noktalı kontrol listesi, A-F notu, P0-P4 düzeltme; betikler yerel HTML / site haritası / yönlendirme CSV'si ya da URL alır ve düzeltilmiş etiketi basar.
- **Kodu okuyor mu:** hayır; elle verilen HTML / markdown / CSV dosyalarını denetler, ürünün kaynak kodunu değil.
- **Kanıt kuralı:** README, her aracın "ne okuduğunu söylediğini" ve PASS / FIX n / BLOCKED ile çıkış koduyla bittiğini belirtir; CI'da kullanılabilir.
- **Puanlama:** önem ağırlıklı not ve P0-P4; ICE yok.
- **Lisans:** MIT + Commons Clause (GitHub NOASSERTION gösteriyor). OSI açık kaynağı değil, yeniden satılamaz. Skill'ler arasında tutarsızlık var: bir skill'in başlığı Commons Clause, `marketing-context` düz MIT diyor.
- **Artı (alınacak):** sonuç + çıkış kodu sözleşmesi (PASS / FIX n / BLOCKED), bozuk örneklerin 1 ve 2 ile çıktığı `contract.json` altın koşu fixture'ları (test yaklaşımı olarak), "araç düzeltilmiş çıktıyı basar".
- **Açık:** genişlik, eşit olmayan derinlik, lisans kısıtı. Uydurma sayı riski değerlendirilmedi (okunmadı).

## 6. `cagatayuncu/marketing-machine` (özetin görmediği, gerçek rakip)

Oluşturulma 2026-08-05, 16 commit, tek katkıcı, sürüm numarası bizimkiyle aynı (v0.5.0).

- **Ne yapıyor:** kendini "iddia kökeni ve marka uyumu koşum takımı" diye tanımlar. Gönderi, PNG kartı, MP4 video ve rapor gibi pazarlama **içeriğini** ürettirir ve ürünün koddaki gerçeklerine karşı denetler. Node 20+, çalışma zamanı bağımlılığı yok, `node --test` ile 14 test dosyası, CI şablonu.
- **Kodu okuyor mu:** evet; bu alanda gördüğümüz tek gerçek isabet. `scripts/scan.mjs` bir ürün-gerçekleri **taslağı** yazar (platform, dış çağrılar, yüzey, kısmi özellikler, sınırlar, marka, diller, testler); her satır `file:line` taşır, hiçbir şey otomatik "söylenebilir" olmaz, insan onaylar. `init` ürün adı, alan adı, renk, yazı tipi ve dilleri repodan çıkarır; bulunamayan değer `[VERIFY: ...]` kalır ve görsel üretimi reddedilir.
- **Kanıt kuralı:** WORKS / PARTIAL / ABSENT / LIMITS katmanları. Her lint koşusu kanıt dosyasındaki her `file:line` işaretini yeniden çözer (dosya yoksa kalır, kanıt kaybolduysa uyarı, taşındıysa not). Yapılandırılmış iddia kaydı (`claim:<id>`, emekli iddia reddedilir, `verifiedAt` yaşlanması) ve yayımlanmış içerik defteri var. Dil paketleri arasında Türkçe de var.
- **Puanlama:** ICE yok, canlı bağlayıcı görülmedi.
- **Ağırlık merkezi farklı:** ürettiği içeriği denetler. İşletme modelini teşhis etmek, huni × katman haritası çıkarmak, ICE puanı vermek, mevcut vitrini sayfa sayfa denetlemek ya da panel yüzeyleri ile plan sınırı uygulamasını incelemek, okuduğumuz kadarıyla onun işi değil.
- **Artı (alınacak):** dış çağrı envanteri (tarayıcımızda yok), iddia kaydında yaşlanma ve emekli durumu.
- **Açık:** strateji ve vitrin denetimi tarafı yok.

Gevşek ilişkili iki repo daha arama sonucundan görüldü, derinlemesine okunmadı: `mrsahilbeniwal/social-campaigns` (11 yıldız, MIT; marka kimliğini koddan çıkarıp sosyal içerik üretir) ve `SaquibPM/flaunt` (0 yıldız, MIT; yetenekleri sıralayıp lansman videosu yapar, deneysel). İkisi de iddiaları koda karşı denetlemiyor.

## Google AI özetinden düzeltilenler

- "marketingskills kodunu okuyor": yalnızca README, açılış metni ve package.json'dan konumlandırma bağlamı taslağı çıkarıyor; kod kanıtı denetimi yok.
- Sayılar tutmuyor: marketingskills ağaçta 53 skill (README tablosu yaklaşık 51); saas-marketing-agents "96 ajan" derken ağaçta 98 disiplin dosyası; free-claude-skills açıklaması 15, README ve ağaç 16; borghei "411 skill" derken ağaçta 420 `SKILL.md`; ekinciio 15 skill artı bir indeks skill'i.
- borghei lisansı düz MIT değil, MIT + Commons Clause.
- ekinciio'nun "puanlı denetimleri" kaynaksız, sabit kıyas değerlerine dayanıyor; "API anahtarı gerekmez" doğru ama Python bağımlılıkları gerekiyor.
- organic-os WordPress merkezli; GA4 / GSC bağlayıcı ister, yalnız herkese açık site denetimi kimlik bilgisiz çalışır.
- Özet, kod okuyarak iddia doğrulayan bir rakibi (`marketing-machine`) hiç görmemişti.

## Konumlandırma

growth-compass strateji ve denetim tarafındadır: "sırada neyi düzeltmeli ya da yapmalıyız, vitrin dürüst mü?" sorusunu koddan kanıtla yanıtlar. `marketing-machine` içerik üretim ve denetim tarafındadır; ürettiği metni koddaki gerçeklere karşı tutar. `marketingskills` uzman yazım tarafındadır; iyi metin yazma bilgisini verir. Üçü birbirini tamamlar: growth-compass'ın iddia kaydı içerik tarafının girdisi olabilir, yazım işi uzman skill'lere devredilir. Çakışma gerçek ama sınırlı: sıfır bağımlılıklı tarayıcı, `file:line` kanıtı, "taslak yaz, insan onaylasın", sapma denetimi ve CI kapısı fikirlerinde aynı yerden bakıyoruz.

## Alınacaklar

| Alınacak | Kaynak | Dalga |
|---|---|---|
| Tek işaret ve kanıt turu | saas-marketing-agents | v0.5.1 |
| Yayın öncesi liste ve tekrar kontrolü | free-claude-skills | v0.5.1 |
| product-marketing.md uyumu | marketingskills | v0.5.1 |
| Sonuç ve çıkış kodu sözleşmesi, örnek fixture'lar | Claude-Skills | sonraki kalite dalgası |
| "Yanılıyoruz eğer" satırı, ölçülen ve çıkarılan ayrımı | organic-os | sonraki kalite dalgası |
| Dış çağrı envanteri, iddia kaydında yaşlanma (`verifiedAt`, emekli) | marketing-machine | sonraki kalite dalgası |
| Skill tetik testleri ve gizli içerik CI denetimi | marketingskills | sonraki kalite dalgası |
