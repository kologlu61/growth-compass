---
name: growth-compass-truth-audit
description: Use when checking whether a product's marketing site tells the truth about the code, and whether the code has valuable capabilities the site never mentions. Builds a two-way claim↔code matrix with file:line evidence, flags hardcoded values that should come from the database, checks pricing-tier limits against enforcement code, and checks trust/compliance claims. Part of growth-compass; reads .growth-context/code-map.json.
---

# 01 — Gerçeklik ve limit denetimi

Girdi: `state.json`, `code-map.summary.md`, hedefli `code-map.json`, vitrin sayfaları + i18n metinleri, varsa iddia kaydı ve ürün bağlamı.
Çıktı: `.growth-context/01-truth-audit.md`

## Mod seçimi

- **Kayıt modu** (tarama `registry_coverage` doluysa — projede iddia kaydı var): kayıt **doğru kabul edilir**, yeniden iddia çıkarılmaz. Yalnız:
  1. **Ters kapsam:** `approved_not_on_site` — kayıtta izinli + açık, vitrinde yok. Her biri için tarama eşleşme puanını doğrula (vitrinde başka sözcüklerle geçiyor olabilir), sonra `GİZLİ DEĞER`. Genelde en değerli çıktıdır; savunma düzenleri bunu yakalamaz.
  2. **Defter ↔ kayıt:** `verified_not_in_registry` — kanıt defterinde doğrulanmış, kayıtta satırı yok → kayıt satırı öner.
  3. **Aşırı vaat adayları:** `on_site_not_approved` — koşullu/yasak satırın cümlesi vitrinde; koşul kapısı (prop/hook) var mı kontrol et.
  4. **Kayıtta olmayan vitrin cümleleri:** `claim_candidates` içinde kayıt kimliğiyle eşleşmeyenler.
  5. **Kaydın iç tutarlılığı:** kendi yasakladığını örnek veren, çelişen satırlar → `KAYNAK ÇELİŞKİSİ`.
  6. **Tazelik:** kayıt satırı ile daha yeni karar belgeleri arasında çelişki → `ESKİMİŞ`.
- **Tam mod** (kayıt yok): aşağıdaki A–E bütünüyle yapılır ve sonunda kayıt şablonu önerilir.

**İki yönlü denetim.** Yalnız "sitede yazan kodda var mı" değil, "kodda olan sitede var mı" da sorulur. Çoğu ekibin asıl kaybı ikincisidir: ürünü olduğundan **küçük** satmak.

## A. Vitrin → Kod (iddia doğrulama)

1. Vitrindeki her **somut** iddiayı çıkar (i18n marketing metinleri + sayfa bileşenleri). Somut = özellik, sayı, süre, fiyat, mutlak sıfat (sınırsız, anında, güvenli, KVKK/GDPR), rakip karşılaştırması.
2. Her iddia için kanıt ara: rota, servis, tablo, test adı, bayrak. Taramadaki `claim_candidates` başlangıçtır, tamamı değil.
3. Hüküm: `DOĞRU / ABARTI / YOK / KAPALI / KİTLE UYUMSUZ / KAYNAK ÇELİŞKİSİ / ESKİMİŞ / KANIT YOK` (sözleşme: `output-contract.md`).
4. Projede **iddia kaydı** varsa (`claim_registries`): her vitrin cümlesinin kayıttaki izinli cümleyle örtüşüp örtüşmediğini kontrol et. Kayıt yoksa: denetimin sonunda kayıt şablonu öner (kimlik · izinli cümle · kapsam sınırı · kanıt · durum).
5. **Bayrak kapılı** özelliklerde: iddia, bayrak kapalıyken görünüyor mu? Görünme koşulu kodda mı (prop/hook), elle mi yazılmış?

## B. Kod → Vitrin (gizli değer)

1. Müşteriye dönük yetenekleri listele: panel sayfaları, `/api` uçları, servis sınıfları, müşteri tabloları. Admin/operatör yüzeyini ayır.
2. Her yetenek için: canlıda açık mı (bayrak), vitrinde geçiyor mu (i18n + sayfa), hangi kitleye değer?
3. `GİZLİ DEĞER` listesi: canlıda açık + kanıtlı + vitrinde yok. Kitleye göre sırala. Bu liste genelde denetimin en değerli çıktısıdır.
4. Kapalı yetenekler ayrı tabloda (tarama `gates`: `literal-flag`, `status`, `evidence-list`, `stub-driver`): ne bekliyor (kabul, hukuk, ölçüm, sağlayıcı, **yalnız sahibin bayrak kararı**)? Kaç tanesi aynı engelde birikmiş? Kanıtı hazır olup yalnız bayrak kararı bekleyenler **en ucuz kazanımdır**; ayrı listele. (Darboğaz sinyali → Pusula'ya.)
5. **Kitle uyumu:** vitrinin çağırdığı her kitle (sayfa, rakip alternatifi, karşılaştırma) için en yaygın ihtiyacı kodda açık mı? Değilse `KİTLE UYUMSUZ` (`business-archetypes.md` → kitle ↔ yığın uyumu).

## C. Statik ↔ dinamik

Vitrinde elle yazılmış ama tek kaynağı veritabanı/config olması gereken değerler: fiyat, plan limiti, plan adı, müşteri/site sayısı, süre (geri alma günü vb.), durum (yakında/canlı). Her biri için: şu anki kaynak (dosya:satır), olması gereken kaynak, öneri. **Kullanıcı kararı mı yoksa olması gereken mi?** sorusunu açıkça yanıtla:
- Fiyat/limit/durum → **olması gereken: dinamik** (tek kaynak), kullanıcı kararı değil.
- Marka sloganı, hikâye → statik kalabilir.
- Sosyal kanıt sayıları → dinamik + eşik (ör. ancak N üstüyse göster); kullanıcı kararı.

## D. Fiyat katmanı ↔ limit kodu

Vitrindeki/fiyat sayfasındaki her plan özelliği için: limit kodda **zorlanıyor mu** (middleware, servis kontrolü, test)? Limite takılınca kullanıcı ne görüyor (yükseltme tetikleyicisi var mı)?

## E. Güven ve uyum

Kodda var ama vitrinde yok: 2FA, rol/izin, veri dışa aktarma, hesap silme, denetim kaydı, şifreleme, durum sayfası. Vitrinde var ama kodda kanıtı yok: KVKK/GDPR uyumu, SLA, sertifikalar. Hukuki iddiaları **sen onaylama**; "hukuk teyidi gerekir" diye işaretle.

## Çıktı biçimi

```
# 01 — Gerçeklik denetimi
## Yönetici özeti (5 satır)
## Mod: kayıt | tam
## A. İddia matrisi            (| kimlik | konu (dosya:anahtar) | hüküm | kanıt | ICE | öneri | karar |)
## A2. (kayıt modu) Ters kapsam · defter ↔ kayıt · aşırı vaat adayları · iç tutarlılık
## B. Gizli değer              (kitleye göre)
## B2. Kapalı yetenekler ve engelleri
## C. Statik → dinamik
## D. Limit zorlama
## E. Güven ve uyum
## Karar kapısı 2 — kullanıcıya sorulacaklar (en fazla 7, en önemlisi önce)
```

Kapı 2 soruları somut olmalı: *"X sitede yazıyor ama kodda yok (kanıt: ...). Siteden mi çıkaralım, backlog'a mı alalım, override mı?"*
