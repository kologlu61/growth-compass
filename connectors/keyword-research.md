# Anahtar kelime servisi (DataForSEO · Ahrefs · Semrush · GSC sorgu verisi)

Pusula: **Edinme × Vitrin**. Soru: kitlenin acısını anlatan aramalar gerçekten var mı, ne kadar sık aranıyor, kimler üst sırada ve arayan ne yapmak istiyor (niyet)?

## Tanıma (MCP araç adı desenleri)
Adında `dataforseo`, `ahrefs`, `semrush` geçen ve `keyword|serp|volume|difficulty|overview|list|get` içeren araçlar. Search Console'un sorgu verisi (`mcp__gsc__get_search_analytics` vb.) bu tarifin ücretsiz kaynağıdır; ayrıntısı [search-console.md](search-console.md)'de. Hiçbiri yoksa hücre ⚪ ve niyet `[HİPOTEZ]` kalır.

## Canlılık sorgusu (en ucuz, tek deneme, ≈30 sn)
Hesap/kota ya da hesap bilgisi çağrısı (kredi bakiyesi dahil). Yanıt yoksa ya da kota bitmişse kaynak `ok:false` ile bırakılır; anahtar kelime sorgusu yapılmaz. Ücretli kredi harcayan sorgu sayısı sınırlıdır: koşu başına en çok 30 anahtar kelime.

## Salt okunur sorgular
- **Arama hacmi:** `02-audience-pains.md` acılarından ve `05 B` pSEO adaylarından türeyen en çok 30 sorgu için aylık hacim (ülke/dil belirtilerek).
- **Zorluk:** aynı sorgular için servisin zorluk puanı (servis adı puanın yanında yazılır; servisler arası karşılaştırılmaz).
- **Niyet:** servis niyet etiketi veriyorsa (bilgi / ticari / işlem / gezinme) olduğu gibi; vermiyorsa SERP başlıklarından çıkan niyet `[HİPOTEZ]` olur.
- **Rakip sıralaması:** ilk 10 sonuçtaki alan adları (yalnız alan adı ve sıra; rakip sayfa metni kopyalanmaz).

## Çıktının gittiği yer
- `skills/05-acquisition-and-drift` **B (SEO)**: pSEO adayının "arama niyeti hipotezi" satırı gerçek veriyle güncellenir ya da `[HİPOTEZ]` kalır.
- Orkestratör **Adım 4d "arama niyeti" merceği**: sorgunun niyeti ile sayfanın türü uyuşuyor mu?

## Pusula hücresi ↔ metrik
`acquisition × storefront`: `search_volume` (birim `arama/ay`), sorgu başına; her sayı kaynak servis ve tarihle.

## Yazılan alanlar
`sources[] = {name:"keyword-research", tool, ok}`; her sayı `window` (ya da veri tarihi) ve kaynak servis adıyla birlikte. **Rakam yalnız kaynak + tarihle yazılır**; kaynağı olmayan hacim/zorluk rakamı yazılmaz, o hücre `[HİPOTEZ]` olarak kalır. Servis rakamları tahmindir; rapora "tahmini hacim (servis, tarih)" diye geçer.

## Yasak
Servis hesabında proje/izleme listesi oluşturma, silme ya da değiştirme; toplu SERP taraması (kota); rakip sayfalarını kopyalamak; sorgu metinlerini dosyaya yazmak (kişisel veri içerebilir, özellikle GSC sorguları: raporda yalnız özetle). Her şey **salt okunur**; öneri yalnız rapora yazılır.
