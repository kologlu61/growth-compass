import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './helpers.mjs';

const w = scan('laravel-mini');

test('dönüşüm sınıfı huni izi, kaynak metriği değil', () => {
  assert.ok(w.state_traces.funnel_or_metrics.some((f) => /SignupConversion/.test(f)));
  assert.ok(!w.state_traces.funnel_or_metrics.some((f) => /ServerMetrics/.test(f)));
  assert.ok(w.state_traces.resource_metrics.some((f) => /ServerMetrics/.test(f)));
});
test('ölçüm kapısı bulunur ve sinyal "kapalı" der', () => {
  assert.ok(w.state_traces.measurement_gates.some((g) => g.key === 'analytics.consent_approved'));
  const s = w.quick_signals.find((q) => q.id === 'measurement-gated');
  assert.match(s.text, /kodda var.*kapalı/);
  assert.match(s.evidence, /analytics\.consent_approved/);
});
test('durum/sunucu enumları rol değil', () => {
  const files = w.roles.map((r) => r.file);
  assert.ok(files.some((f) => /AccountRole/.test(f)));
  assert.ok(!files.some((f) => /NodeRole|InvoiceStatus/.test(f)), files.join(','));
});
test('güçlü huni adları önce', () => assert.match(w.state_traces.funnel_or_metrics[0], /SignupConversion/));
