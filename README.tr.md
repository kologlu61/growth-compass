# growth-compass 🧭

[English](README.md) · **Türkçe**

**Tanıtım siten bir şey söylüyor, kodun başka bir şey yapıyor ve bugün yazdığın özelliğin gerçekten önemli olan iş olup olmadığından emin değilsin.** growth-compass kod tabanını okur, ürününün *gerçekte* ne yaptığını çıkarır, bunu iş modelin ve vitrinindeki iddialarla çarpıştırır ve büyüme zincirindeki en zayıf halkanın nerede olduğunu `dosya:satır` kanıtıyla gösterir.

Bir **ajan skill** paketidir (Claude Code, Cursor, Codex ve `SKILL.md` okuyan her ajan) ve **sıfır bağımlılıklı bir Node.js tarayıcısı** içerir. Düşünme işini mevcut yapay zekâ aboneliğin yapar; ek API anahtarı gerekmez.

> Durum: **v0.5.5, erken sürüm.** npm'de yayında: `npx growth-compass`. Geriye dönük uyumsuz değişiklikler olabilir.

## Ne yapar

```mermaid
flowchart LR
  A[tarama: code-map.json] --> B[skill 00 ... 08]
  B --> C[.growth-context çıktıları]
  C --> D{karar kapıları}
  D --> E[TASKS ve plan]
  E -. sürdürme .-> F[brief / check / kancalar / Action]
  F -. drift .-> A
```

| Adım | Çıktı | Cevapladığı soru |
|---|---|---|
| 0. Tarama (0 token) | `code-map.json`, `code-map.summary.md` | Stack, evre (fikir / sadece panel / panel + vitrin), rotalar, veri şeması, bayraklar, i18n, vitrin iddiaları, ölçüm olayları |
| 1. Teşhis | `state.json` | İş modeli ve vitrinin amacı ne? (self-serve, satış odaklı B2B, kurumsal, ajans, pazar yeri, geliştirici aracı, mobil…) |
| 2. Gerçeklik denetimi | `01-truth-audit.md` | Site, kodun yapamadığı bir şeyi mi vaat ediyor? **Kodun yaptığı ama sitenin hiç bahsetmediği neler var?** Veritabanından gelmesi gerekirken elle yazılmış ne var? Plan limitleri kodda zorlanıyor mu? |
| 3. Kitle ve baş ağrıları | `02-audience-pains.md` | Ürün rol rol kimin için; her kitlenin *kanıtlı* 4-5 baş ağrısı; ilk 5 dakika vitrindeki vaadi sürdürüyor mu? |
| 4. **Strateji Pusulası** | `strategy-map.md` | Huni × katman haritası; son commit'ler nereye gitti; en zayıf 3 halka; şu an yaptığın işin fırsat maliyeti |
| 5-7. Sayfa ağı, büyüme laboratuvarı, edinme ve drift | `03…05-*.md` | Önce alt sayfalar, ana sayfa en son; karşılaştırma, hesaplayıcı ya da A/B testi gerekli mi (varsayılan değil, karar kuralı); ölçüm, SEO, reklam mesaj eşleşmesi; engellemeyen drift kontrolü |

Her bulgu kanıt taşır, her tahmin **uydurma yüzde değil ICE skoru** ile verilir ve geri alınamaz her seçim senin cevapladığın bir **karar kapısından** geçer.

## Örnek çıktı

`node scripts/scan-workspace.mjs --root tests/fixtures/laravel-mini --out <out> --quiet --lang tr` dosyaları yazar; aynı fixture'dan konsol özeti (kısaltılmış) şöyle görünür:

```text
growth-compass scan 0.5.5  ·  tests/fixtures/laravel-mini  ·  25 dosya
Evre (tahmin): panel+storefront  ·  yaşam döngüsü: pre-launch?
Stack: Laravel, Inertia  ·  DB: -  ·  Ödeme: -  ·  Analitik: -
Yüzeyler: vitrin 2, panel 2, auth 0, admin 0  ·  rotalar web 5 / api 0  ·  tablo 2
i18n: tr (eşlik sorunu: 0 ad alanı)  ·  iddia adayı: 2  ·  vitrinde gömülü metin: 3
Bayrak/kapı: 5  ·  analitik olay: 2  ·  test: 1  ·  iddia kaydı: .agents/product-marketing.md (10)
MCP (yalnız config adları): {}

İlk bakış — en önemli 3 sinyal:
  !!! Toplu huni ölçümü kodda var ama kapalı (analytics.consent_approved: hukuk); açılmadan aktivasyon/gelir ölçülemez. Eksik huni olayları: landing_viewed, first_value_reached, checkout_started, subscription_started, payment_failed, subscription_canceled.
  !!! 1 plan limiti sütunu migration dışında kodda hiç geçmiyor; vitrinde/katalogda vaat ediliyorsa zorlanmıyor olabilir.
  !!! Açılış 2 bekçi ve 1 stub sürücüye bağlı; bekledikleri kanıt türleri: ödeme-sağlayıcı, altyapı. Darboğaz kod dışında olabilir.
→ <out>/code-map.json
```

Sinyaller hüküm değil, bakılacak yerdir.

## Kimin için, ne zaman

**En iyi uyum:** Hem ürün kodu (panel/uygulama) hem tanıtım sitesi olan solo kurucular ve küçük ekipler; özellikle kodun çoğunu yapay zekâ ajanları yazıyorsa ve vitrin, lansman ve ölçüm geride kalıyorsa. Lansman öncesi ya da yeni canlıya çıkmış ürünler.

**Kısmen uygun:** Henüz kod yoksa fikir aşaması (soru listesi, varsayım haritası, en küçük doğrulama verir; ama tarayıcının gücü kodu okumaktır); yalnız içerik siteleri; yalnız API ürünleri.

**Uygun değil:** Kendi büyüme ve veri ekibi olan şirketler (daha iyi verileri var); yazılım dışı işler; kullanıcı görüşmesi ya da pazar araştırmasının yerine geçecek bir araç arayanlar. growth-compass pazarını bilmez, kodunu bilir.

**Ne zaman çalıştırılır:**
1. **Lansmandan önce:** Vitrin kodla uyuşuyor mu, açılışı ne bekletiyor, ölçüm kurulu mu?
2. **"Sıradaki işi ne yapayım" kararında:** Emek en zayıf halkaya mı gidiyor?
3. **Vitrin ya da fiyat sayfası yeniden yazılmadan önce:** Hangi iddia kanıtlı, hangisi eksik ya da riskli?
4. **Büyük bir özellik dalgasından sonra:** Yeni yetenekler vitrine ve içeriğe yansıdı mı?
5. **Sürekli:** Kancalar kuruluysa her ajan oturumu başında kısa pusula özeti, değişikliklerde engellemeyen ayrışma kontrolü.

**Sahada denenen ve denenmeyen (v0.5.5):** Kod ↔ vitrin denetimi, panel yüzeyleri, plan limitleri, açılış kapıları, emek haritası, pSEO adayları ve içerik tohumları 12 gerçek repoda çalıştırıldı (Laravel, Next.js, Django, Astro ve diğerleri; en çok Laravel). Canlı veri bağlayıcıları, etki defteri, GitHub Action ve kancaların uzun süreli kullanımı uygulandı ve test edildi ama gerçek kullanımda henüz az yol aldı. Aday adaydır: bir kısmını elle elemeyi bekle.

## Hızlı başlangıç

```bash
npx growth-compass scan                             # proje kökünde
npx growth-compass install-skills --target claude   # ya da cursor | agents
# sonra ajanında:  "bu projede growth-compass'ı çalıştır"
npx growth-compass check                            # sonra: son taramadan beri ne değişti (engellemez; --strict ile hata verir)
npx growth-compass check --changed                  # yalnız değişen cümle ve kapılar, yeniden taramadan (<1 sn)
npx growth-compass brief                            # oturum başı pusula özeti (≤300 token)
npx growth-compass install-hooks --yes              # Claude Code kancaları: SessionStart → brief, Stop → check --changed
npx growth-compass hooks                            # engellemeyen pre-push drift notu
npx growth-compass rule                             # CLAUDE.md / AGENTS.md için "yaşayan pusula" kuralı
npx growth-compass overrides                        # truth-overrides.yaml doğrula
npx growth-compass telemetry check                  # live-telemetry.json doğrula (kaynak, pencere, kişisel veri yok)
npx growth-compass ledger add --task T-3 --hypothesis "..." --metric signed_up --window 14d   # sonra: ledger observe | list
```

`scan` ajan çalıştırmadan da konsola **en önemli 3 sinyali** basar (ör. dönüşüm olayı yok, plan limiti kodda zorlanmıyor, emek vitrinden uzakta). Bunlar hüküm değil, bakılacak yerdir; her biri kanıt taşır.

### Tarayıcı neleri görür (0.2.1)

- **Kapılar:** kodda olup açık olmayan her şey — `fake` sürücüler, env'siz bayraklar, `soon/roadmap` durumları, "doğrulanmış yetenek" listeleri, üretimde açılışı durduran bekçiler. Her kapının **beklediği kanıt türü** (hukuk, mali, ödeme sağlayıcısı, altyapı, sahip kararı) tahmin edilir. Darboğaz kodda değil insandaysa Pusula bunu ayrı sütunda gösterir.
- **Kayıt modu:** projede iddia kaydı varsa iddiaları yeniden çıkarmaz; kayıtta izinli olup **vitrinde hiç geçmeyenleri** (ürünü küçük satmak), kanıt defterinde doğrulanıp kayıtta olmayanları ve yasak cümleye benzeyen vitrin metinlerini bulur.
- **Emek haritası:** son 14 günün commit'leri katman × huni hücrelerine; hijyen commit'leri ayrı, günlük hız ve "ajanla üretim" imzası. Eşleme `.growth-context/cell-rules.yaml` ile düzeltilir.

### Önce ölçüm (0.3)

- **Ölçüm planı adayları:** en fazla 8 huni olayı (`signed_up`, `first_value_reached`, `subscription_started`, `payment_failed`…) ve her birinin tetikleneceği dosya; başka adla var olan olaylar eşleştirilir. Ödeme sağlayıcısı yoksa gelir olayları "uygulanmaz" sayılır. Vitrinde rıza bileşeni olmadan yüklenen piksel işaretlenir.
- **`skills/06-measurement-plan`** bunu plana çevirir: tetik, özellikler (kişisel veri yok), olayın beslediği karar, stack'e tarafsız kod parçası ve kabul testi.
- **Bağlayıcılar** (`connectors/*.md`): Search Console, ürün analitiği, ödeme ve reklam için salt okunur tarifler; tek deneme, 30 sn kuralı. Ajan toplu sayıları `live-telemetry.json`'a yazar; `telemetry check` kişisel veri anahtarını reddeder.
- **`ledger`:** yayına alınan değişikliği gözlem kartına bağlar; sonuç gözlemdir, nedensellik iddiası değil.

### Panel büyüme yüzeyleri (0.4)

- **`panel_surfaces`:** giriş yapılmış panel vitrinin sözünü sürdürüyor mu? Sonraki adımı göstermeyen boş ekranlar, yükseltme yolu göstermeden reddeden plan limitleri, kayıttan hemen sonra ödemesiz yolu olmayan ödeme duvarı (`evet / hayır / bilinmiyor`), vitrinin kullandığı ama panelin hiç kullanmadığı terimler, eksik yardım/destek/durum/2FA girişleri.
- **Her yığın:** JSX (React, Inertia, Next, React Native), Vue/Nuxt, Svelte/SvelteKit, Blade, Django, Rails ERB ve Flutter şablon adaptörleri; Laravel, Next.js, Express, Django, Rails, SvelteKit ve Nuxt rota/yönlendirme adaptörleri.
- **Sessiz sıfır yok:** tarayıcının bakamadığı her şey (desteklenmeyen şablon dili, rota adaptörü olmayan framework, izlenemeyen kayıt yönlendirmesi, okunmayan i18n biçimi) `coverage.skipped`'e yazılır ve `panel-coverage-gap` sinyalini doğurur; ajan elle tamamlar.
- **`skills/07-panel-growth-surfaces`** adayları doğrular, `SÜRDÜRÜYOR / ZAYIF / KOPUK / KAPILI` hükmü verir, her bulguyu bir ölçüm olayına bağlar ve görsel işi `templates/team/design-brief.md` ile tasarım skill'ine devreder.

### Ürün türleri (0.4.1)

- **`product_modes`:** tarayıcı ürünün API, mobil uygulama, çift taraflı pazaryeri ve/veya çok dilli olup olmadığını koddan, kanıtıyla bulur (`modes[]` + `confidence`; tespit kısmiyse `unchecked[]`). Türler birbirini dışlamaz.
- **`mode_checks`:** her türün kontrolü `var | yok | kontrol edilmedi`; repo dışında yaşayabilen şey (doküman, mağaza bağlantısı, çatının ürettiği hreflang) asla "yok" yazılmaz. Özete `## Ürün türleri` bölümü eklenir.
- **Yeni sinyaller:** `api-no-quickstart`, `api-key-path-missing`, `mobile-no-deep-link`, `mobile-no-store-link`, `marketplace-one-sided-onboarding`, `i18n-no-hreflang`; önem 2 yalnız yüksek tür güveninde.
- **Devirler:** mağaza ve derin bağlantı boşlukları için yeni `aso` devri (toplam 15). Tür olayları ölçüm planına girer (en fazla 8).
- **Skill'ler:** `skills/00-compass-orchestrator/references/product-modes.md` her tür için ilk değeri, KAPI 1 sorusunu ve 02 / 06 / 07 adımlarını tanımlar.

### Ürün ailesi (0.4.2)

- **`--related <klasör>[:rol]`** (tekrar edilebilir, en çok 3; roller `feeder`, `companion`, `admin`, `sdk`): her ilişkili repo tam taranır ve ana repoyla karşılaştırılır. Rol verilmezse kanıttan tahmin edilir (`role_source`: `kullanıcı | tahmin | bilinmiyor`); tahmin ya da bilinmeyen rolde önem 2, 1'e düşer ve metin "doğrula" ile biter.
- **7 aile kontrolü:** `bridge`, `contract`, `identity`, `handoff_tracking`, `paywall_path`, `terminology`, `panel_hops`; her biri `var | yok | kontrol edilmedi`. Yalnız kanıtlanmış bir köprü diğer kontrollerin "yok" demesine izin verir; köprü yoksa `kontrol edilmedi` olurlar, `bridge` ise hiçbir zaman `yok` olmaz. Özete `## Ürün ailesi` bölümü eklenir.
- **Yeni sinyaller:** `family-route-missing`, `family-contract-drift`, `family-second-signup`, `family-handoff-untracked`, `family-paywall-unhandled`, `family-term-drift`; mevcut devirlere bağlanır (toplam hâlâ 15). İlişkili reponun kendi sinyalleri ana listeye karışmaz.
- **Bakılmayanlar:** canlı çağrı, yayın akışının canlıda çalışıp çalışmadığı, huni sayıları. Tarayıcı kanıt işaretçisi verir; yargı ajanın ve sahibindir.
- **Skill'ler:** `skills/00-compass-orchestrator/references/product-family.md` roller, kontrol okunuşu, kurucu soruları ve 02 / 06 / 07 adımlarını tanımlar.

### pSEO + JSON-LD (0.5)

- **`seo.pseo`:** veri modelinden programatik sayfa adayları (varlık, rota, tablo ya da koleksiyon; `count` = koleksiyondaki dosya ya da öğe sayısı). `public` değeri `kanıtlı` ya da `belirsiz`; `belirsiz` adayı ajan sahibine sorar, kanıtlı saymaz. `published`, `sitemap` ve `jsonld_types` adayın vitrine ulaşıp ulaşmadığını gösterir.
- **JSON-LD:** şablonlardan çıkarılır, kod ve vitrinle karşılaştırılır; önerilen parçacıklarda bilinmeyen değer `«DOĞRULA: …»` kalır, `aggregateRating` yalnız gerçek bir yorum kaynağı varsa önerilir.
- **Yeni sinyaller:** `pseo-unpublished-entity`, `pseo-template-no-jsonld`, `pseo-not-in-sitemap`, `jsonld-claim-mismatch` (skill 01'in iddia denetimine devredilir). Anahtar kelime verisi yoksa arama niyeti `[HİPOTEZ]` olur.
- **Skill'ler:** `skills/05-acquisition-and-drift` B bölümü.

### Skor kartı (0.5)

Her tarama `code-map.json`'ın yanına `scorecard.svg`, `badge.svg` ve `scorecard.md` da yazar. Kart **yalnız sayım** içerir (sinyal ağırlıkları, kontroller, pSEO toplamları, iddia adayı); ürün adı, yol ya da rota yoktur. Paylaşmak sizin kararınız; hiçbir şey otomatik yayımlanmaz. `--lang <kod>` kart dilini seçer (`en`, `tr`; yoksa `en`).

![growth-compass skor kartı örneği](docs/assets/scorecard-example.tr.svg)

### Ürün odaklı içerik (0.5.1)

- **`workspace.content`:** kodun gerçekten sunduğu şeylerden çıkarılan içerik tohumları: `undersold` (onaylı ama vitrinin az kullandığı iddialar), `shipped` (yeni çıkan özellikler), `calculator` (lead magnet adayları), `pseo_hub` (merkez konular) ve `stuck_screen` (kullanıcının takıldığı panel ekranları). Bakılamayan her şey `coverage.skipped` içinde listelenir, "tohum yok" sayılmaz.
- **`skills/08-product-led-content`:** seçilen tohumları kanıtlı brief'e çevirir. Yazımdan önce tek bir numaralı kanıt turu (`«DOĞRULA: …»` maddeleri), ardından yayın öncesi liste gelir; yazım uzman skill'e devredilir. Yalnız kayıtta izin verilen iddiaları kullanır, nihai metni yazmaz.
- **Skor kartı:** yalnız tohum **sayısını** gösterir; başlık, rota ya da ürün adı yok.
- **Rakipler:** `docs/rakip-repolar.md` altı reponun doğrulanmış karşılaştırmasını içerir (2026-12-06 itibarıyla).

### Kancalar ne zaman yeter, ne zaman yetmez

Kancalar kod yazan ajanın elini yönlendirir: oturum başında en zayıf halkayı hatırlatır, tur sonunda yazılan vitrin cümlesini iddia kaydına karşı denetler. Ama en zayıf halka çoğu zaman kodda değildir (muhasebeci, ödeme sağlayıcısı, bekleyen bir karar). Onu tarayıcının kapı modeli ve Pusula'nın **Dış bağımlılık** sütunu gösterir; kanca yalnız hatırlatır.

PR'larda drift notu için: [`examples/github/growth-compass.yml`](examples/github/growth-compass.yml). GitLab merge request'leri için: [`examples/gitlab/.gitlab-ci.yml`](examples/gitlab/.gitlab-ci.yml). Katkı için (İngilizce): [`CONTRIBUTING.md`](CONTRIBUTING.md); yeni bağlayıcı, rota adaptörü ve devir satırı nasıl eklenir orada.

Seçenekler: `--landing ../marketing-site` (ayrı repodaki vitrin), `--url https://siten.com` (canlı vitrini okur: aynı hostta, sitemap'ten en fazla 25 sayfa), `--related ../diger-repo[:feeder|companion|admin|sdk]` (başka bir ürün reposu, rolüyle okunur; tekrar edilebilir, en çok 3), `--lang <kod>` (skor kartı dili: `en` | `tr`; yoksa sistem dili), `--out <klasör>`.


**Proje ayarı (0.5.2).** Her seferinde yeniden yazdığın seçenekleri proje kökündeki `growth-compass.json` dosyasına koy:

```json
{ "landing": "../marketing-site", "url": "https://siten.com", "related": ["../diger-repo:feeder"], "lang": "tr", "out": ".growth-context" }
```

Yalnız bu beş anahtar okunur; yollar proje köküne göredir. Komut satırında verilen değer her zaman dosyadakinden önce gelir. Bilinmeyen anahtar ve yanlış tür bildirilir ve yok sayılır; dosyada gizli değer için yer yoktur. Config'deki `out` proje içinde göreli bir klasör olmalıdır (başka yer için `--out`); config'deki `url` canlı site okunmadan önce ekrana yazılır. Kendi yazmadığın repolarda `growth-compass.json` dosyasına bak. Tarayıcı yalnız üç ortam değişkeni okur: `LANG`/`LC_ALL` (`--lang` yoksa kart dili) ve `CLAUDE_PROJECT_DIR` (`--root` yoksa kök). Ajanın tuttuğu dosyalar (`truth-overrides.yaml`, `glossary.yaml`, `cell-rules.yaml`, `live-telemetry.json`, `impact-ledger.json`) çıktı klasöründe durur.

## İlkeler

1. **Kanıt yoksa hüküm yok.** Tarayıcı kanıt adaylarını toplar, ajan hükmü verir; `dosya:satır` taşımayan hüküm geçersizdir.
2. **Uydurma rakam yok.** ICE (1-10) ve gerekçe; dış kıyas verisi yalnızca kaynak ve tarihle; değilse `[HİPOTEZ]`.
3. **Kararı insan verir.** Çıkarma, ekleme ve öncelik değişikliği karar kapılarından geçer; bilinçli istisnalar `truth-overrides.yaml` dosyasında tutulur.
4. **Senin kuralların üstündür.** CLAUDE.md, AGENTS.md, iddia kayıtları ve mimari testler bu skill'den önce gelir; çelişkiler bulgu olarak yazılır.
5. **Yeniden icat etme, devret.** Metin yazımı, tasarım, SEO ve planlama, ortamında zaten kurulu olan uzman skill'lere devredilir (`connectors/trusted-skills.json`). Otomatik kurulum yapılmaz.
6. **Araçtan bağımsız.** Çıktılar düz Markdown ve JSON; her disiplinle çalışır (TDD, spec, Superpowers, OpenSpec…).
7. **Canlı veri isteğe bağlı.** Salt okunur MCP'ler (Search Console, analitik, ödeme, reklam) haritadaki bilinmeyen hücreleri doldurur; onlar olmadan da çalışır.

## Güvenlik

Taranan repo güvenilmez kabul edilir. Tarayıcı sır değeri okumaz (`.env` yerine yalnızca `.env.example` içindeki anahtar adlarını okur) ve sembolik bağ üzerinden yazmaz; çıktı klasörü ya da dosyası bağ ise yazmayı reddeder.

## Klasör yapısı

```
bin/cli.js                      scan · check [--changed] · brief · install-skills · install-hooks · hooks · rule · overrides
scripts/scan-workspace.mjs      sıfır bağımlılıklı deterministik tarayıcı
scripts/lib/                    güvenli yazma · canlı site · overrides · kapılar · kayıt modu · emek haritası · hızlı denetim · brief
skills/00-compass-orchestrator  ana skill: akış, karar kapıları, Strateji Pusulası (+ references/)
skills/01-truth-and-limit-audit gerçeklik ve limit denetimi
skills/02-persona-and-onboarding kitle, baş ağrıları, ilk 5 dakika
skills/03-layered-site-architect sayfa ağı (ana sayfa en son)
skills/04-cro-and-growth-lab    karar kurallı büyüme laboratuvarı
skills/05-acquisition-and-drift
skills/06-measurement-plan edinme kanalları ve drift
skills/07-panel-growth-surfaces panel büyüme yüzeyleri: boş durumlar, limit anları, ilk ekran, terimler, güven girişleri
skills/08-product-led-content   içerik tohumları → kanıtlı brief, kanıt turu, yayın öncesi liste
connectors/                     trusted-skills.json (sinyal → uzman skill) · mcp-telemetry.md · search-console · product-analytics · payments · ads · keyword-research · support · database
templates/                      TASKS · truth-overrides · plan biçimleri (Superpowers/OpenSpec/düz) · team çıktıları · iddia → kabul testi
action.yml                      GitHub Action (PR drift notu)
.claude-plugin/ · hooks/         Claude Code plugin + marketplace manifesti, plugin kancaları
tests/                          tarayıcı testleri, örnek projeler, 50 arketipli benchmark protokolü
docs/                           tasarım notları, kapsam matrisi
```

Tasarım gerekçesi: [`docs/00-konusma-analizi.md`](docs/00-konusma-analizi.md).

## Lisans

MIT

---

## Neden growth-compass?

**Çoğu büyüme aracı sitene bakar. growth-compass koduna bakar.** Sonra ikisini yan yana koyar ve aradaki farkı kanıtıyla gösterir.

### Öne çıkanlar

- **Koddan gerçek, `dosya:satır` kanıtıyla.** "Bence" yok. Her bulgu bir dosyaya, bir satıra, bir tabloya bağlı. Vitrinin vaat ettiği ama kodun yapmadığı şey de, kodun yaptığı ama vitrinin hiç söylemediği şey de ortaya çıkar.
- **Sessiz sıfır yok.** Tarayıcı bakamadığı yeri "sorun yok" diye geçmez. Okuyamadığı her şeyi açıkça `kontrol edilmedi` olarak yazar; doküman ya da mağaza bağlantısı gibi repo dışında yaşayabilen şeyler asla "yok" sayılmaz.
- **Ürününü tanır.** API ürünü mü, mobil uygulama mı, pazaryeri mi, çok dilli mi? Türü koddan bulur ve her türün kendi sorusunu sorar: quickstart var mı, satıcı nasıl katılıyor, uygulamaya derin bağlantı var mı, hreflang var mı.
- **Ürün aileni birlikte okur.** Araç ile platform, mobil uygulama ile web paneli gibi ayrı repolardaki ürünleri `--related` ile yan yana koyar: köprüyü, ikinci kayıt duvarını, ölçülmeyen devri ve terim kaymasını bulur. İlişki kanıtlanmadan "yok" demez.
- **Paneline girer.** Giriş yaptıktan sonra ne oluyor? Sonraki adımı göstermeyen boş ekranlar, yükseltme yolu olmadan reddeden limitler, kayıttan hemen sonra gelen ödeme duvarı, vitrinle panelin farklı dil konuşması.
- **Önce ölçüm.** Huninin en fazla 8 olayını, tetikleneceği dosyayla birlikte önerir. Ölçülmeyen bir şeyi büyütmeye çalışmazsın.
- **Emeğin nereye gittiğini gösterir.** Son iki haftanın commit'lerini huniye yerleştirir: en zayıf halkada mı çalışıyorsun, yoksa zaten güçlü olanı mı parlatıyorsun?
- **Her yığında çalışır.** Laravel, Next.js, Express, Django, Rails, SvelteKit, Nuxt, React Native, Flutter. Desteklemediği yeri saklamaz, söyler.
- **Sıfır bağımlılık, sıfır token tarama.** Tarama yerel, saniyeler içinde, API anahtarı olmadan. Düşünme işini zaten kullandığın yapay zekâ aboneliği yapar.
- **Uzmanlara devreder.** Metin, tasarım, SEO, fiyatlandırma, ASO ve analitik kurulumu için ortamındaki uzman skill'lere bulgusuyla birlikte el verir; tekerleği yeniden icat etmez.
- **Kararı sen verirsin.** Geri alınamaz her öneri bir karar kapısından geçer. Tahminler uydurma yüzdelerle değil, gerekçeli ICE skoruyla gelir.

### Üç adımda kullanım

```bash
npx growth-compass scan                             # 1. Tara: kod haritası + en önemli 3 sinyal (0 token)
npx growth-compass install-skills --target claude   # 2. Skill'leri kur (cursor | agents da olur)
# 3. Ajanına söyle:  "bu projede growth-compass'ı çalıştır"
```

Vitrinin ayrı repodaysa `--landing ../site`, canlı siteyi de okumak istersen `--url https://siten.com` ekle. Her gün kullanmak için `install-hooks` oturum başında pusulayı hatırlatır, tur sonunda yazılan vitrin cümlesini denetler.

### Ne kazanırsın?

| Sen kimsin | Ne kazanırsın |
|---|---|
| **Tek kişilik kurucu** | Haftalarını doğru işe harcarsın. Pusula, bugün yazdığın özelliğin büyümenin en zayıf halkasına dokunup dokunmadığını söyler. |
| **Ajanla kod yazan ekip** | Ajan hızlı üretir; growth-compass yönünü tutar. Kancalar her oturumda en zayıf halkayı hatırlatır, vitrine yazılan her cümleyi kanıta karşı denetler. |
| **Ajans / danışman** | Yeni müşterinin kodunu dakikalar içinde okur, kanıtlı bir büyüme haritasıyla ilk toplantıya girersin. |
| **Ürün ve pazarlama** | "Site ne diyor, ürün ne yapıyor?" sorusunun cevabı tahmin olmaktan çıkar; satılmayan güçlü özellikler ve tutulamayan vaatler listelenir. |

