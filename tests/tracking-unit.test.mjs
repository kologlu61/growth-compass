import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrackingPlan } from '../scripts/lib/tracking.mjs';

const run = (o) => buildTrackingPlan({ files: [], routes: [], events: [], stack: { payments: ['stripe'] }, planTables: [], stateTraces: {}, marketingFiles: [], rd: () => '', ...o });
const ev = (p, n) => p.events.find((e) => e.event === n);

test('first_visit / first_open ilk değer sayılmaz, first_deploy sayılır', () => {
  assert.equal(ev(run({ events: [{ event: 'first_visit' }, { event: 'first_open' }] }), 'first_value_reached').exists, false);
  assert.equal(ev(run({ events: [{ event: 'first_deploy' }] }), 'first_value_reached').exists, true);
});
test('$pageview ve CompleteRegistration eşleşir', () => {
  const p = run({ events: [{ event: '$pageview' }, { event: 'CompleteRegistration' }] });
  assert.equal(ev(p, 'landing_viewed').exists, true); assert.equal(ev(p, 'signed_up').exists, true);
});
test('ilgisiz rotalar aday olmaz', () => {
  const routes = [
    { method: 'POST', path: '/newsletter/subscribe', file: 'r:1' }, { method: 'GET', path: '/orders/{id}/cancel', file: 'r:2' },
    { method: 'POST', path: '/devices/register', file: 'r:3' }, { method: 'POST', path: '/teams/{id}/join', file: 'r:4' },
    { method: 'POST', path: '/register', file: 'r:5' }, { method: 'POST', path: '/billing/subscription/cancel', file: 'r:6' },
  ];
  const p = run({ routes });
  assert.deepEqual(ev(p, 'signed_up').candidates, ['r:5']);
  assert.deepEqual(ev(p, 'checkout_started').candidates, []);
  assert.deepEqual(ev(p, 'subscription_canceled').candidates, ['r:6']);
});
test('satır içi rıza aracı (Cookiebot) varsa consent risk yok; düz "hotjar" metni piksel değil', () => {
  const files = ['app/(marketing)/layout.tsx', 'app/(marketing)/privacy/page.tsx'];
  const rd = (f) => (f.endsWith('layout.tsx') ? '<script src="https://www.googletagmanager.com/gtag/js"/><script src="https://consent.cookiebot.com/uc.js"/>' : 'Hotjar kullanıyoruz');
  const p = run({ files, marketingFiles: files, rd });
  assert.equal(p.consent.risk, false);
  assert.ok(!p.consent.pixels.some((x) => x.vendor === 'hotjar'));
});

// --- v0.4.1: tür olayları ---
const M = (...names) => names.map((mode) => ({ mode, confidence: 'yüksek', evidence: [] }));
const BASE8 = ['landing_viewed', 'signed_up', 'first_value_reached', 'checkout_started', 'subscription_started', 'payment_failed', 'invite_sent', 'subscription_canceled'];

test('api türünde first_api_call, first_value_reached yerine geçer', () => {
  const p = run({ modes: M('api'), files: ['app/Http/Middleware/AuthenticateApiKey.php'], routes: [{ method: 'POST', path: '/settings/api-keys', file: 'routes/web.php:9' }] });
  assert.equal(ev(p, 'first_api_call').applies, true);
  assert.equal(ev(p, 'first_api_call').mode, 'api');
  assert.equal(ev(p, 'first_api_call').cell, 'activation × backend');
  assert.deepEqual(ev(p, 'first_api_call').candidates, ['app/Http/Middleware/AuthenticateApiKey.php:1']);
  assert.deepEqual(ev(p, 'api_key_created').candidates, ['routes/web.php:9']);
  assert.equal(ev(p, 'first_value_reached').applies, false);
  assert.equal(ev(p, 'first_value_reached').why, 'api türü: first_api_call');
});
test('marketplace olayları', () => {
  const routes = [{ method: 'POST', path: '/sell', file: 'r:1' }, { method: 'POST', path: '/listings', file: 'r:2' }];
  const p = run({ modes: M('marketplace'), routes, planTables: [] });
  assert.deepEqual(ev(p, 'seller_signed_up').candidates, ['r:1']);
  assert.deepEqual(ev(p, 'first_listing_created').candidates, ['r:2']);
  assert.equal(ev(p, 'first_value_reached').applies, false);
  assert.equal(ev(p, 'first_transaction').applies, true);
  assert.equal(ev(p, 'first_transaction').cell, 'revenue × backend');
  assert.equal(ev(p, 'subscription_started').applies, false); // plan tablosu yok
  const q = run({ modes: M('marketplace'), routes, planTables: [{ table: 'plans' }] });
  assert.equal(ev(q, 'subscription_started').applies, true);
});
test('mobile olayları', () => {
  const rd = (f) => (f === 'src/links.ts' ? "import * as Linking from 'expo-linking'" : f === 'lib/links.dart' ? "import 'package:uni_links/uni_links.dart';" : '');
  const p = run({ modes: M('mobile'), files: ['src/links.ts', 'lib/links.dart', 'ios/Sources/App.swift'], rd });
  assert.deepEqual(ev(p, 'deep_link_opened').candidates, ['src/links.ts:1', 'lib/links.dart:1']);
  assert.equal(ev(p, 'deep_link_opened').mode, 'mobile');
  assert.equal(ev(p, 'first_value_reached').applies, true);
});
test('tür yoksa plan değişmez', () => {
  const p = run({ modes: [] });
  assert.deepEqual(p.events.map((e) => e.event), BASE8);
  assert.ok(p.events.every((e) => !('mode' in e)));
  assert.deepEqual(run({ modes: M('i18n') }).events.map((e) => e.event), BASE8);
});
test('eş anlam regex çakışmaz', () => {
  assert.equal(ev(run({ events: [{ event: 'first_api_call' }] }), 'first_value_reached').exists, false);
  assert.equal(ev(run({ events: [{ event: 'first_listing_created' }, { event: 'first_transaction' }] }), 'first_value_reached').exists, false);
  const p = run({ modes: M('api', 'marketplace'), events: [{ event: 'first_api_call' }, { event: 'first_listing_created' }] });
  assert.equal(ev(p, 'first_api_call').exists, true);
  assert.equal(ev(p, 'first_listing_created').exists, true);
});

test('8 sınırı her bileşimde', () => {
  const all = ['api', 'mobile', 'marketplace', 'i18n'];
  const routes = [
    { method: 'POST', path: '/settings/api-keys', file: 'r:k' }, { method: 'POST', path: '/sell', file: 'r:s' },
    { method: 'POST', path: '/listings', file: 'r:l' }, { method: 'POST', path: '/register', file: 'r:r' },
  ];
  const files = ['app/Http/Middleware/AuthenticateApiKey.php', 'src/links.ts', 'src/attribution.ts', 'app/Http/Controllers/Billing/StripeWebhookController.php'];
  const rd = (f) => (f === 'src/links.ts' ? "from 'expo-linking'" : f === 'src/attribution.ts' ? 'appsflyer.init()' : '');
  const revs = { yok: { stack: { payments: [] }, planTables: [] }, odeme: { stack: { payments: ['stripe'] }, planTables: [] }, plan: { stack: { payments: ['stripe'] }, planTables: [{ table: 'plans' }] } };
  let n = 0;
  for (let mask = 0; mask < 16; mask++) {
    const names = all.filter((_, i) => mask & (1 << i));
    for (const [rk, rv] of Object.entries(revs)) for (const invite of [false, true]) {
      const r = invite ? routes.concat({ method: 'POST', path: '/invites', file: 'r:i' }) : routes;
      const p = run({ modes: M(...names), routes: r, files, rd, ...rv }); n++;
      const label = `${names}|${rk}|${invite}`;
      const ok = p.events.filter((e) => e.applies).map((e) => e.event);
      assert.ok(ok.length <= 8, `${label}: ${ok.length} ${ok}`);
      assert.ok(ok.includes('signed_up'), label);
      const first = [names.includes('api') && 'first_api_call', names.includes('marketplace') && 'first_listing_created'].filter(Boolean);
      for (const f of first.length ? first : ['first_value_reached']) assert.ok(ok.includes(f), `${label} ${f}`);
      if (names.includes('marketplace')) assert.ok(ok.includes('first_transaction'), label);
      if (rk !== 'yok' && (!names.includes('marketplace') || rk === 'plan')) assert.ok(ok.includes('subscription_started'), label);
    }
  }
  assert.equal(n, 96);
});
test('kırpma sırası ve exists: true kırpılmaz', () => {
  const routes = [{ method: 'POST', path: '/invites', file: 'r:i' }];
  const p = run({ modes: M('api', 'mobile', 'marketplace'), routes, planTables: [{ table: 'plans' }] });
  const off = p.events.filter((e) => !e.applies).map((e) => e.event);
  assert.deepEqual(off.filter((n) => n !== 'first_value_reached'), ['landing_viewed', 'payment_failed', 'invite_sent', 'subscription_canceled', 'api_key_created', 'deep_link_opened']);
  assert.equal(ev(p, 'invite_sent').why, 'en fazla 8 olay: öncelik');
  const q = run({ modes: M('api', 'mobile', 'marketplace'), routes, planTables: [{ table: 'plans' }], events: [{ event: 'invite_sent' }, { event: 'pageview' }] });
  assert.equal(ev(q, 'invite_sent').applies, true);
  assert.equal(ev(q, 'landing_viewed').applies, true);
  assert.equal(ev(q, 'payment_failed').applies, false);
});
