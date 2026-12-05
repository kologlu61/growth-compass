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
npx growth-compass hooks                            # engellemeyen pre-push drift notu
npx growth-compass rule                             # CLAUDE.md / AGENTS.md için "yaşayan pusula" kuralı
npx growth-compass overrides                        # truth-overrides.yaml doğrula
```

`scan` ajan çalıştırmadan da konsola **en önemli 3 sinyali** basar (ör. dönüşüm olayı yok, plan limiti kodda zorlanmıyor, emek vitrinden uzakta). Bunlar hüküm değil, bakılacak yerdir; her biri kanıt taşır.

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
bin/cli.js                      scan · check · install-skills · hooks · rule · overrides
scripts/scan-workspace.mjs      sıfır bağımlılıklı deterministik tarayıcı
scripts/lib/                    güvenli yazma · canlı site · overrides · stack → araç önerisi
skills/00-compass-orchestrator  ana skill: akış, karar kapıları, Strateji Pusulası (+ references/)
skills/01-truth-and-limit-audit gerçeklik ve limit denetimi
skills/02-persona-and-onboarding kitle, baş ağrıları, ilk 5 dakika
skills/03-layered-site-architect sayfa ağı (ana sayfa en son)
skills/04-cro-and-growth-lab    karar kurallı büyüme laboratuvarı
skills/05-acquisition-and-drift edinme kanalları ve drift
connectors/                     trusted-skills.json (sinyal → uzman skill) · mcp-telemetry.md
templates/                      TASKS · truth-overrides · plan biçimleri (Superpowers/OpenSpec/düz) · team çıktıları · iddia → kabul testi
action.yml                      GitHub Action (PR drift notu)
.claude-plugin/                 Claude Code plugin + marketplace manifesti
tests/                          tarayıcı testleri, örnek projeler, 50 arketipli benchmark protokolü
docs/                           tasarım notları, kapsam matrisi
```

Tasarım gerekçesi: [`docs/00-konusma-analizi.md`](docs/00-konusma-analizi.md).

## Lisans

MIT
