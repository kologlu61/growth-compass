import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseOverrides } from '../scripts/lib/overrides.mjs';
import http from 'node:http';
import { extractPage, isPrivateAddress, scanLiveSite } from '../scripts/lib/live-site.mjs';

const SCAN = path.resolve('scripts/scan-workspace.mjs');
const FIX = path.resolve('tests/fixtures');

function scan(name) {
  // Fixture'ı geçici klasöre kopyala (git'siz, çıktı fixture'ı kirletmesin)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `gc-${name}-`));
  fs.cpSync(path.join(FIX, name), dir, { recursive: true });
  execFileSync(process.execPath, [SCAN, '--root', dir, '--quiet']);
  return JSON.parse(fs.readFileSync(path.join(dir, '.growth-context', 'code-map.json'), 'utf8')).workspace;
}

test('Next.js SaaS: stack, evre, iddia adayları, i18n eşliği, plan limiti, sinyaller', () => {
  const w = scan('nextjs-saas');
  assert.ok(w.stack.frameworks.includes('Next.js'));
  assert.ok(w.stack.payments.includes('Stripe'));
  assert.ok(w.stack.database.includes('Prisma'));
  assert.equal(w.lifecycle.phase, 'panel+storefront');
  assert.ok(w.surfaces.marketing.files.some((f) => f.includes('(marketing)')));
  assert.ok(w.surfaces.panel.files.some((f) => f.includes('dashboard')));
  assert.equal(w.i18n.parity_issues.length, 1, 'hero.sub yalnız en dilinde');
  assert.ok(w.marketing_copy.claim_candidates.some((c) => c.tags.includes('absolute')), '"Unlimited" mutlak iddia');
  assert.ok(w.marketing_copy.hardcoded_text_in_marketing_pages.some((h) => /10,000\+/.test(h.text)));
  const seat = w.pricing.limit_enforcement.find((c) => c.column === 'seatLimit');
  const proj = w.pricing.limit_enforcement.find((c) => c.column === 'projectLimit');
  assert.equal(seat.code_refs, 0, 'seatLimit hiçbir yerde zorlanmıyor');
  assert.ok(proj.code_refs >= 1, 'projectLimit limits.ts içinde');
  const ids = w.quick_signals.map((q) => q.id);
  for (const id of ['no-conversion-events', 'plan-limit-unreferenced', 'absolute-claims-no-registry', 'i18n-parity', 'hardcoded-storefront-copy']) assert.ok(ids.includes(id), `sinyal ${id}`);
  assert.ok(w.skill_handoffs.some((h) => h.need === 'analytics-setup'));
});

test('Laravel: rotalar, yalnız plans bloğunun sütunları, bayrak, gömülü iddia', () => {
  const w = scan('laravel-mini');
  assert.ok(w.stack.frameworks.includes('Laravel'));
  assert.equal(w.routes.web.length, 2);
  const cols = w.pricing.limit_enforcement.map((c) => c.column);
  assert.ok(cols.includes('max_sites') && cols.includes('team_member_limit'));
  assert.ok(!cols.includes('domain'), 'sites tablosunun sütunu plans sanılmamalı');
  assert.equal(w.pricing.limit_enforcement.find((c) => c.column === 'team_member_limit').code_refs, 0);
  assert.ok(w.flags.items.some((f) => f.env === 'FEATURE_LIVE_CHAT'));
  assert.ok(w.marketing_copy.hardcoded_text_in_marketing_pages.some((h) => h.tags.includes('absolute')));
});

test('API-only ve mobil: UI olmayan evre doğru adlandırılır', () => {
  const api = scan('api-only');
  assert.equal(api.lifecycle.phase, 'code-without-ui');
  assert.equal(api.routes.web.length, 2);
  const mob = scan('mobile-expo');
  assert.ok(mob.stack.frameworks.includes('Expo (mobile)'));
});

test('truth-overrides: geçerli kayıt, eksik alan ve süresi geçen tarih', () => {
  const ok = parseOverrides('overrides:\n  - id: a\n    decision: defer\n    reason: "x"\n    until: 2000-01-01\n');
  assert.equal(ok.items.length, 1); assert.deepEqual(ok.errors, []); assert.deepEqual(ok.expired, ['a']);
  const bad = parseOverrides('overrides:\n  - id: b\n    decision: maybe\n');
  assert.equal(bad.errors.length, 2);
  const tpl = parseOverrides(fs.readFileSync('templates/truth-overrides.yaml', 'utf8'));
  assert.deepEqual(tpl.errors, [], 'şablon kendi ayrıştırıcımızdan geçmeli');
  assert.equal(tpl.items.length, 1);
});

test('canlı sayfa ayrıştırıcı: başlık, açıklama, h1, CTA, cümleler', () => {
  const p = extractPage('<html><head><title>Acme</title><meta name="description" content="Fast hosting"></head><body><script>x()</script><h1>Go live in 5 seconds</h1><p>Trusted by 2,000 agencies. No card needed.</p><a href="/s">Start free</a></body></html>');
  assert.equal(p.title, 'Acme'); assert.equal(p.description, 'Fast hosting');
  assert.ok(p.headings[0].includes('5 seconds')); assert.ok(p.ctas.includes('Start free'));
  assert.ok(p.sentences.some((s) => s.includes('2,000 agencies')));
});

test('canlı site: özel adres reddedilir, yönlendirme başka hosta izlenmez', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '172.20.0.1', '100.64.0.1', '::1', '::', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:0:a9fe:a9fe', '::7f00:1', '64:ff9b::a9fe:a9fe', '2002:7f00:1::', '0:0:0:0:0:ffff:7f00:1', 'not-an-ip']) assert.ok(isPrivateAddress(ip), ip);
  for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700::1111']) assert.ok(!isPrivateAddress(ip), ip);
  const blocked = await scanLiveSite('http://127.0.0.1:9/', []);
  assert.match(blocked.pages[0].error, /özel\/yerel/);
  const viaDns = await scanLiveSite('http://localhost:9/', []);
  assert.match(viaDns.pages[0].error, /özel\/yerel/, 'isim çözümlemesi de aynı bağlantıda denetlenir');
  const srv = http.createServer((req, res) => {
    if (req.url === '/') { res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' }); return res.end(); }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const out = await scanLiveSite(`http://127.0.0.1:${port}/`, [], { allowPrivate: true });
  srv.close();
  assert.match(out.pages[0].error, /başka hosta yönlendirme izlenmedi/);
});
