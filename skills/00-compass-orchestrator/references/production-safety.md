# Production güvenli ölçekleme

`lifecycle = production` (teyitli) ise her öneri ve görev bu süzgeçten geçer. Amaç: büyürken mevcut trafiği, sıralamayı ve müşteriyi kaybetmemek.

## Vitrin

- [ ] **Trafik getiren URL'ye dokunma.** Sıralama/trafik verisi (GSC MCP ya da kullanıcı) olmadan sayfa adresi değiştirilmez. Değişecekse 301 yönlendirme + canonical + sitemap güncellemesi aynı görevde.
- [ ] Başlık/meta değişikliği trafik getiren sayfada A/B ya da aşamalı yapılır; önce/sonra ölçümü `impact-ledger.json` kartı olarak açılır.
- [ ] İddia kaldırma, satış ekibinin ve destek metinlerinin de güncellenmesini gerektirir (team modunda PM paketine).
- [ ] Fiyat değişikliği: mevcut müşterinin planı korunur mu (grandfathering) — kullanıcı kararı, KAPI.

## Panel ve veri

- [ ] **Geriye uyumlu migration:** sütun silme/yeniden adlandırma iki aşamada (ekle → yaz/oku geçişi → sonraki sürümde kaldır). Kilit tutan büyük tablo değişikliği bakım penceresi ister.
- [ ] Yeni özellik bayrak arkasında doğar; varsayılan kapalı, kademeli açılır.
- [ ] Limit sıkılaştırma mevcut kullanıcıyı ihlale düşürmez; düşürüyorsa geçiş dönemi + bildirim.
- [ ] Onboarding değişikliği yalnız **yeni** hesaplara uygulanır ya da mevcutlar için ayrı karar.

## Ölçüm

- [ ] Değişiklikten **önce** ölçüm olayı vardır; yoksa ilk görev olayı eklemektir.
- [ ] Geri alma yolu yazılıdır (bayrağı kapat / sürüm geri al).

## Görev şablonuna ek

`TASKS.md`'deki her görev production'da şu satırı taşır: `Güvenlik: URL değişimi yok | 301 planı · migration aşaması: — | 1/2 · bayrak: <ad> · geri alma: <yol>`.
