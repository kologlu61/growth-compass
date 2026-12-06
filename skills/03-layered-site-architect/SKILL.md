---
name: growth-compass-site-map
description: Use when designing or restructuring a product's marketing site from evidence: page network and menu first, home page last; each page tied to an audience, its pains, features with benefits, and proof. Part of growth-compass; reads 01-truth-audit.md and 02-audience-pains.md. Hands copywriting and visual design to specialist skills.
---

# 03 — Katmanlı site mimarisi (ana sayfa EN SON)

Girdi: `state.json`, `01-truth-audit.md`, `02-audience-pains.md`, mevcut site haritası (rotalar + vitrin sayfaları).
Çıktı: `.growth-context/03-site-map.md`

**Sıra değişmez:** 1) sayfa ağı → 2) menü → 3) alt sayfaların bölüm sözleşmeleri → 4) **ana sayfa en son**. Ana sayfa, alt sayfaların özetidir; önce yazılırsa alt sayfalar ona uydurulur.

## 1. Sayfa ağı

Mevcut sayfaları (kanıtlı) listele, sonra öneriyi ver. Her sayfa için: amaç (hangi kitle, hangi acı, hangi aksiyon), indeks durumu, var/yeni/birleştir/kaldır. Sayfa türleri: özellik merkezi + alt özellik sayfaları, kitle sayfaları (ajans, geliştirici…), kullanım senaryosu, karşılaştırma/alternatif, fiyat, güven/güvenlik, taşıma/geçiş rehberi, yardım, durum.

Kural: **canlıda kapalı** yetenek için sayfa, projenin kuralı izin veriyorsa (ör. bayrağa bağlı otomatik görünürlük) planlanır; vaat cümlesi yazılmaz.

## 2. Menü

En fazla 7 üst öğe. Kitle mi özellik mi önde? İş modeline göre karar ver ve gerekçesini yaz (ajans modelinde "Ajanslar" üst menüde olmalı gibi).

## 3. Bölüm sözleşmesi (her sayfa ve ana sayfa için)

Her bölüm şu beşliyi taşır, eksikse bölüm yazılmaz:
`kitle · acı · özellik (kanıt) · fayda (kitlenin dili) · kanıt öğesi (ölçüm/ekran/demo/alıntı)`

## 4. Ana sayfa (en son)

Hiyerarşi:
1. **Hero:** en büyük vaat + tek ölçülmüş/gösterilebilir kanıt + tek birincil CTA (iş modelinin vitrin hedefine göre: kayıt / demo / indirme).
2. **Güven şeridi:** gerçek, doğrulanmış öğeler (ödeme, durum sayfası, hukuki metinler, şirket bilgisi). Uydurma logo/sayı yok.
3. **Birincil kitle bloğu:** en şiddetli 2-3 acı → çözüm → kanıt.
4. **İkincil kitle bloğu:** aynı yapı, daha kısa.
5. **Özellik ↔ fayda matrisi:** gizli değer listesinden en güçlü kanıtlılar.
6. **İtirazlar/SSS** (kitlenin dilinde) → **CTA tekrar**.

Her blok için "hangi alt sayfaya bağlanır" yazılır (yetim blok yok).

## 5. Sayfa akış çerçevesi seçimi (AIDA · PAS · StoryBrand)

Her sayfa için bir çerçeve seç ve **gerekçesini `02-audience-pains.md` acılarına bağla** (hangi kitle, acı ne kadar belirgin). Çerçeve bölümlerin sırasını verir; içeriği vermez.

| Çerçeve | Ne zaman | Akış |
|---|---|---|
| **PAS** (Problem → Sıkıştır → Çözüm) | Acı belirgin ve kitle onu zaten dile getiriyor; self-serve, kısa karar | acı (kitlenin dili) → sonucu/maliyeti → çözüm + kanıt → CTA |
| **StoryBrand** (kahraman müşteri, rehber sensin) | Kurumsal/hizmet vitrini, satış odaklı, yerel hizmet; ziyaretçi önce "bu bana göre mi" diye bakıyor | müşterinin hedefi ve engeli → rehber olarak sen (güven kanıtı) → plan (3 adım) → CTA → başarı/başarısızlık |
| **AIDA** (Dikkat → İlgi → İstek → Aksiyon) | Kampanya/reklam iniş sayfası, tek teklif, trafiğin niyeti reklam mesajıyla belli | reklamla aynı vaat → ilgi (tek özellik/fayda) → istek (kanıt) → tek CTA |

Karar: acı **belirgin ve kanıtlı** değilse PAS seçilmez (acıyı uydurmak gerekir); acı çeşitli ve ziyaretçi neye baktığını bilmiyorsa StoryBrand; trafik tek bir mesajla geliyorsa AIDA. Karışık sayfada çerçeve bölüm başına değil **sayfa başına** seçilir.

Kural: **çerçeve kanıtsız iddia yazmaya izin vermez.** "Sıkıştır" ya da "başarı" adımı da bölüm sözleşmesinin (§3) beşlisini taşır; kanıt öğesi yoksa o adım yazılmaz, sayfa o adımsız kalır. Korku/aciliyet dili yalnız gerçek ve doğrulanmış bir sonuca dayanır.

## Devir

Metin yazımı → `copywriting` / `copy-editing`; görsel tasarım → `impeccable` / `frontend-design`; bilgi mimarisi derinliği → `site-architecture`; SEO/şema → `seo` ailesi. Devir brief'i bu dosyanın ilgili bölüm sözleşmeleridir.
