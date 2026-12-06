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

**Spec:** `docs/superpowers/specs/2026-12-06-v05-pseo-skor-karti-design.md`. Bağlayıcıdır; plan ondan doğar. Spec'teki "Yapan incelemesinden sonra verilen kararlar" bölümü de bağlayıcıdır. Spec ile plan çelişirse spec geçerlidir.

**Plan incelemesi:** Fable (2026-12-06). Critical 1–5, Important 6–13 ve Minor'lar spec'e işlendi: rota girdisi, Laravel herkese açıklık kuralı, sitemap üretici türleri, tablo süzgeçleri, fiyat belirteçleri, ulaşan JSON-LD, uygulanamaz kontroller, kart yolu, yerel ayar `C`.

**Ledger:** `.superpowers/sdd/2026-12-06-v05-pseo-skor-karti/progress.md`

## Genel kısıtlar

**Teknik**
- Sıfır bağımlılık, Node ≥20.
- Her kontrolün fixture'ı ve testi olur; önce kırmızı test yazılır.

**Kanıt kuralları**
- Kanıt dışı yollar için `isEvidencePath` (`modes.mjs`), `COMPILED` ve `TEST_CODE` (`family.mjs`) kullanılır. `TEST_CODE` ve `COMPILED` export edilir; `family.mjs`'te başka değişiklik yapılmaz.
- Ad normalleştirmesi `modes.mjs` içindeki `normName` ile, yol normalleştirmesi `family.mjs` içindeki `normPath` ile yapılır.
- Kontrol sonucu `var | yok | kontrol edilmedi` olur. Bakılacak şey yoksa kontrol `applicable: false` taşır; kapsama yazılmaz, kartta sayılmaz.
- `analyzeSeo` ham `w._routes` listesini alır: `{ method, path, file, kind, auth, page?, name? }`. Testlerde elle verilen rotalar da bu biçimdedir.
- `yok` yalnız kanıt yeri okunduysa verilir. Kontrol edilemeyen her şey `seo.coverage.skipped` listesine `{ part: 'seo:<kontrol>', reason }` olarak yazılır ve `panel_surfaces.coverage.skipped` listesine de eklenir.
- `panel-coverage-gap` süzgeci `!/^mode/` yerine `!/^(mode|seo):/` olur.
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
- `C`, `POSIX` ve boş değer `en` sayılır ve not yazılmaz.

**Diğer**
- Commit'lerde ve dosyalarda Claude ya da AI yazar satırı olmaz.
- Sürüm `0.5.0`. npm yayını yapılmaz.

## İnceleme odağı

1. **Giriş isteyen ya da panel varlığı aday olmaz.** `auth` middleware'li Laravel rotası, `dashboard/[id]`, `Invoice` tablosu, tümü dinamik `/[slug]` aday olmamalı. Kanıtsız `changelog/[slug]` adayı `belirsiz` kalmalı ve hiçbir sinyal üretmemeli. Çerçeve ve kiracı tabloları aday olmamalı. Rota tespiti eksik olan yığında `pseo-unpublished-entity` çıkmamalı. Yalnız bağımlılık türü sitemap üreticisi `yok` vermemeli.
   Test: Task 1 `panel ve kimlik rotaları aday değil`, `tümü dinamik rota aday değil`, `kanıtsız rota belirsiz`, `çerçeve ve kiracı tabloları aday değil`, `rota tespiti eksikse published null`, `bağımlılık üreticisi bilinmiyor`; Task 2 `belirsiz aday kontrole girmez`.
2. **Vitrin yoksa "yok" denmez, sinyal üretilmez.** Yalnız panel ve API içeren repoda dört kontrol de `kontrol edilmedi` çıkmalı; SEO sinyali 0 olmalı.
   Test: Task 2 `vitrinsiz repo kontrol edilmedi`; Task 4 `seo-none sıfır sinyal`.
3. **Fiyat biçimleri ve bozuk JSON-LD.** `$29`, `29.00 USD`, `29,00 TL` eşdeğer sayılmalı; `2029` içindeki `29` eşleşmemeli; sayfada fiyat belirteci yoksa `visible: null` olmalı ve uyuşmazlık sayılmamalı. Bozuk blok `parse_errors` sayacını artırmalı; tarama çökmemeli.
   Test: Task 2 `fiyat biçimleri eşdeğer`, `fiyat belirteci yoksa bilinmiyor`, `bozuk JSON-LD çökmez`.
4. **Kartta hiçbir tanımlayıcı geçmez.** Fixture'ın repo adı, rota yolları, varlık adları ve host'u üç dosyanın hiçbirinde bulunmamalı. `--out` kök dışındayken de `scorecard.md` `../` ya da mutlak yol yazmamalı. SVG'de, `xmlns` özniteliği çıkarıldıktan sonra, `<script`, `href=`, `url(` ve `http` olmamalı.
   Test: Task 3 `kart gizliliği`, `kök dışı out yolu`; Task 4 `uçtan uca kart gizliliği`.
5. **Kart dili.** `--lang` verilmezse `LANG=tr_TR.UTF-8` Türkçe vermeli. `LANG=C.UTF-8` `en` vermeli ve not yazmamalı. `de` dili `en`'e düşmeli ve not yazmalı. Farklı dillerde sayılar aynı kalmalı.
   Test: Task 3 `dil çözümü`, `dil düşüşü notu`, `aynı sayı farklı etiket`.

---

### Task 1: Varlık adı, pSEO adayları, fixture'lar

**Dosyalar**
- Yeni: `scripts/lib/seo.mjs`, `tests/seo.test.mjs`.
- Yeni fixture'lar (spec §7): `tests/fixtures/seo-next/`, `seo-laravel/`, `seo-none/`.
- Değişen: `scripts/lib/family.mjs` (yalnız `TEST_CODE` ve `COMPILED` export edilir).

**Arayüzler**
- Kullanılır: mevcut `fixtureCtx(name, routes, { stack, schema })` (`tests/helpers/family-ctx.mjs`), `normName`, `normPath`, `isEvidencePath`.
- `entityName(s) -> string`: `normName` sonucu. `Integration`, `integrations` → `integration`; `BlogPost` → `blog_post`; `courses` → `course`.
- `pseoCandidates({ ctx, landingCtx, classifySurface, liveSitemapUrls, stack }) -> { items: Candidate[], truncated, skipped }`
  - `ctx.routes` ham `w._routes` biçimindedir; `ctx.schema` `detectSchema` biçimindedir.
  - `Candidate`: `{ entity, sources, route?, template?, table?, collection?, count?, public: 'kanıtlı'|'belirsiz', published: true|false|null, static_generation: 'var'|'yok'|'bilinmiyor', sitemap: 'var'|'yok'|'bilinmiyor', jsonld_types: [], evidence: [] }`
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
    - `template`: kanıtlı (vitrin yüzeyi), `sitemap: yok` (elle yazılmış `app/sitemap.ts` yalnız `integrations` segmentini anıyor);
    - `changelog`: `belirsiz`;
    - `post`: koleksiyon, `/blog/:p` şablonu `content/posts` klasörünü okuduğu için `published: true`;
    - `city`: yalnız tablo kaynaklı, `published: false`;
    - `guide`: koleksiyon, `count: 6`.
  - `panel ve kimlik rotaları aday değil`:
    - `dashboard/[id]`;
    - Laravel `auth` grubundaki `/account/{id}`;
    - `Invoice` tablosu.
  - `tümü dinamik rota aday değil`: `/[slug]`, `/{any}`.
  - `kanıtsız rota belirsiz`.
  - **seo-laravel.**
    - `city` adayı kanıtlı: rota hiçbir auth grubunun içinde değil ve aynı dosyada `auth` middleware kullanımı var.
    - Yalnız `spatie` bağımlılığı var → `sitemap: bilinmiyor` (`bağımlılık üreticisi bilinmiyor`).
  - `çerçeve ve kiracı tabloları aday değil`: `failed_jobs`, `email_templates`, `team_id`'li `tags`.
  - `rota tespiti eksikse published null`: yığın `ROUTE_ADAPTED` dışında (ör. Astro) ya da hiç web rotası yok → tablo adayı `published: null`, `skipped` listesinde `seo:pseo` kaydı var.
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
- Değişen: `scripts/lib/seo.mjs`, `scripts/lib/live-site.mjs` (`extractPage` ve `scanLiveSite` sayfa nesnesine `jsonld`).
- Test: `tests/seo.test.mjs`, `tests/scanner.test.mjs` (`extractPage` bölümü).

**Arayüzler**
- `codeJsonLd(ctx, classifySurface) -> [{ file, surface, types, dynamic, fields: { price?, currency?, rating_value?, review_count? } }]`
  - Literal olmayan alan değeri `'dinamik'` olur.
- `extractPage(html).jsonld -> { types: string[], offers: [{ price, currency, visible: true|false|null }], rating: { value, count } | null, has_review_text: boolean, parse_errors: number }`
  - Mevcut alanlar değişmez. Sayfa metni döndürülmez.
- Kontrol fonksiyonları, her biri `check` döndürür:
  - `jsonldPresenceCheck({ codeLd, liveSite, storefrontFiles })` (vitrin dosyaları: `marketing` yüzeyi + kanıtlı aday şablonları + kök düzenler)
  - `pseoJsonLdCheck(candidates)` (adaya ulaşan JSON-LD: şablon, tek adım import/include, ata ve kök düzenler; paylaşılan bileşene ulaşılamıyorsa `bilinmiyor`)
  - `pseoSitemapCheck(candidates)`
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
    - `@context` içermeyen düz bir `@type` nesnesi sayılmaz;
    - Blade `@@type` yazımı tanınır.
  - `extractPage` (JSON-LD'li sayfa):
    - JSON-LD'li HTML'de türler ve teklifler çıkar;
    - `@graph` açılır;
    - `fiyat biçimleri eşdeğer`: sayfada `$29.00/mo`, `29,00 TL` ya da `USD 29` → `visible: true`; sayfada yalnız `$39` → `false`; `€1.299,00` ve `$1,299.00` → `1299`;
    - `2029` yılı içindeki `29` fiyat belirteci sayılmaz;
    - `fiyat belirteci yoksa bilinmiyor`: sayfada para simgeli sayı yoksa `visible: null`;
    - `bozuk JSON-LD çökmez` (`parse_errors: 1`, diğer blok okunur).
  - `extractPage` (yorum metni ve gizlilik):
    - `has_review_text` için Türkçe ve İngilizce örnekler;
    - mevcut `extractPage` testleri değişmeden yeşil kalır;
    - `scanLiveSite` yerel sunucuyla (`tests/modes-scan.test.mjs:195` deseni) sayfada `jsonld` döndürür.
  - `jsonld_presence`:
    - seo-next sonucu `var`;
    - `vitrinsiz repo kontrol edilmedi` (seo-none);
    - vitrin dosyası var ama JSON-LD yoksa `yok`.
  - `pseo_jsonld`: seo-next sonucu `yok` ve `detail.missing` içinde `template` var.
  - `belirsiz aday kontrole girmez`: `changelog`, `missing` listesinde yok.
  - `paylaşılan bileşene ulaşan aday var sayılır`: şablon `import JsonLd from '../components/JsonLd'` yapıyor → `var`; JSON-LD'li bileşen var ama şablon import etmiyor → `kontrol edilmedi`.
  - `kök düzen sayılır`: `app/layout.tsx` içinde JSON-LD → altındaki şablonlara ulaşır.
  - `pseo_sitemap`:
    - seo-next sonucu `yok`;
    - seo-laravel (yalnız bağımlılık üreticisi) → `kontrol edilmedi`;
    - yayında kanıtlı aday yoksa `applicable: false`.
  - `jsonld_consistency`:
    - seo-next'te `rating_hardcoded` ve `rating_without_reviews` olur, sonuç `yok`;
    - canlı sayfada görünmeyen fiyat `price_not_visible` verir;
    - Blade'de yalnız dinamik alanlar varsa ve canlı site yoksa sonuç `kontrol edilmedi` olur;
    - JSON-LD hiç yoksa `applicable: false`;
    - `visible: null` teklif uyuşmazlık sayılmaz.
  - `analyzeSeo`:
    - dört kontrol sabit sırada;
    - aday şablonunun JSON-LD türleri `jsonld_types` alanına dolar;
    - kapsam kayıtları `seo:` önekini taşır; `applicable: false` kontroller kapsama yazılmaz;
    - landing kanıtı `l:` önekini taşır.
  - `seoSignals`:
    - dört sinyal için çıkar ve çıkmaz durumları;
    - `price_not_visible` önem 3, diğer uyuşmazlıklar önem 2;
    - `jsonld_presence: yok` sinyal üretmez;
    - `seoSignals(undefined, add)` hiçbir şey eklemez;
    - `published: null` aday `pseo-unpublished-entity` üretmez.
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
  - Sayım kaynakları spec §5 ve "kararlar" bölümündedir.
- `badgeEmbedPath(rootAbs, outAbs) -> string`: çıktı klasörü kökün içindeyse `./<göreli>/badge.svg`, değilse `./badge.svg`.
- `buildScorecard(codeMap, { lang, fallback, date, embedPath }) -> { counts, svg, badge, md }`

**Adımlar**
- [ ] **Testler (kırmızı):**
  - `scorecardCounts`, elle kurulmuş bir `codeMap` ile:
    - önemlere göre sinyal sayıları;
    - kontroller: tür, aile ve SEO kontrollerinden `var`/`yok` olanlar `done`; `kontrol edilmedi` olup `applicable: false` taşımayanlar + kapsam kayıtlarından `part`'ı `mode:`/`family:`/`seo:` ile başlamayanlar `skipped`;
    - yüzey ve iddia sayılarına landing de eklenir;
    - `registry_rows` toplamı.
  - `aile satırı yalnız aile varsa`.
  - `SVG geçerli`:
    - `<svg` ile başlar, `</svg>` ile biter;
    - etiketler dengeli;
    - `xmlns="http://www.w3.org/2000/svg"` var; bu öznitelik çıkarıldıktan sonra `<script`, `href=`, `url(` ve `http` içermez (alt satırdaki repo adresi düz metin olarak `github.com/kologlu61/growth-compass` biçiminde yazılır).
  - `kart gizliliği`: `codeMap` içinde root, rota, varlık ve host değerleri bulunur; bunların hiçbiri `svg`, `badge` ya da `md` içinde geçmez.
  - `rozet`:
    - sinyal varsa yüksek ve orta sayılar görünür;
    - sinyal yoksa sözlükteki "sinyal yok" karşılığı yazılır.
  - `dil çözümü`:
    - `('tr', {})` → `tr`;
    - `(undefined, { LANG: 'tr_TR.UTF-8' })` → `tr`;
    - `LC_ALL` `LANG`'dan önce gelir;
    - `('de', {})` → `en` ve `fallback: true`;
    - `(undefined, { LANG: 'C.UTF-8' })` ve `POSIX` → `en`, `fallback: false`;
    - `(true, {})` (değersiz `--lang`) yok sayılır.
  - `dil düşüşü notu`: `md` başında not bulunur.
  - `aynı sayı farklı etiket`: `tr` ve `en` sürümlerinde sayılar aynı, etiketler farklı olur.
  - `deterministik`: aynı girdi ve aynı tarih bayt bayt aynı çıktıyı verir.
  - `md içeriği`: gömme satırı `![growth-compass](<embedPath>)` biçimindedir ve "yalnız sayım" notu bulunur.
  - `kök dışı out yolu`: `badgeEmbedPath('/a/repo', '/tmp/x')` → `./badge.svg`; `badgeEmbedPath('/a/repo', '/a/repo/.growth-context')` → `./.growth-context/badge.svg`; sonuçta `..` ya da mutlak yol yok.
- [ ] Uygula: spec §5. Renk kontrastı en az 4.5:1 olmalı (önem 3 koyu kırmızı, önem 2 amber, önem 1 gri, açık arka plan).
- [ ] `npm test` yeşil olmalı. Commit: `scanner: scorecard and badge`.

### Task 4: Tarayıcıya bağlama, özet, kart yazımı, devirler, saha

**Dosyalar**
- Değişen: `scripts/scan-workspace.mjs`:
  - `--lang` seçeneği (değersiz `--lang` yok sayılır);
  - `finalizeWorkspace` sonrasında `analyzeSeo`: ana repo için `{ ws: primary, ctx: { files: primary._files, rd, routes: primary._routes, stack, schema } }`, landing için aynısı `LANDING` köküyle (`toCtxRoutes` kullanılmaz; ham rotalar);
  - `primary.seo`;
  - kapsam birleştirme;
  - `quickSignals` içinde `seoSignals(w.seo, add)`;
  - `panel-coverage-gap` süzgecinin `!/^mode/` yerine `!/^(mode|seo):/` olması;
  - ilişkili repoların `quickSignals(rw)` çağrısı `seo` olmadan çalışmaya devam eder;
  - özette `## SEO ve pSEO` bölümü;
  - kart dosyalarının yazımı (`resolveLang(args.lang, process.env)`, `badgeEmbedPath(ROOT, OUT)`, tarih `generated_at`'in gün kısmı);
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
  - `--root seo-laravel` taramasında `city` adayı kanıtlı ve yayında, `pseo_sitemap` `kontrol edilmedi`, `pseo-not-in-sitemap` yok; `failed_jobs`, `email_templates`, `tags` aday değil.
  - `seo-none sıfır sinyal`: dört kontrol de `kontrol edilmedi`; SEO sinyali 0; `jsonld_presence` kapsama `seo:jsonld_presence` (vitrin okunamadı) olarak yazılır, uygulanamaz olanlar yazılmaz.
  - `panel-coverage-gap seo kayıtlarını saymaz`.
  - `--landing` verildiğinde vitrin kanıtı `l:` önekini taşır.
  - `_files` ve landing bağlamı çıktıda yer almaz.
  - Kart:
    - üç kart dosyası çıktı klasöründe;
    - `uçtan uca kart gizliliği`: fixture adı ve rotaları üç dosyada geçmez;
    - `--lang en` İngilizce etiket verir; `--lang` yokken alt süreç ortamında `LANG=tr_TR.UTF-8` ve `LC_ALL` silinmiş → Türkçe;
    - `--out` kök dışında (geçici klasör) → `scorecard.md` içinde `..` ve mutlak yol yok.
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
