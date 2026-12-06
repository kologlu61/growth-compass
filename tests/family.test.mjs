import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseRelatedArg, normPath, collectFacts } from '../scripts/lib/family.mjs';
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
  assert.deepEqual([m.calls[0].method, m.calls[0].path, m.calls[0].base, m.calls[0].host], ['POST', '/signup', 'API', 'localhost']);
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
