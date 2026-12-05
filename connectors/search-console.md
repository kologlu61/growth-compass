# Search Console (organik edinme)

Pusula: **Edinme × Vitrin**. Soru: vitrine hangi sorgularla geliniyor ve o sayfa sorgunun vaadini karşılıyor mu (05-C mesaj eşleşmesi)?

## Tanıma (MCP araç adı desenleri)
Araç listesinde `gsc` / `search_console` / `searchconsole` geçen araçlar; ör. `mcp__gsc__list_properties`, `mcp__gsc__get_search_analytics`, `mcp__gsc__get_search_by_page_query`, `mcp__gsc__get_performance_overview`. Yoksa hücre ⚪.

## Canlılık sorgusu (en ucuz, tek deneme, ≈30 sn)
Mülk listesi (`list_properties`). Vitrin alan adı listede yoksa kaynak `ok:false, error:"mülk yok"`; sorgu yapma.

## Salt okunur sorgular
- Son 28 gün sayfa bazında tıklama/gösterim/sıra (en çok 25 sayfa).
- İlk 10 iniş sayfası için sayfa × sorgu (sayfa başına en çok 10 sorgu).
- İsteğe bağlı: önceki 28 günle karşılaştırma.

## Pusula hücresi ↔ metrik
`acquisition × storefront`: `organic_clicks`, `organic_impressions`, `avg_position`. Sorgu ↔ sayfa eşleri metrik değildir; 05-C tablosuna gider (dosyaya değil, rapora).

## Yazılan alanlar
`sources[] = {name:"search-console", tool, ok}`; `cells["acquisition × storefront"]` satırları, her biri `window` ile.

## Yasak
Site ekleme/silme, site haritası gönderme/silme, URL denetimi toplu çalıştırma (kota). Sorgu metinleri kişisel veri içerebilir: dosyaya yazma, raporda yalnız özetle.
