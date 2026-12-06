---
name: growth-compass-measurement-plan
description: Use when a product has no or partial conversion tracking and you need a small, evidence-backed measurement plan: at most 8 funnel events, each tied to an exact code location, a compass cell and the decision it feeds, plus consent (cookie/KVKK) checks, stack-appropriate snippets and acceptance tests. Part of growth-compass; reads tracking_plan from code-map.json.
---

# 06 — Ölçüm planı

Girdi: `code-map.summary.md` → "Ölçüm planı adayı", hedefli `code-map.json` → `workspace.tracking_plan`, `state_traces`, `tool_recommendations`, `strategy-map.md`.
Çıktı: `.growth-context/06-measurement-plan.md` + `.growth-context/tracking-plan.json` (şablon: `templates/tracking-plan.json`).

**Ne zaman:** Pusula'nın Ölçüm sütunu ⚪/🔴 ise `quick` modda da çalışır (Adım 4b). Ölçemediğini optimize edemezsin; `impact-ledger` de olaysız boş kalır.

## Kurallar

1. **En fazla 8 olay.** Tarayıcının 8 adayı başlangıçtır; `applies=false` olanlar plana girmez (`status: "uygulanmaz"`, bulgu değil). Daha fazla olay önermek için gerekçe ve Pusula hücresi şart.
2. **Her olay bir karar besler.** "Hangi kararı bu sayı olmadan veremeyiz?" cevabı olmayan olay çıkarılır.
3. **Kişisel veri yok.** Özelliklerde e-posta, ad, telefon, IP, açık kullanıcı kimliği olmaz; plan, hesap türü, kaynak (UTM), adım adı gibi toplu boyutlar olur.
4. **Tetik doğrulanır.** Adayın `dosya:satır`'ını oku: olay doğru anda mı gönderilecek (başarılı kayıttan **sonra**, ödeme sağlayıcının **onayında**; formun açılışında değil)? Sunucu tarafı olay, istemci olayından önce tercih edilir (reklam engelleyiciler, güvenilirlik).
5. **Var olan olayı yeniden adlandırma.** `exists=true` ise mevcut ad korunur; plana `status: "var"` ile girer, yalnız eksik özellik önerilir.
6. **Araç tarafsız.** Kod parçası `tool_recommendations` sırasındaki stack'e uyan ilk seçenekle yazılır; diğerleri bir satırda anılır. Varsayılan bir marka dayatılmaz; ortaklık bağlantısı yok.

## A. İlk değer anı

`first_value_reached` ürüne özeldir: tek cümleyle tanımla ("ilk sitesi yayına girdiğinde", "ilk API çağrısı 200 döndüğünde") ve kanıtını göster (servis/rota). Tanım koddan çıkmıyorsa `decisions.md`'ye soru olarak yaz; uydurma.

**Tür olayları.** `product_modes` doluysa plana türün olayları girer (`../00-compass-orchestrator/references/product-modes.md`): api → `api_key_created`, `first_api_call`; mobil → `app_installed`, `deep_link_opened`; pazaryeri → `seller_signed_up`, `first_listing_created`, `first_transaction`. Tür ilk değer olayı `first_value_reached`'in yerine geçer; tür tespit edilmediyse tür olayı önerme. 8 sınırı aynıdır (kırpılan olay `applies: false`).

**Devir olayı (ürün ailesi).** `family[]` doluysa ve `handoff_tracking` `yok`/`kontrol edilmedi` ise bir olay çifti öner (`../00-compass-orchestrator/references/product-family.md`): ilişkili üründe `devir başlatıldı` (ör. `handoff_started`), ana üründe `devir tamamlandı` (ör. `handoff_completed`), ikisinde de aynı **kişisel olmayan** ortak anahtar (opak devir kimliği; e-posta ya da kullanıcı kimliği değil). Tarayıcı olay önermez; tetik yerlerini iki repoda ajan okur. 8 sınırı aynıdır; ilişkili repoda ölçüm `kapalı` ise önce sahibine sor.

## B. Rıza (çerez / KVKK)

`tracking_plan.consent`: vitrin düzeninde izleme pikseli var ve rıza bileşeni yoksa → bulgu (`consent-risk`). Pikseller rıza verilene dek yüklenmemeli; sunucu tarafı ölçüm rızadan bağımsız değildir. Hukuki yeterliliği **sen onaylama**: "hukuk teyidi gerekir" diye işaretle.

## C. Kabul testleri

Her olay için projenin test çatısına uygun bir kabul cümlesi: *"Kayıt başarılı olunca `signed_up` tam bir kez, `plan` özelliğiyle gönderilir; başarısız kayıtta gönderilmez."* Test kırmızıyken olay "var" sayılmaz.

## D. Görevler

Her olay bir `TASKS.md` görevi: tetik dosyası, kod parçası, kabul testi, beslediği karar. `production` ise `references/production-safety.md` → "ölçüm önce" maddesi. Görev bitince `growth-compass ledger add` ile bu olaya bağlı gözlem kartı açılabilir.

## Çıktı biçimi

```
# 06 — Ölçüm planı
## Yönetici özeti (5 satır)
## Olay tablosu   (| olay | huni × katman | tetik (dosya:satır) | özellikler | beslediği karar | durum |)
## İlk değer tanımı
## Rıza
## Kod parçaları (stack: …)
## Kabul testleri
## Görevler (→ TASKS.md)
```
