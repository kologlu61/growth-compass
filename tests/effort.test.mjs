import { test } from 'node:test';
import assert from 'node:assert/strict';
import { funnelOf, effortMap } from '../scripts/lib/effort.mjs';

const cases = [
  ['docs/superpowers/plans/2026-01-01-x.md', 'unknown'],
  ['docs/plans/pricing-plans.md', 'unknown'],
  ['app/Services/Billing/Plans.php', 'revenue'],
  ['app/Http/Controllers/TrialController.php', 'activation'],
  ['app/Services/Sleep/Waker.php', 'activation'],
  ['app/Services/FreeTier/Quota.php', 'activation'],
  ['app/Teams/MemberController.php', 'core-value'],
  ['app/Referral/InviteLink.php', 'referral'],
  ['app/Foo/Bar.php', 'unknown'],
  ['app/Services/Deploy/Runner.php', 'core-value'],
];
for (const [f, want] of cases) test(`funnelOf ${f} → ${want}`, () => assert.equal(funnelOf(f, []), want));

test('effortMap unknown payını gösterir', () => {
  const raw = '\u0001a1|2026-01-01|feat: x\napp/Foo/Bar.php\n\u0001a2|2026-01-01|feat: y\napp/Services/Billing/Plans.php\n';
  const e = effortMap(raw, () => 'backend', [], 14);
  assert.equal(e.funnel.unknown, 1);
  assert.equal(e.unknown_share, 0.5);
});
test('belge + kod commit\'i unknown sayılmaz', () => {
  const raw = '\u0001a1|2026-01-01|feat: x\ndocs/plans/a.md\napp/Services/Billing/Plans.php\n';
  const e = effortMap(raw, () => 'backend', [], 14);
  assert.equal(e.funnel.unknown, undefined); assert.equal(e.funnel.revenue, 1);
});
