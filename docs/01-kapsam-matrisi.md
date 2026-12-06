# Kapsam matrisi: Google AI sohbeti → growth-compass

Kaynak: `docs/00-konusma-analizi.md`'deki 28 tur. Durum anahtarı:

- ✅ **Çalışıyor:** kod ya da skill akışında uygulanmış, test edilebilir
- 🟡 **Metinde:** skill dosyasında talimat olarak var, ama aracı, şablonu ya da şeması yok
- ❌ **Yok**
- ⛔ **Bilinçli farklı:** konuşmadaki biçim ilkelerle çeliştiği için başka yoldan karşılandı; gerekçe aşağıdaki "Bilinçli farklı" tablosunda

Hedef sürüm, ilk saha testinin geri bildirimine göre değişebilir.

| # | Konuşmadaki madde | Durum | Repoda nerede / eksik olan | Hedef |
|---|---|---|---|---|
| 1 | İddia ↔ kod doğrulama, çıkar mı ekle mi, statik/dinamik | ✅ | `skills/01`, tarayıcı `claim_candidates` | v0.1 |
| 2 | Özellik → fayda çevirisi, kitle bazında en ince ayrıntı | ✅ | `skills/02` B | v0.1 |
| 3 | Önce alt sayfalar ve menü, ana sayfa en son; hero → 1. kitle → 2. kitle | ✅ | `skills/03` | v0.1 |
| 4 | Rakip karşılaştırma / simülasyon / A/B gerekli mi | ✅ | `skills/04` karar kuralları | v0.1 |
| 5 | Adım 0: iş modeli keşfi + "bunu eklersen katkısı" döngüsü | ✅ | orkestratör + `business-archetypes.md` (yüzde yerine ICE) | v0.1 |
| 6 | Hibrit npx + SKILL.md | ✅ | CLI npm'de yayında (`npx growth-compass`, ilk yayın 0.5.4, 2026-12-06) | v0.2 |
| 7 | 3 evre otomatik tespiti (fikir / panel / panel + vitrin) | ✅ | tarayıcı evreyi buluyor; fikir aşaması akışı `skills/00…/references/idea-stage.md` (sorular, varsayım haritası, en küçük doğrulama, MVP) | v0.2.1 |
| 8 | Piyasadaki repoların artısını al, açığını kapat | ✅ | v0.5.1: `docs/rakip-repolar.md` altı repoyu (2026-12-06 itibarıyla doğrulanmış) ve dalgalara bağlı "Alınacaklar" tablosunu içerir | v0.5.1 |
| 9 | Programatik SEO, dinamik JSON-LD, iddia ↔ SEO uyumu | ✅ | v0.5: tarayıcı `seo.pseo` aday varlıklarını (kanıtlı/belirsiz), JSON-LD toplamayı ve 4 sinyali verir; `skills/05` B adayları okur, parçacığı `«DOĞRULA: …»` kuralıyla yazar | v0.5 |
| 10 | Reklam mesaj eşleşmesi, kitle başına reklam açılış sayfası | ✅ | `skills/05` C: sorgu/başlık ↔ iniş sayfası ↔ kayıt satırı tablosu, `EŞLEŞİYOR/KISMİ/KOPUK` | v0.3 |
| 11 | Dönüşüm olayı denetimi (kod ↔ pixel ↔ reklam paneli) | ✅ | `tracking_plan` (8 olay, aday dosya, eş anlamlı eşleşme), rıza denetimi, `skills/06`, `connectors/ads.md` olay adı eşlemesi **Denetim (2026-12-06):** v0.5.6: `connectors/ads.md` bozuk izleme sorgusu (son 7 günde sinyal almayan olay). | v0.3 |
| 12 | Ürün odaklı içerik (blog / sosyal medyaya panel kanıtı, lead magnet) | ✅ | v0.5.1: `workspace.content` tohumları (`undersold`, `shipped`, `calculator`, `pseo_hub`, `stuck_screen`), `skills/08-product-led-content` (kanıt turu, brief, yayın öncesi liste, uzman skill'e devir) | v0.5.1 |
| 13 | Onboarding / "aha" anı / boş durum ekranları | ✅ | `skills/02` D; panel içeriği (boş durum, ilk ekran): `skills/07` + `panel_surfaces` | v0.1 |
| 14 | Fiyat katmanı ↔ limit kodu (feature gating), yükseltme tetikleyicisi | ✅ | tarayıcı plan tablosu sütunlarını migration/prisma'dan çıkarır, her limit sütununun kodda kaç dosyada geçtiğini sayar; 0 ise `plan-limit-unreferenced` sinyali. Yükseltme tetikleyicisi önerisi hâlâ `skills/01` D metninde; panel içeriği (limit anı → yükseltme yolu): `skills/07` + `limit_moments` **Denetim (2026-12-06):** v0.5.6: plan limiti sütunları Laravel, Prisma, Drizzle, SQL ve Django şemalarından okunuyor; okunamazsa `pricing.coverage.skipped` (sessiz sıfır yok). | v0.2 |
| 15 | Drift Guard: git hook / GitHub Action / PR yorumu | ✅ | `hooks` komutu (engellemeyen pre-push), `action.yml` (base ↔ head taraması, PR yorumu, `strict`), örnek iş akışı `examples/github/` | v0.2 |
| 16 | Güven ve uyum (2FA, KVKK, veri silme ↔ vitrin) | ✅ | `skills/01` E | v0.1 |
| 17 | Monorepo / ayrı repo / canlı URL | ✅ | `--landing`; `--url` aynı hostta sitemap'ten ≤25 sayfa çeker, başlık/h1-h2/CTA/iddia adayı cümle çıkarır | v0.2 |
| 18 | Öneriden uygulamaya: vitrin patch'leri + panel `TASKS.md` | ⛔ | orkestratör Geliştirme döngüsü: karar → `TASKS.md` (şablon) → plan biçimi → solo/team **Denetim (2026-12-06):** TASKS.md, plan ve team paketleri var; vitrin patch'ini araç kendisi yazmaz (kural 6: yalnız `.growth-context/`), uygulamayı onaydan sonra ajan dalda yapar. | v0.2.1 |
| 19 | Sıkı durum dosyaları (bağlam şişmesine karşı) | ✅ | `state.json` şeması, kısa özet dosyası | v0.1 |
| 20 | `truth-overrides.yaml` (bilinçli istisnalar) | ✅ | şema + şablon, bağımlılıksız ayrıştırıcı, `overrides` doğrulama komutu; tarayıcı ve `check` okur, süresi geçen kararları uyarır | v0.2 |
| 21 | Superpowers / OpenSpec uyumu: algıla, onların plan biçiminde çıktı ver, worktree | ✅ | `state.plan_format` + `templates/plans/`; proje dosyasına yazmadan önce onay, dal/worktree önerisi | v0.2.1 |
| 22 | Evrensel disiplin: her iddia bir kabul kriteri, git izolasyonu, SSOT, CI | ✅ | Geliştirme döngüsü adım 3 + `templates/acceptance/`; `check --changed` kayıt dışı/yasak cümleyi yazma anında yakalar | v0.2.1 |
| 23 | MCP canlı telemetri katmanı (graceful degradation) | ✅ | servis tarifleri + `live-telemetry.json` şeması + `telemetry check` (kişisel veri reddi) | v0.3 |
| 24 | Tak-çıkar bağlayıcılar (GSC, DataForSEO, Ads, Meta, PostHog, Stripe…) | ✅ | `connectors/{search-console,product-analytics,payments,ads}.md` (aile başına tarif); DataForSEO v0.3.x **Denetim (2026-12-06):** v0.5.6: anahtar kelime (`keyword-research.md`), destek (`support.md`), salt okunur veritabanı (`database.md`) tarifleri ve LinkedIn Ads eklendi. | v0.3 |
| 25 | MCP seviyeleri 0 / 1 / 2 | ✅ | `connectors/mcp-telemetry.md` | v0.1 |
| 26 | 3 ana döngü (Planlama → Geliştirme → Sürdürme) ve karar kapıları | ✅ | orkestratörde üç döngü tablosu ve bölümleri; Sürdürme: `check`, `brief`, kancalar, Action | v0.2.1 |
| 27 | `impact-ledger.json`: her özelliğin canlıdaki gerçek etkisi | ✅ | `growth-compass ledger add/observe/list`; gözlem sözlüğü, güven, aynı dönem commit sayısı | v0.3 |
| 28 | Solo / Team modları | ✅ | `mode` + `templates/team/` (backend spec, pazarlama brief'i, PM issue paketi); issue açma onaylı | v0.2.1 |
| 29 | 30 saniyelik hızlı kazanım (en kritik 3 bulgu) | ✅ | tarayıcı ajansız `quick_signals` üretir, konsola en önemli 3'ünü basar, özette tamamı kanıtıyla | v0.2 |
| 30 | Engellemeyen CI varsayılanı, `strict: true` | ✅ | `check --strict` | v0.1 |
| 31 | Token yönetimi (deterministik tarama, lazy load, checkpoint, derin düşünme) | ✅ | tarayıcı + özet + orkestratör kuralları | v0.1 |
| 32 | **Strateji Pusulası** + darboğaz radarı + fırsat maliyeti | ✅ | orkestratör Adım 4 | v0.1 |
| 33 | Pusula "yaşayan dosya": yeni işe başlarken ajan önce haritaya bakar | ✅ | `rule` + `brief` + `install-hooks` (SessionStart: pusula özeti, Stop: `check --changed`) + plugin `hooks/hooks.json` **Denetim (2026-12-06):** kancalar yalnız Claude Code için; diğer ajanlar `rule` çıktısını kural dosyasına ekler. "İş bitince hücreyi yeşile çek" otomatik değil, sonraki taramada görünür. | v0.2.1 |
| 34 | Stack DNA + stack'e göre verimlilik aracı önerisi | ✅ | `scripts/lib/stack-tools.mjs`: eksik analitik/canlı sohbet/hata izleme/e-posta/sitemap/bayrak → dile göre tarafsız seçenekler (ortaklık bağlantısı yok) | v0.2 |
| 35 | Gelir modeli (open-core, UI kit, affiliate, danışmanlık) | ✅ | `docs/gelir-modeli.md`: seçenekler, değişmeyen sınırlar, sinyal ve "yanılıyoruz eğer" satırları | v0.5.2 |
| 36 | Keşif: skill marketplace kaydı, viral skor kartı, Show HN | 🟡 | `.claude-plugin/plugin.json` + `marketplace.json`; v0.5: her tarama `scorecard.svg` / `badge.svg` / `scorecard.md` yazar (yalnız sayım, `--lang`) **Denetim (2026-12-06):** eklenti manifesti ve skor kartı var; dizin kayıtları, Show HN ve demo sahibin işi: `docs/lansman-plani.md`. | v0.2 / v0.5 |
| 37 | 3. taraf skill önerici (Cloudflare güvenlik vb.) | ✅ | `trusted-skills.json` içinde `signals`; tarayıcı sinyal ↔ devir eşleştirip `skill_handoffs` üretir; kurulum yapmaz | v0.2 |
| 38 | 50 proje simülasyon benchmark'ı (`tests/simulation-benchmark.md`) | 🟡 | 50 arketip + tuzak + puanlama protokolü; 4 arketip deterministik örnek projeyle `npm test`'te **Denetim (2026-12-06):** protokol ve 4 deterministik örnek var; 50 arketipin 5'i koşuldu (3, 8, 22, 38, 46: 31/40, `tests/simulation-benchmark.md` § Koşu geçmişi), bulunan genel tarayıcı hataları 0.5.6'da düzeltildi. Kalan 45 arketip açık. | v0.2 |
| 39 | API-only / marketplace / mobil / i18n özel modları | 🟡 | arketip tablosunda satır var; i18n eşlik kontrolü çalışıyor; v0.4: API-only projede panel bölümü "panel yok" der, mobil ekranlar (`mobil-ekran`) panel yüzeyine girer; v0.4.1: `product_modes` (api / mobile / marketplace / i18n) + `mode_checks`, tür sinyalleri, `aso` devri, tür olayları, `references/product-modes.md` ile 02 / 06 / 07 adımları **Denetim (2026-12-06):** i18n dil eşliği çalışıyor; para birimi/fiyat ↔ ödeme sağlayıcı uyumu kontrol edilmiyor. | v0.4.1 |
| 40 | Vitrin hedefi arketipi (self-serve / kurumsal / white-label / hizmet vitrini) | ✅ | `business-archetypes.md` | v0.1 |
| 41 | Pre-launch ↔ production güvenli ölçekleme (301, geriye uyumlu migration, trafik getiren sayfaya dokunmama) | ✅ | `references/production-safety.md`; tarayıcı açılış bekçilerini ve stub sürücüleri yaşam döngüsü kanıtı olarak çıkarır | v0.2.1 |
| 42 | İsim: growth-compass | ✅ | — | v0.1 |
| 43 | Panel büyüme yüzeyleri (boş durum, limit anı, terim, ilk ekran, güven; ekosistemden bağımsız, açık kapsam) — konuşma sonrası kullanıcı kararı | ✅ | `panel_surfaces` (7 şablon, 7 rota/yönlendirme adaptörü, açık kapsam `coverage.skipped`), 6 sinyal, `skills/07-panel-growth-surfaces`, `templates/team/design-brief.md` | v0.4 |
| 44 | **Ürün ailesi — ilişkili repolar:** ikinci bir ilişkili repoyu rolüyle okumak (`--related <dir>:feeder\|companion\|admin\|sdk`); iki repo arasındaki devir, kimlik, ölçüm, ödeme duvarı, vaat, terim ve sahiplik boşluklarını bulmak | ✅ | v0.4.2: `--related <dir>[:rol]` (en çok 3) ilişkili repoyu tam tarar; 7 aile kontrolü (`bridge`, `contract`, `identity`, `handoff_tracking`, `paywall_path`, `terminology`, `panel_hops`), 6 `family-*` sinyali, rol tahmini; `references/product-family.md` ile orkestratör, 06 ve 07 adımları | v0.4.2 |

## Bağımsız denetim (2026-12-06)

Konuşmanın 29 turu (AI yanıtlarındaki somut öneriler dahil, 123 madde) bu matrisi görmeyen bir denetimle repoyla yeniden karşılaştırıldı: VAR 75 · KISMİ 34 · BİLİNÇLİ FARKLI 6 · YOK 8. Matrisin kaçırdığı maddeler ve kararları:

| Konuşmadaki madde | Durum | Karar / nerede |
|---|---|---|
| AIDA / PAS / StoryBrand sayfa akış çerçeveleri | ✅ v0.5.6 | skill 03/04 |
| GEO: llms.txt, AI botlarının robots.txt erişimi | ✅ v0.5.6 | tarayıcı `seo.geo`, sinyaller `geo-ai-crawlers-blocked`, `geo-all-crawlers-blocked`; skill 05 B |
| Destek aracı verisi → SSS ve panel açıkları | ✅ v0.5.6 | `connectors/support.md` |
| Özellik kullanımı ↔ ücretliye geçiş/elde tutma | ✅ v0.5.6 | `connectors/product-analytics.md` kohort tarifi (korelasyon, `[HİPOTEZ]`) |
| Kurumsal vitrin: demo talep sihirbazı, doğrudan iletişim hattı | ✅ v0.5.6 | skill 04 |
| GitLab CI, katkı süreci | ✅ v0.5.6 | `examples/gitlab/`, `CONTRIBUTING.md` |
| README diyagramı ve örnek çıktı | ✅ v0.5.6 | README |
| Windsurf/Cline kurulumu, ajanı otomatik algılama | ❌ | `install-skills --target agents` çoğu ajanın okuduğu `.agents/skills`'e kurar; otomatik algılama açık |
| Hesap silme / şifreleme için tarayıcı kontrolü | 🟡 | skill 01 E soruyor; tarayıcıda ayrı kontrol yok |
| Anahtar kelime ↔ kod yeteneği eşlemesi | 🟡 | skill 05 B + `keyword-research.md`; otomatik eşleme yok |
| 50 arketip benchmark'ının koşulması | 🟡 | madde 38 |

### Bilinçli farklı

| Konuşmadaki biçim | Neden farklı | Yerine |
|---|---|---|
| Önerinin etkisini yüzde olarak tahmin etmek | Uydurma rakam yasak | ICE + gerekçe + `[HİPOTEZ]` |
| Vitrin patch'ini aracın yazması | Kullanıcının reposuna onaysız yazılmaz | Karar → `TASKS.md` → plan; ajan dalda uygular |
| Skill'ler arası `gap-report.json`, `persona-features.json` | Tek durum dosyası bağlam şişmesini önler | `state.json` + `01…08-*.md` (output-contract) |
| `product-truth.md` tek doğruluk dosyası | Tarama zaten özet üretir | `code-map.summary.md` + `evidence-index.json` |
| `.env` değerlerinden production tespiti | Sır değeri okunmaz | tag, altyapı adı, launch-guard + kullanıcı teyidi |
| `report` komutu | Rapor skill çıktısıdır | skill çıktıları + `scorecard.md` |
| Affiliate ile araç önermek | Tarafsızlık | `docs/gelir-modeli.md` |
| Kancaların/dal izolasyonunun zorunlu olması | Engellemeyen varsayılan | `--strict`, öneri metni |

## Özet

- **Toplam 44 madde (v0.5.6, bağımsız denetim sonrası):** ✅ 40 · 🟡 3 (36, 38, 39) · ⛔ 1 (18) · ❌ 0. Önceki "✅ 44" fazla iyimserdi: 38 ve 36 koşulmamış/sahip işiydi.
- v0.5.4 sonrası (denetim öncesi): ✅ 44 · 🟡 0 · ❌ 0
- v0.5.1 sonrası: ✅ 42 · 🟡 1 · ❌ 1
- v0.5 sonrası: ✅ 40 · 🟡 2 · ❌ 2 (9 ve 36 tamamlandı)
- v0.4.2 sonrası: ✅ 38 · 🟡 4 · ❌ 2 (44 eklendi, 40 tamamlandı)
- v0.4.1 sonrası: ✅ 37 · 🟡 4 · ❌ 3
- v0.3.1 sonrası: **43 madde:** ✅ 35 · 🟡 5 · ❌ 3 (43 eklendi)
- v0.3.0 sonrası: 42 madde, ✅ 35 · 🟡 5 · ❌ 2
- v0.2.1 sonrası: ✅ 30 · 🟡 9 · ❌ 3
- v0.1, konuşmanın **analiz çekirdeğini** kapsıyor (madde 1–5, 13, 16, 32, 40).
- Konuşmanın ikinci yarısı neredeyse tamamen 🟡 ya da ❌: **uygulamaya dökme** (patch, TASKS, plan biçimi), **sürdürme** (hook, Action, overrides, ledger), **canlı veri** (MCP bağlayıcıları) ve **ekosistem** (marketplace, skor kartı, benchmark).

## Önerilen dalgalar

| Dalga | İçerik (madde no) | Neden bu sırada |
|---|---|---|
| **v0.2: "Analizden işe"** | 6, 7, 14, 15, 17, 18, 20, 21, 22, 26, 28, 29, 33, 34, 37, 38, 41, 36 (plugin manifesti) | Analiz bugün çalışıyor ama kullanıcının eline iş olarak geçmiyor; ilk saha testi bunu doğrudan ölçer |
| **v0.3: "Canlı veri"** | 9, 10, 11, 12, 23, 24, 27, 39, 36 (skor kartı) | Ölçüm olmadan ledger ve optimizasyon boş; önce bağlayıcı protokolleri |
| **v0.4: "Ekosistem"** | 35 ve topluluk katkı süreci | Kullanıcı tabanı oluşunca |

## Açık maddelerin sırası (2026-12-05, kullanıcı onaylı)

Konuşmadan kalan hiçbir madde düşmez; her biri bir dalgaya bağlı:

| Sıra | Dalga | Madde | Bağ |
|---|---|---|---|
| 1 | v0.4.0 | 43 panel yüzeyleri + 39'un panel kısmı (ekosistem adaptörleri, açık kapsam) | Saha testinde en zayıf ikinci halka (aktivasyon) |
| 2 | v0.4.x ✅ | 39 kalanı: API-only / marketplace / mobil / i18n için mod başına akış farkı (orkestratör ve skill adımları) | 43'ün kapsam alanı mod farkını görünür yapar; akış farkı onun üstüne kurulur |
| 3 | v0.4.2 ✅ | 44 ürün ailesi, ilişkili repolar | Tek repo tek ürünü anlatmaz; ikinci repoyu rolüyle okumak aralarındaki boşlukları görünür yapar |
| 4 | v0.5 ✅ | 9 pSEO aday varlıkları + JSON-LD, 36 skor kartı (yalnız sayımlar, SVG rozet) | İkisi de tarayıcı çıktısından deterministik; skor kartı pSEO sayımlarını da gösterir |
| 5 | v0.5.x | 12 ürün odaklı içerik (panel kanıtıyla blog/sosyal, lead magnet), 8 `docs/rakip-repolar.md` | İçerik, 43'ün yüzey kanıtlarını ve 9'un varlıklarını kullanır |
| — | ayrı belge | 35 gelir modeli | Ürün dışı strateji |
| — | kullanıcı ✅ | 6 npm yayını | 0.5.4 ile yayımlandı (2026-12-06) |

## v0.2.1 — ilk saha testinden gelenler

Konuşmada olmayan ama ilk gerçek koşunun gösterdiği eksikler:

| Eksik | Çözüm |
|---|---|
| Darboğaz kodda değil insandaydı; haritada yeri yoktu | Pusula'ya **Açılış kapısı** satırı + **Dış bağımlılık** sütunu; tarayıcıda kapı modeli (`gates`, bekledikleri kanıt türüyle) |
| Olgun iddia kaydı varken denetim kaydı yeniden üretiyordu | 01'de **kayıt modu**; tarayıcı ters kapsamı (izinli ama vitrinde yok) kendisi hesaplar |
| Emek yöntemi tanımsızdı, ajanla üretimde commit ≠ emek | Emek haritası (katman × huni), hijyen kovası, hız imzası, `cell-rules.yaml` |
| Rota önekleri, ilk commit tarihi, şişik test sayısı | düzeltildi, testli |
| Telemetri koşuyu 30 dk kilitledi | tek deneme, ≈30 sn, ⚪'ye düş kuralı |
| Hüküm sözlüğü dar, karar kaydında soru/seçenek yoktu | `KİTLE UYUMSUZ`, `KAYNAK ÇELİŞKİSİ`, `ESKİMİŞ`; `decisions.md` sütunları; ICE çarpım kuralı |

## v0.3.1 — ikinci saha testinden doğruluk düzeltmeleri

- Kapılar: adı bekçi olmayan üretim kontrolleri (`isLive`/`production` + `throw` + ihlal dili), `*_enabled=false` env bayrakları (`env-flag`), yığın/izin listeleri (`stack-list`); varsayılanı açık `require_*` ve `live` durumu kapı değil; çoklu bekleme türü (`waits_for_all`), kanıtsızsa `belirsiz`, `sahip-kararı` yalnız açık yorumla, yeni tür `canlı-kabul`.
- Kayıt: cümlesiz yasak satırlar anahtar ifade/terim olarak aranır (`forbidden_terms_on_site`); kapılı cümleler ayrı (`on_site_gated`, hüküm `DOĞRU (kapılı)`); vitrin derlemi yardım/durum/SSS ad alanlarını içerir; Türkçe `İ` sözcük kırılması düzeltildi.
- Defter: Unicode kimlikler; madde imli işaret geçersiz (`invalid_ledger_marks`); kayıt kanıt iddia ediyor ama defterde yok (`registry_claims_evidence_missing`, koşul cümleleri hariç).
- Emek: belgeler huniye sayılmaz; eşleşmeyen `unknown` (yalnız başka hücresiz commit), pay ≥%30 ise uyarı; ücretsiz/deneme/uyku → aktivasyon; ekip/üye → çekirdek değer.
- Ölçüm: üçüncü durum "toplu metrik kodda var, kapalı" (`measurement_gates`, sinyal `measurement-gated`); kaynak metrikleri huniden ayrı; durum/sunucu enum'ları rol değil.
