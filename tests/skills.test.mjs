import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const front = (f) => {
  const m = fs.readFileSync(f, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  return m ? Object.fromEntries(m[1].split('\n').map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2]])) : {};
};

test('her skill frontmatter taşır (name, description)', () => {
  for (const d of fs.readdirSync('skills')) {
    const fm = front(path.join('skills', d, 'SKILL.md'));
    assert.ok(fm.name, `${d} name`);
    assert.ok(fm.description && fm.description.length > 40, `${d} description`);
  }
});

test('06-measurement-plan skill adı ve şablon', () => {
  assert.equal(front('skills/06-measurement-plan/SKILL.md').name, 'growth-compass-measurement-plan');
  const tpl = JSON.parse(fs.readFileSync('templates/tracking-plan.json', 'utf8'));
  assert.equal(tpl.version, '0.3');
  assert.ok(Array.isArray(tpl.events) && tpl.events.length > 0 && tpl.events.length <= 8);
  for (const e of tpl.events) for (const k of ['event', 'funnel', 'cell', 'trigger', 'properties', 'decision_it_feeds', 'acceptance_test', 'status']) assert.ok(k in e, k);
});

test('çıktı sözleşmesi yeni dosyaları listeler', () => {
  const c = fs.readFileSync('skills/00-compass-orchestrator/references/output-contract.md', 'utf8');
  for (const f of ['06-measurement-plan.md', 'tracking-plan.json', 'live-telemetry.json', 'impact-ledger.json']) assert.ok(c.includes(f), f);
  assert.match(fs.readFileSync('skills/00-compass-orchestrator/SKILL.md', 'utf8'), /06-measurement-plan/);
});
