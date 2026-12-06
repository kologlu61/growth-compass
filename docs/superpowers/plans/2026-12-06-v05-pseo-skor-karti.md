# v0.5 pSEO + JSON-LD ve Skor Kartı: Uygulama Planı

> **Ajanlar için:** Gerekli alt skill: `superpowers:subagent-driven-development`. Uygulayıcı Sonnet ajanlarıdır; mekanik işte Haiku kullanılır. İncelemeleri ana oturum yapar. Adımlar onay kutusuyla izlenir.

**Amaç:**
- pSEO adaylarını ve JSON-LD durumunu koddan ve canlı sayfadan, kanıtıyla çıkarmak.
- Dört SEO kontrolü ve dört sinyal üretmek.
- Her taramada yalnız sayım içeren, kullanıcının dilinde bir skor kartı ve rozet yazmak.
- Bunları panel ya da yönetim varlığını aday sayarak ve vitrini okunamayan repoya "yok" diyerek yapmamak.

**Mimari:**
- `scripts/lib/seo.mjs` saf bir modüldür. İçindekiler: `entityName`, `pseoCandidates`, `codeJsonLd`, dört kontrol, `analyzeSeo` ve `seoSignals`.
- `scripts/lib/live-site.mjs` içindeki `extractPage`, sayfa başına `jsonld` alanını da döndürür.
- `scripts/lib/scorecard.mjs` saf bir modüldür. İçindekiler: `resolveLang`, `scorecardCounts`, `buildScorecard`.
- `scan-workspace.mjs` sırası:
  1. `finalizeWorkspace`
  2. `analyzeSeo` (sonuç `primary.seo` alanına yazılır)
  3. `quickSignals` (içinden `seoSignals` çağrılır)
  4. `code-map.json` yazımı
  5. kart

**Teknoloji:** Node ≥20, ESM, `node:test`, sıfır bağımlılık.

**Spec:** `docs/superpowers/specs/2026-12-06-v05-pseo-skor-karti-design.md`. Bağlayıcıdır; plan ondan doğar. Spec'teki "Yapan incelemesinden sonra verilen kararlar" bölümü de bağlayıcıdır.

**Ledger:** `.superpowers/sdd/2026-12-06-v05-pseo-skor-karti/progress.md`

## Genel kısıtlar

**Teknik**
- Sıfır bağımlılık, Node ≥20.
- Her kontrolün fixture'ı ve testi olur; önce kırmızı test yazılır.

**Kanıt kuralları**
- Kanıt dışı yollar için `isEvidencePath` (`modes.mjs`), `COMPILED` ve `TEST_CODE` (`family.mjs`) kullanılır. `TEST_CODE` ve `COMPILED` export edilir; `family.mjs`'te başka değişiklik yapılmaz.
- Ad normalleştirmesi `modes.mjs` içindeki `normName` ile, yol normalleştirmesi `family.mjs` içindeki `normPath` ile yapılır.
- Kontrol sonucu `var | yok | kontrol edilmedi` olur.
- `yok` yalnız kanıt yeri okunduysa verilir. Kontrol edilemeyen her şey `seo.coverage.skipped` listesine `{ part: 'seo:<kontrol>', reason }` olarak yazılır ve `panel_surfaces.coverage.skipped` listesine de eklenir.
- `panel-coverage-gap` sinyali `seo:` kayıtlarını saymaz.
- Herkese açıklık kanıtı (`public`) `kanıtlı` ya da `belirsiz` olur. Belirsiz adaylar kontrollere ve sinyallere girmez.

**Sinyal ve devirler**

| Sinyal | Önem |
|---|---|
| `pseo-unpublished-entity` | 1 |
| `pseo-template-no-jsonld` | 2 |
| `pseo-not-in-sitemap` | 2 |
| `jsonld-claim-mismatch` | 3 (`price_not_visible`) / 2 (diğerleri) |

- `jsonld_presence: yok` tek başına sinyal üretmez.
- Dört sinyal mevcut `seo` devrine eklenir; devir sayısı 15 kalır.

**Gizlilik**
- Canlı sayfa metni `code-map.json` dosyasına yazılmaz.
- Kart, rozet ve `scorecard.md` yalnız sayım ve sabit etiket içerir: repo adı, yol, rota, varlık adı ve host yoktur.
- Fixture'lar uydurmadır.
- Özel repoların adı, yolu ve metni hiçbir dosyaya ve ledger'a girmez. Commit öncesi yeni satırlarda özel repo adları için `git grep` sonucu 0 olmalıdır.
- Saha taraması `--out <geçici klasör>` ile yapılır.

**Dil**
- Kartın dili `--lang` ile, yoksa `LC_ALL` / `LANG` ile belirlenir.
- Sözlükte `tr` ve `en` var; olmayan dil `en`'e düşer ve not yazılır.

**Diğer**
- Commit'lerde ve dosyalarda Claude ya da AI yazar satırı olmaz.
- Sürüm `0.5.0`. npm yayını yapılmaz.

## İnceleme odağı

1. **Giriş isteyen ya da panel varlığı aday olmaz.** `auth` middleware'li Laravel rotası, `dashboard/[id]`, `Invoice` tablosu, tümü dinamik `/[slug]` aday olmamalı. Kanıtsız `blog/[slug]` adayı `belirsiz` kalmalı ve hiçbir sinyal üretmemeli.
   Test: Task 1 `panel ve kimlik rotaları aday değil`, `tümü dinamik rota aday değil`, `kanıtsız rota belirsiz`; Task 2 `belirsiz aday kontrole girmez`.
2. **Vitrin yoksa "yok" denmez, sinyal üretilmez.** Yalnız panel ve API içeren repoda dört kontrol de `kontrol edilmedi` çıkmalı; SEO sinyali 0 olmalı.
   Test: Task 2 `vitrinsiz repo kontrol edilmedi`; Task 4 `seo-none sıfır sinyal`.
3. **Fiyat biçimleri ve bozuk JSON-LD.** `29`, `29.00`, `29,00`, `$29` eşdeğer sayılmalı. Bozuk blok `parse_errors` sayacını artırmalı; tarama çökmemeli.
   Test: Task 2 `fiyat biçimleri eşdeğer`, `bozuk JSON-LD çökmez`.
4. **Kartta hiçbir tanımlayıcı geçmez.** Fixture'ın repo adı, rota yolları, varlık adları ve host'u üç dosyanın hiçbirinde bulunmamalı. SVG'de `<script`, `href=` ya da dış kaynak olmamalı.
   Test: Task 3 `kart gizliliği`; Task 4 `uçtan uca kart gizliliği`.
5. **Kart dili.** `--lang` verilmezse `LANG=tr_TR.UTF-8` Türkçe vermeli. `de` dili `en`'e düşmeli ve not yazmalı. Farklı dillerde sayılar aynı kalmalı.
   Test: Task 3 `dil çözümü`, `dil düşüşü notu`, `aynı sayı farklı etiket`.

---

### Task 1: Varlık adı, pSEO adayları, fixture'lar

**Dosyalar**
- Yeni: `scripts/lib/seo.mjs`, `tests/seo.test.mjs`.
- Yeni fixture'lar (spec §7): `tests/fixtures/seo-next/`, `seo-laravel/`, `seo-none/`.
- Değişen: `scripts/lib/family.mjs` (yalnız `TEST_CODE` ve `COMPILED` export edilir).

**Arayüzler**
- Kullanılır: mevcut `fixtureCtx(name, routes, { stack, schema })` (`tests/helpers/family-ctx.mjs`), `normName`, `normPath`, `isEvidencePath`.
- `entityName(s) -> string`: son `_` parçası tekil ve snake_case olur. `Integration`, `integrations` → `integration`; `BlogPost` → `blog_post`.
- `pseoCandidates({ ctx, landingCtx, classifySurface, liveSitemapUrls }) -> { items: Candidate[], truncated, skipped }`
  - `Candidate`: `{ entity, sources, route?, template?, table?, collection?, count?, public: 'kanıtlı'|'belirsiz', published, static_generation: 'var'|'yok'|'bilinmiyor', sitemap: 'var'|'yok'|'bilinmiyor', jsonld_types: [], evidence: [] }`
  - Landing kanıtı `l:` önekini alır.
  - `jsonld_types` bu task'ta `[]` kalır; Task 2 doldurur.

**Adımlar**
- [ ] **Testler (kırmızı):**
  - `entityName` için örnekler:
    - `Integration` → `integration`;
    - `blog_posts` → `blog_post`;
    - `cities` → `city`;
    - `Status` → `status`.
  - **seo-next.** Rotalar testte elle verilir:
    - `integrations`: `public` kanıtlı (statik üretim), `static_generation: var`, `sitemap: var`, `sources: ['route','table']`;
    - `templates`: kanıtlı (vitrin yüzeyi), `sitemap: yok`;
    - `blog`: `belirsiz`;
    - `city`: yalnız tablo kaynaklı, `published: false`;
    - `guide`: koleksiyon, `count: 6`.
  - `panel ve kimlik rotaları aday değil`:
    - `dashboard/[id]`;
    - Laravel `auth` grubundaki `/account/{id}`;
    - `Invoice` tablosu.
  - `tümü dinamik rota aday değil`: `/[slug]`, `/{any}`.
  - `kanıtsız rota belirsiz`.
  - **seo-laravel.** `cities` adayı `auth: false` olduğu için kanıtlı; sitemap üreticisi `spatie` var ama `cities` segmenti anılmıyor → `sitemap: yok`.
  - `koleksiyon sınırı`:
    - 4 `.md` dosyası koleksiyon sayılmaz;
    - kökteki `docs/` sayılmaz;
    - `data/items.json` dosyası 5 öğeli dizi içeriyorsa koleksiyondur;
    - okunamayan veri dosyası `skipped` listesine düşer.
  - `üst sınır 25 ve sıralama`: 30 sentetik rota verilir; `truncated: 5` olmalı, yayındakiler önce gelmeli.
- [ ] Uygula: spec §0 ve §1, ayrıca spec'in "kararlar" bölümündeki herkese açıklık kanıtı ve varlık adı kuralları.
- [ ] `npm test` yeşil olmalı. Commit: `scanner: pSEO candidates and fixtures`.

### Task 2: JSON-LD (kod ve canlı sayfa), SEO kontrolleri, analyzeSeo, sinyaller

**Dosyalar**
- Değişen: `scripts/lib/seo.mjs`, `scripts/lib/live-site.mjs` (`extractPage`).
- Test: `tests/seo.test.mjs`, `tests/scanner.test.mjs` (`extractPage` bölümü).

**Arayüzler**
- `codeJsonLd(ctx, classifySurface) -> [{ file, surface, types, dynamic, fields: { price?, currency?, rating_value?, review_count? } }]`
  - Literal olmayan alan değeri `'dinamik'` olur.
- `extractPage(html).jsonld -> { types: string[], offers: [{ price, currency, visible }], rating: { value, count } | null, has_review_text: boolean, parse_errors: number }`
  - Mevcut alanlar değişmez. Sayfa metni döndürülmez.
- Kontrol fonksiyonları, her biri `check` döndürür:
  - `jsonldPresenceCheck({ codeLd, liveSite, storefrontRead })`
  - `pseoJsonLdCheck(candidates)`
  - `pseoSitemapCheck(candidates, { generatorFound, liveSitemap })`
  - `jsonldConsistencyCheck({ codeLd, liveSite, reviewSource })`
- `analyzeSeo({ primary: { ws, ctx }, landing: { ws, ctx } | null, liveSite, classifySurface }) -> { pseo: { items, truncated }, jsonld: { code: [], live_pages: number }, checks: check[4], coverage: { skipped } }`
  - Kontrol sırası sabittir: `jsonld_presence`, `pseo_jsonld`, `pseo_sitemap`, `jsonld_consistency`.
- `seoSignals(seo, add)`

**Adımlar**
- [ ] **Testler (kırmızı):**
  - `codeJsonLd`:
    - seo-next `integrations` şablonunda `SoftwareApplication`, fiyat `29`, `rating_value: 4.9` literal;
    - seo-laravel Blade bloğunda `dynamic: true`;
    - `schema-dts` içe aktaran dosya JSON-LD dosyası sayılır;
    - `@context` içermeyen düz bir `@type` nesnesi sayılmaz.
  - `extractPage` (JSON-LD'li sayfa):
    - JSON-LD'li HTML'de türler ve teklifler çıkar;
    - `@graph` açılır;
    - `fiyat biçimleri eşdeğer` (sayfada `$29.00/mo` → `visible: true`, sayfada `39` → `false`);
    - `bozuk JSON-LD çökmez` (`parse_errors: 1`, diğer blok okunur).
  - `extractPage` (yorum metni ve gizlilik):
    - `has_review_text` için Türkçe ve İngilizce örnekler;
    - mevcut `extractPage` testleri değişmeden yeşil kalır.
  - `jsonld_presence`:
    - seo-next sonucu `var`;
    - `vitrinsiz repo kontrol edilmedi` (seo-none);
    - vitrin dosyası var ama JSON-LD yoksa `yok`.
  - `pseo_jsonld`: seo-next sonucu `yok` ve `detail.missing` içinde `template` var.
  - `belirsiz aday kontrole girmez`: `blog`, `missing` listesinde yok.
  - `pseo_sitemap`:
    - seo-next sonucu `yok`;
    - üretici yoksa ve canlı sitemap de yoksa `kontrol edilmedi`.
  - `jsonld_consistency`:
    - seo-next'te `rating_hardcoded` ve `rating_without_reviews` olur, sonuç `yok`;
    - canlı sayfada görünmeyen fiyat `price_not_visible` verir;
    - Blade'de yalnız dinamik alanlar varsa ve canlı site yoksa sonuç `kontrol edilmedi` olur.
  - `analyzeSeo`:
    - dört kontrol sabit sırada;
    - aday şablonunun JSON-LD türleri `jsonld_types` alanına dolar;
    - kapsam kayıtları `seo:` önekini taşır;
    - landing kanıtı `l:` önekini taşır.
  - `seoSignals`:
    - dört sinyal için çıkar ve çıkmaz durumları;
    - `price_not_visible` önem 3, diğer uyuşmazlıklar önem 2;
    - `jsonld_presence: yok` sinyal üretmez.
- [ ] Uygula: spec §2, §3, §4.
- [ ] `npm test` yeşil olmalı. Commit: `scanner: JSON-LD extraction, SEO checks and signals`.

### Task 3: Skor kartı modülü

**Dosyalar**
- Yeni: `scripts/lib/scorecard.mjs`, `tests/scorecard.test.mjs`.

**Arayüzler**
- `resolveLang(argLang, env) -> { lang, fallback: boolean }`
  - `argLang` önceliklidir; yoksa `env.LC_ALL`, o da yoksa `env.LANG` kullanılır. Değerin dil kısmı alınır (`tr_TR.UTF-8` → `tr`).
  - Sözlükte olmayan dil `{ lang: 'en', fallback: true }` döner.
- `scorecardCounts(codeMap) -> { signals: { high, medium, low }, checks: { done, skipped }, surfaces: { storefront, panel, routes }, pseo: { candidates, published, with_jsonld }, claims: { candidates, registry_rows }, family }`
  - Sayım kaynakları spec'in "kararlar" bölümündedir.
- `buildScorecard(codeMap, { lang, fallback, date, outRel }) -> { counts, svg, badge, md }`
  - `outRel` değeri README'ye gömülecek göreli rozet yoludur.

**Adımlar**
- [ ] **Testler (kırmızı):**
  - `scorecardCounts`, elle kurulmuş bir `codeMap` ile:
    - önemlere göre sinyal sayıları;
    - kontroller: tür, aile ve SEO kontrolleri `done`; `kontrol edilmedi` ve eşsiz kapsam kayıtları `skipped`; aynı kontrol iki kez sayılmaz;
    - yüzey ve iddia sayılarına landing de eklenir;
    - `registry_rows` toplamı.
  - `aile satırı yalnız aile varsa`.
  - `SVG geçerli`:
    - `<svg` ile başlar, `</svg>` ile biter;
    - etiketler dengeli;
    - `<script`, `href=`, `url(` ve `http` içermez (alt satırdaki repo adresi düz metin olarak `github.com/kologlu61/growth-compass` biçiminde yazılır).
  - `kart gizliliği`: `codeMap` içinde root, rota, varlık ve host değerleri bulunur; bunların hiçbiri `svg`, `badge` ya da `md` içinde geçmez.
  - `rozet`:
    - sinyal varsa yüksek ve orta sayılar görünür;
    - sinyal yoksa sözlükteki "sinyal yok" karşılığı yazılır.
  - `dil çözümü`:
    - `('tr', {})` → `tr`;
    - `(undefined, { LANG: 'tr_TR.UTF-8' })` → `tr`;
    - `LC_ALL` `LANG`'dan önce gelir;
    - `('de', {})` → `en` ve `fallback: true`.
  - `dil düşüşü notu`: `md` başında not bulunur.
  - `aynı sayı farklı etiket`: `tr` ve `en` sürümlerinde sayılar aynı, etiketler farklı olur.
  - `deterministik`: aynı girdi ve aynı tarih bayt bayt aynı çıktıyı verir.
  - `md içeriği`: gömme satırı `![growth-compass](<outRel>/badge.svg)` biçimindedir ve "yalnız sayım" notu bulunur.
- [ ] Uygula: spec §5. Renk kontrastı en az 4.5:1 olmalı (önem 3 koyu kırmızı, önem 2 amber, önem 1 gri, açık arka plan).
- [ ] `npm test` yeşil olmalı. Commit: `scanner: scorecard and badge`.

### Task 4: Tarayıcıya bağlama, özet, kart yazımı, devirler, saha

**Dosyalar**
- Değişen: `scripts/scan-workspace.mjs`:
  - `--lang` seçeneği;
  - `TEXT_EXT` listesine `.xml`;
  - landing için `mkCtx`, `finalizeWorkspace` sonrasında `analyzeSeo`;
  - `primary.seo`;
  - kapsam birleştirme;
  - `quickSignals` içinde `seoSignals(w.seo, add)`;
  - `panel-coverage-gap` sinyalinin `seo:` kayıtlarını dışlaması;
  - özette `## SEO ve pSEO` bölümü;
  - kart dosyalarının yazımı;
  - CLI'da `kart:` satırı;
  - `VERSION` `0.5.0`.
- Değişen: `connectors/trusted-skills.json` (`seo.signals`).
- Test: yeni `tests/seo-scan.test.mjs` (CLI uçtan uca, geçici kopyalar).

**Arayüzler**
- `code-map.json` → `workspace.seo`.
- Çıktı klasörüne `scorecard.svg`, `badge.svg` ve `scorecard.md` yazılır.
- `canlı sitemap URL'leri`: `liveSite.pages[].url` listesi `analyzeSeo` çağrısına bu adla geçer.

**Adımlar**
- [ ] **Testler (kırmızı):**
  - `--root seo-next` taramasında:
    - `workspace.seo.checks` dört kontrol;
    - beklenen sinyaller: `pseo-template-no-jsonld` (2), `pseo-not-in-sitemap` (2), `jsonld-claim-mismatch` (2), `pseo-unpublished-entity` (1).
  - `seo-none sıfır sinyal`: dört kontrol de `kontrol edilmedi`; kapsamda dört `seo:` kaydı var.
  - `panel-coverage-gap seo kayıtlarını saymaz`.
  - `--landing` verildiğinde vitrin kanıtı `l:` önekini taşır.
  - `_files` ve landing bağlamı çıktıda yer almaz.
  - Kart:
    - üç kart dosyası çıktı klasöründe;
    - `uçtan uca kart gizliliği`: fixture adı ve rotaları üç dosyada geçmez;
    - `--lang en` İngilizce etiket verir; `--lang` yokken `LANG=tr_TR.UTF-8` Türkçe verir.
  - Özet ve CLI:
    - özette `## SEO ve pSEO` bölümü (aday sayısı, kontrol durumları, gerekçeler) var;
    - CLI'da `kart:` satırı var.
  - Devirler: devir sayısı 15; her yeni sinyal bir devirde. Mevcut testler, `"seo"` gerektiren güncellemeler dışında yeşil kalır.
  - Mevcut tarama çıktısının alanları değişmez; yalnız `seo` eklenir.
- [ ] Uygula.
- [ ] **Saha (salt okunur, controller yapar):**
  - Komut: `node scripts/scan-workspace.mjs --root <özel ana repo> --lang tr --out <geçici klasör>`.
  - Çalışma süresi en çok +3 sn artmalı.
  - pSEO adayları, kontrol ve sinyal özeti ledger'a **kimliksiz** yazılır.
  - Beklenmeyen bir önem-2 ya da önem-3 sinyal sistematik hata ayıklamayla incelenir ve uydurma örnekli bir regresyon testiyle düzeltilir.
- [ ] `npm test` yeşil olmalı. Commit: `scanner: SEO analysis, scorecard output and summary`.

### Task 5: Skill akışı, belgeler, örnek kart, sürüm 0.5.0

**Dosyalar**
- Değişen skill dosyaları:
  - `skills/05-acquisition-and-drift/SKILL.md` ("B. SEO" bölümü: adaylar, belirsiz adaylar, parçacık kuralı `«DOĞRULA: …»`, `aggregateRating` kuralı, skill 01'e devir);
  - `skills/00-compass-orchestrator/SKILL.md` (`--lang` her çağrıda, kart yolu ve "yalnız sayım" notu, otomatik paylaşım yok);
  - `skills/00-compass-orchestrator/references/output-contract.md` (`seo`, `scorecard`).
- Değişen belgeler:
  - `README.md` ve `README.tr.md` (kısa "pSEO + JSON-LD" ve "Skor kartı / Scorecard" bölümleri, Options içinde `--lang`, örnek kart görüntüsü, durum satırında v0.5.0);
  - `docs/01-kapsam-matrisi.md` (madde 9 ve 36 ✅, toplamlar, sıra tablosunda 4. satır ✅).
- Sürüm dosyaları: `package.json`, `.claude-plugin/plugin.json`, `marketplace.json`.
- Yeni: `docs/assets/scorecard-example.svg` ve `docs/assets/scorecard-example.tr.svg`, seo-next fixture'ından üretilir.
- Test: `tests/skills.test.mjs`.

**Adımlar**
- [ ] **Testler (kırmızı):**
  - `05 pSEO adımı`: SKILL.md'de `seo.pseo`, `belirsiz`, `«DOĞRULA:` ve `aggregateRating` geçer.
  - `SEO sinyalleri gerçek`: skill 05'teki `` `(pseo|jsonld)-[a-z-]+` `` adlarının hepsi `scripts/lib/seo.mjs` içinde bulunur.
  - `orkestratör kartı anar`: SKILL.md'de `--lang` ve `scorecard.svg` geçer; output-contract'ta `seo` geçer.
  - `README kart`: README'lerde `--lang` geçer, `docs/assets/scorecard-example` görüntüsüne bağlantı vardır ve görüntü dosyası mevcuttur.
  - `sürüm her yerde aynı` → `0.5.0`.
- [ ] Uygula: spec §6. Örnek kart `buildScorecard` ile seo-next taramasından, sabit tarihle üretilir.
- [ ] `npm test` yeşil olmalı. Gizlilik için `git grep` çalıştırılır. Commit: `skills: pSEO and scorecard flow, version 0.5.0`.
