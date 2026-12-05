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

test('05-C mesaj eşleşmesi canlı telemetriye bağlı', () => {
  const t = fs.readFileSync('skills/05-acquisition-and-drift/SKILL.md', 'utf8');
  assert.match(t, /EŞLEŞİYOR/); assert.match(t, /KOPUK/); assert.match(t, /live-telemetry\.json/);
  assert.match(fs.readFileSync('skills/00-compass-orchestrator/references/output-contract.md', 'utf8'), /`EŞLEŞİYOR`/);
});

test('sürüm her yerde aynı', () => {
  const v = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
  assert.equal(v, '0.4.0');
  assert.equal(JSON.parse(fs.readFileSync('.claude-plugin/plugin.json', 'utf8')).version, v);
  assert.equal(JSON.parse(fs.readFileSync('.claude-plugin/marketplace.json', 'utf8')).metadata.version, v);
  assert.match(fs.readFileSync('scripts/scan-workspace.mjs', 'utf8'), /const VERSION = '0\.4\.0'/);
});

test('README yeni komutları anlatır', () => {
  for (const f of ['README.md', 'README.tr.md']) { const t = fs.readFileSync(f, 'utf8'); assert.match(t, /ledger/, f); assert.match(t, /06-measurement-plan/, f); assert.match(t, /telemetry check/, f); }
});

test('v0.3.1 skill netleştirmeleri', () => {
  const s00 = fs.readFileSync('skills/00-compass-orchestrator/SKILL.md', 'utf8');
  const s01 = fs.readFileSync('skills/01-truth-and-limit-audit/SKILL.md', 'utf8');
  const s02 = fs.readFileSync('skills/02-persona-and-onboarding/SKILL.md', 'utf8');
  const oc = fs.readFileSync('skills/00-compass-orchestrator/references/output-contract.md', 'utf8');
  assert.doesNotMatch(s00, /node <orkestratör-klasörü>\/scripts/);
  assert.doesNotMatch(s00, /ilk üç bulgusu/);
  assert.match(s00, /mcp_config_servers/);
  assert.match(s00, /waits_for_all/);
  assert.match(s01, /DOĞRU \(kapılı\)/);
  assert.match(s01, /kayıtta satırı yok/);
  assert.match(s01, /on_site_gated/);
  assert.match(s02, /kodda var, kapalı/);
  assert.match(oc, /karar_veren/);
  assert.match(oc, /belirsiz/);
});

test('07 skill adı, hüküm sözlüğü, kapsam ve devir', () => {
  const t = fs.readFileSync('skills/07-panel-growth-surfaces/SKILL.md', 'utf8');
  assert.equal(front('skills/07-panel-growth-surfaces/SKILL.md').name, 'growth-compass-panel-surfaces');
  for (const w of ['SÜRDÜRÜYOR', 'ZAYIF', 'KOPUK', 'KAPILI', 'coverage', '07-panel-surfaces.md', 'design-brief.md']) assert.ok(t.includes(w), w);
  assert.match(t, /canlıda doğrula/i);
  assert.ok(fs.existsSync('templates/team/design-brief.md'));
});
test('orkestratör 07 yi çağırır', () => {
  assert.match(fs.readFileSync('skills/00-compass-orchestrator/SKILL.md', 'utf8'), /07-panel-growth-surfaces/);
  assert.match(fs.readFileSync('skills/00-compass-orchestrator/references/output-contract.md', 'utf8'), /07-panel-surfaces\.md/);
});
test('panel sinyalleri devre bağlı', () => {
  const j = JSON.parse(fs.readFileSync('connectors/trusted-skills.json', 'utf8'));
  const all = j.handoffs.flatMap((h) => h.signals || []);
  for (const s of ['panel-empty-no-action', 'limit-no-upgrade-path', 'paywall-before-value', 'term-drift', 'panel-no-help']) assert.ok(all.includes(s), s);
  assert.equal(j.handoffs.length, 15);
});
test('README skill listesi 07 yi içerir', () => {
  for (const f of ['README.md', 'README.tr.md']) assert.match(fs.readFileSync(f, 'utf8'), /07-panel-growth-surfaces/, f);
});
