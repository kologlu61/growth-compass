import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanFull } from './helpers.mjs';

const mk = (files) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-price-'));
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  return d;
};
const cols = (map) => (map.workspace.pricing.limit_enforcement || []).map((c) => c.column).sort();

test('Drizzle plan tablosunun limit sütunları okunur ve kodda aranır', () => {
  const d = mk({
    'package.json': JSON.stringify({ dependencies: { 'drizzle-orm': '1' } }),
    'src/db/schema.ts': "export const plans = pgTable('plans', {\n  id: serial('id').primaryKey(),\n  maxProjects: integer('max_projects'),\n  seatLimit: integer('seat_limit'),\n});\n",
    'src/app/billing.ts': 'if (count >= plan.max_projects) throw new Error()\n',
  });
  const { map } = scanFull(d);
  assert.deepEqual(cols(map), ['max_projects', 'seat_limit']);
  const seat = map.workspace.pricing.limit_enforcement.find((c) => c.column === 'seat_limit');
  assert.equal(seat.code_refs, 0);
});

test('SQL ve Django plan tablolarının limit sütunları okunur', () => {
  const d = mk({
    'db/schema.sql': 'CREATE TABLE plans (\n  id serial primary key,\n  max_users integer not null,\n  name text\n);\n',
    'billing/models.py': 'from django.db import models\nclass Package(models.Model):\n    storage_quota = models.IntegerField()\n    title = models.CharField(max_length=80)\n',
    'requirements.txt': 'django\n',
  });
  const { map } = scanFull(d);
  assert.deepEqual(cols(map), ['max_users', 'storage_quota']);
});

test('plan tablosu var ama sütunları okunamıyorsa sessiz sıfır değil, kapsam notu', () => {
  const d = mk({ 'db/schema.rb': 'create_table "plans" do |t|\n  t.integer "max_seats"\nend\n', 'db/plans.sql': 'CREATE TABLE plans (id int);\n' });
  fs.rmSync(path.join(d, 'db/plans.sql'));
  fs.writeFileSync(path.join(d, 'db/x.sql'), 'CREATE TABLE "plans"\n(id int, max_seats int);\n');
  const { map } = scanFull(d);
  // Okunan sütun yoksa kapsam notu düşer.
  const d2 = mk({ 'prisma/x.ts': "export const plans = mysqlTable('plans', buildCols());\n" });
  const r2 = scanFull(d2).map.workspace.pricing;
  assert.equal((r2.limit_enforcement || []).length, 0);
  assert.ok((r2.coverage?.skipped || []).some((s) => s.part === 'pricing:limit_columns' && /plans/.test(s.reason)), JSON.stringify(r2.coverage));
  assert.ok(map.workspace.pricing.limit_enforcement.some((c) => c.column === 'max_seats'));
});

test('config/ dışındaki plan tanım dosyası (src/lib/plans.ts) plan kaynağı sayılır', () => {
  const d = mk({
    'package.json': JSON.stringify({ dependencies: { next: '15' } }),
    'src/lib/plans.ts': "export const PLANS = { free: { maxDocuments: 10 }, pro: { maxDocuments: 500 } };\n",
    'src/lib/plans.test.ts': 'x',
  });
  const p = scanFull(d).map.workspace.pricing;
  assert.deepEqual(p.plan_config_files, ['src/lib/plans.ts']);
});
