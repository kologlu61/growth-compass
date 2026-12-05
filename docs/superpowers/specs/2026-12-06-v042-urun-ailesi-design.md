# v0.4.2 "Ürün ailesi" — tasarım (taslak 2026-12-06)

Kapsam matrisi madde 44. Sıra: v0.4.x'ten sonra, v0.5'ten önce (kullanıcı kararı, 2026-12-06).

## Niyet

Birçok ürün tek repo değildir. Bir içerik üretici aracı kullanıcıyı yayın platformuna taşır; bir mobil uygulama web panelinin eşidir; bir iç yönetim paneli müşteri ürününü besler; bir SDK ya da CLI platforma çağrı yapar. Büyüme bu repolar **arasındaki** geçişte kopar: köprü var ama ölçülmez, kullanıcı ikinci kez kayıt olur, ödeme duvarına yanlış ürünün içinde çarpar, iki ürün aynı şeye farklı ad verir, bir adımı kimse sahiplenmez.

Tarayıcı bugün ikinci repoyu yalnız `--landing` (vitrin) olarak okur. Bu dalga ikinci bir ürün reposunu **rolüyle** okur ve iki repo arasındaki boşlukları koddan, kanıtıyla çıkarır. Örnek tek bir ürün çifti değildir: kurallar her ilişkili ürün çifti için geneldir.

## Hedefler

- `--related <dir>[:rol]` (tekrar edilebilir, en çok 3). Rol: `feeder` (besleyici), `companion` (eşlikçi), `admin` (yönetim), `sdk` (SDK/CLI). Rol verilmezse kanıttan **tahmin** edilir ve `role_source: 'tahmin'` yazılır.
- Her ilişkili repo tam taranır (kendi `workspace` çıktısıyla); ana repo ile arasında `family` analizi yapılır.
- Yedi aile kontrolü: `bridge`, `contract`, `identity`, `handoff_tracking`, `paywall_path`, `terminology`, `panel_hops`. Sonuç `var | yok | kontrol edilmedi`.
- Beş yeni sinyal, mevcut devirlere bağlı (yeni devir yok).
- Orkestratör ve skill akışında "ürün ailesi" adımı; kod okunamayanı kurucuya soru olarak çıkarır.

## Hedef dışı

- Canlı çağrı denemesi, yayın akışının çalışıp çalışmadığının doğrulanması (statik tarama; bunlar kurucuya sorulur).
- Gerçek huni sayıları, veritabanı okuma.
- İkiden fazla repo arasında çapraz analiz (her ilişkili repo yalnız ana repoyla karşılaştırılır).
- Vaat ile yetenek arasındaki anlamsal karşılaştırma (tarayıcı kanıt işaretçisi verir; yargı ajanındır).

## Anti-hedefler

- Belirli bir ürün çiftine özel kural (ad, host, yol). Tüm desenler genel.
- Köprü bulunamayınca "köprü yok" demek: bağlantı çalışma zamanında, başka bir depoda ya da yapılandırmada olabilir → `kontrol edilmedi`.
- İlişkili reponun kendi sinyallerini ana sinyallere karıştırmak (her repo kendi sinyalini kendi bölümünde taşır).
- Özel repoların adını, yolunu, metnini public repoya (fixture, test, belge) koymak.

## Yaklaşımlar

1. **`--landing`'i genişletmek:** ikinci repoya bir rol alanı eklemek. Reddedildi: landing yalnız vitrin metnini okur; ilişkili ürünün paneli, rotaları, ölçümü ve şeması gerekir.
2. **Tam tarama + ayrı `family` modülü (seçilen):** her ilişkili repo `scan(dir, 'related')` ile tam taranır, sonra `scripts/lib/family.mjs` iki taramanın çıktısını ve dosyalarını karşılaştırır. Mevcut tarayıcı yeniden kullanılır; aile mantığı tek modülde, ayrı test edilir.
3. **Monorepo gibi birleştirmek:** iki repoyu tek dosya ağacı gibi taramak. Reddedildi: rotalar, terimler ve sinyaller karışır; "hangi ürün" sorusu kaybolur.

## Tasarım

### 0. Ortak kurallar

- Kanıt dışı klasörler v0.4.1 ile aynıdır (`isEvidencePath`): test, fixture, örnek, vendor, build çıktısı kanıt değildir.
- Ana repo = `--root`. İlişkili repo kendi kökünden okunur; yol kanıtları `<rol>:<göreli yol>` biçiminde yazılır.
- Kontrol edilemeyen her şey `family.coverage.skipped`'e `{ part: 'family:<kontrol>', reason }` olarak yazılır (sessiz sıfır yok).
- `yok` yalnız iki reponun **ikisinde de** kanıtın bulunacağı yer okunduysa verilir.

### 1. CLI ve tarama sırası

- `--related ../x:feeder --related ../y` (rol isteğe bağlı). Geçersiz rol → hata mesajı, tarama durmaz; rol tahmine düşer.
- Sıra: ana tarama → her ilişkili repo için `scan(dir, 'related')` → `analyzeFamily(primary, related)` → sinyaller.
- `role === 'related'` taraması tam taramadır; kendi `quick_signals`'ı hesaplanır ama ana `quick_signals`'a karışmaz (`code-map.json` → `related[]`).
- Özet: `## Ürün ailesi` bölümü (rol, rol kaynağı, her kontrolün durumu, `kontrol edilmedi` gerekçeleri, sinyaller).

### 2. Rol tahmini (`suggestRole`)

Rol verilmediyse ilk eşleşen:
- `sdk`: ilişkili repoda v0.4.1 `sdk` kanıtı ya da yayımlanabilir paket manifesti (`package.json` `bin`/`main` + panel yok), VE ana repoya köprü.
- `companion`: ilişkili repoda `mobile` türü.
- `admin`: ilişkili repo rotalarının çoğu `admin|internal|backoffice|staff` altında ya da rol değerlerinde yalnız iç roller.
- `feeder`: ilişkili repoda kendi kullanıcı arayüzü (panel sayfaları ya da masaüstü kabuğu: Electron/Tauri) VE ana repoya yazma çağrısı (POST/PUT) köprüsü.
- Hiçbiri → `role: null`, `role_source: 'bilinmiyor'`, kurucuya sorulur.

### 3. Aile kontrolleri (`scripts/lib/family.mjs`)

Her kontrol `{ check, status, evidence: string[], reason? , detail? }`.

**`bridge` — köprü**
- İlişkili repodaki dışa çağrılar: istemci kodunda yol literalleri (`fetch(`, `axios.(get|post|put|patch|delete)(`, `.request(`, `http.(get|post)(`, şablon `` `${base}/…` ``, `'/api/…'` dizgileri) ve kök/host sabitleri (`*_ORIGIN`, `*_BASE_URL`, `*_API_URL`, `*_HOST` adlı değişken ya da env adı).
- Ana repo rotalarıyla eşleme: yol parametreleri normalize edilir (`{id}`, `:id`, `[id]`, `${x}` → `:p`), sürüm öneki korunur. Eşleşen yollar `detail.matched`, ana repoda karşılığı olmayan istemci yolları `detail.unmatched`.
- Ters yön de aynı kuralla (ana repo → ilişkili repo) okunur; `detail.direction: 'related→primary' | 'primary→related' | 'iki yönlü'`.
- `var`: en az bir eşleşen yol. `kontrol edilmedi`: eşleşme yok (bağlantı yapılandırmada/çalışma zamanında olabilir) ya da ana repo rota adaptörü yok.
- `yok` verilmez.

**`contract` — sözleşme**
- İki repoda aynı adlı sözleşme dosyası: `openapi*.{json,ya?ml}`, `*contract*.json`, `*.schema.json` (kanıt yolu kuralı uygulanmaz: sözleşme fixture'ı çoğu zaman `tests/` altındadır — bu tek istisna).
- JSON/YAML anahtar kümesi karşılaştırılır (iç içe yol listesi). `var`: aynı. `yok`: iki dosya var ve farklı (`detail.only_primary`, `detail.only_related`, en çok 10'ar). `kontrol edilmedi`: ortak dosya yok.

**`identity` — kimlik**
- Ana repoda kimlik köprüsü uçları: OAuth/OIDC (`/oauth/`, `/authorize`, `/token`), cihaz kodu (`device_code`, `/device`), SSO (`/sso`, SAML), kısa ömürlü token değişimi (`/auth/exchange`, `/magic-link`).
- İlişkili repo bu uçlardan birini çağırıyorsa (bridge eşleşmesi) → `var` (`detail.method`).
- İlişkili repoda kendi kullanıcı tablosu (`users`/`accounts` şemada) VE kendi kayıt rotası VAR, bridge `var` ama kimlik ucu çağrısı yok → `yok` (`detail: 'ayrı hesap'`).
- Diğer her durum → `kontrol edilmedi`.

**`handoff_tracking` — devir ölçümü**
- Her repo için ölçüm durumu: v0.3 `analytics_events.count`, analitik SDK varlığı (mevcut `toolRecs`/deps), ve **kapalı telemetri** işareti: analitikle ilgili bir bayrağın kodda sabit `false` olması (`*_(ENABLED|AVAILABLE)\s*=\s*false`, adında `ANALYTICS|TELEMETRY|TRACKING` geçen), no-op analitik sarmalayıcı (`capture`/`track` gövdesi boş fonksiyon). Kapalı telemetri = ölçüm yok.
- Ortak anahtar ipucu: köprü çağrılarında ya da analitik çağrılarında `user_id|account_id|distinct_id|identify(` geçmesi.
- `var`: iki tarafta da ölçüm var ve ortak anahtar ipucu var. `yok`: bridge `var` ve en az bir tarafta ölçüm yok (kapalı telemetri dahil). `kontrol edilmedi`: diğer.

**`paywall_path` — ödeme duvarı yolu**
- Ana repoda plan/limit kanıtı: v0.4 `limit_moments`, plan tabloları, ve limit/deneme hata kodu dizgileri (`[a-z_]*(limit|quota|trial|upgrade|card_required|plan)[a-z_]*` biçimli, en az bir `_` içeren, yanıt/istisna bağlamında).
- İlişkili repo bu hata kodlarından en az birini anıyorsa → `var` (`detail.handled`, `detail.unhandled` ≤10).
- Ana repoda limit kanıtı var, bridge `var`, ilişkili repo hiçbirini anmıyor → `yok`.
- Ana repoda limit kanıtı yok ya da bridge yok → `kontrol edilmedi`.

**`terminology` — terim**
- v0.4 `termDrift` iki ürün arasında: ilişkili reponun arayüz metinleri (kendi `_panel_texts` + `_storefront_texts`) ile ana reponun aynıları. Ortak dil yoksa `kontrol edilmedi`.
- `var`: ilişkili reponun en sık 10 adından ana repoda geçmeyen ≤2. `yok`: ≥3 (`detail.only_related`). Eş anlam: `.growth-context/glossary.yaml` (v0.4) iki repo için de okunur.

**`panel_hops` — panele dönüşler (bilgi)**
- İlişkili reponun ana ürüne kullanıcıyı gönderdiği yerler: ana reponun host'una ya da ana rotalarına giden `href`, `openExternal(`, `window.open(`, `shell.openExternal(`.
- Sinyal üretmez; `detail.targets` (≤15) ve sayı. Durum: `var` (≥1) / `kontrol edilmedi` (host bilinmiyor).
- Ajan bunları "kimin işi?" sorusuna çevirir (alan adı, site açma, ödeme gibi adımların hangi üründe bittiği).

Host bilgisi: ana reponun host'u `--url`'den, yoksa `.env.example`'daki `APP_URL|SITE_URL|NEXT_PUBLIC_*URL` değerinden, yoksa ilişkili repodaki `*_ORIGIN|*_BASE_URL` sabitinin değerinden okunur; hiçbiri yoksa host'a bağlı eşlemeler `kontrol edilmedi`.

### 4. Sinyaller (ana `quick_signals`'a, `family-` önekiyle)

| Sinyal | Önem | Koşul | Devir |
|---|---|---|---|
| `family-route-missing` | 2 / 1 | `bridge.detail.unmatched` dolu ve ana rota adaptörü tam (2), aksi (1, "doğrula") | `planning` |
| `family-contract-drift` | 2 | `contract: yok` | `planning` |
| `family-second-signup` | 2 / 1 | `identity: yok`; rol `feeder`/`companion` ise 2, diğer 1 | `cro` |
| `family-handoff-untracked` | 2 | `handoff_tracking: yok` | `analytics-setup` |
| `family-paywall-unhandled` | 1 | `paywall_path: yok` | `pricing` |
| `family-term-drift` | 1 | `terminology: yok` | `copywriting` |

- Rol `role_source: 'tahmin'` ise önem 2 olan sinyaller 1'e iner ve metin "doğrula" ile biter.
- `connectors/trusted-skills.json`'da mevcut devirlerin `signals` listelerine eklenir; devir sayısı 15 kalır.

### 5. Skill akışı

- `skills/00-compass-orchestrator/references/product-family.md` (yeni): rol tablosu (her rol için ilk değer nerede başlar, devir nerede biter, hangi kontrol önemli), aile kontrollerinin okunuşu, kurucuya sorulacak sorular (köprü bulunamadıysa nasıl bağlanıyor; yayın akışı gerçekten çalışıyor mu; hangi terim doğru; `panel_hops` adımları kimin).
- Orkestratör: `--related` verildiyse `state.json` → `business_model.product_family` (`[{ role, role_source, root_label }]`); rol tahminse ya da `null`sa kurucuya sorar.
- 06 ölçüm planı: devir olayı önerisi (ilişkili tarafta "devir başlatıldı", ana tarafta "devir tamamlandı", ortak anahtar). Tarayıcı olay **önermez**; skill adımıdır.
- 07 panel: `panel_hops` ve `paywall_path` ile "duvara hangi üründe çarpıyor" tablosu.

### 6. Fixture'lar

Uydurma iki çift, genel adlarla:
- `tests/fixtures/family-core/` (Express API: `/v2/boards`, `/v2/boards/:id/exports`, `/oauth/token`, `plan_seat_limit` hata kodu, `openapi.yaml`, analitik yok) ve `tests/fixtures/family-tool/` (masaüstü/CLI aracı: `` fetch(`${BASE}/v2/boards`) ``, `/v2/boards/${id}/exports`, `/v2/teams` (karşılıksız), `/oauth/token` çağrısı, `plan_seat_limit` ele alınıyor, `ANALYTICS_ENABLED = false`, kendi `openapi.yaml` kopyasında bir anahtar eksik).
- İkinci çift: `family-web` + `family-mobile` (Expo; aynı API'yi çağırır, kendi users tablosu ve signup ekranı var, kimlik ucu çağırmaz). Fixture adları, yolları ve hata kodları uydurmadır.

## Kısıtlar

- Sıfır bağımlılık, Node ≥20, `node:test`, önce kırmızı test.
- Performans: ilişkili repo tam taranır; aile analizi yalnız istemci kodu dosyalarında tek geçişli düzenli ifade (dosya başına bir birleşik desen). Ölçüt: iki orta repo (≈10k dosya) toplamı 15 sn altı.
- Gizlilik: saha denemesi yalnız `--out <geçici klasör>`; özel repolara yazılmaz; adları, yolları, metinleri public repoya girmez (commit öncesi `git grep`).
- Commit'lerde ve dosyalarda Claude yazar satırı yok. Sürüm `0.4.2`. npm yayını yok.

## Kurucuya bırakılanlar (ve tarayıcının sorduğu)

- Köprü bulunamayan çiftte bağlantının nasıl kurulduğu.
- Yayın akışının canlıda çalışıp çalışmadığı.
- İki terimden hangisinin doğru olduğu.
- `panel_hops`'taki adımların sahibi.
- Rol tahminse doğru rol.
