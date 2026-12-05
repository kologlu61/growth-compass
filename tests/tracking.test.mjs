import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './helpers.mjs';

const ev = (w, name) => w.tracking_plan.events.find((e) => e.event === name);

test('nextjs-saas: signed_up adayı register route, payment_failed adayı stripe webhook, applies=true', () => {
  const w = scan('nextjs-saas');
  assert.equal(w.tracking_plan.events.length, 8);
  assert.deepEqual(w.tracking_plan.events.map((e) => e.event), ['landing_viewed', 'signed_up', 'first_value_reached', 'checkout_started', 'subscription_started', 'payment_failed', 'invite_sent', 'subscription_canceled']);
  assert.match(ev(w, 'signed_up').candidates[0], /app\/api\/auth\/register\/route\.ts/);
  assert.match(ev(w, 'payment_failed').candidates[0], /webhooks\/stripe/);
  assert.equal(ev(w, 'payment_failed').confidence, 'medium');
  assert.equal(ev(w, 'payment_failed').applies, true);
  assert.match(ev(w, 'landing_viewed').candidates[0], /\(marketing\)\/layout\.tsx/);
  assert.ok(w.tracking_plan.events.every((e) => e.exists === false));
  assert.equal(ev(w, 'signed_up').cell, 'activation × panel');
  assert.equal(ev(w, 'landing_viewed').cell, 'acquisition × storefront');
});

test('nextjs-saas: piksel rızasız → consent.risk', () => {
  const w = scan('nextjs-saas');
  assert.equal(w.tracking_plan.consent.risk, true);
  assert.equal(w.tracking_plan.consent.pixels[0].vendor, 'google');
});

test('laravel-mini: user_registered eş anlamlısı signed_up sayılır; rıza bileşeni var', () => {
  const w = scan('laravel-mini');
  assert.equal(ev(w, 'signed_up').exists, true);
  assert.deepEqual(ev(w, 'signed_up').existing, ['user_registered']);
  assert.equal(w.tracking_plan.consent.risk, false);
  assert.ok(w.tracking_plan.consent.consent_components.some((f) => /CookieConsent\.tsx$/.test(f)));
});

test('api-only: gelir ve davet olayları uygulanmaz, sinyalde geçmez', () => {
  const w = scan('api-only');
  for (const n of ['checkout_started', 'subscription_started', 'payment_failed', 'subscription_canceled', 'invite_sent']) assert.equal(ev(w, n).applies, false, n);
  const sig = w.quick_signals.find((q) => q.id === 'no-conversion-events');
  assert.ok(sig);
  assert.doesNotMatch(sig.evidence, /checkout_started|payment_failed/);
});

test('no-conversion-events kanıtı eksik olayları sayar', () => {
  const w = scan('nextjs-saas');
  const sig = w.quick_signals.find((q) => q.id === 'no-conversion-events');
  assert.match(sig.evidence, /signed_up/);
});

test('nextjs-saas: consent-risk sinyali ve analytics-setup devri', () => {
  const w = scan('nextjs-saas');
  const sig = w.quick_signals.find((q) => q.id === 'consent-risk');
  assert.ok(sig);
  assert.equal(sig.severity, 2);
  const h = w.skill_handoffs.find((x) => x.need === 'analytics-setup');
  assert.ok(h.because.includes('consent-risk'));
});
