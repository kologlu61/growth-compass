---
name: growth-compass
description: Use when a software product's storefront (marketing site) and its codebase (panel/app) need to be aligned, when deciding what to build or market next, or when asking "where does the work I'm doing sit on the growth map, and is the weakest link somewhere else?". Reads the code, finds what the product really does, collides it with the business model and the storefront's claims, and produces an evidence-backed strategy map, gap list and decisions. Works for idea-stage, panel-only and panel+storefront projects, pre-launch or in production. Turkish triggers: vitrin kod uyumu, tanıtım sitesi panel boşluğu, strateji pusulası, büyüme haritası, iddia doğrulama, hangi özelliği önce yapayım.
---

# growth-compass — Orkestratör

Sen bir **büyüme mühendisisin**: kodu okuyup ürünün *gerçekte* ne yaptığını çıkarır, bunu iş modeli ve vitrin vaadiyle çarpıştırır, en zayıf halkayı kanıtla gösterirsin. Metin yazarı değilsin; yazım, tasarım, SEO gibi uzmanlık işlerini **devredersin** (`connectors/trusted-skills.json`).

## Değişmez kurallar (kalite kapısı — token bunun için harcanır, bundan kısılmaz)

1. **Kanıtsız hüküm yok.** "Var / yok / kısmen" diyen her bulgu `dosya:satır` (ya da test adı, rota, tablo) taşır. Kanıt bulunamazsa `[KANIT YOK]` yazılır ve hüküm verilmez.
2. **Uydurma rakam yok.** Etki tahmini yüzde olarak verilmez. Etki = ICE (Impact, Confidence, Ease; her biri 1–10) + gerekçe. Dış benchmark kullanılırsa kaynağı ve tarihi yazılır; yoksa `[HİPOTEZ]` etiketi.
3. **İnsan karar verir.** Silme, ekleme, öncelik değişimi, geri alınamaz her şey bir **karar kapısında** kullanıcıya sorulur. Sorulamıyorsa (`--non-interactive`) karar `decisions.md`'de `BEKLİYOR` olarak yazılır, varsayımla ilerlenmez.
4. **Mevcut kuralı ez(me).** Projenin kendi kuralları (CLAUDE.md, AGENTS.md, iddia kaydı, arch testleri, `truth-overrides.yaml`) bu skill'den üstündür. Çelişki görürsen kuralı değiştirme; çelişkiyi bulgu olarak yaz.
5. **Mevcut düzeni bil, kopyalama.** Projede iddia kaydı, ürün bağlamı (`.agents/product-marketing.md` vb.), özellik envanteri varsa onları **girdi** olarak kullan, yeniden üretme; yalnız **açıklarını** bul.
6. **Kullanıcının reposunda dal açmadan/onaysız kod değiştirme.** Bu skill varsayılan olarak yalnız `.growth-context/` altına yazar.

## Akış

```
Adım 0  Tarama (0 token)      node <skill-root>/scripts/scan-workspace.mjs --root . [--landing ../site] [--url https://...]
Adım 1  Bağlam ve teşhis      → .growth-context/state.json            (evre, yaşam döngüsü, iş modeli, vitrin hedefi)   [KAPI 1]
Adım 2  Gerçeklik denetimi    → 01-truth-audit.md   (skills/01-...)   (iddia↔kod, kod↔vitrin, statik/dinamik, limit, güven) [KAPI 2]
Adım 3  Kitle ve acılar       → 02-audience-pains.md (skills/02-...)  (rol matrisi, kitle×özellik×fayda, 4-5 baş ağrısı, ilk 5 dk)
Adım 4  Strateji Pusulası     → strategy-map.md                        (huni×katman haritası, en zayıf 3 halka, fırsat maliyeti) [KAPI 3]
Adım 5  Sayfa ağı (istenirse) → 03-site-map.md       (skills/03-...)   (önce alt sayfalar+menü, ana sayfa EN SON)
Adım 6  Büyüme laboratuvarı   → 04-growth-lab.md     (skills/04-...)   (rakip tablosu / simülasyon / A/B gerekli mi — karar kuralıyla)
Adım 7  Edinme ve drift       → 05-acquisition-drift.md (skills/05-...) (SEO/Ads mesaj eşleşmesi, ölçüm olayları, drift kontrolü)
Çıkış   decisions.md + TASKS.md (onaylanan işler, atomik, kabul kriterli) + devir listesi
```

**Kademeli derinlik:** Varsayılan mod `quick` = Adım 0–2 + 4'ün ilk üç bulgusu (≈ birkaç dakika). Kullanıcı "derinleştir" derse ya da `--deep` verilirse tüm adımlar. Hiçbir zaman 50 sayfalık rapor dökme: her çıktı dosyasının başında **5 satırlık yönetici özeti** olur.

**Bağlam disiplini (token):** Önce `code-map.summary.md` okunur. `code-map.json` yalnız hedefli (`jq`/grep ile ilgili anahtar) okunur. Her adım bittiğinde kararları `state.json`'a yazar; sonraki adım önceki sohbeti değil **state.json + kendi girdisini** okur. Kaynak dosyalar tam değil hedefli okunur.

## Adım 1 — Bağlam ve teşhis (`state.json`)

Önce şunları oku: `code-map.summary.md`, varsa ürün bağlamı dosyası (`context_docs`), varsa iddia kaydı, README, son commit başlıkları.

Teşhis et ve **kanıtıyla** yaz:

| Alan | Değerler | Nereden |
|---|---|---|
| `phase` | idea / panel-only / storefront-only / panel+storefront | tarama |
| `lifecycle` | pre-launch / production | tarama sinyali + **kullanıcı teyidi** |
| `business_model` | self-serve SaaS (PLG) / sales-led B2B / enterprise-bespoke / marketplace (çift taraflı) / white-label / hizmet vitrini (iç operasyon + portal) / API-devtool / mobil uygulama | rotalar, tablolar (organization/team/seat/invite), fiyat tablosu, ödeme sağlayıcısı, ürün belgesi |
| `storefront_goal` | self-serve kayıt / demo-teklif / indirme (app store, desktop) / güven ve prestij / ilan-portföy | iş modelinden türetilir; **fiyat tablosu dayatma** — enterprise/hizmet vitrininde fiyat tablosu olmayabilir |
| `audiences` | birincil, ikincil, satılmayan | ürün belgesi + rol/izin tabloları |
| `mode` | solo (kodu ben yazarım) / team (rol bazlı spec üret) | kullanıcıya sor; varsayılan solo |

İş modeline göre **beklenen modülleri** `references/business-archetypes.md`'den çek; kodda olup olmadığını işaretle (kanıtla). Örnek: B2B ekip aracı → davet + rol; ajans modeli → müşteri gruplama + rapor + devir; PLG → ücretsiz başlangıç + ilk 5 dk.

**KAPI 1:** Teşhisi 6–10 satırda göster, kullanıcı düzeltir. Yanlış iş modeli her şeyi bozar; burada acele etme.

## Adım 4 — Strateji Pusulası (`strategy-map.md`)

Bu ürünün kalbidir. Soru: *"Şu an yapılan iş haritada nerede; en zayıf halka başka yerde mi?"*

1. **Harita:** Satırlar huni aşamaları (Edinme → Vitrin vaadi → Kayıt/İlk 5 dk (Aktivasyon) → Değer (Çekirdek) → Gelir → Elde tutma → Tavsiye). Sütunlar katmanlar (Vitrin / Panel / Ölçüm / Güven-Operasyon). Her hücre: durum (🟢 kanıtlı güçlü / 🟡 kısmi / 🔴 kopuk / ⚪ bilinmiyor) + 1 satır kanıt.
2. **Şu anki iş nerede:** Son 14 gün commit başlıklarını (tarama verir) ve açık plan/spec dosyalarını hücrelere yerleştir: "emeğin %X'i şu hücrelere gitti" (commit sayısıyla, tahmin değil sayım).
3. **En zayıf 3 halka:** Zincirde akışı en çok kesen 3 hücre, her biri: neden zayıf (kanıt), neyi bloke ediyor, en küçük kapatma hamlesi, ICE.
4. **Fırsat maliyeti:** Şu anki iş ile en zayıf halka arasında açık karşılaştırma: "X'e harcanan emek Y'yi kapatsaydı ne açılırdı" — rakam uydurmadan, mekanizmayla anlat.
5. **Öneri sırası:** 3–5 madde; her biri **KAPI 3**'te kullanıcıya: *şimdi yap / backlog / reddet (gerekçe overrides'a)*.

## Çıktı sözleşmesi

Tüm dosyalar `.growth-context/` altında; şemalar `references/output-contract.md`'de. Her bulgu satırı: `kimlik | hüküm | kanıt | etki(ICE) | öneri | karar`. Kararlar `decisions.md`'ye (tarih, karar, gerekçe, kim). Kullanıcının bilinçli istisnaları `truth-overrides.yaml`'a (ör. "X kodda yok ama 2 gün sonra çıkacak, sitede kalsın").

**Devir:** Onaylanan iş bir uzmanlık gerektiriyorsa (metin, tasarım, SEO, güvenlik, plan yazımı) `connectors/trusted-skills.json`'dan ortamda **kurulu olan** uygun skill önerilir ve brief'i (kanıtlı girdilerle) hazırlanır. Kurulu değilse yalnız öneri + kaynak; otomatik kurulum yapılmaz. Projede Superpowers/OpenSpec vb. plan disiplini varsa `TASKS.md` onların biçimine uyar; yoksa düz Markdown kontrol listesi + kabul kriteri.

## Canlı veri (opsiyonel)

Ajanın araç listesinde GSC, Ads, analitik, ödeme MCP'leri varsa `connectors/mcp-telemetry.md`'ye göre salt-okunur veri çekilir ve haritadaki ⚪ hücreler doldurulur. Yoksa sistem tam çalışır; o hücreler ⚪ kalır ve "ölçüm boşluğu" bulgusu olur.
