import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommendTools } from '../scripts/lib/stack-tools.mjs';

const base = { stack: { languages: ['php'] }, depsText: '', analyticsEventCount: 0, flagCount: 0, files: [] };

test('vitrinde WhatsApp/telefon hattı varsa canlı sohbet eksik sayılmaz', () => {
  const r = recommendTools({ ...base, contactText: '<a href="https://wa.me/905551112233">WhatsApp</a>' });
  assert.equal(r.present.live_chat, true);
  assert.ok(!r.recommendations.some((x) => x.need === 'live_chat'));
  const t = recommendTools({ ...base, contactText: '<a href="tel:+902120000000">Ara</a>' });
  assert.equal(t.present.live_chat, true);
});

test('iletişim hattı yoksa öneri kalır', () => {
  const r = recommendTools({ ...base, contactText: '<p>merhaba</p>' });
  assert.ok(r.recommendations.some((x) => x.need === 'live_chat'));
});
