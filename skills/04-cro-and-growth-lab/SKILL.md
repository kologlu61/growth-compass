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

## Nitelendirme ve doğrudan iletişim (arketipe göre)

**Demo talebi / ihtiyaç sihirbazı** (kurumsal, satış odaklı ve yerel hizmet vitrinleri):
- *Gerekli, eğer:* sonuç fiyat/teklif ziyaretçiye bağlı (self-serve kayıt yok), satış ekibi ya da usta/uzman gerçekten dönüş yapabiliyor ve ziyaretçiler çok farklı ihtiyaçlarla geliyor. *Gereksiz:* self-serve kayıt var ve ilk değer dakikalar içinde (kayıt zaten nitelendirir); dönüş yapacak kimse yok.
- **3-5 nitelendirme sorusu:** yalnız teklifin/yönlendirmenin **gerçekten değiştiği** sorular seçilir (kapsam/hizmet türü, ölçek, zamanlama, bütçe aralığı, iletişim tercihi). Cevabı hiçbir kararı değiştirmeyen soru sorulmaz. Her soru için "bu cevap neyi değiştiriyor" yazılır.
- **Form alanları az tutulur:** zorunlu alan en az (ad + ulaşma yolu); ek bilgi sihirbazda adım adım, isteğe bağlı. Kişisel veri istendiği her yerde **KVKK aydınlatma metni bağlantısı ve açık rıza** (pazarlama izni ayrı, işaretsiz kutu) bulunur; rıza metni hukuk onayına bağlı bir karar kapısıdır, ajan hukuki metin yazmaz.
- Ölçüm: sihirbaz adımı ve gönderim olayı `06-measurement-plan`'a girer (özelliklerde kişisel veri yok).

**Doğrudan iletişim hattı (WhatsApp, telefon, danışman):**
- En görünür yere (üst çubuk, sabit düğme, hero yanı) **yerel hizmet, atölye gibi yüz yüze ya da telefonla satış, yüksek bilet ve Türkçe/yerel destek bekleyen** arketiplerde konur; self-serve SaaS'ta yardım/destek köşesinde kalır, hero'yu işgal etmez.
- **Yalnız ekip gerçekten yanıtlayabiliyorsa:** çalışma saatleri sayfada yazar; kimse yanıtlamıyorsa hat konmaz (boş sohbet güveni düşürür). Yanıt süresi sözü verilmez; ölçülmüş değilse yazılmaz.
- Kanal tercihinin gerekçesi kitleden gelir (02); ölçüm: tıklama olayı `06`'ya; telefon/WhatsApp numarası kodda gerçek mi doğrulanır.

## Eksik ürün modülleri (iş modeline göre)

`business-archetypes.md` beklentileri ile `01`'in bulgularını karşılaştır; eksik modülleri ICE ile sırala. Her öneri: ne (kodda nereye), neden bu modelde (mekanizma), nasıl ölçülür (hangi olay), ICE. **Yüzde vaadi yok.**

## Hero/CTA varyantları (yalnız A/B "gerekli" ise)

En az iki farklı psikolojik dayanakla (ör. hız kanıtı vs kayıp korkusu) varyant; her biri iddia kaydının kapsamında kalmalı. Devir: `ab-testing`, `copywriting`.
