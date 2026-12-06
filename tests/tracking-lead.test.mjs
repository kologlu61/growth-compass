import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrackingPlan } from '../scripts/lib/tracking.mjs';

const run = (map, routes = []) => buildTrackingPlan({ files: Object.keys(map), routes, events: [], stack: { payments: [] }, planTables: [], stateTraces: {}, marketingFiles: Object.keys(map).filter((f) => /Pages\/(Welcome|Contact)/.test(f)), rd: (f) => map[f] });

test('public kayıt yok, vitrinde talep formu/WhatsApp var: lead olayları, signed_up uygulanmaz', () => {
  const p = run({
    'resources/js/Pages/Welcome.jsx': '<a href="https://wa.me/905551112233">WhatsApp</a>',
    'resources/js/Pages/Contact.jsx': '<form onSubmit={send}><input name="phone"/></form>',
  }, [{ method: 'post', path: '/iletisim', file: 'routes/web.php:4', kind: 'web' }]);
  const by = Object.fromEntries(p.events.map((e) => [e.event, e]));
  assert.equal(by.lead_submitted?.applies, true);
  assert.equal(by.contact_clicked?.applies, true);
  assert.ok(by.contact_clicked.candidates.some((c) => c.startsWith('resources/js/Pages/Welcome.jsx')));
  assert.equal(by.signed_up.applies, false);
  assert.match(by.signed_up.why, /kayıt yok/);
});

test('kayıt rotası varsa lead olayları eklenmez', () => {
  const p = run({ 'resources/js/Pages/Welcome.jsx': '<a href="tel:+90212">Ara</a>' }, [{ method: 'post', path: '/register', file: 'routes/web.php:3', kind: 'web' }]);
  assert.ok(!p.events.some((e) => e.event === 'lead_submitted'));
  assert.equal(p.events.find((e) => e.event === 'signed_up').applies, true);
});
