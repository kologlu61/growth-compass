# İddia → kabul testi

Vitrindeki her somut iddia bir kabul kriteridir: kodda karşılığı yoksa ya da testi kırmızıysa iddia yayınlanmamalıdır. Orkestratör, onaylanan her iddia için projenin test çatısına uygun bir test önerir.

## Desen 1 — iddia kaydı ↔ bayrak eşliği (mimari test)
Her canlı-kabul bayrağının bir kayıt satırı olmalı ve bayraklar kapalı doğmalı. Örnek (Pest): `pest-claim-registry.php`.

## Desen 2 — sayfa metni ↔ izinli cümle
Vitrindeki cümle kayıttaki izinli cümlenin üst sınırını aşmamalı. Örnek (Vitest): `vitest-copy-matches-registry.ts`.

## Desen 3 — davranış kanıtı (E2E)
"Klasörü sürükle, yayında" gibi akış iddiaları uçtan uca test ister. Örnek (Playwright): `playwright-claim-flow.ts`.
