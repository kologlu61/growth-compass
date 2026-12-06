import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveLang, scorecardCounts, badgeEmbedPath, buildScorecard } from '../scripts/lib/scorecard.mjs';

// Elle kurulmuş code-map; gizlilik testi için tanınır dizgiler içerir.
const ROOT = '/home/gizli-kullanici/proje-gizli';
const HOST = 'gizli-host.example.org';
function fixture() {
  return {
    generated_by: 'growth-compass scan-workspace 0.5.0',
    generated_at: '2026-12-06T10:00:00.000Z',
    workspace: {
      root: ROOT,
      quick_signals: [
        { id: 'a', severity: 3, text: `rota /gizli/rota-yolu ${HOST}`, evidence: [`${ROOT}/x.php:1`] },
        { id: 'b', severity: 3, text: 't', evidence: [] },
        { id: 'c', severity: 2, text: 't', evidence: [] },
        { id: 'd', severity: 1, text: 't', evidence: [] },
      ],
      mode_checks: {
        api: [{ check: 'x', status: 'var' }, { check: 'y', status: 'kontrol edilmedi', reason: 'r' }],
        cli: [{ check: 'z', status: 'yok' }],
      },
      seo: {
        pseo: { items: [
          { entity: 'GizliVarlikAdi', published: true, jsonld_types: ['Product'] },
          { entity: 'baska_varlik', published: false, jsonld_types: [] },
          { entity: 'ucuncu', published: null, jsonld_types: ['Offer'] },
        ], truncated: false },
        checks: [
          { check: 's1', status: 'var' },
          { check: 's2', status: 'kontrol edilmedi' },
          { check: 's3', status: 'kontrol edilmedi', applicable: false },
        ],
        coverage: { skipped: [] },
      },
      panel_surfaces: { coverage: { skipped: [
        { part: 'mode:api', reason: 'a' }, { part: 'family:bridge', reason: 'b' }, { part: 'seo:pseo_sitemap', reason: 'c' },
        { part: 'terms', reason: 'd' }, { part: 'all', reason: 'e' },
      ] } },
      surfaces: { marketing: { count: 4, files: [`${ROOT}/m.php`] }, panel: { count: 6, files: [] }, auth: { count: 1 }, admin: {}, other: {} },
      routes: { count: 5, web: ['/gizli/rota-yolu', '/b'], api: ['/api/c'] },
      marketing_copy: { claim_candidates: [{}, {}, {}] },
      context: { claim_registries: [{ file: 'a.md', row_ids: ['1', '2'] }, { file: 'b.md', row_ids: ['3'] }] },
    },
    landing: { surfaces: { marketing: { count: 2 }, panel: { count: 0 } }, routes: { count: 1, web: ['/'], api: [] }, marketing_copy: { claim_candidates: [{}] } },
    family: [{ checks: [{ check: 'f1', status: 'var' }, { check: 'f2', status: 'kontrol edilmedi' }] }],
    related: [{ name: 'ilgili-repo' }],
  };
}
const OPTS = { lang: 'en', fallback: false, date: '2026-12-06', embedPath: './.growth-context/badge.svg' };

test('scorecardCounts: sinyaller ve kontroller', () => {
  const c = scorecardCounts(fixture());
  assert.deepEqual(c.signals, { high: 2, medium: 1, low: 1 });
  // done: var, yok (mode) + s1 + f1 = 4
  assert.equal(c.checks.done, 4);
  // skipped: y + s2 + f2 + terms + all = 5
  assert.equal(c.checks.skipped, 5);
});

test('scorecardCounts: yüzey, iddia, pseo, landing dahil', () => {
  const c = scorecardCounts(fixture());
  assert.deepEqual(c.surfaces, { storefront: 6, panel: 6, routes: 4 });
  assert.deepEqual(c.claims, { candidates: 4, registry_rows: 3 });
  assert.deepEqual(c.pseo, { candidates: 3, published: 1, with_jsonld: 2 });
});

test('scorecardCounts: aile satırı yalnız aile varsa; boş girdi atmaz', () => {
  assert.equal(scorecardCounts(fixture()).family, 1);
  const e = scorecardCounts({});
  assert.equal(e.family, 0);
  assert.deepEqual(e.signals, { high: 0, medium: 0, low: 0 });
  assert.equal(e.claims.registry_rows, 0);
  assert.doesNotThrow(() => scorecardCounts(null));
  assert.doesNotThrow(() => buildScorecard({}, OPTS));
  const noFam = buildScorecard({ workspace: {} }, OPTS);
  assert.ok(!/related repos/i.test(noFam.svg));
  assert.ok(/related repos/i.test(buildScorecard(fixture(), OPTS).svg));
});

test('registry_rows: gerçek biçim (row_ids sayı) ve dizi yedeği', () => {
  const real = { workspace: { context: { claim_registries: [{ file: 'x.md', row_ids: 12 }, { file: 'y.md', row_ids: 3 }] } } };
  assert.equal(scorecardCounts(real).claims.registry_rows, 15);
  const mixed = { workspace: { context: { claim_registries: [{ row_ids: 4 }, { row_ids: ['a', 'b'] }, { row_ids: 'x' }] } } };
  assert.equal(scorecardCounts(mixed).claims.registry_rows, 6);
});

test('SVG geçerli', () => {
  const { svg } = buildScorecard(fixture(), OPTS);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.trimEnd().endsWith('</svg>'));
  assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('width="480"') && svg.includes('height="260"'));
  assert.ok(svg.includes('system-ui, -apple-system, Segoe UI, sans-serif'));
  const rest = svg.replace('xmlns="http://www.w3.org/2000/svg"', '');
  for (const bad of ['<script', 'href=', 'url(', 'http', '<image']) assert.ok(!rest.includes(bad), bad);
  assert.ok(svg.includes('github.com/kologlu61/growth-compass'));
  assert.ok(svg.includes('2026-12-06'));
  assert.ok(svg.includes('growth-compass scan-workspace 0.5.0'));
  const open = (svg.match(/<(?!\/|\?|!)[a-zA-Z]+[^>]*[^/]>/g) || []).length;
  const close = (svg.match(/<\/[a-zA-Z]+>/g) || []).length;
  const selfc = (svg.match(/<[a-zA-Z]+[^>]*\/>/g) || []).length;
  assert.equal(open, close);
  assert.ok(selfc >= 0);
  assert.ok(!buildScorecard({}, OPTS).svg.includes('scan-workspace'));
});

test('kart gizliliği', () => {
  const o = buildScorecard(fixture(), { ...OPTS, embedPath: './badge.svg' });
  for (const out of [o.svg, o.badge, o.md]) {
    for (const s of [ROOT, 'proje-gizli', 'gizli-kullanici', '/gizli/rota-yolu', 'rota-yolu', 'GizliVarlikAdi', 'baska_varlik', HOST, 'ilgili-repo', 'm.php']) {
      assert.ok(!out.includes(s), `sızdı: ${s}`);
    }
  }
});

test('rozet', () => {
  const b = buildScorecard(fixture(), OPTS).badge;
  assert.ok(b.startsWith('<svg') && b.includes('growth-compass'));
  assert.ok(b.includes('2 high') && b.includes('1 med'));
  const tr = buildScorecard(fixture(), { ...OPTS, lang: 'tr' }).badge;
  assert.ok(tr.includes('2 yüksek') && tr.includes('1 orta'));
  const none = buildScorecard({ workspace: {} }, OPTS).badge;
  assert.ok(none.includes('no signals'));
  assert.ok(buildScorecard({ workspace: {} }, { ...OPTS, lang: 'tr' }).badge.includes('sinyal yok'));
});

test('dil çözümü', () => {
  assert.deepEqual(resolveLang('tr', {}), { lang: 'tr', fallback: false });
  assert.equal(resolveLang(undefined, { LANG: 'tr_TR.UTF-8' }).lang, 'tr');
  assert.equal(resolveLang(undefined, { LC_ALL: 'en_US.UTF-8', LANG: 'tr_TR.UTF-8' }).lang, 'en');
  assert.deepEqual(resolveLang('de', {}), { lang: 'en', fallback: true });
  assert.deepEqual(resolveLang(undefined, { LANG: 'C.UTF-8' }), { lang: 'en', fallback: false });
  assert.deepEqual(resolveLang(undefined, { LANG: 'POSIX' }), { lang: 'en', fallback: false });
  assert.deepEqual(resolveLang(undefined, { LANG: '' }), { lang: 'en', fallback: false });
  assert.deepEqual(resolveLang(true, { LANG: 'tr_TR.UTF-8' }), { lang: 'tr', fallback: false });
  assert.deepEqual(resolveLang(true, {}), { lang: 'en', fallback: false });
});

test('dil düşüşü notu md başında', () => {
  const o = buildScorecard(fixture(), { ...OPTS, fallback: true });
  assert.ok(o.md.split('\n').slice(0, 3).join('\n').toLowerCase().includes('english'));
  assert.ok(!buildScorecard(fixture(), OPTS).md.toLowerCase().includes('not available in this language'));
});

test('aynı sayı farklı etiket', () => {
  const en = buildScorecard(fixture(), OPTS);
  const tr = buildScorecard(fixture(), { ...OPTS, lang: 'tr' });
  assert.deepEqual(en.counts, tr.counts);
  assert.notEqual(en.svg, tr.svg);
  assert.ok(tr.svg.includes('Sinyaller') && en.svg.includes('Signals'));
  assert.ok(/[|] *6 *[|]/.test(en.md) || en.md.includes('6'));
});

test('deterministik', () => {
  const a = buildScorecard(fixture(), OPTS), b = buildScorecard(fixture(), OPTS);
  assert.deepEqual(a, b);
});

test('md içeriği', () => {
  const en = buildScorecard(fixture(), OPTS).md;
  assert.ok(en.includes('![growth-compass](./.growth-context/badge.svg)'));
  assert.ok(en.includes('counts only; no names, paths or routes'));
  const tr = buildScorecard(fixture(), { ...OPTS, lang: 'tr' }).md;
  assert.ok(tr.includes('yalnız sayım'));
});

test('kök dışı out yolu', () => {
  assert.equal(badgeEmbedPath('/a/repo', '/tmp/x'), './badge.svg');
  assert.equal(badgeEmbedPath('/a/repo', '/a/repo/.growth-context'), './.growth-context/badge.svg');
  assert.equal(badgeEmbedPath('/a/repo', '/a/repo'), './badge.svg');
  assert.equal(badgeEmbedPath('/a/repo', '/a/repo-x'), './badge.svg');
  for (const p of [badgeEmbedPath('/a/repo', '/tmp/x'), badgeEmbedPath('/a/repo', '/a/repo/o')]) {
    assert.ok(!p.includes('..') || p.startsWith('./.'), p);
    assert.ok(!p.startsWith('/'));
  }
});

test('renk kontrastı >= 4.5 açık arka planda', async () => {
  const { COLORS } = await import('../scripts/lib/scorecard.mjs');
  const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const k of ['high', 'medium', 'low', 'text', 'muted']) assert.ok(ratio(COLORS[k], COLORS.bg) >= 4.5, k);
  for (const k of ['badgeLeft', 'badgeHigh', 'badgeMed', 'badgeOk']) assert.ok(ratio(COLORS[k], '#ffffff') >= 4.5, k);
});

test('içerik tohumu: sayım, skipped süzgeci, TR/EN satır ve sığma', () => {
  const cm = fixture();
  cm.workspace.content = { seeds: [{ id: 'x:1', title_hint: 'GIZLI-TOHUM-BASLIK' }, { id: 'x:2' }, { id: 'x:3' }] };
  const base = scorecardCounts(fixture()).checks.skipped;
  cm.workspace.panel_surfaces = { coverage: { skipped: [...(fixture().workspace.panel_surfaces?.coverage?.skipped || []), { part: 'content:shipped', reason: 'git geçmişi yok' }] } };
  const c = scorecardCounts(cm);
  assert.equal(c.content.seeds, 3);
  assert.equal(scorecardCounts(fixture()).content.seeds, 0);
  assert.equal(c.checks.skipped, scorecardCounts({ ...cm, workspace: { ...cm.workspace, panel_surfaces: fixture().workspace.panel_surfaces } }).checks.skipped);
  assert.ok(base >= 0);
  const tr = buildScorecard(cm, { lang: 'tr' }), en = buildScorecard(cm, { lang: 'en' });
  assert.match(tr.svg, /İçerik tohumu/); assert.match(en.svg, /Content seeds/);
  assert.match(tr.md, /İçerik tohumu/); assert.match(en.md, /Content seeds/);
  assert.ok(!tr.svg.includes('GIZLI-TOHUM-BASLIK') && !tr.md.includes('GIZLI-TOHUM-BASLIK'));
  const ys = [...en.svg.matchAll(/<text x="24" y="(\d+)" font-size="13"/g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...ys) < 240, String(ys));
});
