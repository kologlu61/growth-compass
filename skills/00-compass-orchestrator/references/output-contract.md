# Çıktı sözleşmesi (.growth-context/)

Araçtan bağımsızdır: düz Markdown + JSON. İnsan da başka bir ajan da okuyabilir.

| Dosya | Yazan | İçerik |
|---|---|---|
| `code-map.json`, `code-map.summary.md`, `evidence-index.json` | tarayıcı | Kanıt adayları (hüküm yok) |
| `workspace.seo` (`code-map.json` içinde) | tarayıcı | `seo`: pSEO adayları (`pseo[]`: varlık, `count`, `public: kanıtlı|belirsiz`, `published`, `sitemap`, `jsonld_types`), JSON-LD toplama, SEO kontrolleri, `geo` (`llms_txt`, `robots_txt`: dosya yolu|null; `ai_crawlers_blocked[]`, `ai_crawlers_allowed_explicitly[]`, `coverage.skipped`); skill 05 B okur |
| `scorecard.svg`, `badge.svg`, `scorecard.md` | tarayıcı | `scorecard`: yalnız sayım (sinyal dağılımı, kontroller, pSEO, iddia adayı); ad/yol/rota yok; `--lang` ile dil; otomatik paylaşılmaz |
| `state.json` | orkestratör | Teşhis + adım durumu + kararların özeti |
| `01-truth-audit.md` | 01 | İddia↔kod matrisi, kodda olup vitrinde olmayanlar, statik/dinamik, limit, güven |
| `02-audience-pains.md` | 02 | Rol matrisi, kitle×özellik×fayda, baş ağrıları, ilk 5 dk |
| `strategy-map.md` | orkestratör | Pusula haritası, emeğin dağılımı, en zayıf 3 halka, fırsat maliyeti, Dışa dönük fikirler (3–5; mercek, bağlı yetenek/kanıt, `[HİPOTEZ]`, ICE, yanılıyoruz eğer) |
| `03-site-map.md` | 03 | Sayfa ağı, menü, ana sayfa bölüm sözleşmesi |
| `04-growth-lab.md` | 04 | Rakip/simülasyon/A-B karar kuralları ve sonuçları |
| `05-acquisition-drift.md` | 05 | Mesaj eşleşmesi, ölçüm olayları, drift kontrolü |
| `06-measurement-plan.md`, `tracking-plan.json` | 06 | ≤8 huni olayı, tetik, karar, rıza, kabul testi |
| `07-panel-surfaces.md` | 07 | kapsam (tarayıcı + elle), yüzey tablosu (`SÜRDÜRÜYOR/ZAYIF/KOPUK/KAPILI`), ilk ekran yolu, terim sözlüğü, canlıda doğrula, tasarım devri; ≤10 bulgu |
| `workspace.content` (`code-map.json` içinde) | tarayıcı | `content`: `seeds[]` (`id`, `kind`: `undersold/shipped/calculator/pseo_hub/stuck_screen`, `key`, `title_hint`, `audience_hint: null`, `evidence[]`, `channels[]`, `handoff`: `content/free-tool/seo`, varsa `duplicate_of`), `truncated`, `existing` (`count`: sayı ya da `null` = bilinmiyor, ör. içerik veritabanında; `titles`), `coverage.skipped` (`part: 'content:<tür>'`); skill 08 okur |
| `08-content-briefs.md` | 08 | kapsam, kanıt turu (numaralı soru listesi + cevaplar), tohum başına brief (kitle, acı, açı, kanıt, izinli iddialar, kanal, CTA + `impact-ledger` kartı önerisi), açık `«DOĞRULA: …»`, devir, yayın öncesi sonucu |
| `live-telemetry.json` | ajan (MCP) | Salt okunur toplu canlı veri; kaynak + pencere; kişisel veri yok (`growth-compass telemetry check`) |
| `decisions.md` | orkestratör | Karar kaydı |
| `truth-overrides.yaml` | kullanıcı/orkestratör | Bilinçli istisnalar |
| `TASKS.md` | orkestratör | Onaylanan işler: atomik, kabul kriterli, devir hedefli |
| `impact-ledger.json` | CLI (`growth-compass ledger`) | Yayına alınan değişikliklerin gözlem kartları; sonuç gözlemdir, nedensellik değil |

## Eksik bilgi işareti ve kanıt turu

Tek işaret: **`«DOĞRULA: …»`** (içinde eksik bilginin ne olduğu yazılır, ör. `«DOĞRULA: plan başına proje limiti»`). Başka biçimler (köşeli parantezli etiketler, işaretsiz "doğrula:" satırları) kullanılmaz; testle korunur.

**Kanıt turu:** metin, brief ya da JSON-LD yazımı başlamadan önce o işin bütün `«DOĞRULA: …»` maddeleri **tek bir numaralı soru listesi** olarak kullanıcıya sorulur (etkileşimsiz koşuda `decisions.md`'ye `BEKLİYOR`). Cevaplanan madde kanıt olur; cevaplanmayan işaret çıktıda kalır ve o parça yayınlanmaz. Uygulayanlar: skill 05 (B, JSON-LD) ve skill 08 (Adım 1).

## `.agents/product-marketing.md` eşlemesi (marketingskills uyumu)

Dosya varsa **girdi** olarak okunur. Yoksa ya da eskiyse (pusula çıktılarından daha eski) orkestratör aşağıdaki eşlemeyle bir **taslak** önerir:

| marketingskills bölümü | Kaynak |
|---|---|
| Product Overview | `state.json` + `01-truth-audit.md` |
| Target Audience, Personas, Problems & Pain Points | `02-audience-pains.md` |
| Competitive Landscape | `04-growth-lab.md` |
| Proof Points | iddia kaydında doğrulanmış (`DOĞRU`) iddialar |
| Goals | `strategy-map.md` |
| Differentiation, Objections, Switching Dynamics, Customer Language, Brand Voice | kaynak yok: `«DOĞRULA: …»` olarak boş bırakılır |

**Yazma kapısı:** dosya kullanıcının reposuna yazıldığı için yalnız **karar kapısıyla** yazılır. Dosya varsa önce **fark** gösterilir; onaydan sonra `## Changelog` bölümüne tarihli bir satır eklenir (mevcut bölüm başlığı korunur). Onay yoksa taslak yalnız `.growth-context/` altında kalır.

## state.json şeması (0.2)

Şema dışı alan eklemek serbesttir; bilinmeyen alanı okuyan taraf yok sayar.

```json
{
  "version": "0.2",
  "updated_at": "ISO",
  "run_mode": "interactive|non-interactive",
  "project": { "root": "", "phase": "", "lifecycle": "", "lifecycle_confirmed": false, "lifecycle_evidence": [""] },
  "business_model": {
    "archetype_primary": "", "archetype_secondary": [""],
    "revenue_engine": "", "evidence": [""], "confidence": "low|medium|high",
    "expected_modules": [{ "module": "", "archetype": "", "status": "var|kısmi|yok", "evidence": "" }],
    "product_modes": [{ "mode": "api|mobile|marketplace|i18n", "confidence": "orta|yüksek", "checks": [{ "check": "", "status": "var|yok|kontrol edilmedi" }], "owner_confirmed": false }],
    "product_family": [{ "label": "r1", "role": "feeder|companion|admin|sdk|null", "role_source": "kullanıcı|tahmin|bilinmiyor" }]
  },
  "storefront_goal": { "value": "", "evidence": [""] },
  "audiences": [{ "id": "", "role": "primary|secondary|excluded", "evidence": [""] }],
  "mode": "solo|team",
  "plan_format": "superpowers|openspec|plain",
  "launch_gate": { "applies": true, "gates": [{ "key": "", "waits_for": "ödeme-sağlayıcı", "waits_for_all": ["ödeme-sağlayıcı", "mali"], "evidence": "", "in_owner_queue": true }], "owner_queue": [{ "file": "", "item": "", "maps_to_gate": "" }] },
  "live_telemetry": { "level": 0, "sources": [""], "errors": [{ "tool": "", "error": "", "at": "ISO" }] },
  "steps": { "truth_audit": "todo|done", "audience": "todo|done", "compass": "todo|done|blocked-low-confidence", "site_map": "todo|done|skipped", "growth_lab": "todo|done|skipped", "acquisition": "todo|done|skipped" },
  "top_findings": [{ "id": "", "summary": "", "ice": [0, 0, 0], "close_by": "code|human|decision", "evidence": [""] }],
  "open_questions": [""],
  "pending_decisions": ["D-001"]
}
```

## Bulgu satırı (tüm dosyalarda aynı)

`| kimlik | konu (iddia / yetenek / hücre) | hüküm | kanıt | ICE (I/C/E) | öneri | karar |`

**Hüküm sözlüğü**

| Hüküm | Anlam |
|---|---|
| `DOĞRU` | İddia kodla örtüşüyor |
| `ABARTI` | Kod var, iddia kapsamı aşıyor |
| `YOK` | Kodda yok |
| `KAPALI` | Kod var, bayrak/kapıyla kapalı |
| `GİZLİ DEĞER` | Kodda var ve açık, vitrinde yok (ürünü küçük satmak) |
| `STATİK` | Elle yazılmış, dinamik olmalı |
| `EŞLEŞİYOR` / `KISMİ` / `KOPUK` | Mesaj eşleşmesi (05-C): sorgu/reklam başlığı ↔ iniş sayfası ↔ kayıt satırı |
| `DOĞRU (kapılı)` | Cümle vitrinde bayrak/koşul arkasında; kapı kapalıyken görünmüyor. Bulgu değil |
| `KİTLE UYUMSUZ` | Metin doğru ama hizmet edilemeyen kitleyi çağırıyor (ör. bir rakibin kullanıcılarını çağırıp onların en yaygın ihtiyacını desteklememek) |
| `TERS` | Kod iddianın tersini yapıyor (ör. "verileriniz saklanmaz" ama içerik tabloya yazılıyor; "sınırsız" ama limit zorlanıyor). En yüksek öncelik: vitrin yanlış bilgi veriyor |
| `KAYNAK ÇELİŞKİSİ` | Girdi belgesi kendi içinde çelişiyor (ör. kayıt kendi yasakladığı cümleyi örnek veriyor) |
| `ESKİMİŞ` | Girdi belgesi, sonradan tarihlenmiş bir kararla geçersizleşmiş |
| `KANIT YOK` | Karar verilemedi |

**Karar değerleri:** `BEKLİYOR` · `ŞİMDİ` · `BACKLOG` · `RED (gerekçe)` · `OVERRIDE`

## decisions.md

```
| kimlik | tarih | kapı | soru | seçenekler | öneri (ICE) | kanıt | kapatma türü | kapatan | karar | karar_veren | gerekçe |
```

- **kapı:** KAPI 1 / 2 / 3 ya da geliştirme
- **kapatma türü:** kod / insan / karar. **kapatan:** işi yapacak taraf (ajan, sahip, hukuk, mali, sağlayıcı). **karar_veren:** kararı veren kişi (çoğunlukla sahip).
- **Bekleme türleri (`waits_for`):** ödeme-sağlayıcı · mali · hukuk · canlı-kabul · altyapı · dış-sağlayıcı · sahip-kararı (yalnız açık kanıtla) · belirsiz (tarama kanıt bulamadı; ajan belirler).
- Etkileşimsiz koşuda `karar = BEKLİYOR`, `karar_veren` boş; soru ve seçenekler **zorunlu**.

## ICE ölçeği ve birleştirme

- **I (etki):** Bu değişiklik huninin hangi halkasını ne kadar açar? 10 = akışı tamamen kesen halkayı kapatır. **Pre-launch'ta** I "açılışa etkisi" olarak okunur: 10 = açılışı doğrudan engelleyen kapı; 7 = açılıştan sonraki ilk müşterinin ilk 5 dakikasını kesen; 4 = açılıştan sonra büyümeyi etkileyen.
- **C (güven):** 10 = kod + ölçüm verisi; 5 = kod kanıtı, ölçüm yok; 2 = yalnız sezgi.
- **E (kolaylık):** 10 = birkaç saat, mevcut bileşenle; 1 = yeni altyapı. *İnsanla kapanan* halkada E, o insanın işinin kolaylığıdır (bir e-posta = 9; hukuki onay = 3).
- **Birleştirme:** sıralama **I × C × E çarpımı** ile (bir boyuttaki zayıflık gizlenmez); eşitlikte önce I, sonra C. Rapor üç sayıyı ve çarpımı birlikte gösterir: `8/6/7 = 336`.

## Tazelik kontrolü

Her girdi belgesi için tarih (dosya adından ya da son commit tarihinden) yazılır. Daha yeni tarihli bir karar kaydı aynı konuda farklı karar veriyorsa eski belgeye dayanan bulgu `ESKİMİŞ` işaretlenir ve yeni karar kanıt olarak gösterilir.
