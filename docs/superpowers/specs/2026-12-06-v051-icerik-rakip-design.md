# v0.5.1 "Ürün odaklı içerik ve rakip repolar": tasarım (taslak, 2026-12-06)

Bu dalga kapsam matrisindeki iki maddeyi karşılar:
- **Madde 12:** ürün odaklı içerik. Blog ve sosyal medyada panel kanıtı, lead magnet.
- **Madde 8:** piyasadaki repoların artısını almak, açığını kapatmak.

Sıra: v0.5.0'dan sonra. Kullanıcı yaklaşım 1'i seçti: tarayıcı içerik tohumu çıkarır, skill brief yazar, yazımı uzman skill'lere devreder. Rakiplerden üç alım da bu dalgaya girer.

## Niyet

**İçerik.** Ürünün en inandırıcı içeriği kodunda durur, ama kimse onu içeriğe çevirmez:
- yeni çıkan bir özellik;
- kayıtta izinli olduğu hâlde vitrinde hiç anılmayan bir yetenek (ürün olduğundan küçük satılıyor);
- gerçek fiyat ve limit tablosundan hesaplanabilecek bir maliyet aracı;
- kullanıcının takıldığı boş ekran.

Pazarlama skill'leri iyi metin yazar, ama neyi yazacaklarını ve hangi kanıtla yazacaklarını bilmezler. Bu dalga kanıtlı içerik **tohumlarını** koddan çıkarır. Her tohum bir brief'e dönüşür. Brief yalnız onaylı iddiaları kullanır; eksik bilgiyi uydurmaz, tek seferlik bir "kanıt turu" sorusuna çevirir. Asıl yazımı kurulu uzman skill'lere bırakır.

**Rakipler.** Kapsam analizi, rakip bilgisinin Google AI özetinden geldiğini ve doğrulanmadığını not etmişti. 2026-12-06'da beş repo ve bir arama dosyalardan doğrulandı. Özetin görmediği, koddan kanıt toplayan bir rakip bulundu. Bulgular kaynaklı ve tarihli bir belgeye geçer; alınacaklar dalgalara bağlanır.

## Hedefler

**Tarayıcı.** `code-map.json` → `workspace.content` alanı eklenir:
- `seeds[]`: beş türde içerik tohumu, her biri kanıtıyla.
- `existing[]`: mevcut içerik başlıkları; tekrar kontrolü için.
- `coverage.skipped`.

**Yeni skill `08-product-led-content`.** Tohumları brief'e çevirir:
- yalnız onaylı iddiaları kullanır;
- en başa tek bir kanıt turu koyar;
- yayın öncesi kontrol listesinden geçirir;
- yazımı uzman skill'lere devreder.

**Yeni devir.** `content`: `marketing-skills:content-strategy`, `marketing-skills:social`, `marketing-skills:lead-magnets`, `marketing-skills:copy-editing`. Devir sayısı 15'ten 16'ya çıkar; bu bir kullanıcı kararıdır.

**Rakiplerden alınan üç şey:**
- **Tek işaret ve kanıt turu.** Eksik bilgi işareti tek biçimdir: `«DOĞRULA: …»`. Yazım başlamadan önce bütün işaretler numaralı **tek** bir soru listesinde toplanır. Bu `output-contract.md`'de tanımlanır; skill 05 ve skill 08 uygular.
- **Yayın öncesi kontrol listesi.** Yeni dosya: `skills/00-compass-orchestrator/references/pre-publish.md`. Metni growth-compass yazar, başka repodan kopyalanmaz. Kapsam:
  - boş dolgu ifadeler (TR ve EN);
  - kanıtsız üstünlük iddiası;
  - her iddiada sayı ya da kanıt;
  - mevcut içerikle tekrar;
  - taslağın `growth-compass check --changed` ile iddia kaydına karşı denetlenmesi.
- **marketingskills uyumu.** `.agents/product-marketing.md` varsa girdi olarak okunur (tarayıcı zaten buluyor). Yoksa ya da eskiyse, orkestratör pusula çıktılarından bu dosyanın bölüm başlıklarıyla bir **taslak** önerir. Yazmadan önce karar kapısı vardır, çünkü dosya kullanıcının reposuna yazılır.

**Madde 8.** Yeni `docs/rakip-repolar.md`:
- altı repo: yıldız, son güncelleme, lisans, gerçekte ne yaptığı, kodu okuyup okumadığı, artı ve açık. Her bilginin dosya kaynağı ve tarihi vardır.
- "Google AI özetinden düzeltilenler" bölümü;
- "alınacaklar" tablosu: madde ve hangi dalgaya bağlandığı.

**Belgeler ve sürüm.** Matriste madde 8 ve 12 ✅. README'lerde kısa bölümler. Sürüm 0.5.1.

## Hedef dışı

- Bitmiş blog yazısı, gönderi, görsel ya da video üretmek. Bunlar uzman skill'lerin ve içerik üretim araçlarının işidir.
- Yayınlama ve zamanlama (sosyal medya bağlayıcısı yok).
- Anahtar kelime hacmi (yalnız bağlayıcı varsa, skill 05 üzerinden).
- Rakip repoların kodunu ya da metnini kopyalamak.
- Test sözleşmesi, dış çağrı envanteri, "yanılıyoruz eğer" satırı, tetik testleri. Bunlar belgede sonraki dalgalara yazılır.

## Anti-hedefler

- **Kanıtsız tohum.** Her tohumun en az bir kanıtı (`dosya:satır`, commit kısa kimliği ya da kayıt satırı) olmalıdır.
- **Onaylanmamış iddiayı içeriğe taşımak.** Kayıtta yasak ya da koşullu olan bir iddia brief'e "kanıt" olarak giremez.
- **Sessiz sıfır.** Commit geçmişi okunamıyorsa ya da kayıt yoksa ilgili tohum türü kapsama yazılır.
- **Özel bilgi sızıntısı.** Tohumlar `code-map.json`'a girer ve bu dosya yereldir. Skor kartı tohum **sayısını** gösterebilir; başlık göstermez. Commit mesajları kart, rozet ve `scorecard.md` dosyalarına asla girmez.
- **Tekrar içerik.** Mevcut başlığa çok benzeyen tohum "tekrar adayı" diye işaretlenir.

## Yaklaşımlar

1. **Tarayıcı tohum çıkarır, skill brief yazar, uzman skill yazar (seçildi).**
2. **İçeriği growth-compass üretir (reddedildi).** marketingskills ve marketing-machine ile çakışır; analizdeki "tekerleği yeniden icat etme" ilkesine aykırıdır.
3. **Yalnız skill metni (reddedildi).** Sonuç koşudan koşuya değişir; "aynı girdi, aynı sonuç" kararına aykırıdır.

## Tasarım

### 0. Ortak kurallar

- Yeni modül `scripts/lib/content.mjs` saftır. Girdisi tarama çıktısıdır: workspace nesnesi ve git ham verisi. Dosya okumaz; tek istisna mevcut içerik başlıkları için verilen `rd` okuyucusudur.
- Kanıt dışı yollar `isEvidencePath` ve `TEST_CODE` ile belirlenir.
- Tohum kimliği: `<tür>:<anahtar>`, deterministik.
- En çok 30 tohum tutulur; kesilen sayı `truncated` alanına yazılır.
- Sıra:
  1. `undersold`
  2. `shipped`
  3. `calculator`
  4. `pseo_hub`
  5. `stuck_screen`

  Tür içinde kanıt sayısına göre azalan, eşitlikte anahtara göre alfabetik dizilir.
- Kapsam kaydı: `{ part: 'content:<tür>', reason }`. `panel_surfaces.coverage.skipped` listesine de eklenir. `panel-coverage-gap` süzgeci `!/^(mode|seo|content):/` olur. Kartın `skipped` sayımı `content:` önekini de ayna sayar, yani saymaz.

### 1. Tohum türleri (`contentSeeds`)

Her tohum şu alanları taşır: `{ id, kind, key, title_hint, audience_hint: null, evidence: string[], channels: string[], handoff, duplicate_of?: string }`.

**`undersold`: ürün olduğundan küçük satılıyor**
- Kaynak: `registry_coverage.approved_not_on_site[]`.
- Anahtar: kayıt kimliği. `title_hint`: kayıt cümlesinin ilk 120 karakteri.
- Kanal: blog, social, storefront. Devir: `content`.
- Kayıt yoksa tür kapsama yazılır: "iddia kaydı yok".

**`shipped`: yeni çıkan özellik**
- Kaynak: son 14 günün commit'leri. Tarayıcı zaten `git log --since=14.days --name-only` çıktısını okuyor; bu ham veri modüle verilir.
- Seçim şartları:
  - commit konusu konvansiyonel `feat` (`feat:` ya da `feat(kapsam):`) ile başlar; ya da büyük/küçük harf duyarsız `add|added|ekle|eklendi|yeni|new` sözcüklerinden biriyle başlar;
  - **ve** değişen dosyalardan en az biri panel ya da vitrin yüzeyindedir.
- Anahtar: commit kısa kimliği. `title_hint`: konu, ilk 120 karakter. Kanıt: kısa kimlik ve en çok 3 yüzey dosyası.
- Kanal: social, changelog, blog. Devir: `content`.
- Git yoksa ya da commit yoksa tür kapsama yazılır.

**`calculator`: lead magnet ya da hesaplayıcı adayı**
- Şart:
  - fiyat ve plan kaynağı var: `pricing.plan_tables` ya da `pricing.plan_config_files` boş değil;
  - **ve** en az iki limit sütunu ya da sembolü var: `limit_enforcement` uzunluğu ≥ 2, ya da sayısı ≥ 2 olan `limit_symbols`.
- Tek tohum üretir. Anahtar: `pricing`. Kanıt: plan tablosu ya da config dosyası ve ilk 3 limit.
- Kanal: lead_magnet, free_tool. Devir: `free-tool` (mevcut devir).
- Skill 04'teki simülasyon/hesaplayıcı karar kuralı uygulanır: girdiler kodda gerçek olmalıdır.

**`pseo_hub`: varlık merkezli içerik kümesi**
- Kaynak: `seo.pseo.items` içinde `published === true` ve `public === 'kanıtlı'` olan adaylar.
- Anahtar: varlık adı. Kanal: blog (küme ya da merkez sayfa). Devir: `seo`.
- Bu tür tohumun pSEO sayfasını değil, ona bağlanan rehber ya da karşılaştırma içeriğini hedeflediği brief'te açıkça yazılır.

**`stuck_screen`: kullanıcının takıldığı ekran**
- Kaynak: `panel_surfaces.empty_states[]` içinde eylemi olmayan boş durumlar. Bu, v0.4 `panel-empty-no-action` kuralıyla aynıdır.
- Anahtar: sayfa dosyası. Kanal: help, onboarding email, blog (nasıl yapılır).
- Devir: `content`. Brief, skill 07'nin boş durum düzeltmesine de not düşer.

### 2. Mevcut içerik ve tekrar kontrolü (`existingContent`)

- Kaynak: v0.5 koleksiyon kuralına uyan Markdown klasörleri (en az 5 dosya; `content/`, `posts/`, `blog/`, `docs/`, `guides/` altında, kök `docs/` hariç) ve landing reposundaki aynı klasörler.
- Başlık sırası:
  1. ön bilgideki `title:`;
  2. yoksa ilk `# ` başlığı;
  3. yoksa dosya adı.
- En çok 200 başlık. Okunamayan dosya atlanır; sayısı kapsama yazılır.
- Tekrar adayı: tohumun `title_hint` ya da anahtar sözcükleri ile bir başlık arasında, 3 harften uzun sözcük kümelerinin Jaccard benzerliği ≥ 0.5 ise `duplicate_of: <başlık>` yazılır. Tohum silinmez.

### 3. Çıktı ve sinyal

- `workspace.content = { seeds, truncated, existing: { count, titles }, coverage: { skipped } }`.
- Yeni sinyal yok. İçerik bir sorun değil, fırsattır. Orkestratör tohumları "İçerik" adımında kullanır.
- Özet (`code-map.summary.md`) `## İçerik tohumları` bölümünü alır:
  - tür başına sayı;
  - tür başına en çok 3 tohum, `title_hint` ile;
  - mevcut içerik sayısı;
  - kapsam.

  Özet yereldir.
- Skor kartı: yeni satır `içerik tohumu: N`. Bu bir sayıdır; başlık yazılmaz. Mevcut gizlilik testleri commit konusunun kartta geçmediğini de doğrular.

### 4. Skill 08: `skills/08-product-led-content/SKILL.md`

**Girdi:**
- `code-map.json` → `workspace.content`;
- `02` (kitleler, acılar, delil türleri);
- iddia kaydı;
- `.agents/product-marketing.md` (varsa);
- `docs/rakip-repolar.md` (yalnız growth-compass'ın kendi reposunda; kullanıcı projesinde rakip bilgisi skill 04'ün işidir).

**Çıktı:** `.growth-context/08-content-briefs.md`.

**Akış:**
1. **Kanıt turu.** Seçilen tohumların bütün `«DOĞRULA: …»` maddeleri tek bir numaralı soru listesi olarak kullanıcıya sorulur. Cevaplanmayanlar brief'te kalır; yazım başlamaz.
2. **Brief.** Her tohum için:
   - kitle (02'den);
   - acı;
   - açı;
   - kanıt (`dosya:satır`, commit, kayıt satırı);
   - yalnız kayıtta **izinli** iddialar;
   - kanal uyarlaması (blog, sosyal, lead magnet, yardım);
   - çağrı (CTA) ve ölçüm. Ölçüm `impact-ledger` kartı önerisidir; skill 05 E bölümüne bağlanır.
3. **Tekrar.** `duplicate_of` alanı doluysa, brief "güncelle mi, yeni mi" kararını sahibine sorar.
4. **Devir.** Brief, tohumun `handoff` alanındaki uzman skill'e verilir: content-strategy, social, lead-magnets, free-tools ya da seo.
5. **Yayın öncesi.** Taslak `references/pre-publish.md` listesinden geçer. Taslak dosyası `growth-compass check --changed <dosya>` ile iddia kaydına karşı denetlenir.

**Ana kural:** İçerik yalnız kanıtlı yeteneği anlatır. Kayıtta yasak ya da koşullu olan iddia, kapısı açılmadan içeriğe girmez.

### 5. Orkestratör ve sözleşme

- Orkestratör akışına "İçerik" adımı (08) eklenir. Bu adım isteğe bağlıdır; kullanıcı içerik istediğinde ya da `undersold` tohumu varsa önerilir.
- `output-contract.md`:
  - **İşaret ve kanıt turu tanımı:** `«DOĞRULA: …»` tek biçimdir. `[NEEDS INPUT]` gibi başka biçimler kullanılmaz.
  - **`content` alanı.**
  - **`product-marketing.md` eşlemesi.** Pusula çıktılarından şu bölümlere taslak çıkarılır:
    - Product Overview ← state ve 01;
    - Target Audience, Personas ve Problems ← 02;
    - Competitive Landscape ← 04;
    - Proof Points ← kayıtta doğrulanmış iddialar;
    - Goals ← strategy-map.
- Dosya kullanıcının reposuna **yalnız karar kapısıyla** yazılır. Varsa önce fark gösterilir; marketingskills'in `## Changelog` bölümüne satır eklenir.
- Skill 05 kanıt turunu uygular. Skill 03 ve 04'te `«DOĞRULA»` biçimi zaten var mı denetlenir; farklı biçim varsa birleştirilir.

### 6. `docs/rakip-repolar.md` (madde 8)

- Kaynak: 2026-12-06 doğrulaması, `gh api` ile dosyalardan. Ham notlar kontrolcünün geçici klasöründedir ve repoya girmez.
- Altı repo:
  - `coreyhaines31/marketingskills`
  - `rdoser13/free-claude-skills`
  - `ekinciio/saas-growth-marketing-skills`
  - `shalintripathi/saas-marketing-agents` ve `organic-os`
  - `borghei/Claude-Skills`
  - `cagatayuncu/marketing-machine`
- Her repo için: yıldız ve tarih, lisans, büyüklük, ne yaptığı, kodu okuyor mu, kanıt kuralı, puanlama, artı (alınacak), açık. Kısa ve kendi sözlerimizle yazılır; alıntı en çok bir kısa cümledir.
- "Konumlandırma" paragrafı:
  - growth-compass strateji ve denetim tarafındadır;
  - marketing-machine içerik üretim ve denetim tarafındadır;
  - marketingskills uzman yazım tarafındadır;
  - birbirlerini tamamlarlar.
- "Alınacaklar" tablosu, her satır bir dalgaya bağlanır:

| Alınacak | Kaynak | Dalga |
|---|---|---|
| Tek işaret ve kanıt turu | saas-marketing-agents | v0.5.1 |
| Yayın öncesi liste ve tekrar kontrolü | free-claude-skills | v0.5.1 |
| product-marketing.md uyumu | marketingskills | v0.5.1 |
| Sonuç ve çıkış kodu sözleşmesi, örnek fixture'lar | Claude-Skills | sonraki kalite dalgası |
| "Yanılıyoruz eğer" satırı, ölçülen ve çıkarılan ayrımı | organic-os | sonraki kalite dalgası |
| Dış çağrı envanteri, iddia kaydında yaşlanma (`verifiedAt`, emekli) | marketing-machine | sonraki kalite dalgası |
| Skill tetik testleri ve gizli içerik CI denetimi | marketingskills | sonraki kalite dalgası |

- Matristeki madde 8 satırı belgeye bağlanır. Kapsam analizindeki §3.7 notu "doğrulandı (2026-12-06)" olarak güncellenir.

### 7. Fixture'lar ve testler

**Fixture (plan kararı, yapanın seçimi):** yeni `content-saas` fixture'ı yerine mevcut `laravel-mini`, `panel-mini`, `seo-next` ve `seo-none` kullanılabilir; mevcut içerik testi geçici kopyaya yazılan Markdown dosyalarıyla yapılır. Aşağıdaki durumların hepsi kapsanmalıdır.

**Kapsanacak durumlar:**
- iddia kaydı: en az 5 satır, biri izinli olup vitrinde geçmiyor;
- plan tablosu migration'ında iki limit sütunu;
- panel sayfasında eylemsiz boş durum;
- `content/blog/` altında 5 yazı; biri, tohum başlığına çok benzeyen bir başlık taşıyor.

**`shipped` testi:** Fixture git kullanmaz. Saf fonksiyona elle verilen ham `git log` metniyle test edilir:
- `feat:` commit'i panel dosyasına dokunuyor → tohum;
- `fix:` commit'i → tohum değil;
- `feat:` commit'i yalnız test dosyasına dokunuyor → tohum değil.

**Diğer testler:**
- Uçtan uca: `content-saas` taramasında beş türün dördü (`shipped` hariç, çünkü geçici kopyada git yok) tohum verir; `shipped` kapsama "git geçmişi yok" diye yazılır.
- `seo-none` repo içerik tohumu üretir mi? Kayıt ve plan yoksa sıfır tohum ve kapsam kayıtları beklenir.
- Gizlilik: commit konusu kartta, rozette ve `scorecard.md`'de geçmez.
- Skill testleri:
  - 08 SKILL.md kanıt turunu, `«DOĞRULA:` biçimini, `pre-publish.md`'yi ve `check --changed` adımını anar;
  - `pre-publish.md` var;
  - output-contract `content` alanını ve `product-marketing` eşlemesini anar;
  - `docs/rakip-repolar.md` altı repoyu ve alınacaklar tablosunu içerir;
  - devir sayısı 16; `content` devri var.
- Sürüm her yerde `0.5.1`.

## Geri kalan, yapanın kararı

- Dolgu ifade listesinin tam içeriği (TR ve EN, her biri 15–30 ifade).
- `title_hint` kırpma ayrıntıları.
- Özet bölümünün biçimi.
