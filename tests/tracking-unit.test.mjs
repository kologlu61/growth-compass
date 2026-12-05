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
