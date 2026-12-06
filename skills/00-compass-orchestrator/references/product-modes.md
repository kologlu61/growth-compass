# Ürün türleri: türe göre akış farkı

Tarama `workspace.product_modes` (`modes[]`: `mode`, `confidence`, `evidence[]`; `unchecked[]`) ve `workspace.mode_checks` (`{ <tür>: [{ check, status, evidence, reason? }] }`) üretir. Durum: `var | yok | kontrol edilmedi`. Başlık ↔ tarayıcı değeri: api = `api`, mobil = `mobile`, pazaryeri = `marketplace`, çok dilli = `i18n`. Türler birbirini dışlamaz (ör. API + i18n); her tür kendi satırını ekler. Özetteki `## Ürün türleri` bölümü aynı veridir.

**Genel kurallar**
- `kontrol edilmedi` "yok" değildir: doküman, mağaza bağlantısı, çatının ürettiği `hreflang` repo dışında yaşayabilir. Sahibine sor ya da `--url` ile canlıyı oku; varsayma.
- Güvene göre değişen yalnız api ve pazaryeri sinyalleridir: `yüksek` güvende önem 2, `orta` güvende önem 1 ve metin "doğrula" ile biter. `mobile-no-deep-link` ve `i18n-no-hreflang` sabit 1; `mobile-no-store-link` sabit 2 (mobil güveni hep `yüksek`).
- Bir kontrol `kontrol edilmedi` ise tür sorusu açılmaz: önce `--url` ile canlı vitrini oku, olmazsa sahibine sor.
- `product_modes.unchecked[]` doluysa (ör. şema okunamadı) tür tespiti kısmidir: ajan türü **sahibine sorar** (KAPI 1), kodu okuyup tahmin etmez.
- `modes[]` **boş** ve `unchecked[]` boşsa: tarayıcı hiçbir türün kanıtını bulmadı; bu "tür yok" demektir, "kontrol edilmedi" değil. Dosya ağacında bir türün açık kanıtı görürsen (ör. `app/docs/quickstart`, `/api/v1/` rotaları, `pubspec.yaml`) türü `override` ile yaz, kanıtı ekle ve sahibine teyit sorusu koy.
- Sonuç `state.json` → `business_model.product_modes` alanına yazılır.

## api

- **İlk değer:** ilk başarılı API çağrısı (anahtar → quickstart → çağrı → 200).
- **KAPI 1:** "Müşteri ilk çağrıyı kaç adımda yapıyor, anahtarı nereden alıyor?"
- **Kontroller / sinyaller:** `quickstart` → `api-no-quickstart`; `key_path` → `api-key-path-missing` (ikisi de devir: `cro`); `usage_metering` yalnız durum üretir (özette görünür, sinyal ve ölçüm olayı yok); ajan bağlam olarak okur.
- **02:** ilk 5 dakika = kayıt → anahtar → ilk çağrı; panel adımı yoksa yazılmaz.
- **06:** `api_key_created`, `first_api_call` (`first_value_reached`'in yerine geçer).
- **07:** panel yok (API-only) ise panel tablosu yerine **API ilk değer yolu** bölümü: anahtar → quickstart → ilk çağrı, her adım kanıtlı.
- **Doğrulama:** quickstart'taki örnek komutu test anahtarıyla kullanıcının adını verdiği ortamda çalıştır; canlı veriye dokunma.

## mobil

- **İlk değer:** indirme → ilk açılış → ilk değer anı.
- **KAPI 1:** "Ziyaretçi vitrinden uygulamaya nasıl geçiyor ve bu geçiş ölçülüyor mu?"
- **Kontroller / sinyaller:** `deep_links` → `mobile-no-deep-link`; `store_links` → `mobile-no-store-link` (vitrin varsa); ikisi devir: `aso`. `attribution` sinyal üretmez.
- **02:** ilk 5 dakika üç adımda yazılır: indirme (mağaza sayfası) → ilk açılış (izin istemleri, giriş) → ilk değer.
- **06:** `app_installed`, `deep_link_opened`.
- **07:** mobil ekranlar panel yüzeyine girer; mağaza bağlantısı `kontrol edilmedi` ise vitrin canlıda elle bakılır.
- **Doğrulama:** `store_links: kontrol edilmedi` → canlı vitrinde rozet/bağlantı; deep link için cihazda ya da `apple-app-site-association` / `assetlinks.json` yanıtı.

## pazaryeri

- **İlk değer:** **her taraf için ayrı**: alıcı ilk sonucu görür; satıcı ilk ilanı yayınlar.
- **KAPI 1:** "Hangi taraf önce gelmeli (tavuk-yumurta) ve ikinci tarafın başvuru yolu nerede?"
- **Kontroller / sinyaller:** `two_sided_onboarding` → `marketplace-one-sided-onboarding` (devir: `cro`); `first_listing` yalnız durum üretir (özette görünür, sinyal yok); `first_listing_created` olayı koddaki adlardan ayrıca aranır.
- **02:** rol matrisi taraf başına; ilk 5 dakika her taraf için ayrı yazılır.
- **06:** `seller_signed_up`, `first_listing_created` (`first_value_reached`'in yerine geçer), `first_transaction` (plan tablosu yoksa `subscription_started`'ın yerine).
- **07:** yüzey tablosu **taraf başına** ayrılır; bir tarafın boş durumu ötekinin bulgusu sayılmaz.
- **Doğrulama:** iki ayrı test hesabıyla (alıcı, satıcı) kayıt → ilk eylem; yalnız kullanıcının verdiği test ortamında.

## i18n

- **İlk değer:** ana dilden ayrı dildeki ziyaretçi aynı vaadi ve aynı kayıt yolunu görür.
- **KAPI 1:** "Hangi diller gerçekten desteklenen, hangileri yalnız çeviri iskeleti?"
- **Kontroller / sinyaller:** `hreflang` → `i18n-no-hreflang` (devir: `i18n`; çatı otomatik üretiyorsa `kontrol edilmedi`, canlıda doğrula); `storefront_parity` vitrin dil eşliğini verir.
- **02:** ilk 5 dakika her dil için aynı yoldan geçer; dile özel kopukluk bulgudur.
- **06:** tür olayı yok; `signed_up` özelliklerine dil kodu (kişisel veri değil) eklenir.
- **07:** panel metinlerinde dil eşliği; `terms` bulguları dil başına okunur.
- **Doğrulama:** canlıda `hreflang` ve dil değiştirici; okunamayan biçimde (`parity okunamadı`) dosyaları elle say.
