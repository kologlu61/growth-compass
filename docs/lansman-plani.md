# Lansman planı: sahibin yapacağı keşif adımları

Bu belge bir **kontrol listesidir**; ajanın değil proje sahibinin işidir. Hiçbir yerde yıldız, indirme ya da kullanıcı sayısı vaadi yoktur; amaç, projenin doğru yerlerde bulunabilir olmasıdır. Yöntemler zamanla değişir: her adımda o günkü resmi belgeyi aç ve doğrula. Bu listede komut ya da arayüz adımı uydurulmamıştır.

## 1. Skill dizinleri ve marketplace kaydı

- [ ] Hedeflenen ajan ortamlarının (Claude Code, Cursor, Codex ve `SKILL.md` okuyan diğerleri) **o günkü resmi belgesinde** skill/eklenti paylaşımının nasıl yapıldığını oku; kayıt yöntemini ve gerekli manifest alanlarını oradan al.
- [ ] Reponun mevcut eklenti/marketplace manifesti (`.claude-plugin/`) resmi şemayla hâlâ uyumlu mu? Doğrula; uyumsuzsa önce onu düzelt.
- [ ] Topluluk skill dizinlerini ve marketplace'leri tara; her birinin kabul şartlarını (lisans, açıklama biçimi, güvenlik beklentisi) kendi sayfasından oku. Şartı karşılamayan dizine başvurma.
- [ ] Her kayıtta aynı kısa açıklama kullanılsın: ne yapar, ne yapmaz ("pazarını bilmez, kodunu bilir"), sıfır bağımlılık, salt okunur.
- [ ] Kayıt sonrası: kurulum yolunu temiz bir ortamda baştan dene (`npx growth-compass scan`, `install-skills`).

## 2. Awesome listelere PR

- [ ] İlgili "awesome" listelerini bul (ajan skill'leri, Claude Code, MCP, SEO/büyüme araçları gibi); her birinin `CONTRIBUTING`/katkı kuralını oku.
- [ ] Liste biçimine tam uy: sıra (alfabetik mi, kategori mi), tek satır açıklama, bağlantı biçimi. Satır: ad + bir cümle + depo bağlantısı. Abartı ve rakam yok.
- [ ] Kural koyan listelere (ör. minimum yaş, belirli lisans) yalnız şartı karşılıyorsan PR aç; PR başına tek liste.
- [ ] Geri bildirimi (düzeltme isteği) kibarca ve çabuk işle; reddedilirse israr etme.

## 3. Duyuru metni taslak başlıkları (Show HN / Reddit / X)

Her platformun kendi kuralını (öz tanıtım, başlık biçimi, topluluk kuralları) o gün oku. Her metin sahibin kendi sesiyle yazılır; taslağa şu başlıklar girer:

**Show HN**
- Başlık: ne yaptığı, tek cümle, abartısız ("Show HN: <ad> ...").
- İlk yorum: neden yaptın, nasıl çalışır (tarayıcı + skill'ler), neyi **yapmaz** (pazar araştırması, kullanıcı görüşmesi yerine geçmez), nasıl denenir (tek komut), bilinen sınırlar (erken sürüm, saha deneyimi sınırlı), geri bildirim isteği.

**Reddit**
- Her topluluk için ayrı metin; kuralı öz tanıtıma izin vermiyorsa gönderme.
- Başlık: çözülen sorun ("vitrinim ile kodum aynı şeyi mi söylüyor?"). Gövde: bir örnek çıktı, tek komut, sınırlar.

**X (kısa dizi)**
- 1. gönderi: sorun cümlesi. 2: 60 sn demo videosu. 3: tek komutla deneme. 4: sınırlar ve geri bildirim çağrısı.

Genel: yalnız doğrulanmış şeyi yaz; "12 gerçek repoda denendi" gibi cümleler README'deki güncel haliyle birebir aynı olmalı; yıldız/indirme isteme.

## 4. 60 saniyelik demo videosu senaryosu

Kayıt için jenerik/izinli bir proje ya da `tests/fixtures/` altındaki bir örnek kullan; gerçek müşteri projesi ya da gizli kod ekranda olmasın.

1. (0-5 sn) Sorun cümlesi: "Sitem bir şey söylüyor, kodum başka bir şey yapıyor."
2. (5-15 sn) Terminalde `npx growth-compass scan`; konsoldaki "en önemli 3 sinyal" görünür.
3. (15-30 sn) Ajanda "bu projede growth-compass'ı çalıştır"; `strategy-map.md` Pusula tablosu ve en zayıf 3 halka.
4. (30-42 sn) Bir bulgunun `dosya:satır` kanıtına inilir.
5. (42-52 sn) Karar kapısı: ajan bir soruyu cevap bekleyerek durur (varsayım yok).
6. (52-60 sn) `growth-compass check` ile sürdürme; kapanış: depo bağlantısı, "salt okunur, sıfır bağımlılık".
- Ekran kaydında kişisel veri, e-posta, yerel kullanıcı yolu ya da gizli anahtar görünmediğini yayından önce kare kare kontrol et.

## 5. Açık kaynak bir repo üzerinde öncesi/sonrası vaka çalışması

- [ ] **İzin:** repo sahibinden yazılı (ör. issue ya da e-posta) izin al; lisansı vaka çalışmasına ve alıntıya izin veriyor mu kontrol et. Sahibi ulaşılamıyorsa o repoyu kullanma.
- [ ] **Anonim:** sahip adını ve repo adını ancak izinle yaz; yoksa jenerik tanım ("orta ölçekli açık kaynak bir SaaS şablonu"). Kişi adı, e-posta, yerel yol yok.
- [ ] **Öncesi:** repoyu **kopyası üzerinde** tara; tarama çıktısı ve tarih/commit karması kaydedilir. Hiçbir şey sahibin deposuna geri yazılmaz.
- [ ] **Bulgular:** yalnız kanıtı (`dosya:satır`) olan, sahibinin doğrulayabileceği bulgular. Aday adaydır: elediklerini de say.
- [ ] **Sonrası:** bulgular sahibince ya da onunla birlikte uygulandıysa aynı taramayı yeniden çalıştırıp farkı göster. Sonuç "gözlem" olarak yazılır; nedensellik iddiası ve uydurma yüzde yok.
- [ ] **Yayın öncesi:** sahibine taslağı göster, yanlış anlaşılan yeri düzelt, onayıyla yayınla.
