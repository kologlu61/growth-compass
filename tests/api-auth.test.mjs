import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unauthApiRoutes } from '../scripts/lib/api-auth.mjs';

const R = (path, file) => ({ method: 'handler', path, file, kind: 'api' });
const BODY_USER = 'export async function POST(req) { const { userId, text } = await req.json(); await db.insert({ user_id: userId, text }); }\n';

test('oturum kontrolü olmayan ve kimliği gövdeden alan rota işaretlenir', () => {
  const map = { 'src/app/api/summarize/route.ts': BODY_USER };
  const r = unauthApiRoutes({ routes: [R('/api/summarize', 'src/app/api/summarize/route.ts')], rd: (f) => map[f], files: Object.keys(map) });
  assert.deepEqual(r.items.map((x) => x.path), ['/api/summarize']);
});

test('oturum kontrolü olan, webhook olan ya da kimliği gövdeden almayan rota işaretlenmez', () => {
  const map = {
    'a/route.ts': 'const s = await getServerSession(); ' + BODY_USER,
    'b/route.ts': BODY_USER,
    'c/route.ts': 'export async function GET() { return Response.json({ ok: 1 }) }',
  };
  const r = unauthApiRoutes({ routes: [R('/api/a', 'a/route.ts'), R('/api/stripe/webhook', 'b/route.ts'), R('/api/c', 'c/route.ts')], rd: (f) => map[f], files: Object.keys(map) });
  assert.deepEqual(r.items, []);
});

test('API rotalarını kapsayan middleware varsa sinyal değil kapsam notu', () => {
  const map = { 'src/app/api/x/route.ts': BODY_USER, 'src/middleware.ts': "export const config = { matcher: ['/api/:path*'] }" };
  const r = unauthApiRoutes({ routes: [R('/api/x', 'src/app/api/x/route.ts')], rd: (f) => map[f], files: Object.keys(map) });
  assert.equal(r.items.length, 0);
  assert.equal(r.candidates_behind_middleware.length, 1);
  assert.ok(r.coverage.skipped.some((s) => s.part === 'api:auth'));
});
