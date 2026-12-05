---
name: growth-compass-audience
description: Use when extracting, from the codebase, who a product is really for and what each audience gets: role/permission matrix, audience × feature × benefit inventory, the 4-5 most important pains with concrete evidence, and whether the first five minutes in the panel continue the storefront's promise. Part of growth-compass.
---

# 02 — Kitle, baş ağrıları ve ilk 5 dakika

Girdi: `state.json` (iş modeli, kitleler), `01-truth-audit.md` (gizli değer listesi), hedefli kod okuma.
Çıktı: `.growth-context/02-audience-pains.md`

## A. Rol ve kitle matrisi

Koddaki roller (tarama `roles`: enum değerleri; ayrıca policy, middleware, izin tabloları) ile pazarlama kitlelerini eşle. Bir rol ≠ bir kitle: "owner" rolü hem ajans sahibini hem bireysel geliştiriciyi kapsayabilir. Her kitle için: koddaki karşılığı (rol, bayrak, görünüm ayarı — ör. "müşteri katmanı gizli"), panelde gördüğü farklılık.

## B. Kitle × özellik × fayda envanteri (en ince ayrıntı)

Her birincil/ikincil kitle için tablo: `özellik (kanıt) | teknik ad | kitlenin dilinde fayda | hangi işi görüyor (JTBD) | canlı mı | vitrinde mi`. Teknik adı faydaya çevirirken **iddia kaydının kapsam sınırını aşma**.

## C. Baş ağrıları (kitle başına 4-5)

Her acı için:
- **Acı** (kitlenin kendi cümlesiyle)
- **Delil türü** — en az biri: `kod` (bu acıyı çözen yetenek, dosya:satır) · `ölçüm` (defterdeki ölçülmüş değer) · `müşteri sözü` (destek bileti, görüşme notu; yoksa `[YOK]`) · `demo` (gösterilebilir ekran/kayıt) · `rakip/pazar` (kaynaklı)
- **Çözüm cümlesi** (kayıttaki izinli cümle ya da önerilen yeni satır)
- **Kanıt gücü** (güçlü/orta/zayıf) — zayıfsa "kanıt üretme işi" Pusula'ya girer.

Sıralama: acının şiddeti × ürünün o acıyı **bugün** kanıtlı çözme gücü. Kapalı özellikle çözülen acı listeye "kapı arkasında" notuyla girer, sıralamada üste çıkmaz.

## D. İlk 5 dakika (vitrin vaadi → panel)

Vitrindeki ana vaat ile kayıt sonrası ilk ekranları yan yana koy: kayıt → ilk ekran → boş durum → ilk değer anı. Her adım için kanıt (sayfa dosyası, **önekleri çözülmüş** rota; tarama `routes.web[].path`, `declared` alanı dosyadaki yazımdır). `quick` modda bile bu bölüm zorunludur. Sorular:
- **Ödemeden ilk değere yol var mı?** Ücretsiz katman, deneme, örnek veri, sandbox — hangisi açık (kanıt: bayrak/kapı)? Hepsi kapalıysa ve ödeme de canlı değilse aktivasyon hücresi 🔴 ve kapatma türü genellikle *karar* ya da *insan*.
- Hero'daki vaat panelde kaç tıkta gerçekleşiyor?
- Boş durum ekranı kitleye göre farklı mı (ajans vs bireysel)?
- İlk değer anı (aha) tanımlı ve **ölçülüyor** mu? Olay yoksa tarama `state_traces`'e bak. Üç durum: (1) `measurement_gates` + huni kodu var → "toplu metrik **kodda var, kapalı**" (kapının beklediği: hukuk/bayrak; kapatma türü insan/karar); (2) durum tutuluyor (onboarding adımı, gelir sorgusu) → "toplu metrik yok"; (3) hiçbiri → "ölçüm yok".

**Türe göre ilk 5 dakika** (`state.json` → `business_model.product_modes`; ayrıntı `../00-compass-orchestrator/references/product-modes.md`):
- **api:** kayıt → anahtar → ilk çağrı; ilk çağrıya kadar adım sayısı yazılır.
- **mobil:** indirme → ilk açılış → ilk değer; vitrinden mağazaya geçiş de bir adımdır.
- **pazaryeri:** her taraf (alıcı, satıcı) için ayrı yol ve ayrı ilk değer anı.
- **i18n:** her dil aynı yoldan geçer; dile özel kopukluk bulgudur.

## Çıktı biçimi

```
# 02 — Kitle ve acılar
## Yönetici özeti (5 satır)
## A. Rol ↔ kitle
## B. Kitle × özellik × fayda   (kitle başına tablo)
## C. Baş ağrıları             (kitle başına 4-5, delil türüyle)
## D. İlk 5 dakika             (adım | ekran (kanıt) | vaatle örtüşme | ölçüm var mı)
## Açık sorular                 (yalnız koddan çıkarılamayanlar: ör. "ajansların en sık şikâyeti ne? destek kaydı yok")
```
