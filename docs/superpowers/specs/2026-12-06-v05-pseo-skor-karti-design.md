# v0.5 "pSEO + JSON-LD ve skor kartı": tasarım (onaylandı 2026-12-06; yapan incelemesi işlendi)

Bu sürüm kapsam matrisindeki iki maddeyi karşılar. Madde 9: programatik SEO, dinamik JSON-LD ve iddialarla SEO'nun uyumu. Madde 36: skor kartı.

Sıra, ürün ailesi dalgası olan v0.4.2'den sonradır. Kullanıcı yaklaşım 1'i seçti: tarayıcı bulur, skill yazar.

## Niyet

**SEO tarafı.** Ürünün veri modelinde ve rotalarında çoğu zaman aranan, tekrarlayan varlıklar bulunur: entegrasyonlar, şablonlar, şehirler, karşılaştırmalar. Bunlar programatik SEO'nun (pSEO) ham maddesidir. Ama kimse bunları vitrine bağlamaz; bağlasa da sayfaları yapılandırılmış veri (JSON-LD) taşımaz. Ya da JSON-LD'nin söylediği fiyat ve puan, sayfanın ve kodun söylediğiyle tutmaz.

Skill 05 bugün bunu yalnız düz metinle tarif ediyor. Tarayıcı hiçbirini çıkarmıyor. Canlı site okuyucusu JSON-LD'yi `<script>` ile birlikte silip atıyor.

Bu dalga pSEO adaylarını ve JSON-LD durumunu koddan ve canlı sayfadan, kanıtıyla çıkarır. Hazır JSON-LD parçacığını skill 05 yazar ve yalnız bu kanıtlardan beslenir.

**Skor kartı tarafı.** Kullanıcı tarama sonucunu paylaşmak isteyebilir. Paylaşılan kart growth-compass'ı başkalarına tanıtır; keşif yolu budur. Kart özel bir repodan da çıkabilir, bu yüzden yalnız **sayım** taşır. Ad, yol, rota ya da metin taşımaz.

## Hedefler

- Yeni `scripts/lib/seo.mjs` modülü:
  - pSEO adaylarını üç kaynaktan çıkarır: herkese açık dinamik vitrin rotası, kamuya açık varlık tablosu, içerik/veri koleksiyonu.
  - Kodda ve canlı sayfada JSON-LD türlerini çıkarır.
  - Dört SEO kontrolü yapar. Her kontrolün sonucu `var | yok | kontrol edilmedi` olur.
  - Dört yeni sinyal üretir; hepsi mevcut `seo` devrine bağlanır. Devir sayısı 15 kalır.
- Canlı site okuyucusu sayfa başına JSON-LD bloklarını da döndürür.
- Skor kartı:
  - Çıktı klasörüne her taramada `scorecard.svg` (kart), `badge.svg` (tek satır rozet) ve `scorecard.md` yazılır.
  - Kart yalnız sayım içerir.
- Skill 05 "B. SEO" bölümü tarayıcı çıktısını kullanır; JSON-LD parçacığını kanıttan yazar.
- Orkestratör kartın nerede olduğunu ve ne içerdiğini söyler.

## Hedef dışı

- Anahtar kelime hacmi ve sıralama verisi. Bu veriler yalnız bağlayıcı (GSC, DataForSEO) varsa skill tarafında kullanılır.
- Tarayıcının JSON-LD dosyası ya da sayfa üretmesi.
- Kartı bir yere yüklemek ya da paylaşmak; shields.io uç noktası; barındırma.
- Tek sayılı bir "büyüme puanı". Bu, "uydurma yüzde yok" ilkesine aykırıdır.
- Veritabanı satır sayısı. Tablo kanıtı yalnız şemadan gelir, kaç kayıt olduğu bilinmez.

## Anti-hedefler

- **Yanlış pSEO önerisi.** Panel ya da yönetim varlığını (faturalar, kullanıcılar, oturumlar) aday saymak. Giriş isteyen bir rotayı herkese açık saymak.
- **Kanıt eksikliğini "yok" saymak.** Vitrini okunamayan repo için "JSON-LD yok" demek.
- **Kartta tanımlayıcı bilgi.** Repo adı, yol, rota, varlık adı, URL ya da host kartta yer almaz.
- **Parçacıkta uydurma değer.** Fiyat, puan ya da yorum sayısı kanıtta yoksa parçacığa yazılmaz; yerine yer tutucu konur.
- **Sessiz sıfır.** Kontrol edilemeyen her şey kapsama yazılır.

## Yaklaşımlar

1. **Tarayıcı bulur, skill yazar (seçildi).** Adaylar, JSON-LD durumu ve uyuşmazlıklar deterministik çıkar. Parçacığı skill 05 kanıttan yazar. Kart yerel dosyadır.
2. **Tarayıcı JSON-LD dosyası da üretir (reddedildi).** Koddan çıkan değer yanlışsa sitede yanlış bir iddia yayımlanır. Bu, kanıtsız iddia yasağına ters düşer.
3. **pSEO tamamen skill'de (reddedildi).** Sonuç koşudan koşuya değişir. Matristeki "aynı girdi, aynı sonuç" kararıyla çelişir.

## Tasarım

### 0. Ortak kurallar

- **Kanıt dışı dosyalar.** Okunmayan klasörler ve derlenmiş dosyalar v0.4.2 aile modülündekiyle aynıdır (`isEvidencePath`, küçültülmüş dosyalar, uzun satır). Test kodu (`TEST_CODE`) kanıt sayılmaz.
- **Tek analiz, iki kaynak.** Analiz ana repo için bir kez yapılır. `--landing` verilmişse vitrin repo kanıtı da katılır; vitrin kanıtının öneki `l:` olur. İlişkili repolar (`--related`) bu analize **katılmaz**.
- **Yol normalleştirme.** `family.mjs` içindeki `normPath` yeniden kullanılır; dinamik segmentler `:p` olur.
- **Kapsam kaydı.** Kontrol edilemeyen her şey `seo.coverage.skipped` listesine `{ part: 'seo:<kontrol>', reason }` olarak yazılır. Aynı kayıtlar `workspace.panel_surfaces.coverage.skipped` listesine de eklenir. Mevcut `panel-coverage-gap` sinyali `seo:` kayıtlarını saymaz; `mode:` kayıtlarında da böyledir.
- **Çıktı yeri.** `code-map.json` → `workspace.seo` (repo başına veri; özet ve kart buradan okur).

### 1. pSEO adayları (`pseoCandidates`)

Her aday şu alanları taşır: `{ entity, sources: ('route'|'table'|'collection')[], route?, template?, table?, collection?, count?, static_generation, sitemap, jsonld_types, evidence: string[] }`.

**Herkese açık dinamik rota (`route`)**

Bir rota şu koşulların hepsini sağlıyorsa adaydır:
- `kind === 'web'` ve `auth !== true`;
- normalleştirilmiş yolda en az bir `:p` segmenti var;
- yolun ilk statik segmenti panel, yönetim ya da kimlik sözcüğü değil. Dışlanan sözcükler: `admin|dashboard|panel|app|account|settings|billing|auth|login|register|signup|api|user|users|me|team|teams|org|orgs|workspace|workspaces|checkout|cart|invoice|invoices|internal|preview|draft`;
- sayfa dosyası varsa `classifySurface` sonucu `panel`, `admin` ya da `auth` değil.

Herkese açıklık kanıtı (`public`): `auth === false`, ya da sayfa dosyası `marketing` yüzeyinde, ya da şablonda statik üretim var (`static_generation: var`), ya da koddaki sitemap üreticisi segmenti anıyor, ya da canlı sitemap'te bu segmentle başlayan URL var → `kanıtlı`; aksi (`auth === null`) → `belirsiz`. Belirsiz adaylar listelenir ama `pseo_jsonld` ve `pseo_sitemap` kontrollerine ve sinyallere girmez; skill 05 bunları "doğrula" diye sunar.

Varlık adı (`entity`), yolun `:p` segmentinden önceki son statik segmentidir (`/integrations/:p` → `integrations`). Tüm segmentler dinamikse (`/:p`) rota aday değildir; her yolu yakalayan rotalar kapsam dışıdır.

Statik üretim (`static_generation`):
- `var`: şablon dosyasında `generateStaticParams`, `getStaticPaths`, `prerender` girdileri, `entries()` ya da `export const prerender` geçiyorsa.
- `yok`: şablon dosyası okunduysa ve bunların hiçbiri yoksa.
- `bilinmiyor`: dosya yoksa (Laravel, Rails ve Express rotaları).

**Kamuya açık varlık tablosu (`table`)**

Tablo adı tekil ya da çoğul biçimiyle bu listedeki bir köke eşitse adaydır: `integration, template, category, tag, city, location, country, region, product, app, plugin, extension, theme, post, article, guide, doc, glossary, term, comparison, alternative, tool, recipe, listing, job, course, lesson, author, brand, provider, service, feature, use_case, industry`.

- Ön ekli adlar da eşleşir (`blog_posts` → `post`). Eşleşme ayırıcı sınırında yapılır.
- Aynı varlık bir rota adayıyla eşleşirse iki kaynak tek adayda birleşir (`sources: ['route','table']`).
- Rotası olmayan tablo adayı **fırsat** olarak işaretlenir: `published: false`.

**İçerik/veri koleksiyonu (`collection`)**

- Aynı klasörde en az 5 `.md`, `.mdx` ya da `.mdoc` dosyası olan bir klasör koleksiyondur. Klasör yolu `content/`, `posts/`, `blog/`, `docs/`, `guides/` ya da `data/` içinde olmalıdır. Repo kökündeki `docs/` ve `.github/` klasörleri ile `CHANGELOG` sayılmaz.
- `data/` ya da `content/` altında, içinde en az 5 öğe olan bir dizi barındıran tek bir `.json` ya da `.yaml` dosyası da koleksiyondur. YAML'da dizi öğeleri `- ` ile başlayan satırlardan sayılır.
- `count` dosya ya da öğe sayısıdır. Varlık adı klasör ya da dosya adıdır.

**Sitemap (`sitemap`)**

Önce sitemap üreticisi aranır: `sitemap.(ts|js|mjs|xml|php|rb|py)`, `next-sitemap.config.*`, `@astrojs/sitemap`, `spatie/laravel-sitemap` ya da `sitemap_generator`.

- `var`: üretici, adayın ilk statik segmentini ya da tablo adını anıyorsa.
- `yok`: üretici var ama adayı anmıyorsa.
- `bilinmiyor`: üretici yoksa. Canlı sitede `sitemap.xml` bulunduysa ve adayın segmentiyle başlayan bir URL içeriyorsa `var` olur.

**Sıralama ve üst sınır**

Adaylar şu sırayla dizilir: önce yayında olan, sonra iki kaynaklı olan, sonra `count` sayısı büyük olan, en son varlık adına göre alfabetik. En çok 25 aday tutulur. Kesilen aday sayısı `seo.pseo.truncated` alanına yazılır.

### 2. JSON-LD toplama

**Kodda (`codeJsonLd`)**

Bir dosya şu durumlardan birinde JSON-LD dosyası sayılır:
- içinde `application/ld+json` geçiyor;
- `schema-dts` içe aktarılıyor;
- `"@context"` ya da `'@context'` değeri `schema.org` içeriyor.

Dosya başına çıkarılanlar:
- `types`: `@type` anahtarına atanmış literal değerler. Diziler de sayılır.
- `dynamic`: aynı blokta şablon ifadesi ya da değişken değeri varsa (`${`, `{{`, `{!!`, `<?=`, `: <ident>` gibi) `true`.
- `fields`: `offers.price`, `priceCurrency`, `aggregateRating.ratingValue`, `reviewCount` ve `ratingCount` anahtarlarının **literal** değerleri. Değer literal değilse `'dinamik'` yazılır.

Dosya `classifySurface` ile bir yüzeye atanır. Bir pSEO adayının şablon dosyası ya da aynı klasördeki `layout`/`head` dosyası JSON-LD içeriyorsa, adayın `jsonld_types` alanı bu türlerle dolar.

**Canlı sitede (`extractPage` genişletmesi)**

- `<script type="application/ld+json">` blokları, script'ler silinmeden **önce** okunur. Her blok `JSON.parse` edilir; `@graph` açılır.
- Sayfa başına şunlar döner: `jsonld: { types, offers: [{ price, currency }], rating: { value, count } | null, parse_errors }`. Mevcut döndürülen alanlar değişmez.

### 3. SEO kontrolleri

Her kontrol `{ check, status, evidence, reason?, detail? }` biçimindedir.

**`jsonld_presence`: JSON-LD var mı?**
- `var`: vitrin dosyalarında (ana repo ve landing) ya da canlı sayfalarda en az bir JSON-LD.
- `yok`: vitrin okundu (en az bir vitrin dosyası var, ya da canlı site en az bir sayfa döndürdü) ve hiçbirinde JSON-LD yok.
- `kontrol edilmedi`: vitrin yok ve canlı site de yok ("vitrin okunamadı").

**`pseo_jsonld`: yayındaki pSEO şablonları JSON-LD taşıyor mu?**
- Yalnız `published` ve şablon dosyası olan adaylara bakılır.
- `var`: hepsinde JSON-LD var.
- `yok`: en az birinde yok. `detail.missing` alanı varlık adlarını tutar, en çok 10 tane.
- `kontrol edilmedi`: böyle aday yok.

**`pseo_sitemap`: yayındaki adaylar sitemap'te mi?**
- `var`: tüm yayındaki adaylarda `sitemap` alanı `var`.
- `yok`: en az birinde `yok`.
- `kontrol edilmedi`: üretici yok ve canlı sitemap yok, ya da yayında aday yok.

**`jsonld_consistency`: JSON-LD ile sayfanın ve kodun söylediği tutuyor mu?**

Uyuşmazlıklar `detail.issues` alanına `{ kind, where, value }` olarak yazılır. Üç tür vardır:
- `price_not_visible`: canlı sayfada `offers.price` değeri sayfa metninde geçmiyor. Karşılaştırma için `29`, `29.00`, `29,00` ve `29.0` biçimleri normalize edilir.
- `rating_without_reviews`: JSON-LD'de `aggregateRating` var, ama aynı sayfada ya da kodda yorum kaynağı yok. Yorum kaynağı şunlardır: canlı sayfa metninde `review|yorum|değerlendirme`, kodda `reviews|ratings|testimonials` tablosu, ya da bilinen bir yorum servisi bağımlılığı (`trustpilot|g2|capterra|yotpo|judge\.me|reviews\.io`).
- `rating_hardcoded`: kodda `ratingValue` literal bir sayıya atanmış.

Sonuç şöyle verilir:
- `var`: JSON-LD var ve hiç uyuşmazlık yok.
- `yok`: en az bir uyuşmazlık var.
- `kontrol edilmedi`: JSON-LD yok, ya da yalnız dinamik alanlar var ve canlı site yok ("değerler çalışma zamanında").

### 4. Sinyaller

Her sinyal `seo` devrine bağlanır. Yeni sinyal kimlikleri `connectors/trusted-skills.json` dosyasındaki `seo.signals` listesine eklenir.

| Kimlik | Önem | Ne zaman |
|---|---|---|
| `pseo-unpublished-entity` | 1 | Rotası olmayan bir tablo ya da koleksiyon adayı var. Metin: "N varlık programatik sayfa adayı, vitrinde yüzeyi yok". Kanıt en çok 5 tanedir. |
| `pseo-template-no-jsonld` | 2 | `pseo_jsonld` sonucu `yok`. |
| `pseo-not-in-sitemap` | 2 | `pseo_sitemap` sonucu `yok`. |
| `jsonld-claim-mismatch` | 3 (`price_not_visible`) / 2 (diğerleri) | `jsonld_consistency` sonucu `yok`. Önem, bulunan en ağır türe göre verilir. |

`jsonld_presence` sonucunun `yok` çıkması tek başına sinyal üretmez. Sonuç özet ve kartta görünür. Gerekçe: JSON-LD her ürün için zorunlu değildir; yanlış önem-2 sinyali üretmemek gerekir.

### 5. Skor kartı (`scripts/lib/scorecard.mjs`)

**Girdi.** Kart yalnız `code-map.json` nesnesinden hesaplanır. Saf bir fonksiyondur: `buildScorecard(codeMap)` → `{ counts, svg, badge, md }`.

**Sayımlar (`counts`).**
- `signals`: `{ high, medium, low }`, ana repo `quick_signals` içindeki önem 3, 2 ve 1 sayıları.
- `checks`:
  - `done`: sonucu `var` ya da `yok` olan kontroller. Sayılan kaynaklar: tür kontrolleri (`mode_checks`), aile kontrolleri, SEO kontrolleri.
  - `skipped`: sonucu `kontrol edilmedi` olan kontroller ile kapsam listesindeki kayıtlar. Aynı kontrol iki kez sayılmaz.
- `surfaces`: `{ storefront, panel, routes }`, ana repo ile landing toplamı.
- `pseo`: `{ candidates, published, with_jsonld }`.
- `claims`: `{ candidates, registry_rows }`. Kayıt yoksa `registry_rows` değeri 0 olur.
- `family`: ilişkili repo sayısı. 0 ise kartta satırı gösterilmez.

**Kart dili (kullanıcı kararı, 2026-12-06).** Kart, rozet ve `scorecard.md` kullanıcının ajanla konuştuğu dilde yazılır. Tarayıcı sohbeti göremez, bu yüzden dil bir seçenekle gelir:
- `--lang <kod>` (ör. `tr`, `en`). Orkestratör ve skill'ler tarayıcıyı çalıştırırken her zaman sohbet dilini geçer.
- `--lang` yoksa `LC_ALL` / `LANG` ortam değişkeninin dil kısmı kullanılır.
- Etiketler `scorecard.mjs` içindeki dil sözlüğünden gelir (ilk sürümde `tr` ve `en`). Sözlükte olmayan dil `en`'e düşer ve `scorecard.md` başına "kart etiketleri bu dilde yok, İngilizce yazıldı" notu düşülür. Yeni dil eklemek yalnız sözlüğe bir girdi eklemektir.
- Sayılar dilden bağımsızdır; tarih ISO biçimindedir (YYYY-MM-DD).

**`scorecard.svg`**
- Boyut 480×260. Sabit yazı tipi yığını: `system-ui, -apple-system, Segoe UI, sans-serif`. Dış kaynak, görsel ve script yok.
- İçerik satırları:
  - "growth-compass" başlığı ve sürüm;
  - sinyaller (yüksek/orta/düşük sayıları);
  - kontroller (yapılan/yapılamayan);
  - pSEO (aday/yayında/JSON-LD'li);
  - iddia adayları;
  - varsa ürün ailesi repo sayısı; (etiketler seçilen dilde)
  - tarih (YYYY-MM-DD);
  - alt satırda `github.com/kologlu61/growth-compass`.
- Renkler: önem 3 için koyu kırmızı, önem 2 için amber, önem 1 için gri. Metin ve arka planın kontrastı en az 4.5:1. Yalnız renge dayanılmaz; sayılar etiketlidir.
- Metin XML kaçışından geçirilir; yalnız sayılar ve sabit etiketler yazılır.

**`badge.svg`**
- Shields biçiminde tek satırdır: sol "growth-compass", sağ yüksek ve orta sinyal sayısı (seçilen dilde, ör. `2 high · 5 med` / `2 yüksek · 5 orta`).
- Hiç sinyal yoksa sağda sözlükteki "sinyal yok" karşılığı yazar.

**`scorecard.md`**
- Seçilen dilde sayım tablosu.
- README'ye gömme satırı: `![growth-compass](./.growth-context/badge.svg)`. Satır, `--out` yoluna göre göreli yazılır.
- Paylaşmadan önce okunacak bir not (seçilen dilde): kart yalnız sayım içerir; ad, yol ve rota içermez.

**Yazma.** Üç dosya `code-map.json` ile aynı klasöre, `safeWrite` ile yazılır. CLI son satırına `kart: <out>/scorecard.svg` eklenir.

**Gizlilik testi.** Bir fixture'ın repo adı, rota yolları, varlık adları ve host'u üç çıktının hiçbirinde geçmemelidir.

### 6. Skill ve orkestratör

**Skill 05, "B. SEO" bölümü:**
- Adaylar `code-map.json` dosyasındaki `seo.pseo` alanından okunur. Her aday için arama niyeti hipotezi `[HİPOTEZ]` olarak, ince içerik riski de kanıttaki `count` ve alan sayısı bağlamında yazılır.
- JSON-LD parçacığı yalnız kanıtlı değerlerle yazılır. Bilinmeyen değerin yerine `«DOĞRULA: …»` konur. `aggregateRating` yalnız gerçek bir yorum kaynağı varsa önerilir.
- `jsonld-claim-mismatch` bulgusu skill 01'in iddia denetimine kaynak olarak verilir.

**Orkestratör:**
- Tarayıcıyı her çalıştırışta sohbet dilini `--lang` ile geçer (SKILL.md'deki komut örnekleri dahil).
- Rapor sonunda kartın yolu ve "yalnız sayım" notu verilir.
- Kartın paylaşılıp paylaşılmayacağı kullanıcıya bırakılır; otomatik paylaşım yapılmaz.

**Diğer belgeler:**
- `output-contract.md` dosyasına `seo` ve `scorecard` alanları eklenir.
- README'lere (TR ve EN) kısa bir "pSEO + JSON-LD" ve "Skor kartı" bölümü ile kartın örnek görüntüsü eklenir. Görüntü fixture'dan üretilir.
- Kapsam matrisinde madde 9 ve madde 36 ✅ olur. Sürüm 0.5.0'a yükseltilir.

### 7. Fixture'lar

- **`seo-next`:** Next.js projesi.
  - `app/integrations/[slug]/page.tsx` dosyasında `generateStaticParams` ve JSON-LD `SoftwareApplication` var; `offers.price` değeri `"29"`, `aggregateRating.ratingValue` değeri literal `4.9`, yorum tablosu yok.
  - `app/(marketing)/templates/[id]/page.tsx` dosyasında JSON-LD yok (vitrin yüzeyi → `kanıtlı`).
  - `app/blog/[slug]/page.tsx` kanıtsız (`auth: null`, statik üretim yok, sitemap'te yok) → `belirsiz`; kontrollere girmez.
  - `app/sitemap.ts` dosyası yalnız `integrations` segmentini anıyor.
  - `app/dashboard/[id]/page.tsx` panel rotasıdır, aday olmamalı.
  - `content/guides/` altında 6 `.mdx` dosyası var.
  - Prisma şemasında `Integration`, `Template`, `Invoice` ve `City` modelleri var. `Invoice` aday olmamalı; `City` yayında olmayan bir adaydır.
- **`seo-laravel`:**
  - `Route::get('/cities/{city}', …)` herkese açık; `Route::get('/account/{id}')` `auth` middleware'i altında.
  - Blade şablonunda dinamik `ld+json` bloğu var.
  - `spatie/laravel-sitemap` bağımlılığı `cities` segmentini anmıyor.
- **`seo-none`:** Yalnız panel ve API içeren bir repo. Bütün SEO kontrolleri `kontrol edilmedi` çıkmalı, sıfır SEO sinyali üretmeli.
- **Canlı sayfa birim testi:** `extractPage` üç durumla test edilir: JSON-LD'li HTML, `@graph`'lı HTML ve bozuk JSON. Fiyatı sayfada görünmeyen bir örnek `price_not_visible` üretmelidir.
- **Skor kartı testleri:**
  - Fixture taramasından sayımlar doğru çıkmalı.
  - SVG geçerli XML olmalı ve script içermemeli.
  - Gizlilik testi geçmeli.
  - Aynı girdiye aynı SVG üretilmeli; bunun için tarih parametre olarak verilir.
  - `--lang tr` ve `--lang en` farklı etiket, aynı sayı üretmeli; sözlükte olmayan dil (`de`) `en`'e düşmeli ve notu yazmalı; `--lang` yokken `LANG=tr_TR.UTF-8` Türkçe vermeli.

## Yapan incelemesinden sonra verilen kararlar (benim kararım)

- **Modül bağımlılıkları:** `classifySurface` `analyzeSeo`'ya parametre olarak geçer (yeniden düzenleme yok). `family.mjs` `TEST_CODE`'u export eder; başka değişiklik yok.
- **Varlık adı eşleme:** tablo, rota segmenti ve koleksiyon adı aynı normalleştirmeden geçer: PascalCase/camelCase → snake_case, küçük harf, tekilleştirme (`ies→y`, `ses→s`, `s→`). `Integration`, `integrations`, `BlogPost` → `integration`, `blog_post`; kök listesi eşleşmesi son `_` parçasına bakar.
- **Akış:** `analyzeSeo({ primary: { ws, ctx }, landing: landing ? { ws, ctx } : null, liveSite, classifySurface })` `finalizeWorkspace` sonrasında, `quickSignals` öncesinde çalışır. Landing taramasının `_files`'ı ve `rd`'si (`mkCtx(landing, LANDING)`) bu çağrıya kadar tutulur, yazmadan önce silinir. Sonuç `primary.seo`; `quickSignals(w, family)` SEO sinyallerini `w.seo`'dan üretir (`seoSignals(w.seo, add)`).
- **Okunamayan dosya:** `.mdoc` ve `.xml` dosyaları adla sayılır (koleksiyon sayımı içerik okumaz). İçeriği gereken dosya (sitemap üreticisi, `data/*.json|yaml`) okunamıyorsa (`TEXT_EXT` dışı ya da 512 KB üstü) `seo.coverage.skipped`'e gerekçesiyle yazılır; `seo.mjs` kendi okuyucusunu kurmaz. Statik `public/sitemap.xml` için tarayıcı `TEXT_EXT`'e `.xml` ekler.
- **Canlı sayfa metni dışarı çıkmaz:** fiyat görünürlüğü `extractPage` içinde hesaplanır; her teklif `{ price, currency, visible: boolean }` döner. Yorum kaynağı da orada `has_review_text: boolean` olarak döner. Sayfa metni `code-map.json`'a yazılmaz.
- **Kart sayım kaynakları:** `storefront` = `surfaces.marketing.count` (+ landing); `panel` = `surfaces.panel.count`; `routes` = `routes.web.length + routes.api.length` (+ landing). `claims.candidates` = `marketing_copy.claim_candidates.length` (+ landing); `registry_rows` = `context.claim_registries[].row_ids` toplamı. `checks.done` tür, aile ve SEO kontrollerini sayar; `skipped` = `kontrol edilmedi` kontrolleri + kapsam kayıtlarından bir kontrole karşılık gelmeyenler (anahtar `part` + kontrol adı).
- **Devir sayısı:** "devir" = `trusted-skills.json` `handoffs[]` girdisi; 15 kalır (`tests/modes-scan.test.mjs` ve `tests/skills.test.mjs` bunu doğrular). Yeni sinyal kimlikleri mevcut `seo` girdisinin `signals` listesine eklenir; "her yeni sinyal bir devirde" testine dahil edilir.

## Geri kalan, yapanın kararı

- Tablo köklerinin tekil ve çoğul eşlemesi. Basit `s`, `es` ve `ies` kuralları yeterli.
- SVG yerleşiminin piksel ayrıntıları.
- Uyuşmazlık metinlerinin tam Türkçe ifadesi.
