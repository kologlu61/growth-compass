# growth-compass 🧭

[English](README.md) · **Türkçe**

**Tanıtım siten bir şey söylüyor, kodun başka bir şey yapıyor ve bugün yazdığın özelliğin gerçekten önemli olan iş olup olmadığından emin değilsin.** growth-compass kod tabanını okur, ürününün *gerçekte* ne yaptığını çıkarır, bunu iş modelin ve vitrinindeki iddialarla çarpıştırır ve büyüme zincirindeki en zayıf halkanın nerede olduğunu `dosya:satır` kanıtıyla gösterir.

Bir **ajan skill** paketidir (Claude Code, Cursor, Codex ve `SKILL.md` okuyan her ajan) ve **sıfır bağımlılıklı bir Node.js tarayıcısı** içerir. Düşünme işini mevcut yapay zekâ aboneliğin yapar; ek API anahtarı gerekmez.

> Durum: **v0.1, erken sürüm.** İlk gerçek proje testi sürüyor. Geriye dönük uyumsuz değişiklikler olabilir.

## Ne yapar

| Adım | Çıktı | Cevapladığı soru |
|---|---|---|
| 0. Tarama (0 token) | `code-map.json`, `code-map.summary.md` | Stack, evre (fikir / sadece panel / panel + vitrin), rotalar, veri şeması, bayraklar, i18n, vitrin iddiaları, ölçüm olayları |
| 1. Teşhis | `state.json` | İş modeli ve vitrinin amacı ne? (self-serve, satış odaklı B2B, kurumsal, ajans, pazar yeri, geliştirici aracı, mobil…) |
| 2. Gerçeklik denetimi | `01-truth-audit.md` | Site, kodun yapamadığı bir şeyi mi vaat ediyor? **Kodun yaptığı ama sitenin hiç bahsetmediği neler var?** Veritabanından gelmesi gerekirken elle yazılmış ne var? Plan limitleri kodda zorlanıyor mu? |
| 3. Kitle ve baş ağrıları | `02-audience-pains.md` | Ürün rol rol kimin için; her kitlenin *kanıtlı* 4-5 baş ağrısı; ilk 5 dakika vitrindeki vaadi sürdürüyor mu? |
| 4. **Strateji Pusulası** | `strategy-map.md` | Huni × katman haritası; son commit'ler nereye gitti; en zayıf 3 halka; şu an yaptığın işin fırsat maliyeti |
| 5-7. Sayfa ağı, büyüme laboratuvarı, edinme ve drift | `03…05-*.md` | Önce alt sayfalar, ana sayfa en son; karşılaştırma, hesaplayıcı ya da A/B testi gerekli mi (varsayılan değil, karar kuralı); ölçüm, SEO, reklam mesaj eşleşmesi; engellemeyen drift kontrolü |

Her bulgu kanıt taşır, her tahmin **uydurma yüzde değil ICE skoru** ile verilir ve geri alınamaz her seçim senin cevapladığın bir **karar kapısından** geçer.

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

### Kancalar ne zaman yeter, ne zaman yetmez

Kancalar kod yazan ajanın elini yönlendirir: oturum başında en zayıf halkayı hatırlatır, tur sonunda yazılan vitrin cümlesini iddia kaydına karşı denetler. Ama en zayıf halka çoğu zaman kodda değildir (muhasebeci, ödeme sağlayıcısı, bekleyen bir karar). Onu tarayıcının kapı modeli ve Pusula'nın **Dış bağımlılık** sütunu gösterir; kanca yalnız hatırlatır.

PR'larda drift notu için: [`examples/github/growth-compass.yml`](examples/github/growth-compass.yml).

Seçenekler: `--landing ../marketing-site` (ayrı repodaki vitrin), `--url https://siten.com` (canlı vitrini okur: aynı hostta, sitemap'ten en fazla 25 sayfa), `--out <klasör>`.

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
connectors/                     trusted-skills.json (sinyal → uzman skill) · mcp-telemetry.md
templates/                      TASKS · truth-overrides · plan biçimleri (Superpowers/OpenSpec/düz) · team çıktıları · iddia → kabul testi
action.yml                      GitHub Action (PR drift notu)
.claude-plugin/ · hooks/         Claude Code plugin + marketplace manifesti, plugin kancaları
tests/                          tarayıcı testleri, örnek projeler, 50 arketipli benchmark protokolü
docs/                           tasarım notları, kapsam matrisi
```

Tasarım gerekçesi: [`docs/00-konusma-analizi.md`](docs/00-konusma-analizi.md).

## Lisans

MIT
