# v0.3.1 "Doğruluk" — kısa tasarım (onaylandı 2026-12-05)

**Niyet:** ikinci saha testi tarayıcının gürültülü olduğunu gösterdi: kapıların bekleme türü 38'in 21'inde doğru, aşırı vaat listesi 6/6 yanlış pozitif ve gerçek aşırı vaati kaçırıyor, asıl üretim bekçisi bulunmuyor, emek haritası plan belgelerini gelire sayıyor. Yeni özellikten önce var olanın doğru konuşması. Kullanıcı kararı: v0.3.1 önce, sonra v0.4 (panel).

**Hedefler (kanıt: ikinci koşu geri bildirimi §2 ve §5):**
1. Kapılar: adı `*LaunchGuard` olmayan üretim bekçileri; env-bool `*_enabled=false` ve yığın listeleri; varsayılanı açık `require_*` ve `live` durumları kapı değil; bekleme türü çoklu (`waits_for_all`) ve kanıtsızsa `belirsiz` (artık `sahip-kararı` varsayılanı yok; `sahip-kararı` yalnız açık yorum kanıtıyla).
2. Kayıt: cümlesiz yasak/koşullu satırlar anahtar ifadeyle ayrıştırılır; vitrin derlemi yardım/durum/SSS ad alanlarını içerir; vitrinde geçen koşullu/yasak cümle **kapılı mı** ayrılır (`on_site_gated`), önem yalnız kapısızlara; `approved_not_on_site` en iyi eşleşen yeri yazar.
3. Defter ↔ kayıt: Unicode kimlikler (ğ, ş…); geçersiz biçimli defter işareti (madde imli `- DOĞRULANDI:`) ayrı liste; kayıt satırı doğrulandı diyor ama defterde geçerli işaret yok → ters kontrol.
4. Emek: `plan(s)` yalnız `docs/` dışında gelir; eşleşmeyen `unknown`; ücretsiz/deneme/uyku yolları aktivasyon; `team|member` çekirdek değer.
5. Ölçümün üçüncü durumu: dönüşüm/atıf/ölçüm sınıfları toplu metrik sayılır, kaynak metrikleri (cpu/bellek) huniden çıkar; ölçümü kapatan bayrak bulunursa sinyal "toplu metrik kodda var, kapalı (bayrak)" der. Roller: durum/sunucu/alan enum'ları rol değil.
6. Skill metinleri: 01 kayıt modu kapsamı + `DOĞRU (kapılı)` + "koddaki yetenek, kayıtta satırı yok" adımı; 00'da olmayan `scripts/` yolu, "ilk üç bulgu" belirsizliği, `kim` sütunu, MCP config adlarının kullanımı; `belirsiz` bekleme türü.

**Hedef dışı:** yeni modül; panel (v0.4). **Anti-hedef:** düzeltirken mevcut doğru bulguları kaybetmek (ilk koşunun 7/8 doğru `approved_not_on_site` listesi korunur).

**Kısıtlar:** sıfır bağımlılık; her değişiklik genel/uydurma fixture ile testli; özel test projesinin hiçbir kimliği/cümlesi/yolu repoya girmez.

**Yaklaşım:** tek yol — mevcut modülleri yerinde düzelt (yeni mimari gerekmiyor). `waits_for` dizeye kalır (tüketiciler bozulmasın), çoklu tür yeni `waits_for_all` alanında.
