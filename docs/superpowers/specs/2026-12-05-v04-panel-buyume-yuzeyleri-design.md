# Panel büyüme yüzeyleri (`07-panel-growth-surfaces`) — tasarım

Durum: taslak, onay bekliyor. Sürüm hedefi: v0.4.0 (v0.3.1 tarayıcı düzeltmelerinden sonra ya da paralel).

## Niyet

Vitrin bir söz verir; kullanıcı panele girdiği anda o söz ya sürdürülür ya kopar. growth-compass bugün vitrini (01), kitleyi ve ilk 5 dakikayı **rota düzeyinde** (02-D), plan limitlerinin kodda geçip geçmediğini (01-D) görüyor; panel ekranlarının **içeriğini** görmüyor. İlk saha testinde en zayıf ikinci halka tam burada çıktı: "ödemeden ilk değere yol yok", "deneyin" çağrısı doğrudan satın almaya gidiyor.

Bu modül panelin büyüme yüzeylerini **koddan** denetler: kullanıcının ilk gördüğü boş ekran, limite takıldığı an, vitrinle aynı dili konuşup konuşmadığı, ilk 5 dakikada ne gördüğü, yardım/güven girişlerine ulaşıp ulaşamadığı.

**Kullanıcı kararları (2026-12-05):** önce yalnız kod; canlı gezinti sonraki adım. Panel modülü ölçüm dalgasından sonra gelir; görsel tasarım yapılmaz, kanıtlı brief'le uzman skill'e (`impeccable` / `frontend-design`) devredilir.

## Hedefler

1. **Boş durumlar:** veri listeleyen panel ekranlarında boş dal var mı, varsa bir sonraki adımı (eylem bağlantısı/düğmesi) gösteriyor mu.
2. **Limit ve yükseltme anları:** kodda limit/kota/plan kontrolünün reddettiği her yer için kullanıcı ne görüyor: sessiz hata, genel hata mesajı, yoksa yükseltme yolu (fiyat/abonelik rotası).
3. **Terim tutarlılığı:** vitrinin öne çıkardığı adlar (ör. "proje", "site", "kredi") panelde aynı adla geçiyor mu.
4. **İlk 5 dakika içeriği:** kayıttan sonra yönlendirilen ilk ekran ne gösteriyor; vitrin vaadine giden adım o ekranda var mı; ödemesiz ilk değer yolu var mı.
5. **Güven ve destek girişleri:** panel düzeninde/menüsünde yardım, destek, durum sayfası, 2FA/güvenlik girişleri var mı.

Her bulgu bir `tracking_plan` olayına bağlanır (ör. boş durum → `first_value_reached`, limit anı → `checkout_started`), böylece değişiklik `ledger` ile gözlenebilir.

## Hedef dışı

- Görsel tasarım, renk, tipografi, bileşen kalitesi (uzman skill'e brief).
- Çalışan uygulamayı açmak, giriş yapmak, ekran görüntüsü almak (canlı gezinti sonraki adım).
- Son kullanıcı metni yazmak (öneri cümlesi verilir; nihai metin `copywriting` devri).
- Genel UX kontrol listesi.

## Anti-hedefler (çalışsa bile başarısızlık)

- Dosya:satır kanıtı olmayan bulgu.
- 10'dan fazla bulgu: rapor en zayıf halkaya yakın en fazla 10 bulguyla sınırlı, kalanı sayı olarak.
- Her listeleme ekranına "boş durum yok" damgası: yalnız **kullanıcının kendi verisini** listeleyen ve yeni hesapta boş olacak ekranlar (ajan doğrular; tarayıcı aday verir).
- Vitrinde kapalı/kayıtta yasak bir yeteneği panelde "aç" diye önermek.

## Kısıtlar

Sıfır bağımlılık, Node ≥20, her tarayıcı özelliği fixture + test. Özel test projelerinden hiçbir kimlik/cümle/yol repoya girmez. Desteklenen ilk yığınlar: React/Inertia (tsx/jsx), Vue, Blade, Next.js `app/` — mevcut `detectSurfaces` sınıflamasının `panel` kovası esas alınır.

## Yaklaşımlar

| | Yaklaşım | Artısı | Eksisi |
|---|---|---|---|
| **A (seçildi)** | **Yalnız kod:** tarayıcı aday çıkarır (`panel_surfaces`), skill 07 doğrular ve hükmeder | Her projede, ajan olmadan da sinyal; test edilebilir; giriş bilgisi gerekmez | Gerçek görüntüyü görmez; koşullu render'ı yanlış okuyabilir |
| B | Kod + canlı gezinti | Gerçekte görüneni görür | Test ortamı ve test hesabı gerekir; kullanıcı sağlamalı → sonraki adım |
| C | Yalnız skill (tarayıcı desteği yok) | En hızlı | Deterministik kanıt yok, ajan maliyeti yüksek, tekrar edilemez |

## Tasarım

### 1. Tarayıcı: `workspace.panel_surfaces` (`scripts/lib/panel.mjs`)

Girdi: `surfaces.panel` sayfaları, bu sayfaların import ettiği **yerel** bileşenler (tek seviye), rotalar, i18n anahtarları, `marketing_copy`, `pricing.limit_enforcement`, `tracking_plan`.

- **`empty_states[]`** `{ page, lists: bool, empty_branch: 'yok'|'var'|'var+eylem', evidence }`
  - `lists`: sayfada koleksiyon render'ı (`.map(`, `v-for`, `@foreach`, `@forelse`, `<Table`/`DataTable`).
  - boş dal: `.length === 0`, `!x.length`, `isEmpty`, `@empty`, `@forelse…@empty`, `v-if="!…length"`, `EmptyState`/`Empty` bileşeni, i18n anahtarında `empty|no_|none|henüz|yok`.
  - eylem: boş dalın ±15 satırında `<Link`/`href`/`route(`/`<Button`/`router.visit`.
- **`limit_moments[]`** `{ check, kind: 'exception'|'abort'|'validation'|'return', ui: 'yükseltme'|'genel-hata'|'bulunamadı', upgrade_route?, evidence }`
  - kontrol: limit adlı sütunun ya da `limit|quota|max_|exceeded|over_limit|PlanLimit` sembolünün geçtiği `throw`, `abort(402|403`, `ValidationException`, `return … error`.
  - UI: istisna sınıf adı / hata anahtarı / mesaj anahtarı frontend'de aranır; yakınında fiyat/abonelik/yükseltme rotası (`pricing|billing|upgrade|plans|abonelik|yukselt`) varsa `yükseltme`.
- **`terms`** `{ storefront_top: [{term, count}], missing_in_panel: [term], panel_only: [term] }`
  - vitrin metinlerinden (i18n vitrin ad alanları + gömülü vitrin metni) en sık 30 isim adayı (4+ harf, durak sözcük listesi TR/EN); panel ad alanlarında sayım. Eşanlam çiftleri isteğe bağlı `.growth-context/glossary.yaml` (`- storefront: proje / panel: site`). Hüküm ajanda.
- **`first_screen`** `{ after_signup: route|null, file, shows: { onboarding: bool, primary_action: bool, paywall: bool }, free_path: bool }`
  - kayıt işleyicisinin yönlendirdiği rota (`redirect(`, `to_route(`, `->intended(`, `router.push`) → sayfa dosyası; `paywall`: ilk ekran ya da ilk eylemin hedefi checkout/billing rotası; `free_path`: plan tablosunda/konfigde `free|trial|deneme|ücretsiz` ve açık bayrak.
- **`trust_entries`** `{ help, support, status, security_2fa: bool, evidence }` — panel düzeni/menü dosyalarında rota ya da i18n anahtarı.

Hızlı sinyaller (önem): `panel-empty-no-action` (2), `limit-no-upgrade-path` (3), `paywall-before-value` (3), `term-drift` (1), `panel-no-help` (1). Özet bölümü: "Panel yüzeyleri".

### 2. Skill: `skills/07-panel-growth-surfaces/SKILL.md`

- Girdi: `panel_surfaces`, `tracking_plan`, `02-audience-pains.md` (ilk 5 dakika), `01` kayıt hükümleri, `strategy-map.md`.
- Adımlar: adayları oku ve doğrula (koşullu render, yeni hesapta gerçekten boş mu) → hüküm → öneri → ölçüm bağı → devir.
- Hüküm sözlüğü: `SÜRDÜRÜYOR` (vitrin vaadi panelde devam ediyor) · `ZAYIF` (var ama sonraki adım belirsiz) · `KOPUK` (boş/hata/ödeme duvarı, sonraki adım yok) · `KAPILI` (yetenek bayrak/hukukla kapalı; öneri kapının sahibine).
- Çıktı: `.growth-context/07-panel-surfaces.md` — Yönetici özeti · Yüzey tablosu (`| yüzey | ekran (dosya:satır) | hüküm | kanıt | ölçüm olayı | ICE | öneri |`) · İlk ekran yolu (kayıt → ilk ekran → ilk değer, ödemesiz yol) · Terim sözlüğü önerisi · Tasarım devri.
- Tasarım devri: `templates/team/design-brief.md` (yeni) — ekran, kullanıcının o andaki durumu, vitrin vaadi (kayıt satırı), mevcut davranış (kanıt), istenen sonraki adım, ölçüm olayı, kısıtlar (kapalı yetenek önerilmez). `connectors/trusted-skills.json`: `panel-ux` ihtiyacı → `impeccable`, `onboarding` → `marketing-skills:onboarding`, `paywalls`.
- Görevler `TASKS.md`'ye; her görev bir `ledger add` önerisi taşır (metrik = bağlı olay).

### 3. Akış

Orkestratör: Adım 4c `07-panel-growth-surfaces` — Pusula'da Aktivasyon ya da Gelir hücresi en zayıf 3 halkadaysa quick modda da çalışır; aksi halde full modda.

### 4. Canlı gezinti (sonraki adım; bu sürümde yalnız arayüz)

`07-panel-surfaces.md` her yüzey için "canlıda doğrula" adımını (rota + beklenen durum) listeler. Gezinti yalnız kullanıcının sohbette adını verdiği test ortamında, test hesabıyla yapılır; bu sürüm tarayıcı otomasyonu içermez.

## Okuyucu kontrolünden sonra verilen kararlar (tasarımcının kararı; kullanıcı itiraz edebilir)

1. **Panel kümesi genişler, ama yalnız bu modülde.** `detectSurfaces` çıktısı değişmez (01/02-D testleri korunur). `panel.mjs` kendi kümesini kurar: `surfaces.panel` + `other` içinde (a) kimlik doğrulamalı rota grubunun (`auth`, `verified`, `middleware('auth')`, Next `(app)`/`(dashboard)`) render ettiği sayfalar, (b) `AppLayout`/`AuthenticatedLayout`/`DashboardLayout` kullanan sayfalar. Kümeye giriş nedeni her sayfada yazılır.
2. **`free_path` üç değerli:** `evet | hayır | bilinmiyor`. Plan verisi repoda yoksa (seeder/DB/ödeme sağlayıcı) `bilinmiyor`; bu durumda `paywall-before-value` sinyali önem 3 değil, önem 1 "doğrula" notudur. "Açık" = plan satırında `is_active/active/enabled` doğru ya da plan adını koşullayan bayrağın varsayılanı açık.
3. **Vitrin metni kaynağı:** `--landing` verildiyse terimler landing taramasının metinlerinden, `--url` verildiyse canlı sayfa metninden; ikisi de yoksa ve repoda vitrin yoksa terim denetimi atlanır (`terms.skipped: 'vitrin metni yok'`). `panel_surfaces` bu yüzden iki tarama bittikten sonra hesaplanır.
4. **Panel metni kaynağı:** JSON i18n + Laravel `lang/<dil>/*.php` dizileri (bağımlılıksız basit dizi ayrıştırıcı; `'anahtar' => 'metin'` satırları) + panel sayfalarına gömülü metin. Tek ad alanında anahtarlar **kullanıma göre** ayrılır: anahtar panel dosyalarında kullanılıyorsa panel, vitrin dosyalarında kullanılıyorsa vitrin.
5. **İlk ekran çözümü hafif:** tarayıcı yalnız doğrudan izleri izler (`redirect(…'/yol')`, `route('ad')` → rota tablosunda aynı ad, `RouteServiceProvider::HOME`, `config/fortify.php` `home`, `Inertia::render('Sayfa')` → `pages/Sayfa.*`). Çözemezse `after_signup: null` ve aday dosyalar; ajan tamamlar. Rota adı kaydı `detectRoutes`'a küçük bir alan (`name`) olarak eklenir.
6. **Yol haritası:** 07, v0.4'teki "Ekosistem" maddesine **eklenir** (onu değiştirmez); kapsam matrisine yeni madde olarak girer. Sıra: v0.3.1 doğruluk düzeltmeleri → v0.4 (07 ilk).

## Kurucuya bırakılanlar

İsim adayı çıkarma sezgisi ve durak sözcük listesi; boş dal/eylem penceresi (±15 satır başlangıç); fixture içerikleri (genel, uydurma); özet bölümünün biçimi; sinyal metinleri.

## Ekosistem kapsamı (kullanıcı kararı 2026-12-05)

Araç genel bir repo; panel modülü tek bir framework'e göre yazılmaz. "Desteklenen ilk yığınlar" kısıtı şu kuralla genişler:

- **Genel çekirdek + adaptörler.** Şablon dili adaptörleri: JSX (React, Inertia, Next, React Native/Expo), Vue/Nuxt, Svelte/SvelteKit, Blade, Django/Jinja, Rails ERB, Flutter. Rota/yönlendirme adaptörleri: Laravel, Next.js, Express, Django, Rails, SvelteKit, Nuxt.
- **Sessiz sıfır yasak.** Tarayıcının bakamadığı her bölüm `panel_surfaces.coverage.skipped[]`'e nedeniyle yazılır (desteklenmeyen şablon dili, izlenemeyen kayıt yönlendirmesi, okunmayan i18n biçimi, API-only'de panel yok). Sinyal `panel-coverage-gap` (1). Skill 07 atlanan bölümleri elle tamamlar ve raporda işaretler.
- **Fixture'lar:** Laravel (`panel-mini`), Django (`django-mini`), SvelteKit (`sveltekit-mini`), desteklenmeyen dil örneği (`panel-mini-twig`); var olan `nextjs-saas`, `mobile-expo`, `api-only`. Rails, Nuxt, Go ve Flutter desenleri birim testli.
- Bu, kapsam matrisinin 39. maddesinin (mod başına akış farkı) panel kısmını kapatır.
