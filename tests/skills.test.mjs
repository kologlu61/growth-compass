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
  assert.equal(v, '0.5.5');
  assert.equal(JSON.parse(fs.readFileSync('.claude-plugin/plugin.json', 'utf8')).version, v);
  assert.equal(JSON.parse(fs.readFileSync('.claude-plugin/marketplace.json', 'utf8')).metadata.version, v);
  assert.match(fs.readFileSync('scripts/scan-workspace.mjs', 'utf8'), /const VERSION = '0\.5\.5'/);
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
  assert.equal(j.handoffs.length, 16);
});
test('README skill listesi 07 yi içerir', () => {
  for (const f of ['README.md', 'README.tr.md']) assert.match(fs.readFileSync(f, 'utf8'), /07-panel-growth-surfaces/, f);
});

// v0.4.1 ürün türleri akışı
const rd = (f) => fs.readFileSync(f, 'utf8');
test('tür tablosu', () => {
  const t = rd('skills/00-compass-orchestrator/references/product-modes.md');
  for (const m of ['api', 'mobil', 'pazaryeri', 'i18n']) assert.match(t, new RegExp(m, 'i'), m);
  for (const w of ['ilk değer', 'KAPI 1', '02', '06', '07']) assert.ok(t.includes(w), w);
  assert.equal((t.match(/^## /gm) || []).length >= 4, true);
});
test('orkestratör türleri okur', () => {
  const s = rd('skills/00-compass-orchestrator/SKILL.md');
  assert.match(s, /product_modes/);
  assert.match(rd('skills/00-compass-orchestrator/references/output-contract.md'), /product_modes/);
  assert.match(s, /sahibine sor/);
  assert.match(s, /product-modes\.md/);
});
test('archetypes bağlantısı', () => {
  assert.match(rd('skills/00-compass-orchestrator/references/business-archetypes.md'), /product-modes\.md/);
});
test('02/06/07 tür adımı', () => {
  for (const d of ['02-persona-and-onboarding', '06-measurement-plan', '07-panel-growth-surfaces']) assert.match(rd(`skills/${d}/SKILL.md`), /product-modes\.md/, d);
  const s7 = rd('skills/07-panel-growth-surfaces/SKILL.md');
  assert.match(s7, /API ilk değer yolu/);
  assert.match(s7, /taraf başına/);
});
test('README 0.4.1 bölümü', () => {
  for (const f of ['README.md', 'README.tr.md']) { const t = rd(f); assert.match(t, /product_modes/, f); assert.match(t, /0\.4\.1/, f); assert.match(t, /aso/, f); }
});

test('product-modes.md sinyal adları tarayıcıda var', () => {
  const t = rd('skills/00-compass-orchestrator/references/product-modes.md');
  const scan = rd('scripts/scan-workspace.mjs');
  const names = [...t.matchAll(/`((?:api|mobile|marketplace|i18n)-[a-z-]+)`/g)].map((m) => m[1]);
  assert.ok(names.length >= 6);
  for (const n of names) assert.ok(scan.includes(`'${n}'`), n);
});
test('product-modes.md yanlış ölçüm iddiası taşımaz, tür eşlemesi var', () => {
  const t = rd('skills/00-compass-orchestrator/references/product-modes.md');
  assert.doesNotMatch(t, /usage_metering[^\n]*ölçüm planına girdi/);
  assert.doesNotMatch(t, /first_listing`[^\n]*ölçüm olayına girdi/);
  assert.match(t, /mobil = `mobile`/);
  assert.match(t, /yalnız api ve pazaryeri/);
  assert.match(rd('skills/00-compass-orchestrator/SKILL.md'), /unchecked\[\]`[^\n]*sahibine sor/);
});

// v0.4.2 ürün ailesi akışı
test('aile tablosu', () => {
  const t = rd('skills/00-compass-orchestrator/references/product-family.md');
  for (const r of ['feeder', 'companion', 'admin', 'sdk']) assert.ok(t.includes(`\`${r}\``), r);
  for (const c of ['bridge', 'contract', 'identity', 'handoff_tracking', 'paywall_path', 'terminology', 'panel_hops']) assert.ok(t.includes(`\`${c}\``), c);
  assert.match(t, /KAPI 1/);
  assert.match(t, /sahibine sor/);
  assert.match(t, /yayın akışı/);
});
test('aile sinyalleri gerçek', () => {
  const t = rd('skills/00-compass-orchestrator/references/product-family.md');
  const src = rd('scripts/lib/family.mjs');
  const names = [...t.matchAll(/`(family-[a-z-]+)`/g)].map((m) => m[1]);
  assert.ok(new Set(names).size >= 6);
  for (const n of names) assert.ok(src.includes(`'${n}'`), n);
});
test('orkestratör ailesi okur', () => {
  const s = rd('skills/00-compass-orchestrator/SKILL.md');
  assert.match(s, /product_family/);
  assert.match(rd('skills/00-compass-orchestrator/references/output-contract.md'), /product_family/);
  assert.match(s, /product-family\.md/);
  assert.match(s, /tahmin[^\n]*sahibine sor/);
});
test('06 devir olayı', () => {
  const s = rd('skills/06-measurement-plan/SKILL.md');
  assert.match(s, /product-family\.md/);
  assert.match(s, /devir başlatıldı/);
  assert.match(s, /devir tamamlandı/);
});
test('07 duvar tablosu', () => {
  const s = rd('skills/07-panel-growth-surfaces/SKILL.md');
  assert.match(s, /product-family\.md/);
  assert.match(s, /duvar hangi üründe/);
  assert.match(s, /paywall_path/);
});
test('README 0.4.2 bölümü', () => {
  for (const f of ['README.md', 'README.tr.md']) {
    const t = rd(f);
    assert.match(t, /--related/, f);
    assert.match(t, /\(0\.4\.2\)/, f);
    assert.doesNotMatch(t, /Coming next|Sırada: ürün ailesi/, f);
  }
});
test('kapsam matrisi 44 tamam', () => {
  const t = rd('docs/01-kapsam-matrisi.md');
  assert.match(t, /^\| 44 \|[^\n]*✅/m);
  assert.match(t, /v0\.4\.2 sonrası/);
});

// v0.5 pSEO + skor kartı akışı
test('05 pSEO adımı', () => {
  const s = rd('skills/05-acquisition-and-drift/SKILL.md');
  assert.match(s, /seo\.pseo/);
  assert.match(s, /belirsiz/);
  assert.match(s, /«DOĞRULA:/);
  assert.match(s, /aggregateRating/);
  assert.match(s, /\[HİPOTEZ\]/);
  assert.match(s, /jsonld-claim-mismatch[^\n]*skill 01/);
});
test('SEO sinyalleri gerçek', () => {
  const s = rd('skills/05-acquisition-and-drift/SKILL.md');
  const src = rd('scripts/lib/seo.mjs');
  const names = [...s.matchAll(/`((?:pseo|jsonld)-[a-z-]+)`/g)].map((m) => m[1]);
  assert.ok(new Set(names).size >= 4);
  for (const n of names) assert.ok(src.includes(`'${n}'`), n);
});
test('orkestratör kartı anar', () => {
  const s = rd('skills/00-compass-orchestrator/SKILL.md');
  assert.match(s, /--lang/);
  assert.match(s, /scorecard\.svg/);
  assert.match(s, /yalnız sayım/);
  assert.match(s, /otomatik paylaş/);
  assert.match(rd('skills/00-compass-orchestrator/references/output-contract.md'), /`seo`/);
  assert.match(rd('skills/00-compass-orchestrator/references/output-contract.md'), /`scorecard`/);
});
test('README kart', () => {
  for (const [f, img] of [['README.md', 'docs/assets/scorecard-example.svg'], ['README.tr.md', 'docs/assets/scorecard-example.tr.svg']]) {
    const t = rd(f);
    assert.match(t, /--lang/, f);
    assert.ok(t.includes(`](${img})`), f);
    assert.ok(fs.existsSync(img), img);
    assert.match(t, /v0\.5\.5/, f);
  }
});

// v0.5.1 ürün odaklı içerik (skill 08)
const walkMd = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkMd(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));
test('skill 08 kanıt turu ve devir adımlarını anar', () => {
  const t = rd('skills/08-product-led-content/SKILL.md');
  for (const w of ['«DOĞRULA:', 'pre-publish.md', 'check --changed', '08-content-briefs.md', 'duplicate_of', 'workspace.content', 'pseo_hub', 'stuck_screen', '07', '04', 'impact-ledger', '05']) assert.ok(t.includes(w), w);
  assert.match(t, /^---\nname: growth-compass-product-led-content\ndescription: Use when /);
});
test('pre-publish listesi iki dilde', () => {
  const t = rd('skills/00-compass-orchestrator/references/pre-publish.md');
  const iTr = t.indexOf('\n## TR\n');
  const iEn = t.indexOf('\n## EN\n');
  assert.ok(iTr >= 0 && iEn >= 0, 'başlıklar');
  const bullets = (s) => s.split('\n').filter((l) => /^- \S/.test(l)).length;
  const next = (i) => { const m = t.slice(i + 6).search(/\n## /); return m < 0 ? t.length : i + 6 + m; };
  const tr = t.slice(iTr, next(iTr)), en = t.slice(iEn, next(iEn));
  assert.ok(bullets(tr) >= 15 && bullets(tr) <= 30, `TR ${bullets(tr)}`);
  assert.ok(bullets(en) >= 15 && bullets(en) <= 30, `EN ${bullets(en)}`);
  for (const w of ['check --changed', 'duplicate_of']) assert.ok(t.includes(w), w);
});
test('sözleşme content ve product-marketing eşlemesini anar', () => {
  const t = rd('skills/00-compass-orchestrator/references/output-contract.md');
  for (const w of ['workspace.content', 'product-marketing.md', 'Proof Points', '«DOĞRULA: …»', '08-content-briefs.md', '## Changelog']) assert.ok(t.includes(w), w);
});
test('orkestratör product-marketing taslağını anar', () => {
  const t = rd('skills/00-compass-orchestrator/SKILL.md');
  assert.ok(t.includes('product-marketing.md'));
  assert.ok(t.includes('08-product-led-content'));
});
test('content devri var', () => {
  const j = JSON.parse(rd('connectors/trusted-skills.json'));
  const h = j.handoffs.find((x) => x.need === 'content');
  assert.ok(h);
  assert.equal(h.skills.length, 4);
  for (const s of ['marketing-skills:content-strategy', 'marketing-skills:social', 'marketing-skills:lead-magnets', 'marketing-skills:copy-editing']) assert.ok(h.skills.includes(s), s);
});
test('skill\'lerde tek eksik bilgi işareti', () => {
  for (const f of walkMd('skills')) {
    const t = rd(f);
    assert.ok(!t.includes('[NEEDS INPUT'), `${f} NEEDS INPUT`);
    assert.ok(!t.includes('[DOĞRULA'), `${f} [DOĞRULA`);
    assert.ok(!/(^|[^«])DOĞRULA:/.test(t), `${f} guillemetsiz DOĞRULA:`);
  }
});

test('rakip belgesi altı repo ve alınacaklar tablosu', () => {
  const t = fs.readFileSync('docs/rakip-repolar.md', 'utf8');
  for (const r of ['coreyhaines31/marketingskills', 'rdoser13/free-claude-skills', 'ekinciio/saas-growth-marketing-skills', 'shalintripathi/saas-marketing-agents', 'borghei/Claude-Skills', 'cagatayuncu/marketing-machine']) assert.ok(t.includes(r), r);
  assert.match(t, /## Alınacaklar/); assert.match(t, /v0\.5\.1/); assert.match(t, /2026-12-06/);
});

test('README skill listesi 08 i içerir', () => {
  for (const f of ['README.md', 'README.tr.md']) assert.match(fs.readFileSync(f, 'utf8'), /08-product-led-content/, f);
});

test('README config bölümü', () => {
  for (const f of ['README.md', 'README.tr.md']) assert.match(fs.readFileSync(f, 'utf8'), /growth-compass\.json/, f);
});

test('orkestratör kanıttan sonra dışa dönük fikir turu ister ve sade dil kuralı taşır', () => {
  const s00 = fs.readFileSync('skills/00-compass-orchestrator/SKILL.md', 'utf8');
  assert.match(s00, /Adım 4d\s+Dışa dönük fikirler/);
  assert.match(s00, /quick` = [^\n]*4d/);
  assert.match(s00, /\*\*Sade dil\.\*\*/);
  const oc = fs.readFileSync('skills/00-compass-orchestrator/references/output-contract.md', 'utf8');
  assert.match(oc, /Dışa dönük fikirler/);
});
