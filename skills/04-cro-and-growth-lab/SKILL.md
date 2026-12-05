---
name: growth-compass-growth-lab
description: Use when deciding whether a marketing page needs a competitor comparison, an interactive simulation/calculator, social proof or an A/B test, and which missing product modules (live chat, team invite, onboarding, upgrade trigger…) would most improve conversion for this business model. Decision rules, not defaults; ICE-scored. Part of growth-compass.
---

# 04 — Büyüme laboratuvarı

Girdi: `state.json`, `01`, `02`, `strategy-map.md`, (varsa) `03-site-map.md`.
Çıktı: `.growth-context/04-growth-lab.md`

Her araç **varsayılan değil**, karar kuralıyla gelir. Her karar: `gerekli / gereksiz / şimdilik değil` + gerekçe + ICE.

## Karar kuralları

| Araç | Gerekli, eğer… | Gereksiz/erken, eğer… |
|---|---|---|
| **Rakip karşılaştırması** | Kitle zaten alternatifi kullanıyor ve geçiş maliyeti tartıyor (ör. "cPanel'den geliyorum"); karşılaştırma **kaynaklı ve tarihli** veriyle yapılabiliyor; projenin kuralı rakip adına izin veriyor | Pazar yaratılıyor; veri yok; hukuk/kural yasaklıyor → "alternatif" sayfası rakip adı olmadan |
| **Simülasyon / hesaplayıcı** | Değer bir sayıyla ifade ediliyor ve kullanıcının kendi girdisine bağlı (ajans marjı, maliyet tasarrufu, süre) **ve** formülün girdileri kodda/config'te gerçek (fiyat tablosu) | Değer niteliksel; girdiler uydurma olacak |
| **Sosyal kanıt** | Gerçek müşteri/sayı var | Yok → uydurma; yerine ürün içi kanıt (ölçüm, ekran kaydı, durum sayfası) |
| **A/B testi** | Yeterli trafik var (ölçüm MCP'si ya da kullanıcı beyanı) ve ölçüm olayı kodda var | Pre-launch / düşük trafik / dönüşüm olayı yok → önce ölçüm kur; A/B "şimdilik değil" |
| **Canlı destek / sohbet** | Sales-led, yüksek bilet ya da kitle Türkçe/yerel destek bekliyor ve ekip yanıtlayabilir | Yanıtlayacak kimse yok (boş sohbet güveni düşürür) |
| **Etkileşimli demo / sandbox** | İlk değer anı kayıttan sonra uzak ya da kurulum gerektiriyor | İlk değer zaten saniyeler içinde |

## Eksik ürün modülleri (iş modeline göre)

`business-archetypes.md` beklentileri ile `01`'in bulgularını karşılaştır; eksik modülleri ICE ile sırala. Her öneri: ne (kodda nereye), neden bu modelde (mekanizma), nasıl ölçülür (hangi olay), ICE. **Yüzde vaadi yok.**

## Hero/CTA varyantları (yalnız A/B "gerekli" ise)

En az iki farklı psikolojik dayanakla (ör. hız kanıtı vs kayıp korkusu) varyant; her biri iddia kaydının kapsamında kalmalı. Devir: `ab-testing`, `copywriting`.
