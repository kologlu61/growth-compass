# Fikir aşaması akışı (`phase = idea`)

Kod yoksa iddia ↔ kod denetimi yapılamaz; pusula **varsayımların** haritası olur. Amaç: en ucuz yoldan en riskli varsayımı test etmek.

## 1. Sorular (KAPI 1 yerine)

En fazla 7 soru, sırayla; her yanıt `state.json → open_questions` ve `business_model`'e işlenir:

1. Kim için, hangi acı? Bugün bu acıyı nasıl çözüyorlar (rakip ya da elle yöntem)?
2. Gelir motoru hangisi (arketip tablosu)? Kim öder, kim kullanır, aynı kişi mi?
3. Vitrin hedefi: kayıt mı, demo/teklif mi, bekleme listesi mi?
4. İlk 10 müşteriye nasıl ulaşılır (kanal, ağ, topluluk)?
5. Sınırlar: bütçe, süre, ekip (solo / team), yasal yükümlülükler (ödeme, KVKK, e-fatura).
6. Kesinlikle **yapılmayacak** olan (kapsam dışı).
7. Başarıyı ilk 30 günde neyle ölçeceksin?

## 2. Varsayım haritası

Pusula satırları aynı (Edinme → … → Tavsiye); hücreler 🟢/🟡/🔴 yerine **risk** taşır: yüksek / orta / düşük. Her varsayım: "inanıyoruz ki …, çünkü … (kanıt ya da `[HİPOTEZ]`)".

## 3. En küçük doğrulama

En riskli 3 varsayım için kod yazmadan önceki en ucuz test:

| Varsayım türü | Test |
|---|---|
| Talep | Doğrulama vitrini (tek sayfa + bekleme listesi), 5 müşteri görüşmesi |
| Ödeme isteği | Fiyatlı ön kayıt / niyet mektubu |
| Kanal | 1 kanalda küçük deneme (topluluk gönderisi, soğuk e-posta) |
| Uygulanabilirlik | 1–2 günlük spike (kullanıcı onaylı, atılabilir) |

## 4. MVP modül listesi

Arketipin **beklenen modüllerinden** yalnız gelir motoruna giden en kısa yol: kayıt → ilk değer → ödeme. Diğerleri `BACKLOG`. Vitrin, MVP'den **önce** yazılabilir ama yalnız doğrulanabilir vaatle (kurucu vizyonu, erken erişim); sosyal kanıt uydurulmaz.

## 5. Çıktı

`strategy-map.md` (varsayım haritası) + `decisions.md` (sorular) + `TASKS.md` (doğrulama testleri). Kod gelince normal akışa geçilir; varsayımlar o zaman kanıtla değiştirilir.
