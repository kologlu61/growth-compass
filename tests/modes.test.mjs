import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isEvidencePath, normName, columnsOf, detectModes, extractRoles } from '../scripts/lib/modes.mjs';
import { scan } from './helpers.mjs';

// Bellek içi proje: { 'yol': 'içerik' } -> { files, rd }
const proj = (map) => ({ files: Object.keys(map).sort(), rd: (f) => map[f] ?? null });
// Committed fixture klasörünü oku (salt okunur).
function fromFixture(name) {
  const base = path.resolve('tests/fixtures', name); const map = {};
  const walk = (rel) => { for (const e of fs.readdirSync(path.join(base, rel), { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(r); else map[r] = fs.readFileSync(path.join(base, r), 'utf8'); } };
  walk('');
  return proj(map);
}
const stackOf = (frameworks = [], languages = []) => ({ frameworks, languages });
const run = (p, extra = {}) => detectModes({ files: p.files, rd: p.rd, routes: [], stack: stackOf(), schema: [], roles: [], i18n: { languages: [], locales: [], unparsed: [] }, panelCoverage: { skipped: [] }, ...extra });
const modeOf = (r, m) => r.modes.find((x) => x.mode === m);
const API_ONLY = { skipped: [{ part: 'all', reason: 'panel yok (API-only)' }] };

test('isEvidencePath: kanıt dışı klasörler', () => {
  for (const f of ['tests/a.js', 'src/__tests__/a.js', 'spec/a.rb', 'tests/fixtures/x/openapi.yaml', 'examples/sdk/package.json', 'samples/a', 'e2e/a.ts', 'node_modules/x/a.js', 'vendor/a.php', 'dist/a.js', 'build/a.js', 'apps/web/fixtures/a.json']) assert.equal(isEvidencePath(f), false, f);
  for (const f of ['src/a.js', 'openapi.yaml', 'testing/a.js', 'apps/mobile/pubspec.yaml', 'latest/a.js']) assert.equal(isEvidencePath(f), true, f);
});

test('normName: camelCase, çoğul ve büyük/küçük harf duyarsız', () => {
  assert.equal(normName('ApiKeys'), 'api_key');
  assert.equal(normName('api_keys'), 'api_key');
  assert.equal(normName('ApiKey'), 'api_key');
  assert.equal(normName('access_keys'), 'access_key');
  assert.equal(normName('personal_access_tokens'), 'personal_access_token');
  assert.equal(normName('status'), 'status');
  assert.equal(normName('categories'), 'category');
});

test('columnsOf: Laravel, Prisma, Django, SQL', () => {
  const p = proj({
    'database/migrations/2024_01_01_create_api_keys_table.php': "<?php Schema::create('api_keys', function (Blueprint $table) {\n $table->id();\n $table->foreignId('user_id');\n $table->string('provider');\n $table->timestamps();\n});\nSchema::create('other', function ($t) { $t->string('zzz'); });",
    'prisma/schema.prisma': 'model ApiKey {\n  id String @id\n  userId String\n  @@index([userId])\n}\nmodel Other {\n  nope String\n}',
    'app/models.py': 'class Token(models.Model):\n    owner = models.ForeignKey(User)\n    secret = models.CharField(max_length=10)\n\nclass Other(models.Model):\n    nope = models.IntegerField()\n',
    'db/schema.sql': 'CREATE TABLE api_keys (\n  id INT PRIMARY KEY,\n  key_hash VARCHAR(64) NOT NULL,\n  amount DECIMAL(10,2),\n  PRIMARY KEY (id)\n);\nCREATE TABLE other (nope INT);',
  });
  const schema = [
    { name: 'api_keys', created_in: 'database/migrations/2024_01_01_create_api_keys_table.php' },
    { name: 'ApiKey', created_in: 'prisma/schema.prisma:1' },
    { name: 'Token', created_in: 'app/models.py:1' },
    { name: 'sql_keys', created_in: 'db/schema.sql' },
  ];
  assert.deepEqual(columnsOf('api_keys', schema, p.rd), ['id', 'user_id', 'provider']);
  assert.deepEqual(columnsOf('ApiKeys', [schema[1]], p.rd), ['id', 'userId']);
  assert.deepEqual(columnsOf('Token', schema, p.rd), ['owner', 'secret']);
  assert.deepEqual(columnsOf('api_keys', [{ name: 'api_keys', created_in: 'db/schema.sql' }], p.rd), ['id', 'key_hash', 'amount']);
  assert.deepEqual(columnsOf('yok', schema, p.rd), []);
});

test('api-only fixture -> api yüksek', () => {
  const p = fromFixture('api-only');
  const r = run(p, {
    stack: stackOf(['Express'], ['javascript/typescript']),
    schema: [{ name: 'ApiKey', created_in: 'prisma/schema.prisma:1' }],
    routes: [{ method: 'get', path: '/v1/invoices', file: 'src/server.js:2', kind: 'web' }],
    panelCoverage: API_ONLY,
  });
  const api = modeOf(r, 'api');
  assert.equal(api.confidence, 'yüksek');
  const types = api.evidence.map((e) => e.type);
  for (const t of ['key_table', 'sdk', 'openapi', 'ui_less']) assert.ok(types.includes(t), t);
  assert.equal(api.evidence.find((e) => e.type === 'key_table').strength, 'güçlü');
});

test('api: yalnız anahtar modeli + openapi -> orta', () => {
  const p = proj({ 'openapi.yaml': 'openapi: 3.0.0', 'prisma/schema.prisma': 'model ApiKey {\n id String @id\n}' });
  const api = modeOf(run(p, { schema: [{ name: 'ApiKey', created_in: 'prisma/schema.prisma:1' }] }), 'api');
  assert.equal(api.confidence, 'orta');
});

test('spa arka ucu api değil', () => {
  const p = proj({ 'openapi.yaml': 'openapi: 3.0.0', 'routes/api.php': '<?php', 'database/migrations/a_create_personal_access_tokens_table.php': "<?php Schema::create('personal_access_tokens', function ($t) { $t->string('name'); });" });
  const routes = ['/api/a', '/api/b', '/api/c'].map((x) => ({ method: 'get', path: x, file: 'routes/api.php:1', kind: 'api' }));
  const r = run(p, { routes, stack: stackOf(['Laravel']), schema: [{ name: 'personal_access_tokens', created_in: 'database/migrations/a_create_personal_access_tokens_table.php' }] });
  assert.equal(modeOf(r, 'api'), undefined);
});

test('byo anahtar tablosu api değil', () => {
  const p = proj({ 'openapi.yaml': 'x', 'database/migrations/a_create_api_keys_table.php': "<?php Schema::create('api_keys', function ($t) { $t->string('provider'); $t->text('encrypted_key'); });" });
  const r = run(p, { schema: [{ name: 'api_keys', created_in: 'database/migrations/a_create_api_keys_table.php' }], panelCoverage: API_ONLY });
  assert.equal(modeOf(r, 'api'), undefined, 'üçüncü taraf anahtar deposu güçlü kanıt değil');
});

test('cli + openapi yetmez', () => {
  const p = proj({ 'package.json': '{ "name": "x", "bin": { "x": "cli.js" } }', 'openapi.json': '{}' });
  assert.equal(modeOf(run(p), 'api'), undefined);
});

test('fixture klasöründeki kanıt sayılmaz', () => {
  const p = proj({ 'tests/fixtures/x/openapi.yaml': 'openapi: 3', 'examples/sdk/package.json': '{ "name": "s" }', 'tests/fixtures/y/prisma/schema.prisma': 'model ApiKey {\n id String @id\n}' });
  const r = run(p, { schema: [{ name: 'ApiKey', created_in: 'tests/fixtures/y/prisma/schema.prisma:1' }], panelCoverage: API_ONLY });
  assert.equal(modeOf(r, 'api'), undefined);
  // Aynı dosyalar kanıt dışı değilse tür verilir (testin ayırt ediciliği)
  const q = proj({ 'docs/openapi.yaml': 'openapi: 3', 'sdk/package.json': '{ "name": "s" }' });
  assert.ok(modeOf(run(q), 'api'));
});

test('api: SDK ve doküman biçimleri', () => {
  for (const f of ['sdks/node/package.json', 'packages/acme-sdk/package.json', 'clients/python/pyproject.toml', 'sdk/go.mod', 'sdk/acme.gemspec']) {
    const r = run(proj({ [f]: 'x', 'openapi.yaml': 'x' })); assert.ok(modeOf(r, 'api'), f);
  }
  assert.equal(modeOf(run(proj({ 'clients/package.json': 'x', 'openapi.yaml': 'x' })), 'api'), undefined, 'yalın clients/ sayılmaz');
  assert.ok(modeOf(run(proj({ 'docs/api/index.md': 'x', 'openapi.yaml': 'x' })), 'api'));
  assert.ok(modeOf(run(proj({ 'docs/guides/quickstart.md': 'x', 'openapi.yaml': 'x' })), 'api'));
});

test('api: kanıt türü başına en fazla 2 kanıt', () => {
  const p = proj({ 'sdks/a/package.json': '{}', 'sdks/b/package.json': '{}', 'sdks/c/package.json': '{}', 'openapi.yaml': 'x' });
  const api = modeOf(run(p), 'api');
  assert.equal(api.evidence.filter((e) => e.type === 'sdk').length, 2);
});

test('api: rota oranı %60 üstü UI siz yüzey sayılır', () => {
  const mk = (n, k) => Array.from({ length: n }, (_, i) => ({ method: 'get', path: `/${k}${i}`, file: 'routes/x.php:1', kind: k }));
  const p = proj({ 'sdk/package.json': '{}' });
  assert.ok(modeOf(run(p, { routes: [...mk(4, 'api'), ...mk(2, 'web')] }), 'api'), '4/6 > %60');
  assert.equal(modeOf(run(p, { routes: [...mk(3, 'api'), ...mk(2, 'web')] }), 'api'), undefined, '3/5 = %60 değil üstü');
});

test('unchecked: şema adaptörü yok -> api kısmi', () => {
  const p = proj({});
  const r = run(p, { stack: stackOf(['Rails'], ['ruby']), schema: [] });
  assert.deepEqual(r.unchecked.filter((u) => u.mode === 'api'), [{ mode: 'api', reason: 'tür tespiti kısmi: şema okunamadı (Rails)' }]);
  assert.equal(run(p, { stack: stackOf(['Laravel']), schema: [] }).unchecked.length, 0);
  assert.equal(run(p, { stack: stackOf(['Rails']), schema: [{ name: 'a', created_in: 'x' }] }).unchecked.length, 0);
  assert.match(run(p, { stack: stackOf([], ['go']), schema: [] }).unchecked[0].reason, /\(Go\)/);
});

test('mobile-expo fixture -> mobile yüksek', () => {
  const p = fromFixture('mobile-expo');
  const m = modeOf(run(p, { stack: stackOf(['Expo (mobile)', 'React Native (mobile)'], ['javascript/typescript']) }), 'mobile');
  assert.equal(m.confidence, 'yüksek');
  assert.ok(m.evidence.some((e) => e.type === 'expo_rn'));
});

test('alt klasör flutter mobile', () => {
  const p = proj({ 'apps/mobile/pubspec.yaml': 'name: app\ndependencies:\n  flutter:\n    sdk: flutter\n' });
  const m = modeOf(run(p), 'mobile');
  assert.equal(m.confidence, 'yüksek'); assert.equal(m.evidence[0].type, 'flutter'); assert.equal(m.evidence[0].ref, 'apps/mobile/pubspec.yaml');
});

test('dart sunucu paketi mobile değil', () => {
  const p = proj({ 'pubspec.yaml': 'name: server\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\ndependencies:\n  shelf: ^1.0.0\n' });
  assert.equal(modeOf(run(p, { stack: stackOf(['Flutter (mobile)'], ['dart']) }), 'mobile'), undefined);
});

test('yerel android ve ios mobile', () => {
  assert.ok(modeOf(run(proj({ 'app/src/main/AndroidManifest.xml': '<manifest/>' })), 'mobile'));
  assert.ok(modeOf(run(proj({ 'ios/App.xcodeproj/project.pbxproj': '' })), 'mobile'));
  assert.equal(modeOf(run(proj({ 'tests/fixtures/a/AndroidManifest.xml': '<manifest/>' })), 'mobile'), undefined);
});

test('çıktı sırası: api, mobile', () => {
  const p = proj({ 'sdk/package.json': '{}', 'openapi.yaml': 'x', 'app/src/main/AndroidManifest.xml': '<manifest/>' });
  assert.deepEqual(run(p).modes.map((m) => m.mode), ['api', 'mobile']);
});

// ---------- Task 6: marketplace, i18n, kısmi kapsam ----------
// Fixture'ı gerçekten tarayıp detectModes girdisini oluştur.
function fromScan(name) {
  const w = scan(name); const p = fromFixture(name);
  return run(p, { routes: [...w.routes.web, ...w.routes.api], stack: w.stack, schema: w.schema.tables, roles: w.roles, i18n: w.i18n, panelCoverage: w.panel_surfaces?.coverage || { skipped: [] } });
}
const tbl = (...names) => names.map((name) => ({ name, created_in: `prisma/schema.prisma` }));
const prisma = (txt) => ({ 'prisma/schema.prisma': txt });
const roleEnum = (a, b) => ({ file: 'prisma/schema.prisma', values: [a, b] });

test('extractRoles: Prisma, TS, PHP, Python, Rails, Dart kaynakları', () => {
  const p = proj({
    'prisma/schema.prisma': 'enum Role {\n  BUYER\n  SELLER\n}\nenum Status {\n  A\n  B\n}',
    'src/types.ts': "export enum UserRole { Host = 'host', Guest = 'guest' }\nenum Color { Red, Blue }",
    'app/Enums/AccountType.php': "<?php enum AccountType: string { case Vendor = 'vendor'; case Customer = 'customer'; }",
    'app/models.py': "class Role(models.TextChoices):\n    DRIVER = 'driver', 'Driver'\n    RIDER = 'rider', 'Rider'\n\nclass Other(models.TextChoices):\n    X = 'x', 'X'\n    Y = 'y', 'Y'\n",
    'app/models/user.rb': 'class User < ApplicationRecord\n  enum role: { freelancer: 0, client: 1 }\nend',
    'app/models/member.rb': 'class Member < ApplicationRecord\n  enum :role, [:merchant, :shopper]\nend',
    'lib/role.dart': 'enum UserRole { buyer, seller }\nenum Tab { home, away }',
  });
  const got = Object.fromEntries(extractRoles(p.files, p.rd).map((r) => [r.file, r.values]));
  assert.deepEqual(got['prisma/schema.prisma'], ['BUYER', 'SELLER']);
  assert.deepEqual(got['src/types.ts'], ['host', 'guest']);
  assert.deepEqual(got['app/Enums/AccountType.php'], ['vendor', 'customer']);
  assert.deepEqual(got['app/models.py'], ['driver', 'rider']);
  assert.deepEqual(got['app/models/user.rb'], ['freelancer', 'client']);
  assert.deepEqual(got['app/models/member.rb'], ['merchant', 'shopper']);
  assert.deepEqual(got['lib/role.dart'], ['buyer', 'seller']);
  assert.equal(Object.keys(got).length, 7, 'Status/Color/Other/Tab rol değil');
});

test('extractRoles: Python choices= ve kanıt dışı klasör', () => {
  const p = proj({
    'app/models.py': "class U(models.Model):\n    role = models.CharField(max_length=10, choices=[('buyer', 'Buyer'), ('seller', 'Seller')])\n    kind = models.CharField(choices=[('a', 'A'), ('b', 'B')])\n",
    'tests/fixtures/x/role.rb': 'enum role: { buyer: 0, seller: 1 }',
  });
  assert.deepEqual(extractRoles(p.files, p.rd), [{ file: 'app/models.py', values: ['buyer', 'seller'] }]);
});

test('extractRoles: eski Role/Permission dosyası (PHP case, TS birleşim) korunur', () => {
  const p = proj({ 'app/Enums/Role.php': "<?php enum Role: string { case Admin = 'admin'; case Member = 'member'; }", 'src/roles.ts': "export type UserRole = 'admin' | 'user' | 'guest';" });
  const got = Object.fromEntries(extractRoles(p.files, p.rd).map((r) => [r.file, r.values]));
  assert.deepEqual(got['app/Enums/Role.php'], ['admin', 'member']);
  assert.deepEqual(got['src/roles.ts'], ['admin', 'user', 'guest']);
});

test('marketplace-mini -> marketplace yüksek', () => {
  const w = scan('marketplace-mini');
  assert.deepEqual(w.roles.map((r) => r.values), [['BUYER', 'SELLER']], 'detectRoles Prisma enum okur');
  const m = modeOf(fromScan('marketplace-mini'), 'marketplace');
  assert.equal(m.confidence, 'yüksek');
  const types = m.evidence.map((e) => e.type);
  for (const t of ['role_pair', 'listing', 'payout']) assert.ok(types.includes(t), t);
  assert.equal(m.evidence.find((e) => e.type === 'role_pair').strength, 'güçlü');
});

test('güçlü taraf çifti tek başına -> orta', () => {
  const m = modeOf(run(proj(prisma('enum Role {\n BUYER\n SELLER\n}')), { roles: [roleEnum('BUYER', 'SELLER')] }), 'marketplace');
  assert.equal(m.confidence, 'orta');
});

test('affiliate saas pazaryeri değil', () => {
  const p = proj(prisma('model Offer {\n id String @id\n name String\n}\nmodel Payout {\n id String @id\n}\nmodel Commission {\n id String @id\n}'));
  const r = run(p, { schema: tbl('Offer', 'Payout', 'Commission'), roles: [roleEnum('admin', 'user')] });
  assert.equal(modeOf(r, 'marketplace'), undefined);
});

test('erp pazaryeri değil', () => {
  const p = proj(prisma('model Vendor {\n id String @id\n}\nmodel Customer {\n id String @id\n}\nmodel Product {\n id String @id\n vendor_id String\n}'));
  const r = run(p, { schema: tbl('Vendor', 'Customer', 'Product'), roles: [] });
  assert.equal(modeOf(r, 'marketplace'), undefined);
});

test('host/guest tek başına yetmez; + listings -> orta', () => {
  const only = run(proj({}), { roles: [{ file: 'src/role.ts', values: ['host', 'guest'] }] });
  assert.equal(modeOf(only, 'marketplace'), undefined);
  const p = proj({ 'src/role.ts': 'x', ...prisma('model Listing {\n id String @id\n}') });
  const r = run(p, { roles: [{ file: 'src/role.ts', values: ['host', 'guest'] }], schema: tbl('Listing') });
  const m = modeOf(r, 'marketplace');
  assert.equal(m.confidence, 'orta');
  assert.equal(m.evidence.find((e) => e.type === 'role_pair').strength, 'zayıf');
});

test('host/guest + listing + payout -> yüksek', () => {
  const p = proj({ 'src/role.ts': 'x', ...prisma('model Listing {\n id String @id\n}\nmodel Payout {\n id String @id\n}') });
  const r = run(p, { roles: [{ file: 'src/role.ts', values: ['host', 'guest'] }], schema: tbl('Listing', 'Payout') });
  assert.equal(modeOf(r, 'marketplace').confidence, 'yüksek');
});

test('marketplace: kanıt dışı klasördeki rol çifti sayılmaz', () => {
  const r = run(proj({}), { roles: [{ file: 'tests/fixtures/x/schema.prisma', values: ['buyer', 'seller'] }] });
  assert.equal(modeOf(r, 'marketplace'), undefined);
});

test('marketplace: destekleyici kanıt kuralları (offers, transfers, commission)', () => {
  const hg = [{ file: 'src/role.ts', values: ['host', 'guest'] }];
  const base = { 'src/role.ts': 'x' };
  // offers yalnız satıcı yabancı anahtarıyla
  const noFk = run(proj({ ...base, ...prisma('model Offer {\n id String @id\n}') }), { roles: hg, schema: tbl('Offer') });
  assert.equal(modeOf(noFk, 'marketplace'), undefined);
  const fk = run(proj({ ...base, ...prisma('model Offer {\n id String @id\n sellerId String\n}') }), { roles: hg, schema: tbl('Offer') });
  assert.ok(modeOf(fk, 'marketplace'));
  // transfers yalnız aynı dosyada stripe/connect geçiyorsa
  const tNo = run(proj({ ...base, ...prisma('model Transfer {\n id String @id\n}') }), { roles: hg, schema: tbl('Transfer') });
  assert.equal(modeOf(tNo, 'marketplace'), undefined);
  const tYes = run(proj({ ...base, ...prisma('// stripe connect\nmodel Transfer {\n id String @id\n}') }), { roles: hg, schema: tbl('Transfer') });
  assert.ok(modeOf(tYes, 'marketplace'));
  // commission yalnız satıcı yabancı anahtarlı tabloda
  const cNo = run(proj({ ...base, ...prisma('model Commission {\n id String @id\n}') }), { roles: hg, schema: tbl('Commission') });
  assert.equal(modeOf(cNo, 'marketplace'), undefined);
  const cYes = run(proj({ ...base, ...prisma('model Commission {\n id String @id\n vendorId String\n}') }), { roles: hg, schema: tbl('Commission') });
  assert.ok(modeOf(cYes, 'marketplace'));
});

test('marketplace: satıcı bayrağı sütunu taraf çifti sayılır; tablo çifti zayıf', () => {
  const flag = run(proj(prisma('model User {\n id String @id\n is_seller Boolean\n}')), { schema: tbl('User') });
  assert.equal(modeOf(flag, 'marketplace').evidence[0].type, 'seller_flag');
  const pair = run(proj(prisma('model Buyer {\n id String @id\n}\nmodel Seller {\n id String @id\n}')), { schema: tbl('Buyer', 'Seller') });
  assert.equal(modeOf(pair, 'marketplace').evidence[0].type, 'table_pair');
});

test('python TextChoices rol çifti okunur', () => {
  const p = proj({ 'app/models.py': "class Role(models.TextChoices):\n    FREELANCER = 'freelancer', 'Freelancer'\n    CLIENT = 'client', 'Client'\n" });
  const roles = extractRoles(p.files, p.rd);
  assert.deepEqual(roles[0].values, ['freelancer', 'client']);
  assert.ok(modeOf(run(p, { roles }), 'marketplace'), 'çift tanınır');
});

test('i18n-mini -> i18n yüksek', () => {
  const m = modeOf(fromScan('i18n-mini'), 'i18n');
  assert.equal(m.confidence, 'yüksek');
  assert.deepEqual(m.evidence.map((e) => e.type).sort(), ['languages', 'route_locale']);
});

test('i18n: yalnız dil dosyaları -> orta; yalnız rota parçası -> orta', () => {
  const langs = run(proj({}), { i18n: { languages: ['en', 'tr'], locales: ['en', 'tr'], unparsed: [] } });
  assert.equal(modeOf(langs, 'i18n').confidence, 'orta');
  const route = run(proj({ 'app/[lang]/page.tsx': 'x' }));
  assert.equal(modeOf(route, 'i18n').confidence, 'orta');
});

test('tek dil + bölge ikizi i18n değil', () => {
  const r = run(proj({}), { i18n: { languages: ['tr'], locales: ['tr', 'tr-TR'], unparsed: [] } });
  assert.equal(modeOf(r, 'i18n'), undefined);
  const two = run(proj({}), { i18n: { languages: ['en-GB', 'en-US'], locales: ['en-GB', 'en-US'], unparsed: [] } });
  assert.ok(modeOf(two, 'i18n'), 'en-US + en-GB iki dil');
});

test('i18n: rota dil parçası biçimleri', () => {
  for (const [files, routes] of [
    [{ 'src/routes/{locale}/x.php': 'x' }, []], [{ 'a.txt': '' }, [{ method: 'get', path: '/:locale/home', file: 'a.js:1', kind: 'web' }]],
    [{ 'myapp/urls.py': 'urlpatterns += i18n_patterns(path("a", v))' }, []], [{ 'config/routes.rb': 'scope "(:locale)" do\n end' }, []],
    [{ 'app/Http/routes.php': '', 'routes/web.php': "Route::prefix('{locale}')->group(fn() => 1);" }, [{ method: 'get', path: '/{locale}/x', file: 'routes/web.php:1', kind: 'web' }]],
  ]) assert.ok(modeOf(run(proj(files), { routes }), 'i18n'), JSON.stringify(files));
  assert.equal(modeOf(run(proj({ 'tests/fixtures/a/[locale]/page.tsx': 'x' })), 'i18n'), undefined);
});

test('yml dilleri dosya adından', () => {
  const p = proj({ 'config/locales/en.yml': 'en:\n  a: b', 'config/locales/tr.yml': 'tr:\n  a: b', 'config/locales/devise.de.yml': 'de:\n  a: b' });
  const r = run(p, { stack: stackOf(['Rails'], ['ruby']) });
  const m = modeOf(r, 'i18n');
  assert.equal(m.confidence, 'orta');
  assert.deepEqual(r.unchecked.filter((u) => u.mode === 'i18n'), [{ mode: 'i18n', reason: 'parity okunamadı (yml)' }]);
});

test('dosya adından dil: po, arb, properties, strings.xml, lproj', () => {
  const sets = {
    po: ['locale/en/LC_MESSAGES/django.po', 'locale/tr/LC_MESSAGES/django.po'],
    arb: ['lib/l10n/app_en.arb', 'lib/l10n/app_tr.arb'],
    properties: ['src/messages_en.properties', 'src/messages_de.properties'],
    xml: ['app/src/main/res/values-tr/strings.xml', 'app/src/main/res/values-de/strings.xml'],
    lproj: ['ios/en.lproj/Localizable.strings', 'ios/fr.lproj/Localizable.strings'],
  };
  for (const [fmt, fs_] of Object.entries(sets)) {
    const r = run(proj(Object.fromEntries(fs_.map((f) => [f, '']))));
    assert.ok(modeOf(r, 'i18n'), fmt);
    assert.match(r.unchecked.find((u) => u.mode === 'i18n').reason, /^parity okunamadı \(/, fmt);
  }
  // tek dosya yetmez; yml bölge ikizi tek dil
  assert.equal(modeOf(run(proj({ 'config/locales/en.yml': '' })), 'i18n'), undefined);
  assert.equal(modeOf(run(proj({ 'config/locales/en.yml': '', 'config/locales/en-US.yml': '' })), 'i18n'), undefined);
});

test('i18n: ayrıştırılan json için unchecked yok', () => {
  const r = run(proj({}), { i18n: { languages: ['en', 'tr'], locales: ['en', 'tr'], unparsed: [] } });
  assert.equal(r.unchecked.filter((u) => u.mode === 'i18n').length, 0);
});

test('rails pazaryeri: tür yok ama kapsamda', () => {
  const r = run(proj({ 'Gemfile': 'gem "rails"' }), { stack: stackOf(['Rails'], ['ruby']), schema: [] });
  assert.equal(r.modes.length, 0);
  const modes = r.unchecked.map((u) => u.mode).sort();
  assert.deepEqual(modes, ['api', 'marketplace']);
  assert.ok(r.unchecked.every((u) => /şema okunamadı \(Rails\)/.test(u.reason)));
});

test('sıradan laravel saas tür almaz', () => {
  const p = fromFixture('laravel-mini');
  const w = scan('laravel-mini');
  const schema = [...w.schema.tables, { name: 'personal_access_tokens', created_in: null }];
  const r = run(p, { routes: [...w.routes.web, ...w.routes.api], stack: w.stack, schema, roles: [roleEnum('admin', 'user')], i18n: w.i18n, panelCoverage: w.panel_surfaces?.coverage });
  assert.deepEqual(r.modes.map((m) => m.mode).filter((m) => m !== 'i18n'), []);
});

test('panel-mini tür almaz', () => {
  assert.deepEqual(fromScan('panel-mini').modes, []);
});
