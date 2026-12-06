import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(f, 'utf8');
const has = (f, ...terms) => {
  assert.ok(fs.existsSync(f), `${f} yok`);
  const t = read(f);
  for (const term of terms) assert.ok(t.includes(term), `${f} "${term}" içermeli`);
};

test('yeni bağlayıcı tarifleri var ve anahtar kuralları taşır', () => {
  has('connectors/keyword-research.md', 'salt okunur', 'DataForSEO', 'Ahrefs', 'Semrush', '[HİPOTEZ]', '05');
  has('connectors/support.md', 'kişisel', 'Intercom', 'Zendesk', 'SSS');
  has('connectors/database.md', 'satır düzeyinde', 'Postgres', 'live-telemetry.json');
});

test('ads.md LinkedIn ve bozuk izleme; product-analytics kohort', () => {
  has('connectors/ads.md', 'LinkedIn', 'bozuk izleme', '06');
  has('connectors/product-analytics.md', 'korelasyon', '[HİPOTEZ]', 'impact-ledger');
});

test('mcp-telemetry yeni tariflere bağlanır', () => {
  has('connectors/mcp-telemetry.md', 'keyword-research.md', 'support.md', 'database.md');
});

test('skill 03/04/05 yeni kurallar', () => {
  has('skills/03-layered-site-architect/SKILL.md', 'StoryBrand', 'AIDA', 'PAS');
  has('skills/04-cro-and-growth-lab/SKILL.md', 'sihirbaz', 'WhatsApp', 'KVKK');
  has('skills/05-acquisition-and-drift/SKILL.md', 'llms.txt', 'seo.geo', 'ai_crawlers_blocked');
  has('skills/00-compass-orchestrator/references/output-contract.md', 'geo');
});

test('CONTRIBUTING, GitLab örneği, lansman planı', () => {
  has('CONTRIBUTING.md', 'npm test', 'trusted-skills.json', 'connectors/');
  has('examples/gitlab/.gitlab-ci.yml', 'growth-compass check', 'STRICT');
  has('docs/lansman-plani.md', 'marketplace', 'Show HN');
  has('README.tr.md', 'CONTRIBUTING.md', 'examples/gitlab');
  has('README.md', 'CONTRIBUTING.md', 'examples/gitlab');
});

test('README mermaid diyagramı ve örnek çıktı', () => {
  for (const f of ['README.md', 'README.tr.md']) {
    const t = read(f);
    assert.match(t, /```mermaid/, f);
    const table = Math.min(...['| Step |', '| Adım |'].map((s) => t.indexOf(s)).filter((i) => i >= 0));
    assert.ok(t.indexOf('```mermaid') < table, `${f}: diyagram tablonun üstünde`);
    assert.match(t, /Example output|Örnek çıktı/, f);
    assert.ok(!/\/home\/|\/tmp\//.test(t), `${f}: yerel yol yok`);
  }
});

test('yeni dosyalarda yerel yol/kişisel iz yok', () => {
  for (const f of ['connectors/keyword-research.md', 'connectors/support.md', 'connectors/database.md', 'CONTRIBUTING.md', 'docs/lansman-plani.md', 'examples/gitlab/.gitlab-ci.yml']) {
    if (fs.existsSync(f)) assert.ok(!/\/home\/|\/tmp\/claude|kologlu/.test(read(f)), f);
  }
});
