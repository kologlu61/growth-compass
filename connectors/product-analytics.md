# Ürün analitiği (PostHog · Mixpanel · GA4 · Plausible · Amplitude)

Pusula: **Aktivasyon · Gelir · Elde tutma**. Soru: `06-measurement-plan` olayları gerçekte kaç kez tetikleniyor, huni nerede kopuyor?

## Tanıma (MCP araç adı desenleri)
Adında `posthog`, `mixpanel`, `ga4` / `google_analytics` / `analytics_data`, `plausible`, `amplitude` geçen ve `query|insight|report|list|get|events` içeren araçlar. Yalnız okuma araçları; yoksa ⚪.

## Canlılık sorgusu (en ucuz, tek deneme, ≈30 sn)
Proje/mülk listesi ya da olay tanımı listesi. Ortam zaman aşımı desteklemiyorsa önce bu; yanıt yoksa kaynağı bırak.

## Salt okunur sorgular
- `tracking-plan.json` içindeki olayların pencere içi toplam sayısı (olay başına tek sayı).
- Plan sırasıyla huni: `signed_up → first_value_reached → subscription_started` (adım başına toplam; kişi listesi değil).
- Olay tanımı listesi: planda olup canlıda hiç görülmeyen olay = "kurulu değil" bulgusu.

## Pusula hücresi ↔ metrik
Olayın `cell` alanı (ör. `activation × panel`); metrik adı olay adıdır (`signed_up`), birim `olay`. Huni oranı ayrı metrik: `signup_to_first_value` (birim `oran`).

## Yazılan alanlar
`sources[] = {name:"product-analytics", tool, ok}`; ilgili hücrelere toplam sayılar.

## Yasak
Kişi/oturum/kayıt düzeyinde veri (distinct_id, e-posta, IP), oturum kaydı izleme, bayrak/deney/pano oluşturma veya değiştirme.
