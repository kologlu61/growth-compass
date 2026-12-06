---
name: growth-compass-panel-surfaces
description: Use when you need to check whether the product's signed-in panel keeps the storefront's promise: empty screens with no next step, plan limits that reject without an upgrade path, a paywall before first value, storefront terms the panel never uses, and missing help/support entries. Works across stacks (React/Inertia, Next, Vue/Nuxt, Svelte/SvelteKit, Blade, Django, Rails, Flutter, React Native) and says explicitly what it could not check. Part of growth-compass; reads panel_surfaces from code-map.json.
---

# 07 — Panel büyüme yüzeyleri

Girdi: `code-map.summary.md` → "Panel yüzeyleri", hedefli `code-map.json` → `workspace.panel_surfaces`, `tracking_plan`; `02-audience-pains.md` (ilk 5 dakika), `01-truth-audit.md` hükümleri, `strategy-map.md`.
Çıktı: `.growth-context/07-panel-surfaces.md` + görevler `TASKS.md`'ye; görsel iş için `templates/team/design-brief.md`.

**Ne zaman:** Pusula'da Aktivasyon ya da Gelir hücresi en zayıf 3 halkadaysa `quick` modda da (Adım 4c); aksi halde `--deep`.

Vitrin bir söz verir; kullanıcı panele girdiği anda söz ya sürer ya kopar. Bu skill panelin **içeriğini** koddan denetler; görsel tasarım yapmaz, son kullanıcı metni yazmaz.

## Adım 0 — Önce kapsam (`panel_surfaces.coverage`)

Tarayıcı bakamadığı her bölümü `coverage.skipped[]`'e yazar (desteklenmeyen şablon dili, rota adaptörü olmayan framework, izlenemeyen kayıt yönlendirmesi, okunmayan i18n biçimi, düzen dosyası yok). **Bu bölümler "0 sorun" değildir, kontrol edilmemiştir.**

- `part: 'all'` (`panel yok (API-only)`): panel bölümü yazılmaz; raporda tek satır "panel yok" ve API'nin ilk değer anına (ilk başarılı çağrı) ölçüm önerisi.
- **API ilk değer yolu:** `product_modes`'ta `api` varsa ve panel yoksa, panel yerine bu bölümü yaz: anahtar → quickstart → ilk çağrı; her adım için kanıt (`mode_checks.api`: `key_path`, `quickstart`) ya da `kontrol edilmedi`. Ayrıntı: `../00-compass-orchestrator/references/product-modes.md`.
- **Pazaryeri:** yüzey tablosu taraf başına (alıcı / satıcı) ayrılır; mobilde mobil ekranlar tabloya girer.
- **Ürün ailesi:** `family[]` doluysa raporda **duvar hangi üründe** tablosu yazılır (`../00-compass-orchestrator/references/product-family.md`): `| ödeme/limit kodu | ana üründe nerede | ilişkili üründe ele alınıyor mu | kanıt |` (`paywall_path`: `detail.handled` / `detail.unhandled`) ve `panel_hops` hedefleri (ilişkili üründen panele düşülen yollar; her hedef için sonraki adım açık mı). `kontrol edilmedi` satırı "sorun yok" değildir; sahibine sor.
- Diğer her atlanan bölüm için dosyaları **kendin oku** ve raporda "tarayıcı kapsamı dışı, elle doğrulandı" diye işaretle. Okuyamadıysan "doğrulanmadı" yaz; tahmin etme.

## Adım 1 — Adayları doğrula

Tarayıcı aday verir; hüküm senindir.

- **Boş durumlar (`empty_states`):** yalnız **kullanıcının kendi verisini** listeleyen ve yeni hesapta gerçekten boş olacak ekranlar bulgudur (projeler, faturalar, ekip). Sabit listeler, ayar sekmeleri, sistem kataloğu bulgu değildir. Koşullu render'ı oku: boş dal bir üst bileşende ya da sunucu yönlendirmesinde olabilir.
- **Limit anları (`limit_moments`):** `confidence: 'düşük'` ve `ui: 'bulunamadı'` olanları elle doğrula (istisna ön yüzde global bir hata işleyicisinde yakalanıyor olabilir). Plan limiti olmayan sayfalama/hız sınırı bulgu değildir.
- **İlk ekran (`first_screen`):** kayıt → ilk ekran → ilk değer yolunu baştan sona izle. `free_path: 'bilinmiyor'` ise plan verisi repoda değildir (veritabanı, ödeme sağlayıcı): **sahibine sor**, varsayma.
- **Terimler (`terms`):** `missing_in_panel` eşanlamla karşılanıyor olabilir; gerçekten aynı kavramsa `glossary.yaml` satırı öner.
- **Güven girişleri (`trust_entries`):** yardım/destek/durum/2FA girişi bir kullanıcı menüsünde ya da alt bilgide olabilir; bak.

## Adım 2 — Hüküm

| Hüküm | Anlam |
|---|---|
| `SÜRDÜRÜYOR` | Vitrin vaadi panelde devam ediyor; sonraki adım açık |
| `ZAYIF` | Yüzey var ama sonraki adım belirsiz (boş ekran var, eylem yok; genel hata mesajı) |
| `KOPUK` | Boş/hata/ödeme duvarı ve sonraki adım yok; kullanıcı burada düşer |
| `KAPILI` | Yetenek bayrak/hukuk/sağlayıcı kapısıyla kapalı; öneri **kapının sahibine** (`gates[].waits_for`), panele değil |

Vitrinde kapalı ya da iddia kaydında yasak bir yeteneği panelde "aç" diye **önerme**; o bir `KAPILI` satırıdır.

## Adım 3 — Öneri ve ölçüm bağı

- **En fazla 10 bulgu**, en zayıf halkaya (Pusula) en yakın olanlar önce; kalanı yalnız sayı olarak ("+7 benzer ekran").
- Her bulgu bir ölçüm olayına bağlanır (`tracking_plan` adları: boş durum ve ilk ekran → `first_value_reached`, limit anı → `checkout_started`, güven → `subscription_canceled`); her görev `growth-compass ledger add --task T-… --metric <olay>` önerisi taşır.
- ICE: etki × güven × kolaylık; kanıtsız satır yazılmaz (her satır `dosya:satır`).

## Çıktı: `07-panel-surfaces.md`

1. **Yönetici özeti** (5 satır).
2. **Kapsam:** tarayıcının kontrol ettikleri (`coverage.adapters`) + elle doğruladıkların + doğrulanamayanlar.
3. **Yüzey tablosu:** `| yüzey | ekran (dosya:satır) | hüküm | kanıt | ölçüm olayı | ICE | öneri |`
4. **İlk ekran yolu:** kayıt → ilk ekran → ilk değer; ödemesiz yol (`evet / hayır / bilinmiyor` + kanıt).
5. **Terim sözlüğü önerisi:** `glossary.yaml` satırları (`- storefront: X / panel: Y`) ya da metin düzeltmesi önerisi (nihai metin `copywriting` devrinde).
6. **Canlıda doğrula:** her `KOPUK`/`ZAYIF` satır için rota + beklenen durum (ör. "yeni hesapla `/app/projects` → boş ekranda 'Yeni proje' düğmesi"). Canlı gezinti **yalnız kullanıcının sohbette adını verdiği test ortamında, test hesabıyla** yapılır; gerçek hesap ya da üretim verisi kullanılmaz.
7. **Tasarım devri:** görsel/etkileşim işi olan her satır için `templates/team/design-brief.md` doldurulur ve `trusted-skills.json` → `visual-design` (`impeccable`, `frontend-design`), `cro` (`onboarding`), `pricing` (`paywalls`) devrine bağlanır. Görsel kararlar o skill'lerindir.

## Yapma

- Kanıtsız bulgu; 10'dan fazla bulgu; her liste ekranına "boş durum yok" damgası.
- Kapsam dışı bölümü "sorun yok" diye raporlamak.
- Panel için görsel tasarım, renk, tipografi kararı vermek.
