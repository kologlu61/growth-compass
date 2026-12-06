# v0.5.1 Ürün odaklı içerik ve rakip repolar: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tarayıcı koddan kanıtlı içerik tohumları çıkarsın (`workspace.content`). Yeni skill 08 bunları brief'e çevirip uzman skill'lere devretsin. Rakip repolar kaynaklı bir belgede dursun.

**Architecture:**
- Saf modül `scripts/lib/content.mjs`, workspace nesnesinden ve ham git metninden tohum üretir.
- `scan-workspace.mjs`, SEO bloğundan sonra modülü çağırır; sonucu `primary.content` alanına, kapsamı panel kapsamına yazar.
- Skor kartı ve özet tohum sayısını gösterir.
- Skill, sözleşme ve belgeler Task 3 ile 4'te.

**Tech Stack:** Node ≥20 ESM, sıfır bağımlılık, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-06-v051-icerik-rakip-design.md`

## Global Constraints

- Sıfır çalışma zamanı bağımlılığı; Node ≥20 ESM.
- Commit mesajlarına ve dosyalara hiçbir yazar, ortak yazar ya da AI atfı eklenmez (`Co-Authored-By` yok).
- Özel proje adları, yolları ve cümleleri repoya girmez; testler yalnız repo fixture'larını ve geçici kopyaları kullanır.
- Tohum kimliği: `<tür>:<anahtar>`. En çok 30 tohum; kesilen sayı `truncated`.
- Tür sırası: `undersold`, `shipped`, `calculator`, `pseo_hub`, `stuck_screen`. Tür içinde kanıt sayısına göre azalan, eşitlikte `key` alfabetik.
- Kapsam kaydı: `{ part: 'content:<tür>', reason }`.
- `panel-coverage-gap` süzgeci `!/^(mode|seo|content):/` olur. Kartın `skipped` sayımı `content:` önekini saymaz.
- Yeni sinyal yok.
- Skor kartında yalnız sayı vardır; tohum başlığı ve commit konusu kart, rozet ve `scorecard.md` dosyalarına asla girmez.
- Eksik bilgi işareti tek biçimdir: `«DOĞRULA: …»`.
- Devir sayısı 16; yeni devir `need: "content"`.
- Sürüm `0.5.1`: `package.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `scan-workspace.mjs` `VERSION`.

## Plan kararları (spec'in yapana bıraktığı yerler)

- **Fixture:** Yeni `content-saas` fixture'ı yerine mevcut fixture'lar kullanılır; ölçülen tohum kaynakları:
  - `laravel-mini`: izinli ama vitrinde yok 4, plan kaynağı ve 2 limit.
  - `panel-mini`: eylemsiz boş durum 2, plan ve 2 limit.
  - `seo-next`: yayında ve kanıtlı pSEO adayı 3.

  Mevcut içerik ve tekrar testi, `laravel-mini`'nin geçici kopyasına yazılan 5 Markdown dosyasıyla yapılır. Bu, fixture sayısını büyütmeden spec'teki dört durumu karşılar. Spec §7 buna göre güncellendi.
- **Git kökü kuralı:** Git ancak `git -C ROOT rev-parse --show-prefix` boş dize döndürürse okunur. Bu, tarama kökünün git kökü olduğu anlamına gelir; Windows yol biçiminden de bağımsızdır. Böylece repo içindeki fixture'lar growth-compass'ın kendi geçmişini okumaz. Aksi hâlde ya da hata çıkarsa `content:shipped` → `git geçmişi yok`.
- **Git ortamı:** Yeni git çağrıları `GIT_` ile başlayan ortam değişkenleri silinmiş bir `env` ile çalışır; böylece kancadan gelen `GIT_DIR` başka bir repoyu okutmaz. Log çağrısına `-c core.quotepath=false` eklenir.
- **Testlerde geçici git reposu:** `git -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit …`.
- **Yüzey üyeliği:** `shipped` için dosya `w.surfaces.panel.files` ya da `w.surfaces.marketing.files` içinde olmalıdır (tam listeler). `classifySurface` kullanılmaz; yalnız yol düzenli ifadesi olduğu için `public/logo.png` dosyasını vitrin sayar.
- **Skor kartı satırı:** `İçerik tohumu` satırı her zaman gösterilir, 0 olsa da. Altı satır sığar (son satır y = 218).
- **Kapsama yalnız kontrol edilemeyen tür yazılır.** Kontrol edilip sıfır çıkan tür yazılmaz.

## Review Focus

1. **Monorepo alt klasörünü tarama:** Git kökü tarama kökünden farklıysa `shipped` sessizce başka bir projenin commit'lerini almamalı. Test: Task 2 `git kökü farklıysa shipped kapsama düşer`.
2. **Commit konusunda özel bilgi:** Konu kart, rozet ve `scorecard.md`'ye sızmamalı. Test: Task 2 `commit konusu karta sızmaz` (geçici repo, gerçek commit).
3. **Büyük ve küçük harf, Türkçe karakter:** Tekrar kontrolünde `İçerik` ile `içerik` aynı sözcük sayılmalı. Test: Task 1 `jaccard türkçe büyük harfi eşler`.
4. **Okunamayan Markdown:** `rd` string dışı döndürürse dosya atlanmalı, sayı kapsama yazılmalı. Test: Task 1 `okunamayan içerik dosyası kapsama yazılır`.
5. **30 tohum sınırı:** Sınır aşılınca sıra korunmalı (`undersold` önce), `truncated` doğru olmalı. Test: Task 1 `30 sınırı tür sırasını korur`.

---

### Task 1: Saf içerik modülü

**Files:**
- Create: `scripts/lib/content.mjs`
- Test: `tests/content.test.mjs`

**Interfaces:**
- Consumes:
  - `TEST_CODE` from `scripts/lib/family.mjs`;
  - `isEvidencePath` from `scripts/lib/modes.mjs`.
- Produces:
  - `MAX_SEEDS = 30`.
  - `parseGitLog(text: string) -> Array<{ hash, subject, files: string[] }>`. Girdi biçimi: `git log --name-only --format=%x1e%h%x1f%s`.
  - `existingContent(sources: Array<{ files: string[], rd: (f)=>string|null, pre: string }>) -> { count, titles: string[], unreadable: number }`. En çok 200 başlık.
  - `titleSimilarity(a: string, b: string) -> number`: Jaccard benzerliği; yalnız 3 harften uzun sözcükler (`\p{L}\p{N}` dizileri), `toLocaleLowerCase('tr')` ile. Birleşim boşsa 0.
  - `contentSeeds({ w, gitCommits: Array|null, existing }) -> { seeds, truncated, existing: { count, titles }, coverage: { skipped } }`.
    - `gitCommits === null` git yok demektir.
    - `existing` = `existingContent` çıktısı.

**Tohum nesnesi:** `{ id, kind, key, title_hint, audience_hint: null, evidence: string[], channels: string[], handoff, duplicate_of? }`.

| kind | kaynak (`w` içinde) | key | title_hint | evidence | channels | handoff |
|---|---|---|---|---|---|---|
| `undersold` | `registry_coverage.approved_not_on_site[]` | `id` | `sentence` ilk 120 kr. | `` `${registry}#${id}` `` | `['blog','social','storefront']` | `content` |
| `shipped` | `gitCommits` | `hash` | `subject` ilk 120 kr. | `[hash, ...≤3 yüzey dosyası]` | `['social','changelog','blog']` | `content` |
| `calculator` | `pricing` | `pricing` | `Fiyat ve limit hesaplayıcı` | `[ilk plan tablosu (table:<ad>) ya da config dosyası, ...ilk 3 limitin kanıtı: limit_enforcement[].file (dosya:satır) ya da limit_symbols[].sample[0]]` | `['lead_magnet','free_tool']` | `free-tool` |
| `pseo_hub` | `seo.pseo.items`, `published===true && public==='kanıtlı'` | `entity` | `entity` | `item.evidence` ilk 3 | `['blog']` | `seo` |
| `stuck_screen` | `panel_surfaces.empty_states`, sayfaya göre gruplanmış | `page` | sayfa dosya adı | o sayfadaki bütün `e.evidence` | `['help','onboarding_email','blog']` | `content` |

Seçim kuralları:
- **`shipped`:** Konu `/^(feat(\([^)]*\))?!?:|(add|added|ekle|eklendi|yeni|new)\b)/i` ile eşleşir **ve** `TEST_CODE` dışı en az bir dosya `w.surfaces.panel.files` ya da `w.surfaces.marketing.files` içindedir.
- **`calculator`:** `plan_tables.length + plan_config_files.length > 0` **ve** (`limit_enforcement.length >= 2` ya da `count >= 2` olan `limit_symbols` sayısı ≥ 2).
- **`stuck_screen`:** `scan-workspace.mjs:673`'teki `panel-empty-no-action` süzgecinin aynısı. Yani `empty_branch !== 'var+eylem'` ve sayfa `pages` içinde `why` `panel-yüzeyi` ya da `auth-rota` olarak geçer. `panel_surfaces.coverage.skipped` içinde `part==='all'` varsa tür atlanır.

Kapsam nedenleri, birebir:

| part | reason | koşul |
|---|---|---|
| `content:undersold` | `iddia kaydı yok` | `w.registry_coverage` yok |
| `content:shipped` | `git geçmişi yok` | `gitCommits === null` |
| `content:shipped` | `son 14 günde commit yok` | `gitCommits.length === 0` |
| `content:calculator` | `fiyat/plan kaynağı yok` | plan tablosu ve config yok |
| `content:stuck_screen` | `panel yüzeyi taranmadı` | `panel_surfaces` yok ya da `all` atlandı |
| `content:existing` | `okunamadı: <n> dosya` | `existing.unreadable > 0` |

**Tekrar kontrolü:** `existing.titles` içinde `max(titleSimilarity(seed.title_hint, t), titleSimilarity(seed.key, t)) >= 0.5` olan ilk başlık `duplicate_of` alanına yazılır.

**`existingContent` kuralı:**
- Yalnız `isEvidencePath` geçen, `\.(md|mdx|mdoc)$` uzantılı dosyalar alınır.
- Dosyanın klasörü `/(^|\/)(content|posts|blog|docs|guides)(\/|$)/` ile eşleşmeli ve klasörde en az 5 Markdown dosyası olmalı.
- Kök `docs/` ve `.github/` hariç. `readme|changelog|license|contributing` adlı dosyalar hariç.
- Başlık: ön bilgideki `title:` (tırnaklar soyulur) → ilk `# ` başlığı → dosya adı.

- [ ] **Step 1: Write the failing tests** (`tests/content.test.mjs`)

```js
test('parseGitLog commit ve dosyaları ayırır', () => {
  const t = '\x1eabc1234\x1ffeat: proje şablonu\n\napp/dashboard/x.tsx\ntests/x.test.ts\n\x1edef5678\x1ffix: düzelt\n\napp/a.ts\n';
  assert.deepEqual(parseGitLog(t), [
    { hash: 'abc1234', subject: 'feat: proje şablonu', files: ['app/dashboard/x.tsx', 'tests/x.test.ts'] },
    { hash: 'def5678', subject: 'fix: düzelt', files: ['app/a.ts'] }]);
});
test('shipped: feat panel dosyası tohum, fix ve yalnız test dosyası tohum değil', () => {
  const w = { surfaces: { panel: { files: ['app/dashboard/e.tsx', 'app/dashboard/t.tsx'] }, marketing: { files: [] } } };
  const commits = [
    { hash: 'a1', subject: 'feat: dışa aktarma', files: ['app/dashboard/e.tsx'] },
    { hash: 'b2', subject: 'fix: hata', files: ['app/dashboard/e.tsx'] },
    { hash: 'c3', subject: 'feat(x): yalnız test', files: ['tests/dashboard/e.test.ts'] },
    { hash: 'd4', subject: 'Eklendi: ekip daveti', files: ['app/dashboard/t.tsx'] },
    { hash: 'e5', subject: 'feat: add logo', files: ['public/logo.png'] }];
  const r = contentSeeds({ w, gitCommits: commits, existing: { count: 0, titles: [], unreadable: 0 } });
  assert.deepEqual(r.seeds.filter((s) => s.kind === 'shipped').map((s) => s.id).sort(), ['shipped:a1', 'shipped:d4']);
});
test('git yok ve boş geçmiş ayrı kapsam nedeni', () => {
  const ex = { count: 0, titles: [], unreadable: 0 };
  assert.ok(contentSeeds({ w: {}, gitCommits: null, existing: ex }).coverage.skipped.some((s) => s.part === 'content:shipped' && s.reason === 'git geçmişi yok'));
  assert.ok(contentSeeds({ w: {}, gitCommits: [], existing: ex }).coverage.skipped.some((s) => s.part === 'content:shipped' && s.reason === 'son 14 günde commit yok'));
});
test('undersold, calculator, pseo_hub, stuck_screen tablodaki alanlarla', () => { /* elle w nesnesi; her türün id, channels, handoff ve evidence[0] değerini tablodan doğrula; calculator yalnız 1 limitle üretilmez */ });
test('jaccard türkçe büyük harfi eşler', () => {
  assert.ok(titleSimilarity('İçerik Takvimi Şablonu', 'içerik takvimi şablonu') === 1);
  assert.equal(titleSimilarity('abc', 'xyz'), 0);
  assert.equal(titleSimilarity('', ''), 0);
});
test('tekrar adayı duplicate_of alır, tohum silinmez', () => { /* undersold sentence ≈ mevcut başlık → duplicate_of === o başlık, seeds.length değişmez */ });
test('okunamayan içerik dosyası kapsama yazılır', () => {
  const files = ['content/blog/a.md', 'content/blog/b.md', 'content/blog/c.md', 'content/blog/d.md', 'content/blog/e.md'];
  const ex = existingContent([{ files, rd: (f) => (f.endsWith('e.md') ? null : `---\ntitle: "Başlık ${f}"\n---\n`), pre: '' }]);
  assert.equal(ex.count, 4); assert.equal(ex.unreadable, 1);
  const r = contentSeeds({ w: {}, gitCommits: [], existing: ex });
  assert.ok(r.coverage.skipped.some((s) => s.part === 'content:existing' && s.reason === 'okunamadı: 1 dosya'));
});
test('stuck_screen aynı sayfadaki listeleri tek tohumda birleştirir', () => { /* aynı page iki empty_states → tek 'stuck_screen:<page>', evidence 2 */ });
test('mevcut başlık 200 ile sınırlı', () => { /* content/blog altında 210 .md → titles.length 200, count 210 */ });
test('kök docs ve 5ten az dosyalı klasör sayılmaz', () => { /* docs/a..e.md → count 0; content/blog 4 dosya → count 0 */ });
test('30 sınırı tür sırasını korur', () => {
  /* 40 approved_not_on_site + 1 calculator kaynağı → seeds.length 30, hepsi undersold, truncated 11 */
});
test('kanıt sayısı ve key sırası deterministik', () => { /* aynı girdiyle iki çağrı deepEqual; aynı türde evidence uzunluğu azalan */ });
```

Yorum satırlı testleri, yorumda yazan değerlerle eksiksiz yaz; gövdesiz test bırakma.

- [ ] **Step 2:** Run `node --test tests/content.test.mjs`. Expected: FAIL (`content.mjs` yok).
- [ ] **Step 3:** Yukarıdaki Interfaces ve tablolara göre `scripts/lib/content.mjs` yaz.
- [ ] **Step 4:** Run `node --test tests/content.test.mjs && npm test`. Expected: tümü PASS.
- [ ] **Step 5:** Commit: `git add scripts/lib/content.mjs tests/content.test.mjs && git commit -m "scanner: content seeds module"`

---

### Task 2: Tarayıcıya bağlama, özet ve skor kartı

**Files:**
- Modify: `scripts/scan-workspace.mjs`:
  - SEO bloğundan (yaklaşık `:871-884`) hemen sonra içerik bloğu;
  - `:672-674` civarındaki `panel-coverage-gap` süzgeci;
  - `summaryMd` yanına `contentMd`;
  - özet birleştirme (`:1092-1100`).
- Modify: `scripts/lib/scorecard.mjs`:
  - `scorecardCounts` (`content: { seeds }`);
  - `skipped` süzgeci;
  - `renderSvg` satırı;
  - md tablosu;
  - TR ve EN sözlük: `content: 'İçerik tohumu' / 'Content seeds'`.
- Test: `tests/content-scan.test.mjs`, `tests/scorecard.test.mjs` (ekleme).

**Interfaces:**
- Consumes: Task 1'in `contentSeeds`, `existingContent`, `parseGitLog` fonksiyonları.
- Produces:
  - `code-map.json` → `workspace.content = { seeds, truncated, existing: { count, titles }, coverage: { skipped } }`;
  - `scorecardCounts(cm).content.seeds: number`.

**Bağlama:** İçerik bloğu SEO bloğundan hemen sonra ve `quickSignals` ile `_files` silme satırlarından önce durur.
- Plan kararlarındaki git kökü ve ortam kuralıyla: `git -c core.quotepath=false -C ROOT log --since=14.days --name-only --format=%x1e%h%x1f%s` okunur ve `parseGitLog` uygulanır; kural tutmazsa `null`.
- `existingContent` kaynakları: `{ files: primary._files, rd: (f)=>read(ROOT,f), pre: '' }` ve landing varsa `{ ..., pre: 'landing:' }`.
- `primary.content = contentSeeds(...)`.
- Kapsam, SEO bloğundaki tekrarsız birleştirmeyle `panel_surfaces.coverage.skipped` listesine eklenir.

**Özet:** `contentMd(content)` bir `## İçerik tohumları` bölümü üretir:
- tür başına sayı satırı;
- tür başına en çok 3 tohum: `` - `<id>` <title_hint> `` (duplicate varsa ` (tekrar adayı)`);
- `Mevcut içerik: <count> başlık`;
- kapsam satırları.

- [ ] **Step 1: Write the failing tests** (`tests/content-scan.test.mjs`; `scanFull(dir, extraArgs) -> { map, summary, stderr, stdout }` ve `copyFixture(name) -> dir` from `./helpers.mjs`; her testte `scanFull(copyFixture('<ad>'))`)

```js
test('laravel-mini: undersold ve calculator tohumları, shipped kapsamda', () => {
  const { map } = scanFull(copyFixture('laravel-mini')); const c = map.workspace.content;
  assert.ok(c.seeds.filter((s) => s.kind === 'undersold').length >= 4);
  assert.ok(c.seeds.some((s) => s.id === 'calculator:pricing'));
  assert.ok(c.coverage.skipped.some((s) => s.part === 'content:shipped' && s.reason === 'git geçmişi yok'));
});
test('panel-mini: stuck_screen tohumu', () => { /* ≥2 stuck_screen, evidence[0] dosya:satır biçiminde */ });
test('seo-next: pseo_hub tohumu', () => { /* 3 pseo_hub, handoff 'seo' */ });
test('mevcut içerik ve tekrar adayı', () => {
  /* copyFixture('laravel-mini') → content/blog/ altına 5 .md; birinin title: ilk undersold tohumunun title_hint değeri; tarama → existing.count 5 ve o tohumda duplicate_of */
});
test('git kökü farklıysa shipped kapsama düşer', () => {
  /* geçici klasör: git init + feat commit'i panel dosyasıyla; alt klasör sub/ taranır → 'git geçmişi yok'; kökün kendisi taranır → shipped tohumu var */
});
test('commit konusu karta sızmaz', () => {
  /* geçici git repo, konu 'feat: GIZLI-KONU-123 panel' panel dosyasıyla; tarama → shipped tohumu var; scorecard.svg, badge.svg, scorecard.md içinde 'GIZLI-KONU-123' yok; laravel-mini kopyasında ilk undersold tohumunun title_hint değeri ve eklenen bir blog başlığı da bu üç dosyada yok */
});
test('panel-coverage-gap content kayıtlarını saymaz', () => { /* seo-scan.test.mjs:65 testinin content: öneki için eşi */ });
test('seo-none: sıfır tohum, kapsamda iddia kaydı ve fiyat kaynağı yok', () => { /* seeds.length 0; content:undersold 'iddia kaydı yok' ve content:calculator 'fiyat/plan kaynağı yok' kapsamda */ });
test('özet İçerik tohumları bölümünü içerir', () => { /* code-map.summary.md içinde '## İçerik tohumları' ve 'Mevcut içerik:' */ });
```

`tests/scorecard.test.mjs` eklemeleri:
- `scorecardCounts` sonucu `content.seeds` alanını taşır;
- `content:` öneki `skipped` sayımına girmez;
- TR kartta `İçerik tohumu`, EN kartta `Content seeds` geçer;
- satır, mevcut 260 piksellik yüksekliğe sığar (son satırın `y` değeri < 240).

- [ ] **Step 2:** Run `node --test tests/content-scan.test.mjs tests/scorecard.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Bağlamayı, özeti ve kartı yukarıdaki gibi uygula.
- [ ] **Step 4:** Run `npm test`. Expected: tümü PASS. `tests/safe-fs.test.mjs` çıktı dosyası sayısı değişmez (yeni dosya yok).
- [ ] **Step 5:** Commit: `git commit -am "scanner: content seeds in code map, summary and scorecard"` (yeni test dosyasını `git add` ile ekle).

---

### Task 3: Skill 08, yayın öncesi liste, sözleşme ve devir

**Files:**
- Create: `skills/08-product-led-content/SKILL.md`
- Create: `skills/00-compass-orchestrator/references/pre-publish.md`
- Modify:
  - `skills/00-compass-orchestrator/SKILL.md`: akışa isteğe bağlı "İçerik (08)" adımı; `.agents/product-marketing.md` yoksa ya da eskiyse pusuladan taslak önerme adımı, karar kapısıyla;
  - `skills/00-compass-orchestrator/references/output-contract.md`: `«DOĞRULA: …»` ve kanıt turu tanımı, `content` alanı, `product-marketing.md` eşlemesi ve yazma kapısı, `08-content-briefs.md` çıktısı;
  - `skills/05-acquisition-and-drift/SKILL.md`: kanıt turu adımı;
  - `skills/03-*`, `skills/04-*`: farklı işaret biçimi varsa `«DOĞRULA: …»` biçimine çevir;
  - `connectors/trusted-skills.json`: devir `need: "content"`;
  - `tests/skills.test.mjs`: devir sayısı 15 → 16 ve yeni testler.

**Interfaces:**
- Consumes: Task 2'nin `workspace.content` şekli.
- Produces: skill 08 adı `growth-compass-product-led-content`; çıktı `.growth-context/08-content-briefs.md`.

**İçerik kuralları:**
- **Skill 08:** frontmatter `name` ve `description`. `description` İngilizce, "Use when …" ile başlar; diğer skill'lerin biçimini izler.
- **Akış:** spec §4'teki beş adım, aynı sırayla.
- **Brief yükümlülükleri (spec §1 ve §4), skill 08'de açıkça yazılı:**
  - `pseo_hub` brief'i pSEO sayfasını değil, ona bağlanan rehber ya da karşılaştırma içeriğini hedefler;
  - `stuck_screen` brief'i skill 07'nin boş durum düzeltmesine not düşer;
  - `calculator` için skill 04'teki simülasyon/hesaplayıcı karar kuralı uygulanır;
  - ölçüm, `impact-ledger` kartı önerisidir ve skill 05 E bölümüne bağlanır;
  - `docs/rakip-repolar.md` yalnız growth-compass'ın kendi reposunda girdidir; kullanıcı projesinde rakip bilgisi skill 04'ün işidir.
- **Ana kural cümlesi (Türkçe):** içerik yalnız kanıtlı yeteneği anlatır; yasak ya da koşullu iddia kapısı açılmadan girmez.
- **`pre-publish.md`:**
  - TR ve EN boş dolgu ifadeleri, her dilde 15–30 tane; kendi sözcüklerimiz, başka repodan kopyalanmaz;
  - kanıtsız üstünlük iddiası;
  - her iddiada sayı ya da kanıt;
  - mevcut içerikle tekrar;
  - `growth-compass check --changed <dosya>` adımı.
- **Devir girdisi:**

```json
{ "need": "content", "when": "İçerik tohumu brief'e dönüştü (skill 08)", "skills": ["marketing-skills:content-strategy", "marketing-skills:social", "marketing-skills:lead-magnets", "marketing-skills:copy-editing"], "source": "https://github.com/coreyhaines31/marketingskills", "signals": [] }
```

- **`product-marketing.md` eşlemesi**, output-contract'ta tablo olarak:
  - Product Overview ← state ve 01;
  - Target Audience, Personas ve Problems & Pain Points ← 02;
  - Competitive Landscape ← 04;
  - Proof Points ← kayıtta doğrulanmış iddialar;
  - Goals ← strategy-map.

  Yazma yalnız karar kapısıyla olur; mevcut dosyada önce fark gösterilir ve `## Changelog` satırı eklenir.

- [ ] **Step 1: Write the failing tests** (`tests/skills.test.mjs` ekleme)

```js
test('skill 08 kanıt turu ve devir adımlarını anar', () => {
  const t = rd('skills/08-product-led-content/SKILL.md');
  for (const w of ['«DOĞRULA:', 'pre-publish.md', 'check --changed', '08-content-briefs.md', 'duplicate_of', 'workspace.content', 'pseo_hub', 'stuck_screen', '07', '04', 'impact-ledger', '05']) assert.ok(t.includes(w), w);
  assert.match(t, /^---\nname: growth-compass-product-led-content\ndescription: Use when /);
});
test('pre-publish listesi iki dilde', () => { /* dosya var; '## TR' ve '## EN' başlıkları; her başlık altında ≥15 madde satırı */ });
test('sözleşme content ve product-marketing eşlemesini anar', () => { /* output-contract: 'workspace.content', 'product-marketing.md', 'Proof Points', '«DOĞRULA: …»' */ });
test('orkestratör product-marketing taslağını anar', () => { /* 00 SKILL.md: 'product-marketing.md' ve '08-product-led-content' */ });
test('content devri var', () => { /* handoffs içinde need 'content' ve 4 skill */ });
test('skill\'lerde tek eksik bilgi işareti', () => { /* skills/**/*.md içinde '[NEEDS INPUT' ve '[DOĞRULA' geçmez */ });
```

`assert.equal(j.handoffs.length, 15)` → `16`.

- [ ] **Step 2:** Run `node --test tests/skills.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Dosyaları yaz.
- [ ] **Step 4:** Run `npm test`. Expected: tümü PASS.
- [ ] **Step 5:** Commit: `git commit -m "skills: product-led content (08), pre-publish list, content handoff"`

---

### Task 4: Rakip repolar belgesi, README, matris ve sürüm

**Files:**
- Create: `docs/rakip-repolar.md`. Kaynak notlar, kontrolcünün görev isteminde verdiği dosyadadır; o dosyanın yolu repoya yazılmaz. Notlarda olmayan hiçbir sayı, tarih ya da lisans yazılmaz; bilinmeyen değer `—` olur.
- Modify:
  - `docs/01-kapsam-matrisi.md`: madde 8 ve 12 ✅ ve kanıt sütunu; toplam satırı;
  - `docs/00-konusma-analizi.md` §3.7: sonuna "Doğrulandı (2026-12-06): bkz. `docs/rakip-repolar.md`";
  - `README.md` ve `README.tr.md`: "Product-led content (0.5.1)" / "Ürün odaklı içerik (0.5.1)" bölümü, skill listesinde 08, durum v0.5.1;
  - sürüm dosyaları (Global Constraints);
  - `tests/scanner.test.mjs` ya da sürümü doğrulayan test.
- Test: `tests/skills.test.mjs` ekleme.

**Belge içeriği (spec §6):**
- Altı repo başlığı, tam adlarıyla:
  - `coreyhaines31/marketingskills`
  - `rdoser13/free-claude-skills`
  - `ekinciio/saas-growth-marketing-skills`
  - `shalintripathi/saas-marketing-agents`, `organic-os` ile birlikte
  - `borghei/Claude-Skills`
  - `cagatayuncu/marketing-machine`
- Her biri için: yıldız ve tarih (2026-12-06), lisans, büyüklük, ne yaptığı, kodu okuyor mu, kanıt kuralı, puanlama, artı, açık. Kendi sözlerimizle; repo başına en çok bir kısa alıntı.
- "Google AI özetinden düzeltilenler" bölümü.
- "Konumlandırma" paragrafı.
- "Alınacaklar" tablosu: spec §6'daki yedi satır, aynı dalga bağlarıyla.

- [ ] **Step 1: Write the failing tests**

```js
test('rakip belgesi altı repo ve alınacaklar tablosu', () => {
  const t = rd('docs/rakip-repolar.md');
  for (const r of ['coreyhaines31/marketingskills', 'rdoser13/free-claude-skills', 'ekinciio/saas-growth-marketing-skills', 'shalintripathi/saas-marketing-agents', 'borghei/Claude-Skills', 'cagatayuncu/marketing-machine']) assert.ok(t.includes(r), r);
  assert.match(t, /## Alınacaklar/); assert.match(t, /v0\.5\.1/); assert.match(t, /2026-12-06/);
});
test('README skill listesi 08 i içerir', () => { /* README.md ve README.tr.md /08-product-led-content/ */ });
test('sürüm 0.5.1 her yerde', () => { /* package.json, plugin.json, marketplace.json, scan-workspace VERSION */ });
```

- [ ] **Step 2:** Run `node --test tests/skills.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Belgeleri ve sürümü yaz.
- [ ] **Step 4:** Run `npm test`. Expected: tümü PASS. Gizlilik taramasını kontrolcü yapar; uygulayıcı yalnız belgeye özel proje adı, yol ya da cümle yazmaz.
- [ ] **Step 5:** Commit: `git commit -m "docs: competitor repos, content wave in README and matrix, version 0.5.1"`
