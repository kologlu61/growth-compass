import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scan } from './helpers.mjs';
import { parseOverrides } from '../scripts/lib/overrides.mjs';
import http from 'node:http';
import { extractPage, isPrivateAddress, scanLiveSite } from '../scripts/lib/live-site.mjs';
import { modeChecks, finalizeModeChecks } from '../scripts/lib/modes.mjs';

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
  assert.equal(w.routes.web.filter((r) => !r.path.startsWith('/app')).length, 3, '/, /dashboard, POST /register');
  const cols = w.pricing.limit_enforcement.map((c) => c.column);
  assert.ok(cols.includes('max_sites') && cols.includes('team_member_limit'));
  assert.ok(!cols.includes('domain'), 'sites tablosunun sütunu plans sanılmamalı');
  assert.equal(w.pricing.limit_enforcement.find((c) => c.column === 'team_member_limit').code_refs, 0);
  assert.ok(w.flags.items.some((f) => f.env === 'FEATURE_LIVE_CHAT'));
  assert.ok(w.marketing_copy.hardcoded_text_in_marketing_pages.some((h) => h.tags.includes('absolute')));
});

test('Laravel 0.2.1: rota önekleri, kapılar, kayıt modu, defter, roller, test sayımı', () => {
  const w = scan('laravel-mini');
  const paths = w.routes.web.map((r) => r.path);
  assert.ok(paths.includes('/app/welcome'), 'grup öneki çözülür');
  assert.ok(paths.includes('/app/billing/checkout'), 'iç içe önek');
  const g = w.gates.items;
  assert.ok(g.some((x) => x.kind === 'stub-driver' && x.key === 'payment_gateway_driver' && x.waits_for === 'ödeme-sağlayıcı'));
  assert.ok(g.some((x) => x.kind === 'launch-guard' && x.key === 'CheckoutLaunchGuard' && x.invoked_from.length === 1));
  assert.ok(g.some((x) => x.kind === 'literal-flag' && x.key === 'marketing.features.client-report' && x.value === 'false'));
  assert.ok(g.some((x) => x.kind === 'status' && x.value === 'roadmap'));
  assert.ok(g.some((x) => x.kind === 'evidence-list'));
  const c = w.registry_coverage;
  const missing = c.approved_not_on_site.map((x) => x.id).sort();
  assert.deepEqual(missing, ['client-report', 'destek', 'uyari', 'veri-bolgesi'], 'izinli+açık ama vitrinde yok; kapalı satır hariç, bulk-redeploy vitrinde');
  assert.deepEqual(c.on_site_not_approved.map((x) => x.id).sort(), ['imzali-webhook', 'sinirsiz']);
  assert.deepEqual(c.verified_not_in_registry.map((x) => x.id).sort(), ['staging-kopya', 'yedeğe-alma']);
  assert.deepEqual(w.roles[0].values, ['owner', 'developer', 'billing']);
  assert.equal(w.evidence.test_count, 1, '.gitkeep ve fixtures test sayılmaz');
  assert.ok(w.marketing_copy.claim_candidates.some((x) => x.tags.includes('duration') && /5 saniyede/.test(x.text)), 'Türkçe ekli süre');
  const ids = w.quick_signals.map((q) => q.id);
  for (const id of ['launch-gate-external', 'approved-not-on-site', 'verified-not-in-registry', 'on-site-not-approved']) assert.ok(ids.includes(id), id);
});

test('API-only ve mobil: UI olmayan evre doğru adlandırılır', () => {
  const api = scan('api-only');
  assert.equal(api.lifecycle.phase, 'code-without-ui');
  assert.equal(api.routes.web.length, 3);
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

test('extractPage: store_links ve hreflang', () => {
  const html = '<html><head><meta name="apple-itunes-app" content="app-id=1"><link rel="alternate" hreflang="en" href="/en"><link hreflang="tr" rel="alternate" href="/tr"><link rel="alternate" href="/feed"></head><body><a href="https://play.google.com/store/apps/details?id=a.b">Get</a><a href="https://apps.apple.com/app/id1">iOS</a><a href="https://example.com/play.google.com/store">x</a><script>var u="hreflang=zz https://itunes.apple.com/a";</script></body></html>';
  const p = extractPage(html);
  assert.deepEqual(p.hreflang, ['en', 'tr']);
  assert.ok(p.store_links.includes('https://play.google.com/store/apps/details?id=a.b'));
  assert.ok(p.store_links.includes('https://apps.apple.com/app/id1'));
  assert.ok(p.store_links.includes('meta:apple-itunes-app'));
  assert.equal(p.store_links.length, 3, 'yol içinde geçen ya da script içindeki bağlantı sayılmaz');
  const q = extractPage('<html><body><p>merhaba</p></body></html>');
  assert.deepEqual(q.store_links, []); assert.deepEqual(q.hreflang, []);
});

test('canlı sayfadan store link ve hreflang', async () => {
  const srv = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<html><head><title>T</title><link rel="alternate" hreflang="tr" href="/tr"></head><body><h1>Hello world page</h1><a href="https://apps.apple.com/app/id9">App Store</a></body></html>');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const live = await scanLiveSite(`http://127.0.0.1:${srv.address().port}/`, [], { allowPrivate: true });
  srv.close();
  assert.deepEqual(live.pages[0].hreflang, ['tr']);
  assert.deepEqual(live.pages[0].store_links, ['https://apps.apple.com/app/id9']);
  const checks = modeChecks({ modes: ['mobile', 'i18n'], files: [], rd: () => null, routes: [], stack: { frameworks: [], languages: [] }, marketingFiles: [], hasStorefront: false, i18n: {} }).checks;
  assert.equal(checks.mobile.find((c) => c.check === 'store_links').status, 'kontrol edilmedi');
  assert.equal(checks.i18n.find((c) => c.check === 'hreflang').status, 'kontrol edilmedi');
  const out = finalizeModeChecks(checks, { hints: [{ store_links: [], hreflang: [] }, { store_links: [], hreflang: [] }], liveSite: live, hasStorefront: false });
  const s = out.mobile.find((c) => c.check === 'store_links'); const h = out.i18n.find((c) => c.check === 'hreflang');
  assert.equal(s.status, 'var'); assert.ok(s.evidence[0].includes('apps.apple.com'));
  assert.equal(h.status, 'var'); assert.ok(h.evidence[0].includes('tr'));
});

// ---- extractPage: JSON-LD (v0.5) ----
const ld = (o) => `<script type="application/ld+json">${typeof o === 'string' ? o : JSON.stringify(o)}</script>`;
const page = (head, body = '') => `<html><head><title>T</title>${head}</head><body>${body}</body></html>`;
const PRODUCT = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Acme', offers: { '@type': 'Offer', price: '29', priceCurrency: 'USD' }, aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.9, reviewCount: 120 } };

test('extractPage jsonld: türler, teklifler ve puan çıkar; metin dönmez', () => {
  const p = extractPage(page(ld(PRODUCT), '<h1>Acme plans</h1><p>Only $29/mo</p>'));
  assert.deepEqual(p.jsonld.types.sort(), ['AggregateRating', 'Offer', 'SoftwareApplication']);
  assert.deepEqual(p.jsonld.offers, [{ price: 29, currency: 'USD', visible: true }]);
  assert.deepEqual(p.jsonld.rating, { value: 4.9, count: 120 });
  assert.equal(p.jsonld.parse_errors, 0);
  assert.ok(!JSON.stringify(p.jsonld).includes('Acme plans'));
  assert.equal(extractPage(page('', '<p>x</p>')).jsonld.types.length, 0);
  assert.equal(extractPage(page('', '<p>x</p>')).jsonld.rating, null);
});

test('extractPage jsonld: @graph açılır', () => {
  const p = extractPage(page(ld({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: 'A' }, { '@type': ['Product', 'Thing'], offers: [{ '@type': 'Offer', price: 10, priceCurrency: 'EUR' }] }] }), '<p>10 EUR</p>'));
  assert.ok(['Organization', 'Product', 'Thing', 'Offer'].every((t) => p.jsonld.types.includes(t)));
  assert.equal(p.jsonld.offers.length, 1);
});

test('extractPage jsonld: fiyat biçimleri eşdeğer', () => {
  const vis = (price, text) => extractPage(page(ld({ '@type': 'Product', offers: { price, priceCurrency: 'USD' } }), `<p>${text}</p>`)).jsonld.offers[0].visible;
  assert.equal(vis('29', 'Pro $29.00/mo'), true);
  assert.equal(vis('29', 'Pro 29,00 TL'), true);
  assert.equal(vis('29', 'Pro USD 29'), true);
  assert.equal(vis('29', 'Pro $39 only'), false);
  assert.equal(vis('1299', 'Only €1.299,00'), true);
  assert.equal(vis('1299', 'Only $1,299.00'), true);
});

test('extractPage jsonld: 2029 yılı içindeki 29 fiyat belirteci sayılmaz', () => {
  const o = extractPage(page(ld({ '@type': 'Product', offers: { price: '29' } }), '<p>Copyright 2029. Plan $39</p>')).jsonld.offers[0];
  assert.equal(o.visible, false);
  assert.equal(extractPage(page(ld({ '@type': 'Product', offers: { price: '29' } }), '<p>Since 2029 we ship</p>')).jsonld.offers[0].visible, null);
});

test('extractPage jsonld: fiyat belirteci yoksa bilinmiyor', () => {
  const o = extractPage(page(ld({ '@type': 'Product', offers: { price: '29', priceCurrency: 'USD' } }), '<p>Plans from twenty nine</p>')).jsonld.offers[0];
  assert.equal(o.visible, null);
});

test('extractPage jsonld: bozuk JSON-LD çökmez, diğer blok okunur', () => {
  const p = extractPage(page(ld('{ "@type": "Product", ') + ld({ '@type': 'Organization' })));
  assert.equal(p.jsonld.parse_errors, 1);
  assert.deepEqual(p.jsonld.types, ['Organization']);
});

test('extractPage has_review_text: Türkçe ve İngilizce', () => {
  const has = (t) => extractPage(page('', `<p>${t}</p>`)).jsonld.has_review_text;
  assert.equal(has('Read customer reviews below'), true);
  assert.equal(has('120 yorum'), true);
  assert.equal(has('Müşteri değerlendirmeleri'), true);
  assert.equal(has('Read the preview'), false);
  assert.equal(has('Fast hosting'), false);
});

test('scanLiveSite: sayfa nesnesinde jsonld döner', async () => {
  const srv = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(page(ld(PRODUCT), '<h1>Hello world page</h1><p>$29</p>'));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const live = await scanLiveSite(`http://127.0.0.1:${srv.address().port}/`, [], { allowPrivate: true });
  srv.close();
  assert.ok(live.pages[0].jsonld.types.includes('SoftwareApplication'));
  assert.equal(live.pages[0].jsonld.offers[0].visible, true);
  assert.ok(!JSON.stringify(live.pages[0].jsonld).includes('Hello world'));
});

test('laravel rotası action alanı (controller metodu)', async () => {
  const fs = await import('node:fs'); const path = await import('node:path');
  const { scanDir, copyFixture } = await import('./helpers.mjs');
  const dir = copyFixture('laravel-mini');
  fs.appendFileSync(path.join(dir, 'routes/web.php'), "\nRoute::get('/go/{id}', [LinkController::class, 'clickNumber']);\nRoute::get('/old/{id}', 'LegacyController@redirectInfo');\nRoute::get('/plain', fn () => 1);\n");
  const web = scanDir(dir).routes.web; const at = (p) => web.find((x) => x.path === p);
  assert.equal(at('/go/{id}').action, 'clickNumber');
  assert.equal(at('/old/{id}').action, 'redirectInfo');
  assert.equal('action' in at('/plain'), false);
});
