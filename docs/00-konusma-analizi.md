# growth-compass — Google AI Modu konuşmasının analizi

- **Kaynak:** Google AI Modu sohbeti ("Yazılım Proje Pazarlama Stratejisi" dizisi), 2026-12-05, 10:20–16:37 arası, 24 kullanıcı turu
- **Yeniden kontrol (18:00):** Sohbet baştan sona tekrar okundu. 16:37'deki "growth-compass nasıl" turundan sonra **yeni tur yok**. İçerik birebir aynı, bu yüzden analiz değişmedi.
- **Amaç:** Konuşmada ortaya çıkan fikirleri tek yerde toplamak, sağlamlarını zayıflarından ayırmak, açık kararları listelemek ve uygulanabilir bir MVP çıkarmak.

---

## 1. Konuşmanın akışı

| # | Saat | Kullanıcının hamlesi | Mimariye eklenen |
|---|---|---|---|
| 1 | 10:20 | Ana brief: tanıtım sitesi ↔ panel boşluğu, iddiaları kodda doğrulamak, katmanlı site, 4-5 baş ağrısı | 4 modül: Boşluk Denetimi, Persona/Özellik Madencisi, Bilgi Mimarisi, CRO |
| 2 | 10:25 | "İş modeli anlaşılmadan olmaz; 'şunu eklersen başarıya şu kadar katkı sağlar' döngüsü" | **Adım 0: İş Modeli Keşfi** + Etki/Efor skorlaması, JTBD/AARRR/PAS |
| 3 | 10:27 | "GitHub'da açık kaynak yapacağım" | Repo iskeleti, 4 altın kural (sıfır halüsinasyon, karar kapıları, etki skoru, ana sayfa en son) |
| 4 | 10:28 | "Skill mi, npx mi?" | **Hibrit:** deterministik tarayıcı + SKILL.md beyni |
| 5 | 10:29 | "Fikir aşamasında mı, bitmiş projede mi?" | **3 evre:** Fikir / Sadece Panel / Panel + Vitrin |
| 6 | 10:30 | "Bunu daha önce yapan var mı?" | Rakip taraması: bütüncül bir araç yok |
| 7 | 10:31 | "Güçlü repoların artılarını al, açıklarını kapat" | coreyhaines31/marketingskills, rdoser13, ekinciio, shalintripathi karşılaştırması |
| 8 | 10:38 | "İçerik/Ads/SEO boşluğu?" | **Modül 05:** pSEO, JSON-LD, message match, dönüşüm olayı denetimi |
| 9 | 10:39 | "Hâlâ eksik var" | Onboarding/Aha anı, Fiyat ↔ limit kodu, Drift Guard, Güven/KVKK |
| 10 | 10:42 | "Eksik parça değil, aralarda boşluk var" | Monorepo/ayrı repo, öneriden uygulamaya (patch + TASKS.md), state dosyaları, `truth-overrides.yaml` |
| 11 | 10:45 | "Superpowers ile uyumlu mu? Node.js mi?" | Skill-first + küçük scriptler, Superpowers plan formatında çıktı |
| 12 | 10:46 | "Araca değil, disipline uyum" | **Araçtan bağımsız** ilkeler: Markdown/JSON sözleşmesi, kabul kriteri, git izolasyonu, SSOT, CI |
| 13 | 10:49 | "Ads/Meta MCP ile bağlanabiliyor" | Opsiyonel canlı telemetri katmanı (graceful degradation) |
| 14 | 10:52 | "Keyword servisleri, mevcut abonelikle terminalden" | Connector mimarisi, ek API maliyeti yok |
| 15 | 10:54 | "Hangi MCP uçlarına ihtiyaç var?" | MCP seviyeleri 0 / 1 / 2 |
| 16 | 10:57 | "Planlama → Geliştirme → Sürdürme döngüleri" | 3 ana döngü + karar kapıları 1–3 |
| 17 | 10:59 | "Her özelliğin canlıdaki gerçek dönüşümü ölçülsün" | **`impact-ledger.json`:** hipotez kartı, baseline, gözlem penceresi |
| 18 | 11:00 | "Şirketlerin çalışma şekli buna uyar mı?" | Solo/Team modları, 30 saniyelik quick-win, canlı URL desteği, engellemeyen CI |
| 19 | 11:05 | "Kalite vazgeçilmez, token feda edilir" | Deterministik ön işleme, lazy skill yükleme, state checkpoint |
| 20 | 11:07 | **Kendi acın:** "Yaptığım iş strateji haritasında nereye oturuyor?" | **Strategy Compass + Darboğaz Radarı + Fırsat Maliyeti** (ürünün kalbi) |
| 21 | 11:10 | "Stack bilgisi ve verimlilik araçları" | Stack DNA tespiti + stack'e göre araç önerisi |
| 22 | 11:11 | "Nasıl para kazanırız?" | Open-core, UI kit, affiliate, danışmanlık, sponsorluk |
| 23 | 11:21 | "Keşif nasıl olacak?" | Skill dizinleri, awesome listeleri, paylaşılabilir skor kartı, Show HN |
| 24 | 11:24 | "3. taraf skilleri önermeli mi?" | `trusted-skills.json` meta-orkestratör |
| 25 | 11:31 | "50 proje türünde simüle et" | API-only, Marketplace, Mobil, i18n uç durumları |
| 26 | 15:27 | **Emlak CRM+ERP örneği** | **Vitrin hedefi arketipi:** Self-serve / Kurumsal / White-label / Hizmet vitrini |
| 27 | 15:28 | "İlk kez mi çıkacak, production'da mı?" | Pre-launch ve Production (safe-scale) modları |
| 28 | 16:36–37 | İsim | **growth-compass** seçildi, son klasör iskeleti |

> Not: Tablo 28 satır, çünkü bazı turlar birden fazla konu açtı. Konuşmanın sonunda hiçbir dosya yazılmadı. Her turun son cümlesi "ilk dosyayı yazalım mı?" sorusuydu, yani tam 18 tur boyunca inşa ertelendi.

---

## 2. Konuşmadan çıkan sağlam değer (korunacaklar)

1. **Gerçek bir boşluk var.** Mevcut pazarlama skilleri (kurulu olan `marketing-skills` dahil) bağlamı kullanıcının elle yazmasını bekliyor ve panel kodunu okumuyor. Kodu okuyup vitrindeki iddiayı doğrulama fikri gerçekten farklılaştırıcı.
2. **Ürünün kalbi Strategy Compass.** 20. turda anlattığın acı, ürünün asıl vaadi: *"Şu an yaptığım iş haritada nereye oturuyor, en zayıf halka başka yerde mi?"* Kod-vitrin denetimi bu pusulanın bir girdisi olmalı, ürünün kendisi değil.
3. **Vitrin hedefi arketipi** (26. tur). Emlak CRM+ERP örneği, her projeye "fiyat tablosu + ücretsiz deneme" dayatmanın yanlış olduğunu gösterdi. Bu ayrım, iş modeli keşfinin en somut çıktısı.
4. **Evre × yaşam döngüsü matrisi:** Fikir / Sadece panel / Panel + vitrin ile Pre-launch / Production iki ayrı eksen. Production modunda 301 yönlendirme, geriye dönük uyumlu migration ve trafik getiren sayfalara dokunmama gibi korumalar gerekiyor.
5. **Araçtan bağımsız sözleşme:** Çıktılar düz Markdown/JSON olacak, Superpowers gibi bir araca kilitlenmeyecek. Yine de araç varsa onun formatına uyumlu plan üretilecek.
6. **İnsan onaylı karar kapıları ve `truth-overrides.yaml`:** "Bu özellik kodda yok ama 2 gün sonra çıkacak, sitede kalsın" gibi bilinçli istisnalar kayda geçecek.
7. **Kademeli derinlik:** Önce 30 saniyede en kritik 3 bulgu, ardından istenirse derin akış. Geliştirici ergonomisi açısından doğru.
8. **Engellemeyen Drift Guard:** Varsayılan olarak PR yorumu veya bilgi notu bırakır. Build'i durdurmak yalnızca `strict: true` ile açılır.
9. **Ana sayfa en son:** Önce alt sayfalar ve menü, ana sayfa en son. Senin brief'inin özgün kuralı korunmalı.

---

## 3. Kritik değerlendirme: konuşmanın zayıf noktaları

Google AI Modu her turda fikri onayladı. **"Kusursuz", "tek bir eksik kalmadı", "artık hiçbir kör nokta yok"** gibi ifadeleri en az 8 kez kullandı ve her seferinde bir sonraki turda yeni bir katman ekledi. Yani bu bir tasarım süreci değil, **kapsam birikimiydi**. Somut sorunlar:

### 3.1 Uydurma yüzdeler
"Canlı chat dönüşümü %15–25 artırır", "sandbox %30", "%35 potansiyel", "AI'ın token harcamasını %80 azaltır", "%100 deterministik" gibi rakamların hiçbiri kaynaklı değil.
**Bu, projenin kendi "sıfır halüsinasyon" ilkesiyle çelişiyor.** Etki tahmini ya kaynaklı bir benchmark aralığı (kaynak linkiyle), ya göreli bir skor (ICE 1–10), ya da `[HİPOTEZ]` etiketi taşımalı. Sabit yüzde verilmemeli. Skor kartı viral olacaksa uydurma rakam itibar riski.

### 3.2 "0 token ile %100 deterministik tarama" abartısı
- Route, şema, `package.json`, env anahtar *isimleri* ve i18n dosyaları deterministik olarak çıkarılabilir. Next.js, Laravel ve Prisma için regex ya da konvansiyon yeterli.
- Ama **"sitedeki iddia kodda var mı"** sorusu semantik bir eşleştirme. "Gerçek zamanlı raporlama" iddiasının hangi koda karşılık geldiğini bir script bilemez. Bu iş LLM'e düşer, script sadece aday kanıtları toplar.
- Plan limitlerini ve feature gating'i statik olarak bulmak framework'e göre çok değişir. Script yalnızca sinyal verir, kesin karar veremez.
- **Doğru çerçeve:** Script "kanıt dizini" üretir, LLM "hüküm" verir, hüküm dosya ve satır referansı olmadan geçersiz sayılır.

### 3.3 Atıf (attribution) iddiası bilimsel değil
`impact-ledger` içindeki öncesi/sonrası karşılaştırması nedensellik kanıtlamaz. Mevsimsellik, kampanyalar ve trafik karışımı sonucu etkiler. Küçük projelerde örneklem anlamlılığa zaten ulaşmaz. "Kaybedeni otomatik geri al" önerisi bu yüzden tehlikeli.
**Doğru çerçeve:** Defter bir *gözlem günlüğü* olmalı. Güven düzeyi (düşük/orta/yüksek) ve örneklem büyüklüğü yazılmalı. Geri alma kararı insanda kalmalı. Gerçek A/B testi varsa ayrıca işaretlenmeli.

### 3.4 Kapsam patlaması
Son durumda listede şunlar var: 6 skill, CLI, Drift Guard, CI/GitHub Action, MCP connector'ları, impact ledger, strategy map, solo/team modları, stack önerici, 3. taraf skill registry, i18n, mobil, API-only, marketplace, white-label, production güvenliği, monetizasyon ve viral kart. **Bu tek kişilik bir v1 için değil, 12 aylık bir yol haritası için yeterli.** En büyük risk hiç yayınlanamamak.

### 3.5 Gerçekçi olmayan teknik varsayımlar
- **"Ortamdaki aktif MCP'leri otomatik algıla":** Bir Node scripti çalışan MCP oturumlarını göremez. Yalnızca config dosyalarını okuyabilir (`.mcp.json`, `~/.claude.json`, `.cursor/mcp.json`). Gerçek kullanılabilirliği ancak ajan, kendi araç listesine bakarak bilir. Bu kontrol skill içinde yapılmalı.
- **Production tespiti için `.env` okumak:** Gizli bilgileri okumak güvenlik ve güven sorunu yaratır. Yalnızca anahtar *isimleri* okunmalı, değerler asla okunmamalı.
- **Canlı URL tarama:** Webflow/Framer siteleri için gerekli, ancak fetch, render ve robots kurallarına uyum ayrı bir iş kalemi.

### 3.6 İç çelişkiler
- **Affiliate linkli araç önerisi** ile **"kanıta dayalı, tarafsız danışman"** kimliği çatışıyor. Kullanıcı önerinin komisyon için mi yapıldığını sorgular. Affiliate olacaksa öneri motorundan ayrı ve açıkça etiketli olmalı. En iyisi v1'de hiç olmaması.
- **"Otonom büyüme mühendisi"** ile **"her adımda insan onayı"** arasında seçim yapılmalı. Konuşmanın son hali insan onaylı yönde; "otonom" söylemi README'den çıkarılmalı.
- **`trusted-skills.json` ile tek komutla 3. taraf kurulum** bir tedarik zinciri riski. "Güvenilir" etiketini kim, nasıl denetleyecek? v1'de bu yalnızca öneri ve link olmalı, otomatik kurulum yapılmamalı.

### 3.7 Doğrulanmamış rakip iddiaları
`coreyhaines31/marketingskills` gerçek ve bu makinede kurulu (`marketingskills` marketplace). Diğer repoların (rdoser13, ekinciio, shalintripathi, borghei) içeriği ve kalitesi Google AI'ın özetinden ibaret, henüz doğrulanmadı. Rakip analizi yeniden ve elle yapılmalı.

**Doğrulandı (2026-12-06):** bkz. `docs/rakip-repolar.md`.

---

## 4. Senin brief'inden kaybolan ya da sulanan noktalar

İlk mesajındaki bazı somut istekler konuşma ilerledikçe arka plana düştü:

| Brief maddesi | Konuşmadaki akıbeti |
|---|---|
| 1c. "Statik mi, DB'den mi beslenmeli? **Kullanıcı kararı mı, yoksa olması gereken önerisiyle mi**" | Statik/dinamik tespiti kaldı. Ama **karar formatı** (öneri + gerekçe + kullanıcı seçimi) tanımlanmadı. |
| 2. "Panel özelliklerini **hedef kitle bazında en ince ayrıntısına kadar**" | "Persona extractor" diye geçti. Rol/izin matrisi (admin/danışman/müşteri) ve ekran bazlı envanter şablonu çıkmadı. |
| 3a. "Önce **sayfa tasarım ağı**, menü, ana sayfa en son. Hero'da en büyük vaat → 1. kitle → alt kitle, **özellik + fayda mutlaka**" | Korundu, ama ana sayfa bölüm sözleşmesi (her bölümde kitle + acı + özellik + fayda + kanıt) yazılmadı. |
| 3b. "İddiaya ihtiyaç var mı, rakip karşılaştırması gerekiyor mu, **simülasyon** gerekiyor mu, **A/B** gerekiyor mu" | Bunlar listelendi, ama **ne zaman gerektiğini söyleyen karar kuralları** yazılmadı. |
| 3c. "4-5 baş ağrısı **somut delillerle**" | "Delil" türleri (kod kanıtı, veri kanıtı, müşteri sözü, demo, vaka) tanımlanmadı. |
| 3d. "**Mevcut pazarlama skilleri baz alınarak**" | Repolar karşılaştırıldı, ama **hangi mevcut skile neyin devredileceği** eşlenmedi. Bu makinede zaten kurulu olanlar şunlar: `marketing-skills` (copywriting, site-architecture, cro, pricing, competitors, ab-testing, free-tools, product-marketing…), `is-gelistirme-sistemi` (rakip-analizi, is-modeli, marka-kimligi, sistem-haritasi…), `seo-*`, `superpowers`, `impeccable`. growth-compass bunların **önüne oturan bir orkestratör** olabilir ve tekerleği yeniden icat etmesi gerekmez. |

---

## 5. Netleştirilmiş konumlandırma (öneri)

> **growth-compass**, kod tabanını okuyup ürünün *gerçekte ne yaptığını* çıkaran, bunu iş modeli ve vitrin vaadiyle çarpıştıran, ardından "şu an yaptığın iş haritada nerede, en zayıf halka nerede" sorusuna kanıtlı cevap veren, araçtan bağımsız bir skill paketidir. Pazarlama işinin kendisini mevcut uzman skillere devreder.

Üç katman halinde:
1. **Gerçeklik (Truth):** Kod, şema ve vitrinden çıkarılan kanıtlı ürün envanteri ile iddia ↔ kod matrisi.
2. **Pusula (Compass):** İş modeli ve vitrin hedefi arketipi, huni/katman haritası, darboğaz ve fırsat maliyeti, öneriler ve kararlar.
3. **Devir (Handoff):** Onaylanan kararları uzman skillere (copywriting, site-architecture, cro, seo, superpowers:writing-plans…) veya `TASKS.md` dosyasına devretmek.

MCP telemetrisi, Drift Guard CI, impact ledger ve 3. taraf registry daha sonraki fazlarda gelir.

---

## 6. Önerilen MVP (v0.1) kapsamı

**v0.1'e girecekler:**
- `scripts/scan.mjs` (sıfır bağımlılık): stack DNA, topoloji (monorepo/ayrı/URL), route ve sayfa listesi, şema tabloları, i18n dosyaları, statik sayı/fiyat adayları, MCP config *isimleri*. Çıktı: `.growth-context/code-map.json`. **İlk hedef stack'ler:** Next.js, Laravel, Prisma/SQL migration'ları; geri kalanı "generic" modda.
- `skills/growth-compass/SKILL.md` (orkestratör): evre ve yaşam döngüsü tespiti, iş modeli ve vitrin hedefi arketipi soruları, karar kapıları, state dosyaları.
- `01-truth-audit`: iddia ↔ kanıt matrisi (dosya ve satır zorunlu), statik/dinamik önerisi, `truth-overrides.yaml`.
- `02-audience-and-pains`: rol/izin matrisi, kitle başına özellik ve fayda envanteri, kanıt türü etiketli 4–5 baş ağrısı.
- `03-site-map`: sayfa ağı ve menü, ana sayfa bölüm sözleşmesi (en son), her sayfa için "iddia/rakip/simülasyon/A/B gerekli mi" karar kuralları.
- `strategy-map.md` çıktısı: pusula görünümü, en zayıf 3 halka, önerilen sıra.
- Mevcut pazarlama skillerine **devir tablosu**.

**Sonraki fazlara kalacaklar:** MCP canlı telemetri, impact ledger, Drift Guard/CI, npx paketleme, 3. taraf registry, mobil/API-only/marketplace özel modları, monetizasyon.

**Dogfooding:** İlk gerçek test, senin **Emlak CRM+ERP** projen olsun. Kurumsal vitrin hedefi, rol yoğunluğu ve production evresi sayesinde en zorlu ve en öğretici senaryo bu. İkinci test olarak bilinçli olarak farklı bir proje seçilmeli: küçük, self-serve bir SaaS.

---

## 7. Senin vermen gereken kararlar

1. **v0.1 kapsamı:** Yukarıdaki dar kapsam mı, yoksa konuşmadaki geniş kapsam mı?
2. **Dil:** Skill dosyaları ve README İngilizce mi (GitHub erişimi için), Türkçe mi, iki dilli mi? Önerim: kod ve skill İngilizce, çıktılar kullanıcının dilinde.
3. **İlk hedef stack'ler:** Emlak projen hangi stack'te? Tarayıcı önce onu desteklemeli.
4. **Mevcut skillere bağımlılık:** `marketing-skills` gibi paketler varsa onlara devretmek, yoksa minimal bir iç yedek kullanmak, bu yaklaşım uygun mu?
5. **Etki skorlaması:** Yüzde yerine ICE (1–10) + `[HİPOTEZ]` + kaynak zorunluluğu kuralını kabul ediyor musun?
6. **İsim:** `growth-compass`. npm'de **boş** (2026-12-05 kontrolü: 404). GitHub org/kullanıcı adı ve npm adı erkenden rezerve edilmeli.

---

## 8. Önerilen sonraki adım

1. Bu analizdeki kararları netleştirmek (Bölüm 7).
2. `superpowers:brainstorming` ile v0.1'in kısa bir **tasarım dokümanını** yazmak (`docs/specs/`).
3. Emlak CRM+ERP reposunu **salt okunur** inceleyip gerçek bir `code-map.json` örneği çıkarmak. Böylece şema, hayali değil gerçek veriden tasarlanır.
4. Ardından tarayıcı ve orkestratör yazılır, ilk dogfooding turu yapılır.
