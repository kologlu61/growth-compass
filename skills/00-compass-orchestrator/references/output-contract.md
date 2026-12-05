# Çıktı sözleşmesi (.growth-context/)

Araçtan bağımsızdır: düz Markdown + JSON. İnsan da başka bir ajan da okuyabilir.

| Dosya | Yazan | İçerik |
|---|---|---|
| `code-map.json`, `code-map.summary.md`, `evidence-index.json` | tarayıcı | Kanıt adayları (hüküm yok) |
| `state.json` | orkestratör | Teşhis + adım durumu + kararların özeti |
| `01-truth-audit.md` | 01 | İddia↔kod matrisi, kodda olup vitrinde olmayanlar, statik/dinamik, limit, güven |
| `02-audience-pains.md` | 02 | Rol matrisi, kitle×özellik×fayda, baş ağrıları, ilk 5 dk |
| `strategy-map.md` | orkestratör | Pusula haritası, emeğin dağılımı, en zayıf 3 halka, fırsat maliyeti |
| `03-site-map.md` | 03 | Sayfa ağı, menü, ana sayfa bölüm sözleşmesi |
| `04-growth-lab.md` | 04 | Rakip/simülasyon/A-B karar kuralları ve sonuçları |
| `05-acquisition-drift.md` | 05 | Mesaj eşleşmesi, ölçüm olayları, drift kontrolü |
| `decisions.md` | orkestratör | Karar kaydı |
| `truth-overrides.yaml` | kullanıcı/orkestratör | Bilinçli istisnalar |
| `TASKS.md` | orkestratör | Onaylanan işler: atomik, kabul kriterli, devir hedefli |
| `impact-ledger.json` | 05 (faz 2) | Yayına alınan değişikliklerin gözlem günlüğü |

## state.json şeması

```json
{
  "version": "0.1",
  "updated_at": "ISO",
  "project": { "root": "", "phase": "", "lifecycle": "", "lifecycle_confirmed": false },
  "business_model": { "archetype": "", "evidence": [""], "confidence": "low|medium|high" },
  "storefront_goal": { "value": "", "evidence": [""] },
  "audiences": [{ "id": "", "role": "primary|secondary|excluded", "evidence": [""] }],
  "mode": "solo|team",
  "steps": { "truth_audit": "todo|done", "audience": "todo|done", "compass": "todo|done", "site_map": "todo|done|skipped", "growth_lab": "todo|done|skipped", "acquisition": "todo|done|skipped" },
  "top_findings": [{ "id": "", "summary": "", "ice": [0, 0, 0], "evidence": [""] }],
  "pending_decisions": ["D-001"]
}
```

## Bulgu satırı

`| kimlik | hüküm | kanıt | ICE (I/C/E) | öneri | karar |`

- **hüküm** değerleri: `DOĞRU` (iddia kodla örtüşüyor) · `ABARTI` (kod var, iddia kapsamı aşıyor) · `YOK` (kodda yok) · `KAPALI` (kod var, bayrakla kapalı) · `GİZLİ DEĞER` (kodda var, vitrinde yok) · `STATİK` (dinamik olmalı) · `KANIT YOK` (karar verilemedi)
- **karar** değerleri: `BEKLİYOR` · `ŞİMDİ` · `BACKLOG` · `RED (gerekçe)` · `OVERRIDE`

## ICE ölçeği

- **I (etki):** Bu değişiklik huninin hangi halkasını ne kadar açar? 10 = akışı tamamen kesen halkayı kapatır.
- **C (güven):** Kanıt ne kadar güçlü? 10 = kod + ölçüm verisi; 5 = kod kanıtı, ölçüm yok; 2 = yalnız sektör sezgisi.
- **E (kolaylık):** 10 = birkaç saat, mevcut bileşenle; 1 = yeni altyapı.
