import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseRelatedArg, normPath, collectFacts, primaryHost, bridgeCheck, contractCheck, identityCheck, trackingCheck, paywallCheck, parseYamlKeys, THIRD_PARTY_BASE, isIgnoredHost } from '../scripts/lib/family.mjs';
import { fixtureCtx } from './helpers/family-ctx.mjs';

const proj = (map) => ({ files: Object.keys(map).sort(), rd: (f) => map[f] ?? null });
const facts = (map, extra = {}) => { const p = proj(map); return collectFacts(p.files, p.rd, extra); };
const factsOf = (name, routes) => { const c = fixtureCtx(name, routes); return collectFacts(c.files, c.rd, c); };

function tmpTree() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-fam-'));
  const main = path.join(root, 'main'); fs.mkdirSync(path.join(main, 'sub'), { recursive: true });
  for (const d of ['x', 'y', 'z', 'w']) fs.mkdirSync(path.join(root, d));
  return { root, main };
}

test('parseRelatedArg: rol ayrıştırma, geçersiz rol, Windows yolu', () => {
  const { main } = tmpTree();
  const [a, b, c] = parseRelatedArg(['../x:feeder', '../y', '../z:foo'], main);
  assert.equal(a.role, 'feeder'); assert.equal(a.role_source, 'kullanıcı'); assert.equal(a.error, undefined);
  assert.equal(path.basename(a.dir), 'x');
  assert.equal(b.role, null); assert.equal(b.role_source, null); assert.equal(b.error, undefined);
  assert.equal(c.role, null); assert.match(c.error, /rol/);
  const [w1, w2] = parseRelatedArg(['C:\\x', 'C:\\x:sdk'], main);
  assert.equal(w1.role, null); assert.doesNotMatch(w1.error || '', /rol/);
  assert.equal(w2.role, 'sdk'); assert.ok(w2.dir.endsWith('C:\\x'));
});

test('parseRelatedArg: 4. öğe, var olmayan klasör, --root ve alt klasörü reddedilir', () => {
  const { root, main } = tmpTree();
  const r = parseRelatedArg(['../x', '../y', '../z', '../w'], main);
  assert.equal(r.length, 4); assert.equal(r[3].error, 'en çok 3 ilişkili repo'); assert.equal(r[2].error, undefined);
  assert.equal(parseRelatedArg(['../nope'], main)[0].error, 'klasör bulunamadı');
  const self = parseRelatedArg(['.', 'sub:admin'], main);
  assert.match(self[0].error, /--root/); assert.match(self[1].error, /--root/);
  for (const e of [r[3], ...self]) assert.ok(!String(e.error).includes(root), 'hata iletisinde mutlak yol yok');
});

test('normPath eşdeğerleri', () => {
  for (const p of ['/v2/boards/${id}/exports', '/v2/boards/$id/exports', '/v2/boards/#{id}/exports', '/v2/boards/{id}/exports', '/v2/boards/{id?}/exports',
    '/v2/boards/:id/exports', '/v2/boards/[id]/exports', '/v2/boards/<int:id>/exports', '/v2/boards/<id>/exports/', '/V2/Boards/:id/exports?x=1']) {
    assert.equal(normPath(p), '/v2/boards/:p/exports', p);
  }
  assert.equal(normPath('/docs/[...slug]'), '/docs/:p');
  assert.equal(normPath('/docs/[[...slug]]'), '/docs/:p');
  assert.equal(normPath('/'), '/');
  assert.equal(normPath('boards'), '/boards');
  assert.equal(normPath('https://x.dev/a/b/?q=1'), '/a/b');
});

const one = (map) => facts(map).calls;

test('collectFacts: JS fetch, axios, örnek+baseURL, şablon', () => {
  let c = one({ 'a.js': "fetch('https://api.x.dev/v1/items', { method: 'POST' })" });
  assert.deepEqual([c[0].method, c[0].host, c[0].path, c[0].base], ['POST', 'api.x.dev', '/v1/items', null]);
  c = one({ 'a.js': "axios.get('/v2/boards')" });
  assert.deepEqual([c[0].method, c[0].path, c[0].base, c[0].host], ['GET', '/v2/boards', null, null]);
  const f = facts({ 'a.js': "const api = axios.create({ baseURL: 'https://core.x.dev' });\napi.post(`/boards/${id}/exports`)", });
  assert.deepEqual([f.calls[0].method, f.calls[0].path, f.calls[0].base, f.calls[0].host], ['POST', '/boards/:p/exports', 'api', 'core.x.dev']);
  assert.equal(f.calls[0].raw, '`/boards/${id}/exports`'); assert.equal(f.calls[0].line, 2);
  c = one({ 'a.ts': 'const BASE = "https://b.x.dev";\nfetch(`${BASE}/items/${id}`)' });
  assert.deepEqual([c[0].base, c[0].host, c[0].path], ['BASE', 'b.x.dev', '/items/:p']);
  c = one({ 'a.js': 'const k = new Client({ baseUrl: "https://k.x.dev" });\nk.get("/ping")' });
  assert.deepEqual([c[0].base, c[0].host, c[0].path], ['k', 'k.x.dev', '/ping']);
});

test('collectFacts: Dart dio ve Uri.parse', () => {
  const f = facts({ 'lib/a.dart': "final dio = Dio(BaseOptions(baseUrl: 'https://d.x.dev'));\nfinal base = 'https://h.x.dev';\nawait dio.get('/me');\nawait http.post(Uri.parse('$base/api/login'));\nUri.parse('${base}/api/x');" });
  const by = (p) => f.calls.find((c) => c.path === p);
  assert.deepEqual([by('/me').method, by('/me').base, by('/me').host], ['GET', 'dio', 'd.x.dev']);
  assert.deepEqual([by('/api/login').method, by('/api/login').base, by('/api/login').host], ['POST', 'base', 'h.x.dev']);
  assert.equal(by('/api/x').base, 'base');
});

test('collectFacts: Python, PHP, Go, Retrofit, Ruby', () => {
  let c = one({ 'a.py': 'import requests\nrequests.post(f"{BASE}/v1/pay", json={})\nhttpx.get("https://p.x.dev/z")' });
  assert.deepEqual([c[0].method, c[0].base, c[0].path], ['POST', 'BASE', '/v1/pay']); assert.equal(c[1].host, 'p.x.dev');
  c = one({ 'a.php': "<?php Http::post('https://ph.x.dev/api/orders/{$id}', []);" });
  assert.deepEqual([c[0].method, c[0].host, c[0].path], ['POST', 'ph.x.dev', '/api/orders/:p']);
  c = one({ 'a.go': 'req, _ := http.NewRequest("PUT", "https://g.x.dev/v1/a", nil)\nhttp.Get(base + "/v1/b")' });
  assert.deepEqual([c[0].method, c[0].host, c[0].path], ['PUT', 'g.x.dev', '/v1/a']); assert.deepEqual([c[1].method, c[1].base, c[1].path], ['GET', 'base', '/v1/b']);
  c = one({ 'A.kt': 'interface Api {\n  @GET("boards/{id}")\n  fun board()\n  @POST("/v2/exports") fun e()\n}' });
  assert.deepEqual(c.map((x) => [x.method, x.path]), [['GET', '/boards/:p'], ['POST', '/v2/exports']]);
  c = one({ 'a.rb': 'HTTParty.get("https://r.x.dev/v1/u/#{id}")\nHTTParty.post("#{BASE}/v1/s")' });
  assert.deepEqual([c[0].host, c[0].path], ['r.x.dev', '/v1/u/:p']); assert.deepEqual([c[1].base, c[1].path], ['BASE', '/v1/s']);
});

test('collectFacts: bağlanmamış <ident>.get çağrı sayılmaz', () => {
  assert.deepEqual(one({ 'a.js': "cache.get('/x');\nmap.get('/y');\nrouter.get('/z', h);" }), []);
});

test('collectFacts: küçültülmüş/derlenmiş dosya okunmaz', () => {
  const long = `fetch('/a');${' '.repeat(6000)}`;
  const f = facts({ 'app.min.js': "fetch('/m')", 'dist/a.js': "fetch('/d')", 'public/build/b.js': "fetch('/p')", 'x.js': long, 'ok.js': "fetch('/ok')" });
  assert.deepEqual(f.calls.map((c) => c.path), ['/ok']);
});

test('collectFacts: desteklenmeyen dilde istemci kodu -> skipped', () => {
  const f = facts({ 'App.swift': 'let s = URLSession.shared' });
  assert.deepEqual(f.skipped, [{ part: 'family:bridge', reason: 'bu dil için istemci deseni yok (swift)' }]);
  assert.deepEqual(facts({ 'App.swift': 'print(1)' }).skipped, []);
});

test('collectFacts: bases env adı ve değeri', () => {
  const f = facts({ '.env.example': 'CORE_API_URL=http://localhost:4000\nEMPTY_URL=\nOTHER=1', 'a.js': 'const api = axios.create({ baseURL: process.env.CORE_API_URL });\napi.get("/x");\nfetch(`${process.env.MISSING_URL}/y`)' });
  const get = (n) => f.bases.find((b) => b.name === n);
  assert.equal(get('CORE_API_URL').value, 'http://localhost:4000'); assert.equal(get('CORE_API_URL').host, 'localhost');
  assert.equal(get('EMPTY_URL').value, null);
  assert.equal(get('OTHER'), undefined);
  assert.equal(get('api').host, 'localhost'); assert.equal(f.calls.find((c) => c.path === '/x').host, 'localhost');
  assert.equal(get('MISSING_URL').value, null); assert.equal(f.calls.find((c) => c.path === '/y').base, 'MISSING_URL');
});

test('collectFacts: opens beş biçim', () => {
  const f = facts({
    'a.tsx': '<a href="https://app.x.dev/pricing/">p</a>\nshell.openExternal("https://app.x.dev/a/${id}");\nwindow.open("https://app.x.dev/b");\nLinking.openURL(\'https://app.x.dev/c\');',
    'b.dart': "launchUrl(Uri.parse('https://app.x.dev/d'));",
  });
  assert.deepEqual(f.opens.map((o) => o.path).sort(), ['/a/:p', '/b', '/c', '/d', '/pricing']);
  assert.ok(f.opens.every((o) => o.host === 'app.x.dev' && o.file && o.line && o.url));
});

test('collectFacts: authDeps ve analytics bağımlılığı', () => {
  const f = facts({ 'package.json': '{"dependencies":{"@clerk/nextjs":"1","@vercel/analytics":"1","posthog-js":"1"}}', 'pubspec.yaml': 'dependencies:\n  firebase_auth: 1\n  firebase_analytics: 1' });
  assert.deepEqual(f.authDeps.map((d) => d.provider).sort(), ['clerk', 'firebase-auth']);
  assert.deepEqual(f.analytics.deps.map((d) => d.name).sort(), ['@vercel/analytics', 'firebase_analytics', 'posthog-js']);
});

test('collectFacts: analitik çağrı, devre dışı bayrak, boş track, ortak anahtar', () => {
  let f = facts({ 'a.js': 'posthog.init("k");\nposthog.capture("handoff_started");\nposthog.identify(user.id);' });
  assert.equal(f.analytics.calls, 1); assert.equal(f.analytics.snippets[0].kind, 'posthog'); assert.equal(f.analytics.shared_key_hint.length, 1);
  f = facts({ 'a.js': 'const ANALYTICS_ENABLED = false;', 'b.js': 'const TRACKING_ON = false || process.env.T;', 'c.js': 'const TELEMETRY = process.env.X ?? false;', 'tests/d.js': 'const ANALYTICS = false' });
  assert.deepEqual(f.analytics.disabled.map((d) => d.file), ['a.js']);
  f = facts({ 'a.js': 'function track(name) {}\nfoo();' });
  assert.deepEqual(f.analytics.disabled.map((d) => d.kind), ['empty_track']);
  f = facts({ 'a.js': 'function track(name) { send(name); }' });
  assert.deepEqual(f.analytics.disabled, []);
});

test('collectFacts: errorCodes normalize ve süzülür', () => {
  const f = facts({ 'a.js': "res.json({ code: 'PLAN_LIMIT_REACHED' });\nthrow new PlanLimitExceeded();\nres.json({ error: 'rate_limit' });\nres.json({ code: 'user_id' });\nres.json({ code: 'plan_updated_at' });\nthrow new AuthError('Bad');", 'tests/t.js': "res.json({ code: 'plan_x' })" });
  assert.deepEqual(f.errorCodes.map((e) => e.code), ['plan_limit_reached', 'plan_limit_exceeded']);
  assert.ok(f.errorCodes.every((e) => e.file === 'a.js' && e.line > 0));
});

test('collectFacts: ownRoutes aynen geçer; boş girdide boş olgular', () => {
  const routes = [{ method: 'GET', path: '/x', file: 'a.js' }];
  assert.deepEqual(facts({}, { routes }).ownRoutes, routes);
  const e = facts({});
  assert.deepEqual([e.calls, e.bases, e.errorCodes, e.opens, e.authDeps, e.skipped], [[], [], [], [], [], []]);
});

test('fixture family-core: errorCodes, ölçüm yok', () => {
  const f = factsOf('family-core');
  assert.deepEqual(f.errorCodes.map((e) => e.code), ['plan_seat_limit']);
  assert.equal(f.analytics.calls, 0); assert.deepEqual(f.analytics.deps, []);
  assert.deepEqual(f.calls, []);
});

test('fixture family-tool: çağrılar, tabanlar, devre dışı analitik', () => {
  const f = factsOf('family-tool');
  const by = (p) => f.calls.find((c) => c.path === p);
  assert.deepEqual([by('/v2/boards').method, by('/v2/boards').base, by('/v2/boards').host], ['GET', 'api', 'localhost']);
  assert.equal(by('/v2/boards/:p/exports').method, 'POST');
  assert.ok(by('/v2/teams')); assert.ok(by('/oauth/token'));
  const stripe = by('/v1/customers');
  assert.deepEqual([stripe.base, stripe.host], ['STRIPE_API', 'api.stripe.com']);
  assert.deepEqual(f.errorCodes.map((e) => e.code), ['plan_seat_limit']);
  assert.equal(f.analytics.deps[0].name, 'posthog-node');
  assert.equal(f.analytics.calls, 0); assert.deepEqual(f.analytics.disabled.map((d) => d.kind), ['flag']);
});

test('fixture family-tool: openapi kopyasında bir şema alanı eksik', () => {
  const core = fixtureCtx('family-core'); const tool = fixtureCtx('family-tool');
  assert.match(core.rd('openapi.yaml'), /owner_id/); assert.doesNotMatch(tool.rd('openapi.yaml'), /owner_id/);
  assert.equal(core.rd('openapi.yaml').split('\n').length - 2, tool.rd('openapi.yaml').split('\n').length);
});

test('fixture family-web / family-mobile / family-mobile-shared', () => {
  const web = fixtureCtx('family-web');
  assert.ok(web.files.includes('app/api/login/route.ts') && web.files.includes('app/api/register/route.ts'));
  const m = factsOf('family-mobile');
  const su = m.calls.find((c) => c.path === '/signup');
  assert.deepEqual([su.method, su.path, su.base, su.host], ['POST', '/signup', 'API', 'localhost']);
  assert.deepEqual(m.calls.filter((c) => c.host === 'app.famweb.dev').map((c) => c.path).sort(), ['/api/projects', '/api/projects/:p']);
  assert.deepEqual(m.opens.map((o) => [o.host, o.path]), [['app.famweb.dev', '/pricing']]);
  const mc = fixtureCtx('family-mobile');
  assert.ok(mc.files.includes('server/index.js') && /app\.post\('\/signup'/.test(mc.rd('server/index.js')) && /model User/.test(mc.rd('server/prisma/schema.prisma')));
  const s = factsOf('family-mobile-shared');
  assert.deepEqual(s.calls.map((c) => [c.method, c.path, c.host]), [['POST', '/api/login', 'app.famweb.dev'], ['POST', '/api/register', 'app.famweb.dev']]);
});

test('fixtureCtx: varsayılan stack, rotalar ve şema', () => {
  const c = fixtureCtx('family-core', [{ method: 'GET', path: '/x', file: 'a.js' }], { stack: { frameworks: ['Express'] } });
  assert.deepEqual(c.stack.frameworks, ['Express']); assert.deepEqual(c.stack.languages, []); assert.deepEqual(c.schema, []);
  assert.equal(c.routes.length, 1); assert.deepEqual(c.files, [...c.files].sort());
  assert.equal(c.rd('nope'), null);
});

test('fix1: başka dosyada oluşturulan istemci ile çağrılar bağlanır', () => {
  const f = facts({
    'lib/api.ts': "export const api = axios.create({ baseURL: 'https://core.x.dev' });",
    'features/boards.ts': "api.get('/v2/boards');\nmap.get('/nope');\napi.post(`/v2/boards/${id}/exports`);",
    'lib/dio.dart': "final dio = Dio(BaseOptions(baseUrl: 'https://d.x.dev'));",
    'lib/b.dart': "await dio.get('/me');",
    'lib/c.rb': "conn = Faraday.new(url: 'https://r.x.dev')",
    'lib/d.rb': "conn.get('/u')",
  });
  const by = (p) => f.calls.find((c) => c.path === p);
  assert.deepEqual([by('/v2/boards').base, by('/v2/boards').host, by('/v2/boards').file], ['api', 'core.x.dev', 'features/boards.ts']);
  assert.equal(by('/v2/boards/:p/exports').method, 'POST');
  assert.equal(by('/nope'), undefined);
  assert.equal(by('/me').host, 'd.x.dev');
  assert.deepEqual([by('/u').base, by('/u').host], ['conn', 'r.x.dev']);
});

test('fix2: hata kodu yanlış pozitifleri', () => {
  const codes = (src) => facts({ 'a.js': src }).errorCodes.map((e) => e.code);
  assert.deepEqual(codes('class PlanController {}'), []);
  assert.deepEqual(codes("res.json({ type: 'card' });\nconst x = { status: 'trial', type: 'plan', code: 'trial' };"), []);
  assert.deepEqual(codes('class PlanLimitExceeded extends Error {}'), ['plan_limit_exceeded']);
  assert.deepEqual(codes('throw new PlanLimitExceeded();'), ['plan_limit_exceeded']);
  assert.deepEqual(codes('class PlanController extends BaseController {}'), []);
  assert.deepEqual(codes("res.json({ code: 'trial_expired' });\nres.json({ code: 'upgrade_required' });\nres.json({ code: 'plan_seat_limit' });"), ['trial_expired', 'upgrade_required', 'plan_seat_limit']);
  assert.deepEqual(facts({ 'a.py': 'class PlanLimitReached(Exception):\n  pass\nraise PlanLimitReached' }).errorCodes.map((e) => e.code), ['plan_limit_reached', 'plan_limit_reached']);
});

test('fix3: devre dışı bayrağı yalnız sabit adlarında', () => {
  const dis = (src) => facts({ 'a.js': src }).analytics.disabled.map((d) => d.kind);
  assert.deepEqual(dis('const ANALYTICS_ENABLED = false'), ['flag']);
  assert.deepEqual(dis('const telemetryEnabled = false'), ['flag']);
  assert.deepEqual(dis('final bool trackingOn = false;'), ['flag']);
  assert.deepEqual(dis('const prefs = { trackingConsent: false };\nanalyticsOptIn: false,\nconst o = { analyticsEnabled: false };'), []);
  assert.deepEqual(dis('const X = process.env.TELEMETRY ?? false'), []);
  assert.deepEqual(dis('const TRACKING = false || process.env.T'), []);
});

// ---------- Task 2: host, köprü, sözleşme ----------
const R = (routes) => routes.map(([method, path]) => ({ method, path, file: 'src/server.js' }));
const CORE_FULL = R([['GET', '/v2/boards'], ['POST', '/v2/boards/:id/exports'], ['POST', '/oauth/token'], ['POST', '/register'], ['GET', '/health']]);
const CORE_SCAN = R([['GET', '/boards'], ['POST', '/boards/:id/exports'], ['POST', '/oauth/token'], ['POST', '/register'], ['GET', '/health']]);
const EXPRESS = { frameworks: ['Express'] };
const coreCtx = (routes, stack = EXPRESS) => fixtureCtx('family-core', routes, { stack });
const toolCtx = () => fixtureCtx('family-tool');
const bridge = (pRoutes, host = 'app.famweb.dev', pStack) => {
  const p = coreCtx(pRoutes, pStack); const r = toolCtx();
  return bridgeCheck(p, collectFacts(p.files, p.rd, p), r, collectFacts(r.files, r.rd, r), host);
};
const mem = (map, routes = [], stack) => { const p = proj(map); const c = { ...p, routes, stack: { frameworks: [], ...(stack || {}) }, schema: [] }; return { c, f: collectFacts(c.files, c.rd, c) }; };

test('sabitler: üçüncü taraf adı ve yok sayılan host', () => {
  assert.ok(THIRD_PARTY_BASE.test('STRIPE_API') && THIRD_PARTY_BASE.test('OPENAI_BASE_URL') && !THIRD_PARTY_BASE.test('CORE_API_URL'));
  for (const h of ['localhost', '127.0.0.1', '0.0.0.0', 'app.test', 'x.local', 'example.com', 'example.org', 'foo.example']) assert.ok(isIgnoredHost(h), h);
  assert.ok(!isIgnoredHost('app.famweb.dev'));
});

test('primaryHost: --url, .env.example, ilişkili taban; yok sayılanlar', () => {
  const noEnv = { files: [], rd: () => null, routes: [] };
  assert.equal(primaryHost({ url: 'https://app.famweb.dev/x', primary: noEnv, relatedFacts: [] }), 'app.famweb.dev');
  assert.equal(primaryHost({ url: 'http://localhost:3000', primary: noEnv, relatedFacts: [] }), null);
  assert.equal(primaryHost({ url: 'https://app.test', primary: noEnv, relatedFacts: [] }), null);
  assert.equal(primaryHost({ url: 'https://example.com', primary: noEnv, relatedFacts: [] }), null);
  const web = fixtureCtx('family-web');
  assert.equal(primaryHost({ url: null, primary: web, relatedFacts: [] }), 'app.famweb.dev');
  assert.equal(primaryHost({ url: 'https://other.famweb.dev', primary: web, relatedFacts: [] }), 'other.famweb.dev');
  const sub = proj({ 'web/.env.example': 'SITE_URL="https://site.famweb.dev"\n' });
  assert.equal(primaryHost({ url: null, primary: sub, relatedFacts: [] }), 'site.famweb.dev');
  const ign = proj({ '.env.example': 'APP_URL=http://localhost:8000\nPUBLIC_URL=https://example.com\n' });
  assert.equal(primaryHost({ url: null, primary: ign, relatedFacts: [] }), null);
});

test('primaryHost: ilişkili taban yalnız eşleşen çağrıyla', () => {
  const src = (call) => `const api = axios.create({ baseURL: 'https://core.famcore.dev' });\napi.get('${call}');`;
  const hit = mem({ 'src/a.js': src('/v2/boards') }).f;
  const miss = mem({ 'src/a.js': src('/nothing/here') }).f;
  const primary = { ...coreCtx(CORE_FULL) };
  assert.equal(primaryHost({ url: null, primary, relatedFacts: [hit] }), 'core.famcore.dev');
  assert.equal(primaryHost({ url: null, primary, relatedFacts: hit }), 'core.famcore.dev');
  assert.equal(primaryHost({ url: null, primary, relatedFacts: [miss] }), null);
});

test('bridge: family-tool <-> family-core var; unmatched yalnız /v2/teams; montajlı router adapter_complete false', () => {
  const b = bridge(CORE_FULL);
  assert.equal(b.check, 'bridge'); assert.equal(b.status, 'var');
  assert.deepEqual(b.detail.matched.map((m) => m.path).sort(), ['/oauth/token', '/v2/boards', '/v2/boards/:p/exports']);
  assert.deepEqual(b.detail.unmatched.map((u) => u.path), ['/v2/teams']);
  assert.equal(b.detail.adapter_complete, false);
  assert.equal(b.detail.writes, true);
  assert.ok(b.evidence.every((e) => /^r1:/.test(e)) && b.evidence.some((e) => e.startsWith('r1:src/api.js:')));
  assert.ok(!JSON.stringify(b).includes('stripe'));
  // scanner-style: /v2 öneki sonek eşlemesiyle düşer
  const s = bridge(CORE_SCAN);
  assert.equal(s.status, 'var'); assert.equal(s.detail.matched.length, 3); assert.equal(s.detail.prefix, '/v2');
  assert.deepEqual(s.detail.unmatched.map((u) => u.path), ['/v2/teams']);
});

test('bridge: label parametresi p:', () => {
  const p = coreCtx(CORE_FULL); const r = toolCtx();
  const b = bridgeCheck(p, collectFacts(p.files, p.rd, p), r, collectFacts(r.files, r.rd, r), 'x.famweb.dev', { label: 'p' });
  assert.ok(b.evidence.every((e) => e.startsWith('p:')));
});

test('bridge: taban öneki eşlenir (baseURL .../api/v1 + /boards <-> /api/v1/boards)', () => {
  const rel = mem({ 'src/a.js': "const api = axios.create({ baseURL: 'https://core.famcore.dev/api/v1' });\napi.get('/boards');\napi.get('/nope');" });
  const prim = mem({ 'a.js': '' }, R([['GET', '/api/v1/boards']]), EXPRESS);
  const b = bridgeCheck(prim.c, prim.f, rel.c, rel.f, 'core.famcore.dev');
  assert.equal(b.status, 'var');
  assert.equal(b.detail.matched.length, 1);
  assert.equal(b.detail.prefix, '/api/v1');
  assert.deepEqual(b.detail.unmatched.map((u) => u.path), ['/nope']);
  // aynı çağrı ama taban ana host'a bağlı değil ve tek eşleşme -> var değil
  const other = bridgeCheck(prim.c, prim.f, rel.c, rel.f, 'else.famweb.dev');
  assert.equal(other.status, 'kontrol edilmedi');
});

test('bridge: kendi rotası köprü değil; tabansız göreli çağrı sunucusu olan repoda aday değil', () => {
  const prim = mem({ 'a.js': '' }, R([['GET', '/login'], ['GET', '/items']]), EXPRESS);
  const own = mem({ 'src/a.js': "fetch('/login');\nfetch('/items');" }, R([['GET', '/login']]));
  const b = bridgeCheck(prim.c, prim.f, own.c, own.f, 'app.famweb.dev');
  assert.equal(b.status, 'kontrol edilmedi');
  assert.deepEqual(b.detail.matched, []);
  const own2 = mem({ 'src/a.js': "fetch('/login');\nfetch('/items');" }, R([['GET', '/health']]));
  assert.equal(bridgeCheck(prim.c, prim.f, own2.c, own2.f, 'app.famweb.dev').status, 'kontrol edilmedi');
  // sunucu rotası olmayan çağırıcıda göreli çağrılar aday (tarayıcı istemcisi)
  const spa = mem({ 'src/a.js': "fetch('/login');\nfetch('/items');" });
  const ok = bridgeCheck(prim.c, prim.f, spa.c, spa.f, 'app.famweb.dev');
  assert.equal(ok.status, 'var'); assert.equal(ok.detail.matched.length, 2);
});

test('bridge: üçüncü taraf çağrı listelere girmez', () => {
  const rel = mem({ 'src/a.js': [
    "const STRIPE_API = 'https://api.stripe.com';",
    "const api = axios.create({ baseURL: process.env.OPENAI_BASE_URL });",
    "axios.post('https://api.stripe.com/v1/charges', {});",
    'axios.post(`${STRIPE_API}/v1/customers`, {});',
    "api.get('/v1/models');",
    "axios.get('https://app.famweb.dev/v2/boards');",
    "axios.get('https://app.famweb.dev/v2/boards/1/exports');",
    "axios.get('https://app.famweb.dev/v2/zzz');",
  ].join('\n') });
  const prim = mem({ 'a.js': '' }, CORE_FULL, EXPRESS);
  const b = bridgeCheck(prim.c, prim.f, rel.c, rel.f, 'app.famweb.dev');
  assert.equal(b.status, 'var');
  const all = JSON.stringify([b.detail.matched, b.detail.unmatched]);
  assert.doesNotMatch(all, /v1\/(charges|customers|models)/);
  assert.deepEqual(b.detail.unmatched.map((u) => u.path), ['/v2/zzz']);
});

test('bridge: eşleşme yoksa kontrol edilmedi, asla yok', () => {
  const rel = mem({ 'src/a.js': "axios.get('https://app.famweb.dev/zzz');" });
  const prim = mem({ 'a.js': '' }, CORE_FULL, EXPRESS);
  const b = bridgeCheck(prim.c, prim.f, rel.c, rel.f, 'app.famweb.dev');
  assert.equal(b.status, 'kontrol edilmedi'); assert.match(b.reason, /eşleşen çağrı yok/);
  assert.deepEqual(b.evidence, []);
  const none = bridgeCheck(prim.c, prim.f, rel.c, rel.f, null);
  assert.equal(none.status, 'kontrol edilmedi'); assert.notEqual(none.status, 'yok');
});

test('bridge: ters yön yalnız reverse_matched', () => {
  const prim = mem({ 'src/c.js': "const core = axios.create({ baseURL: 'https://core.famcore.dev' });\ncore.get('/inbox');\ncore.get('/missing');" }, R([['GET', '/x']]), EXPRESS);
  const rel = mem({ 'src/s.js': '' }, R([['GET', '/inbox']]));
  const b = bridgeCheck(prim.c, prim.f, rel.c, rel.f, 'app.famweb.dev');
  assert.equal(b.status, 'kontrol edilmedi');
  assert.deepEqual(b.detail.reverse_matched.map((m) => m.path), ['/inbox']);
  assert.deepEqual(b.detail.unmatched, []);
});

test('bridge: adapter_complete', () => {
  const rel = mem({ 'src/a.js': "axios.get('https://app.famweb.dev/a');\naxios.get('https://app.famweb.dev/b');" });
  const ac = (map, stack) => { const prim = mem(map, R([['GET', '/a'], ['GET', '/b']]), stack); return bridgeCheck(prim.c, prim.f, rel.c, rel.f, 'app.famweb.dev').detail.adapter_complete; };
  assert.equal(ac({ 'server.js': "app.get('/a', h);" }, EXPRESS), true);
  assert.equal(ac({ 'server.js': "app.use('/v2', router);" }, EXPRESS), false);
  assert.equal(ac({ 'routes/api.php': "Route::apiResource('boards', BoardController::class);" }, { frameworks: ['Laravel'] }), false);
  assert.equal(ac({ 'routes/api.php': "Route::resource('boards', BoardController::class);" }, { frameworks: ['Laravel'] }), false);
  assert.equal(ac({ 'routes/api.php': "Route::get('/a', fn() => 1);" }, { frameworks: ['Laravel'] }), true);
  assert.equal(ac({ 'config/routes.rb': '  resources :boards\n' }, { frameworks: ['Rails'] }), false);
  assert.equal(ac({ 'api/urls.py': "router.register('boards', BoardViewSet)" }, { frameworks: ['Django'] }), false);
  assert.equal(ac({ 'main.go': 'http.HandleFunc("/a", h)' }, { frameworks: [] }), false);
  assert.equal(ac({ 'A.java': '@GetMapping("/a")' }, { frameworks: ['Spring'] }), false);
});

test('bridge: writes yalnız yazan yöntem eşleşirse', () => {
  const prim = mem({ 'a.js': '' }, R([['GET', '/a'], ['GET', '/b']]), EXPRESS);
  const rel = mem({ 'src/a.js': "axios.get('https://app.famweb.dev/a');\naxios.get('https://app.famweb.dev/b');" });
  assert.equal(bridgeCheck(prim.c, prim.f, rel.c, rel.f, 'app.famweb.dev').detail.writes, false);
});

// --- contract ---
const ctxOf = (map) => ({ ...proj(map), routes: [], stack: { frameworks: [] }, schema: [] });
const OAS = (title, paths, props = ['id', 'name']) => JSON.stringify({ openapi: '3.0.0', info: { title, version: '1' }, paths: Object.fromEntries(paths.map((p) => [p, { get: {} }])), components: { schemas: { Board: { type: 'object', properties: Object.fromEntries(props.map((k) => [k, { type: 'string' }])) } } } });

test('parseYamlKeys: girinti, liste, yorum, akış stili', () => {
  const y = [
    '# başlık', 'openapi: 3.0.0', 'info:', '  title: X # yorum', 'paths:', '  /a/{id}:', '    get:', '      summary: |',
    '        not: a key', '        more: text', '      tags: [a, b]', '      params: { x: 1 }', '  /b:', '    post:', '      parameters:',
    '        - name: id', '          in: path', '        - name: q', 'required:', '  - one', '  - two', 'empty:', '',
  ].join('\n');
  const k = parseYamlKeys(y);
  assert.ok(k.includes('openapi') && k.includes('info.title') && k.includes('paths./a/{id}.get.summary'));
  assert.ok(k.includes('paths./a/{id}.get.tags') && k.includes('paths./b.post.parameters[].name') && k.includes('paths./b.post.parameters[].in'));
  assert.ok(k.includes('required[one]') && k.includes('required[two]') && k.includes('empty'));
  assert.ok(!k.some((x) => /not|more|\.x$|# /.test(x.split('.').pop())));
  assert.ok(!k.some((x) => x.includes('params.x')));
});

test('contract: family çifti yok; only_related boş, only_primary dolu', () => {
  const p = coreCtx([]); const r = toolCtx();
  const c = contractCheck(p, r);
  assert.equal(c.check, 'contract'); assert.equal(c.status, 'yok');
  assert.deepEqual(c.detail.only_related, []);
  assert.ok(c.detail.only_primary.some((k) => /owner_id/.test(k)));
  assert.ok(c.evidence.includes('p:openapi.yaml:1') && c.evidence.includes('r1:openapi.yaml:1'));
  assert.equal(contractCheck(p, r, { label: 'r2' }).evidence[1].startsWith('r2:'), true);
});

test('contract: fark yoksa var; info.version farkı fark değil', () => {
  const a = ctxOf({ 'openapi.json': OAS('Svc', ['/x', '/y']) });
  const bj = JSON.parse(OAS('Svc', ['/x', '/y'])); bj.info.version = '9';
  const b = ctxOf({ 'openapi.json': JSON.stringify(bj) });
  assert.equal(contractCheck(a, b).status, 'var');
});

test('contract: ilgisiz aynı adlı openapi kontrol edilmedi', () => {
  const a = ctxOf({ 'openapi.json': OAS('Alpha', ['/a1', '/a2', '/a3'], ['p', 'q']) });
  const b = ctxOf({ 'openapi.json': OAS('Beta', ['/b1', '/b2', '/b3'], ['r', 's']) });
  const c = contractCheck(a, b);
  assert.equal(c.status, 'kontrol edilmedi'); assert.match(c.reason, /ilgisiz/);
  const same = ctxOf({ 'openapi.json': OAS('Alpha', ['/b1', '/b2', '/b3'], ['r', 's']) });
  assert.notEqual(contractCheck(a, same).status, 'kontrol edilmedi');
});

test('contract: ayrıştırılamayan, okunamayan ve ortak dosyasız', () => {
  const good = ctxOf({ 'openapi.json': OAS('S', ['/x']) });
  const bad = ctxOf({ 'openapi.json': '{ not json' });
  const c = contractCheck(good, bad);
  assert.equal(c.status, 'kontrol edilmedi'); assert.match(c.reason, /ayrıştır/);
  const big = { files: ['openapi.json'], rd: () => null, routes: [] };
  const c2 = contractCheck(good, big);
  assert.equal(c2.status, 'kontrol edilmedi'); assert.match(c2.reason, /okunamadı/);
  const c3 = contractCheck(good, ctxOf({ 'README.md': 'x' }));
  assert.equal(c3.status, 'kontrol edilmedi');
  assert.match(contractCheck(ctxOf({ 'openapi.yaml': '' }), ctxOf({ 'openapi.yaml': '' })).reason, /ayrıştır/);
});

test('contract: tests/ altındaki sözleşme sayılır; node_modules sayılmaz', () => {
  const a = ctxOf({ 'tests/contract/user.schema.json': JSON.stringify({ properties: { id: {}, email: {} }, required: ['id'] }) });
  const b = ctxOf({ 'fixtures/user.schema.json': JSON.stringify({ properties: { id: {}, email: {} }, required: ['id', 'email'] }) });
  const c = contractCheck(a, b);
  assert.equal(c.status, 'yok'); assert.ok(c.detail.only_related.some((k) => k.includes('email')));
  const nm = ctxOf({ 'node_modules/x/user.schema.json': '{}' });
  assert.match(contractCheck(a, nm).reason, /ortak|dosya/);
});

test('contract: küçük şema büyük ilgisiz şemaya %100 ilişkili sayılmaz (büyük küme paydası)', () => {
  const small = ctxOf({ 'user.schema.json': JSON.stringify({ properties: { id: {}, name: {} } }) });
  const big = ctxOf({ 'user.schema.json': JSON.stringify({ properties: Object.fromEntries(['id', 'name', 'a', 'b', 'c', 'd', 'e', 'f'].map((k) => [k, {}])) }) });
  const c = contractCheck(small, big);
  assert.equal(c.status, 'kontrol edilmedi'); assert.match(c.reason, /aynı adlı ama ilgisiz/);
  assert.equal(contractCheck(coreCtx([]), toolCtx()).status, 'yok');
});

// ---------- identity / handoff_tracking / paywall_path (Task 3) ----------
const WEB_ROUTES = R([['POST', '/api/login'], ['POST', '/api/register'], ['GET', '/api/projects'], ['GET', '/api/projects/:id']]);
const NEXT = { frameworks: ['Next.js'] };
const HOST = 'app.famweb.dev';
const USER_SCHEMA = [{ name: 'User', created_in: 'server/prisma/schema.prisma:1' }];
const fam = (p, r, host = HOST) => {
  const fp = collectFacts(p.files, p.rd, p); const fr = collectFacts(r.files, r.rd, r);
  return { ctxs: { primary: p, related: r }, facts: { primary: fp, related: fr }, bridge: bridgeCheck(p, fp, r, fr, host) };
};
const famCheck = (fn, p, r) => { const x = fam(p, r); return fn(x.ctxs, x.facts, x.bridge); };
const webCtx = () => fixtureCtx('family-web', WEB_ROUTES, { stack: NEXT });
const mobileCtx = (schema = USER_SCHEMA, routes = R([['POST', '/signup'], ['GET', '/me']])) => fixtureCtx('family-mobile', routes, { schema });
const memCtx = (map, routes = [], schema = []) => ({ ...proj(map), routes, stack: { frameworks: [] }, schema });
const VAR_BRIDGE = { status: 'var', detail: { matched: [] } };
const NO_BRIDGE = { status: 'kontrol edilmedi', detail: { matched: [] } };
const chk = (fn, p, r, bridge = VAR_BRIDGE) => fn({ primary: p, related: r }, { primary: collectFacts(p.files, p.rd, p), related: collectFacts(r.files, r.rd, r) }, bridge);

test('kimlik: oauth çağrısı var', () => {
  const p = coreCtx(CORE_FULL); const r = toolCtx();
  const x = fam(p, r);
  const c = identityCheck(x.ctxs, x.facts, x.bridge);
  assert.equal(c.check, 'identity');
  assert.equal(c.status, 'var');
  assert.equal(c.detail.method, 'endpoint');
  assert.ok(c.evidence.every((e) => /^r1:/.test(e)) && c.evidence.length);
});

test('kimlik: mobil ana repoya login olur → var', () => {
  const x = fam(webCtx(), fixtureCtx('family-mobile-shared'));
  assert.equal(x.bridge.status, 'var');
  assert.equal(identityCheck(x.ctxs, x.facts, x.bridge).status, 'var');
});

test('kimlik: ortak kimlik sağlayıcı → var', () => {
  const pj = JSON.stringify({ dependencies: { '@clerk/nextjs': '5' } });
  const rj = JSON.stringify({ dependencies: { '@clerk/clerk-expo': '2' } });
  const c = chk(identityCheck, memCtx({ 'package.json': pj }), memCtx({ 'package.json': rj }));
  assert.equal(c.status, 'var');
  assert.equal(c.detail.method, 'provider');
});

test('kimlik: ayrı hesap yok', () => {
  const x = fam(webCtx(), mobileCtx());
  assert.equal(x.bridge.status, 'var');
  const c = identityCheck(x.ctxs, x.facts, x.bridge);
  assert.equal(c.status, 'yok');
  assert.ok(c.evidence.some((e) => /^r1:server\//.test(e)));
});

test('kimlik: istemcide yalnız kayıt ekranı varsa (sunucu yok) kontrol edilmedi', () => {
  const x = fam(webCtx(), mobileCtx(USER_SCHEMA, []));
  const c = identityCheck(x.ctxs, x.facts, x.bridge);
  assert.equal(c.status, 'kontrol edilmedi');
  assert.match(c.reason, /sunucu/);
});

test('kimlik: şemada users tablosu yoksa kontrol edilmedi', () => {
  const x = fam(webCtx(), mobileCtx([]));
  assert.equal(identityCheck(x.ctxs, x.facts, x.bridge).status, 'kontrol edilmedi');
});

test('kimlik: segment eşleşmesi (/devices, /api/tokens kimlik ucu değil)', () => {
  const p = { ...memCtx({}, R([['GET', '/devices'], ['GET', '/api/tokens'], ['GET', '/api/things']])) };
  const r = memCtx({ 'a.js': "const B = 'https://app.famweb.dev';\nfetch(`${B}/devices`);\nfetch(`${B}/api/tokens`);\nfetch(`${B}/api/things`);\n" }, R([['POST', '/signup']]), USER_SCHEMA);
  const x = fam(p, r);
  assert.equal(x.bridge.status, 'var');
  const c = identityCheck(x.ctxs, x.facts, x.bridge);
  assert.equal(c.status, 'yok');
});

test('kimlik: aynı tabana /login çağrısı (eşleşmese bile) kimlik sayılır', () => {
  const p = memCtx({}, R([['GET', '/api/a'], ['GET', '/api/b']]));
  const r = memCtx({ 'a.js': "const B = 'https://app.famweb.dev';\nfetch(`${B}/api/a`);\nfetch(`${B}/api/b`);\nfetch(`${B}/login`, { method: 'POST' });\n" }, R([['POST', '/signup']]), USER_SCHEMA);
  const x = fam(p, r);
  assert.equal(identityCheck(x.ctxs, x.facts, x.bridge).status, 'var');
});

test('kimlik: köprüsüz kimlik kontrol edilmedi', () => {
  const c = chk(identityCheck, webCtx(), mobileCtx(), NO_BRIDGE);
  assert.equal(c.status, 'kontrol edilmedi');
  assert.equal(c.reason, 'köprü kanıtlanmadı');
});

const analyticsSide = (map) => memCtx(map);
test('ölçüm: kapalı telemetri ölçüm değil', () => {
  const p = analyticsSide({ 'a.js': "import posthog from 'posthog-js';\nposthog.init('k');\nposthog.capture('x');\n", 'package.json': '{"dependencies":{"posthog-js":"1"}}' });
  const r = analyticsSide({ 'src/t.js': "const ANALYTICS_ENABLED = false;\nif (ANALYTICS_ENABLED) analytics.track('x');\n" });
  const c = chk(trackingCheck, p, r);
  assert.equal(c.status, 'yok');
  assert.equal(c.detail.related, 'kapalı');
  assert.equal(c.detail.primary, 'ölçülüyor');
});

test('ölçüm: .env bayrağı kapalı sayılmaz', () => {
  const r = analyticsSide({ '.env.example': 'TELEMETRY_ENABLED=false\n', 'src/t.js': "analytics.track('x');\n" });
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  assert.equal(chk(trackingCheck, p, r).detail.related, 'ölçülüyor');
});

test('ölçüm: env okumalı bayrak kapalı sayılmaz', () => {
  const r = analyticsSide({ 'src/t.js': "const ANALYTICS_ENABLED = process.env.X ?? false;\nanalytics.track('x');\n" });
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  assert.equal(chk(trackingCheck, p, r).detail.related, 'ölçülüyor');
});

test('ölçüm: boş track tek tanımsa kapalı; gerçek tanım yanında değil', () => {
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  const empty = chk(trackingCheck, p, analyticsSide({ 'src/t.js': "function track(name) {}\ntrack('x');\n" }));
  assert.equal(empty.detail.related, 'kapalı');
  assert.equal(empty.status, 'yok');
  const both = chk(trackingCheck, p, analyticsSide({ 'src/t.js': "function track(name) {}\n", 'src/u.js': "function track(name) { send(name); }\ntrack('x');\n" }));
  assert.notEqual(both.detail.related, 'kapalı');
});

test('ölçüm: bağımlılık var çağrı yok → bilinmiyor → kontrol edilmedi', () => {
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  const r = analyticsSide({ 'package.json': '{"dependencies":{"posthog-js":"1"}}', 'src/x.js': 'export const a = 1;\n' });
  const c = chk(trackingCheck, p, r);
  assert.equal(c.detail.related, 'bilinmiyor');
  assert.equal(c.status, 'kontrol edilmedi');
});

test('ölçüm: kapsanmayan dil → kontrol edilmedi', () => {
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  const r = analyticsSide({ 'App.swift': 'import UIKit\nclass A {}\n' });
  const c = chk(trackingCheck, p, r);
  assert.equal(c.detail.related, 'bilinmiyor');
  assert.equal(c.status, 'kontrol edilmedi');
});

test('ölçüm: iki taraf ölçülüyor + identify → var', () => {
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  const r = analyticsSide({ 'b.js': "analytics.track('x');\nanalytics.identify(user.id);\n" });
  const c = chk(trackingCheck, p, r);
  assert.equal(c.status, 'var');
  assert.ok(c.evidence.some((e) => e.startsWith('r1:')) && c.evidence.some((e) => e.startsWith('p:')));
});

test('ölçüm: iki taraf ölçülüyor ama ortak anahtar ipucu yok → kontrol edilmedi', () => {
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  const r = analyticsSide({ 'b.js': "analytics.track('x');\n" });
  assert.equal(chk(trackingCheck, p, r).status, 'kontrol edilmedi');
});

test('ölçüm: köprüsüz kontrol edilmedi', () => {
  const p = analyticsSide({ 'a.js': "analytics.track('y');\n" });
  const c = chk(trackingCheck, p, p, NO_BRIDGE);
  assert.equal(c.status, 'kontrol edilmedi');
  assert.equal(c.reason, 'köprü kanıtlanmadı');
});

test('ödeme: paywall var (plan_seat_limit iki tarafta)', () => {
  const x = fam(coreCtx(CORE_FULL), toolCtx());
  const c = paywallCheck(x.ctxs, x.facts, x.bridge);
  assert.equal(c.check, 'paywall_path');
  assert.equal(c.status, 'var');
  assert.deepEqual(c.detail.handled, ['plan_seat_limit']);
  assert.ok(c.evidence.some((e) => e.startsWith('p:')) && c.evidence.some((e) => e.startsWith('r1:src/errors.js')));
});

test('ödeme: başka yazımla anılan kod da sayılır', () => {
  const p = memCtx({ 's.js': "res.json({ code: 'plan_seat_limit' });\n" });
  for (const m of ['PLAN_SEAT_LIMIT', 'PlanSeatLimit', 'planSeatLimit', 'plan-seat-limit']) {
    assert.equal(chk(paywallCheck, p, memCtx({ 'x.js': `if (e === ${m}) {}\n` })).status, 'var', m);
  }
  assert.notEqual(chk(paywallCheck, p, memCtx({ 'x.js': 'const a = PlanSeatLimitReached;\n' })).status, 'var');
});

test('ödeme: paywall yok (köprü var, ilişkili anmıyor, 402 işleme yok)', () => {
  const p = memCtx({ 's.js': "res.status(402).json({ code: 'plan_seat_limit' });\n" });
  const c = chk(paywallCheck, p, memCtx({ 'x.js': 'export const a = 1;\n' }));
  assert.equal(c.status, 'yok');
  assert.deepEqual(c.detail.unhandled, ['plan_seat_limit']);
});

test('ödeme: genel 402 işleme kontrol edilmedi', () => {
  const p = memCtx({ 's.js': "res.json({ code: 'plan_seat_limit' });\n" });
  const c = chk(paywallCheck, p, memCtx({ 'x.js': 'if (res.status === 402) { showUpgrade(); }\nconst z = r.statusCode(402);\n' }));
  assert.equal(c.status, 'kontrol edilmedi');
  assert.match(c.reason, /402/);
});

test('ödeme: ana repoda hata kodu yok → kontrol edilmedi; köprüsüz de', () => {
  assert.equal(chk(paywallCheck, memCtx({ 's.js': 'a;\n' }), memCtx({ 'x.js': 'b;\n' })).status, 'kontrol edilmedi');
  const p = memCtx({ 's.js': "res.json({ code: 'plan_seat_limit' });\n" });
  const c = chk(paywallCheck, p, memCtx({}), NO_BRIDGE);
  assert.equal(c.reason, 'köprü kanıtlanmadı');
});

test('ödeme: ilişkili repoda okunamayan dosya varsa yok denmez', () => {
  const p = memCtx({ 's.js': "res.json({ code: 'plan_seat_limit' });\n" });
  const r = { files: ['big.js'], rd: () => null, routes: [], stack: { frameworks: [] }, schema: [] };
  assert.equal(chk(paywallCheck, p, r).status, 'kontrol edilmedi');
});

test('ödeme: hata kodu deseni', () => {
  const codes = (src) => facts({ 'a.js': src }).errorCodes.map((e) => e.code);
  assert.deepEqual(codes("throw new Err({ code: 'PLAN_LIMIT_REACHED' });\nclass PlanLimitExceeded extends Error {}\n").sort(), ['plan_limit_exceeded', 'plan_limit_reached']);
  assert.deepEqual(codes("x({ code: 'plan_id' }); y({ code: 'trial_ends_at' }); z({ code: 'rate_limit_exceeded' }); w({ code: 'upload_limit' });\n"), []);
});

// ---------- Task 4: terminology, panel_hops, suggestRole, analyzeFamily, familySignals ----------
import { terminologyCheck, panelHopsCheck, suggestRole, analyzeFamily, familySignals } from '../scripts/lib/family.mjs';

const T = (words, n = 2, lang = 'en') => words.flatMap((w) => Array.from({ length: n }, () => ({ text: `${w} ${w}`, lang })));
const COMMON = ['workspace', 'invoice', 'report', 'member', 'billing', 'project'];
const BRIDGE_VAR = (route) => ({ check: 'bridge', status: 'var', evidence: [], detail: { matched: [{ method: 'GET', path: route, route }], writes: false } });

test('terim: köprü kaynak adı ilişkili arayüzde yok → yok (board vs workspace)', () => {
  const ptx = T([...COMMON, 'board', 'metric', 'channel', 'folder', 'account'], 2);
  const rtx = T([...COMMON, 'metric', 'channel', 'folder', 'account', 'tenant'], 2);
  const c = terminologyCheck({ primaryTexts: ptx, relatedTexts: rtx, bridge: BRIDGE_VAR('/v2/boards/:p/exports'), glossary: [] });
  assert.equal(c.check, 'terminology'); assert.equal(c.status, 'yok');
  assert.equal(c.detail.drift[0].resource, 'board'); assert.equal(c.detail.drift[0].primary_term, 'board');
  assert.ok(Array.isArray(c.detail.drift[0].related_top));
});

test('terim: tüm köprü kaynak adları ilişkili arayüzde geçiyor → var', () => {
  const ptx = T([...COMMON, 'board', 'metric', 'channel', 'folder'], 2);
  const rtx = T([...COMMON, 'board', 'metric', 'channel', 'folder'], 2);
  assert.equal(terminologyCheck({ primaryTexts: ptx, relatedTexts: rtx, bridge: BRIDGE_VAR('/v2/boards'), glossary: [] }).status, 'var');
});

test('terim: sözlük eşanlamı simetrik', () => {
  const ptx = T([...COMMON, 'board', 'metric', 'channel', 'folder', 'account'], 2);
  const rtx = T([...COMMON, 'metric', 'channel', 'folder', 'account', 'tenant'], 2);
  const br = BRIDGE_VAR('/v2/boards');
  assert.equal(terminologyCheck({ primaryTexts: ptx, relatedTexts: rtx, bridge: br, glossary: [] }).status, 'yok');
  assert.equal(terminologyCheck({ primaryTexts: ptx, relatedTexts: rtx, bridge: br, glossary: [['board', 'tenant']] }).status, 'var');
  assert.equal(terminologyCheck({ primaryTexts: ptx, relatedTexts: rtx, bridge: br, glossary: [['tenant', 'board']] }).status, 'var');
});

test('terim: ilgisiz sözlükler, az metin, ortak dil yok, köprüsüz → kontrol edilmedi', () => {
  const a = T(['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet', 'board']);
  const b = T(['kilo', 'lima', 'mike', 'november', 'oscar', 'papa', 'quebec', 'romeo', 'sierra', 'tango', 'uniform']);
  const br = BRIDGE_VAR('/v2/boards');
  assert.equal(terminologyCheck({ primaryTexts: a, relatedTexts: b, bridge: br, glossary: [] }).status, 'kontrol edilmedi');
  assert.match(terminologyCheck({ primaryTexts: a, relatedTexts: b, bridge: br, glossary: [] }).reason, /ortak/);
  assert.equal(terminologyCheck({ primaryTexts: T(['board', 'report']), relatedTexts: T(['board', 'report']), bridge: br, glossary: [] }).status, 'kontrol edilmedi');
  assert.equal(terminologyCheck({ primaryTexts: a, relatedTexts: T(['tablo'], 3, 'tr'), bridge: br, glossary: [] }).status, 'kontrol edilmedi');
  const same = T([...COMMON, 'board', 'metric', 'channel', 'folder']);
  const nb = terminologyCheck({ primaryTexts: same, relatedTexts: same, bridge: { check: 'bridge', status: 'kontrol edilmedi' }, glossary: [] });
  assert.equal(nb.status, 'kontrol edilmedi');
});

test('panel_hops: ana host\'a beş biçim, üçüncü taraf sayılmaz, host yoksa kontrol edilmedi', () => {
  const f = facts({
    'a.html': '<a href="https://app.famweb.dev/billing/upgrade">x</a>\n<a href="https://other.com/x">y</a>\n',
    'b.js': "openExternal('https://app.famweb.dev/projects/42');\nwindow.open('https://app.famweb.dev/settings');\nLinking.openURL('https://app.famweb.dev/a/b');\n",
    'c.dart': "launchUrl(Uri.parse('https://app.famweb.dev/plans'));\n",
  });
  const c = panelHopsCheck(f, 'app.famweb.dev');
  assert.equal(c.check, 'panel_hops'); assert.equal(c.status, 'var');
  assert.equal(c.detail.targets.length, 5);
  assert.ok(c.detail.targets.includes('/projects/:p') || c.detail.targets.includes('/projects/42'));
  assert.ok(c.evidence.every((e) => e.startsWith('r1:')));
  assert.ok(!c.detail.targets.some((t) => /other/.test(t)));
  assert.equal(panelHopsCheck(f, null).status, 'kontrol edilmedi');
  assert.equal(panelHopsCheck(f, 'nowhere.dev').status, 'kontrol edilmedi');
  assert.notEqual(panelHopsCheck(f, null).reason, panelHopsCheck(f, 'nowhere.dev').reason);
});

const WS = (o = {}) => ({ product_modes: { modes: [] }, stack: { frameworks: [] }, panel_surfaces: { pages: [] }, surfaces: { panel: { count: 0 } }, routes: { count: 0, web: [], api: [] }, _files: [], ...o });
const RL = (map) => ({ rd: (f) => map[f] ?? null });
const VARW = { bridge: { status: 'var' }, bridgeWrites: true };

test('rol: mobil → companion; Electron/Tauri + yazma köprüsü → feeder', () => {
  assert.equal(suggestRole(WS({ product_modes: { modes: [{ mode: 'mobile' }] } }), {}, { bridge: { status: 'var' }, bridgeWrites: false }), 'companion');
  assert.equal(suggestRole(WS({ stack: { frameworks: ['Electron'] } }), {}, { ...VARW, rd: () => null }), 'feeder');
  assert.equal(suggestRole(WS({ _files: ['src-tauri/tauri.conf.json'] }), {}, { ...VARW, rd: () => null }), 'feeder');
  assert.equal(suggestRole(WS({ stack: { frameworks: ['Electron'] } }), {}, { bridge: { status: 'var' }, bridgeWrites: false, rd: () => null }), null);
  assert.equal(suggestRole(WS({ panel_surfaces: { pages: [{ file: 'a' }] } }), {}, { ...VARW, rd: () => null }), 'feeder');
});

test('rol: Expo package.json main sdk değildir; bin + köprü → sdk; admin rotaları → admin; hiçbiri → null', () => {
  const files = ['package.json'];
  const expo = RL({ 'package.json': '{"name":"x","main":"expo/AppEntry.js","dependencies":{"expo":"1"}}' });
  assert.equal(suggestRole(WS({ _files: files }), {}, { bridge: { status: 'var' }, bridgeWrites: false, rd: expo.rd }), null);
  const bin = RL({ 'package.json': '{"name":"cli","bin":{"cli":"./cli.js"}}' });
  assert.equal(suggestRole(WS({ _files: files }), {}, { bridge: { status: 'var' }, bridgeWrites: false, rd: bin.rd }), 'sdk');
  assert.equal(suggestRole(WS({ _files: files }), {}, { bridge: { status: 'kontrol edilmedi' }, bridgeWrites: false, rd: bin.rd }), null);
  const lib = RL({ 'package.json': '{"name":"lib","exports":"./i.js"}' });
  assert.equal(suggestRole(WS({ _files: files }), {}, { bridge: { status: 'var' }, bridgeWrites: false, rd: lib.rd }), 'sdk');
  const priv = RL({ 'package.json': '{"name":"lib","private":true,"exports":"./i.js"}' });
  assert.equal(suggestRole(WS({ _files: files }), {}, { bridge: { status: 'var' }, bridgeWrites: false, rd: priv.rd }), null);
  assert.equal(suggestRole(WS({ _files: ['sdk/package.json'] }), {}, { bridge: { status: 'var' }, bridgeWrites: false, rd: () => null }), 'sdk');
  const adm = WS({ routes: { count: 3, web: [{ method: 'get', path: '/admin/users' }, { method: 'get', path: '/internal/jobs' }], api: [{ method: 'get', path: '/staff/x' }, { method: 'get', path: '/open' }] } });
  assert.equal(suggestRole(adm, {}, { bridge: { status: 'kontrol edilmedi' }, bridgeWrites: false, rd: () => null }), 'admin');
  assert.equal(suggestRole(WS(), {}, { bridge: { status: 'var' }, bridgeWrites: false, rd: () => null }), null);
});

// ---- analyzeFamily ----
const CORE_ROUTES = R([['GET', '/v2/boards'], ['POST', '/v2/boards/:id/exports'], ['POST', '/oauth/token'], ['POST', '/register'], ['GET', '/health']]);
const sideOf = (name, routes, extra = {}) => { const c = fixtureCtx(name, routes, extra); return { ws: WS(), ctx: c, facts: collectFacts(c.files, c.rd, c), texts: [] }; };
const NAMES = ['bridge', 'contract', 'identity', 'handoff_tracking', 'paywall_path', 'terminology', 'panel_hops'];

test('analyzeFamily: köprü yok → 6 kontrol kontrol edilmedi + kapsam; 7 kontrol sabit sırada', () => {
  const p = sideOf('family-web', R([['GET', '/x']]));
  const r = sideOf('family-core', R([['GET', '/y']]));
  const fam = analyzeFamily({ index: 1, primary: p, related: { ...r, role: null, role_source: null }, url: null, glossary: [] });
  assert.equal(fam.label, 'r1');
  assert.deepEqual(fam.checks.map((c) => c.check), NAMES);
  assert.equal(fam.checks[0].status, 'kontrol edilmedi');
  for (const c of fam.checks.filter((x) => x.check !== 'bridge' && x.check !== 'panel_hops')) assert.equal(c.status, 'kontrol edilmedi');
  const parts = fam.coverage.skipped.map((s) => s.part);
  for (const n of ['bridge', 'contract', 'identity', 'handoff_tracking', 'paywall_path', 'terminology']) assert.ok(parts.includes(`family:${n}`), n);
  assert.equal(new Set(fam.coverage.skipped.map((s) => `${s.part}|${s.reason}`)).size, fam.coverage.skipped.length);
  assert.equal(fam.role, null); assert.equal(fam.role_source, 'bilinmiyor');
});

test('analyzeFamily: core ↔ tool, öneklar ve rol kaynağı', () => {
  const p = sideOf('family-core', CORE_ROUTES);
  const t = sideOf('family-tool', []);
  t.ws = WS({ stack: { frameworks: ['Electron'] } });
  const mk = (role, role_source) => analyzeFamily({ index: 1, primary: p, related: { ...t, role, role_source }, url: null, glossary: [] });
  const g = mk(null, null);
  assert.equal(g.checks[0].status, 'var');
  assert.equal(g.role, 'feeder'); assert.equal(g.role_source, 'tahmin');
  assert.equal(g.checks.find((c) => c.check === 'contract').status, 'yok');
  for (const c of g.checks) for (const e of c.evidence) assert.match(e, /^(p|r1):/);
  assert.ok(g.checks.some((c) => c.evidence.some((e) => e.startsWith('r1:'))));
  const u = mk('sdk', 'kullanıcı');
  assert.equal(u.role, 'sdk'); assert.equal(u.role_source, 'kullanıcı');
  assert.equal(analyzeFamily({ index: 2, primary: p, related: { ...t, role: null, role_source: null }, url: null, glossary: [] }).label, 'r2');
});

// ---- familySignals ----
const mkc = (check, status, extra = {}) => ({ check, status, evidence: [], ...extra });
const FAM = (over = {}, checks = {}) => ({
  label: 'r1', role: 'feeder', role_source: 'kullanıcı', coverage: { skipped: [] },
  checks: NAMES.map((n) => checks[n] || mkc(n, 'kontrol edilmedi')), ...over,
});
const run = (fams, opts) => { const out = []; familySignals(fams, (id, sev, text, evidence) => out.push({ id, sev, text, evidence }), opts); return out; };

test('sinyal: ilgisiz ya da kontrol edilmedi → sinyal yok', () => {
  assert.deepEqual(run([FAM()]), []);
  assert.deepEqual(run([FAM({}, { bridge: mkc('bridge', 'var', { detail: { unmatched: [], matched: [] } }), contract: mkc('contract', 'var'), identity: mkc('identity', 'var') })]), []);
});

test('sinyal: altı sinyal çıkar', () => {
  const fam = FAM({}, {
    bridge: mkc('bridge', 'var', { detail: { unmatched: [{ method: 'GET', path: '/teams', file: 'a.js', line: 3 }], adapter_complete: true } }),
    contract: mkc('contract', 'yok', { evidence: ['p:openapi.yaml:1'], detail: { only_primary: [], only_related: ['x'] } }),
    identity: mkc('identity', 'yok'), handoff_tracking: mkc('handoff_tracking', 'yok'),
    paywall_path: mkc('paywall_path', 'yok'), terminology: mkc('terminology', 'yok'),
  });
  const s = Object.fromEntries(run([fam]).map((x) => [x.id, x]));
  assert.deepEqual(Object.keys(s).sort(), ['family-contract-drift', 'family-handoff-untracked', 'family-paywall-unhandled', 'family-route-missing', 'family-second-signup', 'family-term-drift']);
  assert.equal(s['family-route-missing'].sev, 2); assert.equal(s['family-contract-drift'].sev, 2);
  assert.equal(s['family-second-signup'].sev, 2); assert.equal(s['family-handoff-untracked'].sev, 2);
  assert.equal(s['family-paywall-unhandled'].sev, 1); assert.equal(s['family-term-drift'].sev, 1);
  assert.equal(typeof s['family-route-missing'].evidence, 'string');
});

test('sinyal: önem kuralları (adapter_complete, only_related, feeder/companion)', () => {
  const br = (ac) => mkc('bridge', 'var', { detail: { unmatched: [{ method: 'GET', path: '/t', file: 'a', line: 1 }], adapter_complete: ac } });
  assert.equal(run([FAM({}, { bridge: br(false) })])[0].sev, 1);
  const cd = (o) => mkc('contract', 'yok', { detail: { only_primary: ['a'], only_related: o } });
  assert.equal(run([FAM({}, { contract: cd([]) })])[0].sev, 1);
  assert.equal(run([FAM({}, { contract: cd(['b']) })])[0].sev, 2);
  const id = mkc('identity', 'yok');
  assert.equal(run([FAM({ role: 'admin' }, { identity: id })])[0].sev, 1);
  assert.equal(run([FAM({ role: 'companion' }, { identity: id })])[0].sev, 2);
  assert.equal(run([FAM({ role: 'sdk' }, { identity: id })])[0].sev, 1);
});

test('sinyal: tahmin ve bilinmiyor rolde önem 1 + doğrula', () => {
  for (const src of ['tahmin', 'bilinmiyor']) {
    const s = run([FAM({ role_source: src }, { handoff_tracking: mkc('handoff_tracking', 'yok') })])[0];
    assert.equal(s.sev, 1); assert.match(s.text, /doğrula$/);
  }
  const u = run([FAM({}, { handoff_tracking: mkc('handoff_tracking', 'yok') })])[0];
  assert.equal(u.sev, 2); assert.doesNotMatch(u.text, /doğrula$/);
});

test('sinyal: iki ilişkili repoda aynı sinyal → tek sinyal, birleşik kanıt, en yüksek önem', () => {
  const a = FAM({ label: 'r1' }, { paywall_path: mkc('paywall_path', 'yok', { evidence: ['p:a.js:1', 'r1:b.js:2'] }), handoff_tracking: mkc('handoff_tracking', 'yok', { evidence: ['r1:x.js:1'] }) });
  const b = FAM({ label: 'r2', role_source: 'tahmin' }, { paywall_path: mkc('paywall_path', 'yok', { evidence: ['p:a.js:1', 'r2:c.js:3'] }), handoff_tracking: mkc('handoff_tracking', 'yok', { evidence: ['r2:y.js:1'] }) });
  const out = run([a, b]);
  assert.equal(out.filter((x) => x.id === 'family-paywall-unhandled').length, 1);
  const pw = out.find((x) => x.id === 'family-paywall-unhandled');
  assert.ok(pw.evidence.includes('r1:b.js:2') && pw.evidence.includes('r2:c.js:3'));
  assert.equal(pw.evidence.split('p:a.js:1').length, 2);
  const h = out.find((x) => x.id === 'family-handoff-untracked');
  assert.equal(h.sev, 2); assert.doesNotMatch(h.text, /doğrula$/);
  assert.ok(h.evidence.includes('r1:x.js:1') && h.evidence.includes('r2:y.js:1'));
});

test('sinyal: no-conversion-events varken handoff metni anar', () => {
  const f = FAM({}, { handoff_tracking: mkc('handoff_tracking', 'yok') });
  assert.doesNotMatch(run([f])[0].text, /no-conversion-events/);
  assert.match(run([f], { primarySignals: [{ id: 'no-conversion-events' }] })[0].text, /no-conversion-events/);
  assert.match(run([f], { primarySignals: ['no-conversion-events'] })[0].text, /no-conversion-events/);
});

test('perf: yalnız ilgili dosyalar okunur, uzun satır doğrusal taranır', () => {
  const map = { 'blob.gz': 'x'.repeat(300 * 1024), 'logo.png': 'y', 'app.js': "fetch('/ok')", '.env.example': 'A_URL=http://h.x.dev', 'package.json': '{}', 'v.html': '<a href="https://a.x.dev/p">x</a>' };
  const seen = [];
  const files = Object.keys(map).sort();
  const f = collectFacts(files, (x) => { seen.push(x); return map[x] ?? null; });
  assert.deepEqual(seen.filter((x) => x === 'blob.gz' || x === 'logo.png'), []);
  assert.deepEqual(f.calls.map((c) => c.path), ['/ok']);
  assert.equal(f.opens.length, 1);
  assert.deepEqual(f.skipped, []);
  const big = collectFacts(['x.js'], () => `fetch('/a');${'a'.repeat(6000)}`);
  assert.deepEqual(big.calls, []);
});

test('r2-1: test/benchmark/fixture dosyalarındaki çağrı ve tabanlar toplanmaz', () => {
  const f = facts({
    'src/x.test.ts': "fetch('https://a.x.dev/v1/one');",
    'benchmarks/a/smoke-test.mjs': "fetch('https://a.x.dev/v1/two');",
    'src/__mocks__/m.ts': "fetch('/three'); const BASE_URL = 'https://t.x.dev';",
    'e2e/a.ts': "fetch('/four')", 'src/a.stories.tsx': "fetch('/five')", 'tools/smoke_test.js': "fetch('/six')",
    'src/real.ts': "fetch('https://a.x.dev/v1/real');",
  });
  assert.deepEqual(f.calls.map((c) => c.path), ['/v1/real']);
  assert.equal(f.bases.some((b) => b.name === 'BASE_URL'), false);
});

test('r2-2: tümü :p olan rota eşleşmez; tümü :p olan çağrı aday değildir', () => {
  const p = mem({ 'server.js': 'x' }, [{ method: 'GET', path: '/{slug}', file: 's.js' }, { method: 'GET', path: '/{a}/{b}', file: 's.js' }, { method: 'GET', path: '/api/v1/me', file: 's.js' }]);
  const r = mem({ 'src/a.ts': "const api = axios.create({ baseURL: 'https://x.dev/api/v1' });\nfetch('https://x.dev/get-session');\nfetch('https://x.dev/saglik');\napi.get('/me');\nfetch(`https://x.dev/${a}/${b}`);" });
  const b = bridgeCheck(p.c, p.f, r.c, r.f, 'x.dev');
  assert.deepEqual(b.detail.matched.map((m) => m.path), ['/me']);
  assert.equal(b.detail.matched[0].route, '/api/v1/me');
  assert.ok(!b.detail.unmatched.some((u) => u.path === '/:p/:p'));
});

test('r2-3: yerel istek sarmalayıcıları', () => {
  const f = facts({
    'src/client/client.ts': [
      "function apiRoot(b: string) { return b + '/api/v1'; }",
      'async function request<T>(path: string, schema: unknown, status: number, opts?: any) {',
      '  const root = apiRoot(process.env.APP_BASE);',
      '  const res = await fetch(`${root}${path}`, opts);',
      '  return res;',
      '}',
      "function other(name: string) { return name + '/x'; }",
      "export const me = () => request('/me', null, 200);",
      "export const create = () => request<Site>('/sites/create', null, 201, { method: 'POST' });",
      "export const dev = () => request(\"/auth/device\", null, 200, { method: 'POST', body: '' });",
      "other('/not-a-call');",
    ].join('\n'),
    'src/features/b.ts': "request('/team', null, 200);",
  });
  const by = (p) => f.calls.find((c) => c.path === p);
  assert.ok(by('/me').base && by('/sites/create').base && by('/auth/device').base);
  assert.deepEqual([by('/me').method, by('/sites/create').method, by('/auth/device').method], ['GET', 'POST', 'POST']);
  assert.equal(by('/me').base, by('/team').base);
  assert.equal(by('/not-a-call'), undefined);
});

test('r2-3: fetch içermeyen yerel işlev sarmalayıcı değildir', () => {
  const f = facts({ 'src/a.ts': "function request(path) { return path + '/x'; }\nrequest('/y');" });
  assert.deepEqual(f.calls, []);
});

test('r3: TS generikli, çok satırlı, enjekte fetch ve apiRoot soneki', () => {
  const filler = Array.from({ length: 30 }, (_, i) => `  const step${i} = ${i};`).join('\n');
  const src = [
    "function apiRoot(b: string): string { const r = b.replace(/\\/+$/, ''); return r.endsWith('/api/v2') ? r : r + '/api/v2'; }",
    'const root = apiRoot(opts.baseUrl);',
    'async function request<T>(',
    '  path: string,',
    '  schema: unknown,',
    ') {',
    filler,
    '  const res = await (opts.fetchImpl ?? globalThis.fetch)(root + path, { method });',
    '  return res;',
    '}',
    "export const me = () => request('/me', s);",
    "export const create = () => request('/boards/create', s, 200, { method: 'POST' });",
  ].join('\n');
  const rf = mem({ 'src/client/client.ts': src });
  const by = (p) => rf.f.calls.find((c) => c.path === p);
  assert.deepEqual([by('/me').base, by('/me').method, by('/boards/create').base, by('/boards/create').method], ['apiRoot', 'GET', 'apiRoot', 'POST']);
  const b = rf.f.bases.find((x) => x.name === 'apiRoot');
  assert.deepEqual([b.value, b.path], [null, '/api/v2']);
  const p = mem({ 'server.js': 'x' }, [{ method: 'GET', path: '/api/v2/me', file: 's.js' }, { method: 'POST', path: '/api/v2/boards/create', file: 's.js' }]);
  assert.equal(bridgeCheck(p.c, p.f, rf.c, rf.f, 'x.dev').status, 'var');
});

test('r3: ok işlev generiği ve this.fetchFn / fetchImpl kalıpları', () => {
  const f1 = facts({ 'a.ts': "const request = async <T,>(path: string, o?: any) => {\n  return this.fetchFn(base + path);\n};\nrequest('/a');" });
  assert.deepEqual(f1.calls.map((c) => [c.path, c.base]), [['/a', 'base']]);
  const f2 = facts({ 'a.ts': "function call(url: string) {\n  return fetchImpl(`${root}${url}`);\n}\ncall('/b');" });
  assert.deepEqual(f2.calls.map((c) => [c.path, c.base]), [['/b', 'root']]);
  assert.deepEqual(facts({ 'a.ts': "function call(url: string) { return sender(`${root}${url}`); }\ncall('/c');" }).calls, []);
});

test('bridge: rota daha uzunsa çağrı rotanın sonuyla eşleşir (bilinen önek)', () => {
  const rel = (src) => mem({ 'src/a.js': src });
  const run = (src, routes) => { const prim = mem({ 'a.js': '' }, R(routes.map((r) => ['GET', r])), EXPRESS); const r = rel(src); return bridgeCheck(prim.c, prim.f, r.c, r.f, 'app.famweb.dev'); };
  const withBase = "const api = axios.create({ baseURL: process.env.API_URL });\n";
  const a = run(`${withBase}api.get('/me');\napi.get('/other');`, ['/api/v1/me']);
  assert.equal(a.detail.matched.length, 1); assert.equal(a.detail.matched[0].route, '/api/v1/me'); assert.equal(a.detail.matched[0].prefix, '/api/v1'); assert.equal(a.detail.prefix, '/api/v1');
  const b = run(`${withBase}api.get('/sites');`, ['/api/v1/sites', '/admin/sites']);
  assert.deepEqual(b.detail.matched.map((m) => m.route), ['/api/v1/sites']);
  const c = run(`${withBase}api.get('/me');`, ['/internal/me']);
  assert.deepEqual(c.detail.matched, []);
  const d = run(`${withBase}api.get('/:p');`, ['/api/v1/:p']);
  assert.deepEqual(d.detail.matched, []);
  // tabansız göreli çağrı bu yönde eşleşmez
  const e = run("fetch('/me');", ['/api/v1/me']);
  assert.deepEqual(e.detail.matched, []);
});

test('wrapper tabanı: aynı adlı birden çok const root arasında sarmalayıcıdan önceki en yakını', () => {
  const src = [
    'function apiRoot(b){ const root = b.trim(); return root + \'/api/v1\'; }',
    'const root = apiRoot(opts.baseUrl);',
    'async function request(path) { return fetch(root + path); }',
    "request('/me');",
  ].join('\n');
  const f = facts({ 'src/api.js': src });
  assert.ok(f.bases.some((b) => b.name === 'apiRoot'));
  assert.ok(!f.bases.some((b) => b.name === 'trim'));
  assert.equal(f.calls.find((c) => c.path === '/me')?.base, 'apiRoot');
});

test('r5: birleştirilmiş yol argümanları parametre segmenti olur', () => {
  const src = [
    'function request(path, schema) { return fetch(`${root}${path}`); }',
    'request("/deployments/" + id(deploymentId) + "/cancel", s);',
    'request("/boards/" + boardId, s);',
    'request("/log?after=" + n);',
    'request("/v" + n + "/x", s);',
    "request('/plain', s);",
  ].join('\n');
  const f = facts({ 'src/c.ts': src });
  const paths = f.calls.map((c) => c.path);
  assert.ok(paths.includes('/deployments/:p/cancel') && paths.includes('/boards/:p') && paths.includes('/log') && paths.includes('/plain'));
  const partial = f.calls.find((c) => c.partial);
  assert.equal(partial.path, '/v'); assert.equal(f.calls.filter((c) => c.partial).length, 1);
  assert.equal(f.calls.find((c) => c.path === '/boards/:p').partial, undefined);
});

test('r5: kısmi çağrı unmatched listesine girmez ama eşleşebilir', () => {
  const rf = mem({ 'src/c.ts': 'function request(path) { return fetch(`${root}${path}`); }\nrequest("/v" + n + "/x");\nrequest("/api/me" + n);\nrequest("/api/other");\nrequest("/api/more");' });
  const p = mem({ 'server.js': 'x' }, [{ method: 'GET', path: '/api/me', file: 's.js' }, { method: 'GET', path: '/api/team', file: 's.js' }]);
  const b = bridgeCheck(p.c, p.f, rf.c, rf.f, 'x.dev');
  assert.ok(!b.detail.unmatched.some((u) => u.path === '/v'));
  assert.ok(b.detail.matched.some((m) => m.path === '/api/me'));
});
