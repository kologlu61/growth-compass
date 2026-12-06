# Destek aracı (Intercom · Crisp · Zendesk · Chatwoot ve benzerleri)

Pusula: **Aktivasyon · Elde tutma × Panel**. Soru: kullanıcılar en çok hangi konuda takılıp yardım istiyor ve bu, vitrinin vaadiyle ya da panelin boş/yardımsız ekranlarıyla örtüşüyor mu?

## Tanıma (MCP araç adı desenleri)
Adında `intercom`, `crisp`, `zendesk`, `chatwoot`, `helpscout`, `freshdesk` geçen ve `report|stats|count|tags|topics|list|get` içeren araçlar. Yoksa ⚪.

## Canlılık sorgusu (en ucuz, tek deneme, ≈30 sn)
Çalışma alanı/hesap bilgisi ya da etiket (tag) listesi. Yanıt yoksa kaynak bu koşuda bırakılır.

## Salt okunur sorgular
Yalnız **toplu konu sayımı**:
- Son 30 gün için en sık talep konuları: etiket/kategori başına konuşma sayısı (en çok 15 konu).
- Önceki 30 günle konu başına sayı karşılaştırması (isteğe bağlı).
- Konu başına ilk yanıt süresi medyanı (servis veriyorsa; toplu).

Çekilmez: konuşma metni, mesaj içeriği, müşteri adı, e-posta, telefon, IP ya da konuşma kimliği. Konu etiketi yoksa konuşmalar tek tek okunarak etiketlenmez; "etiket yok" bulgusu yazılır.

## Çıktının gittiği yer
- **SSS önerisi:** en sık konular → vitrin SSS bölümü ve yardım merkezi için soru başlıkları (`skills/03` itirazlar/SSS).
- **Panel boş durum ve yardım açıkları:** konu bir panel ekranına denk geliyorsa (ör. "ilk projeyi nasıl oluştururum") `skills/07-panel-growth-surfaces` o ekranın boş durumunu/yardım girişini adaylaştırır.
- **İddia ile şikâyet çelişkisi:** vitrinde vaat edilen bir yetenek sık şikâyet konusuysa `skills/01-truth-and-limit-audit` o iddiayı "çelişki" olarak işaretler; hüküm kanıt (sayım + kod) ile verilir, tek başına şikâyet sayısı hüküm değildir.

## Pusula hücresi ↔ metrik
`retention × panel` ya da `activation × panel`: metrik adı `support_topic_<slug>` (birim `konuşma`, pencere 30 gün). Her sayı `window` ve kaynak adıyla yazılır; konuşma sayısı küçükse (ör. <10) "veri yetersiz" notu eklenir.

## Yazılan alanlar
`sources[] = {name:"support", tool, ok}`; yalnız konu başına toplu sayılar. Uydurma rakam yok: sayılamayan konu `[HİPOTEZ]` kalır.

## Yasak
Kişisel veri ve mesaj içeriği (`kişisel` alanların hiçbiri dosyaya ya da rapora girmez); konuşmaya yanıt yazma, etiketleme, kapatma, atama; müşteri/kişi kaydı oluşturma ya da değiştirme; otomasyon/bot kuralı değiştirme. Öneri yalnız rapora yazılır.
