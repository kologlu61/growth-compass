import { isEvidencePath } from './modes.mjs';
import { TEST_CODE } from './family.mjs';

// İçerik tohumları (v0.5.1): çalışma alanı nesnesinden türetilen, saf ve deterministik içerik fikri adayları.
// Dosya/git okumaz; git günlüğü ve mevcut içerik çağıran tarafından hazırlanıp verilir.

export const MAX_SEEDS = 30;
const MAX_TITLES = 200;
const SHIPPED_SUBJECT = /^(feat(\([^)]*\))?!?:|(add|added|ekle|eklendi|yeni|new)\b)/i;
const MD_FILE = /\.(md|mdx|mdoc)$/i;
const CONTENT_DIR = /(^|\/)(content|posts|blog|docs|guides)(\/|$)/;
const EXCLUDED_NAME = /^(readme|changelog|license|contributing)(\.|$)/i;
const KIND_ORDER = ['undersold', 'shipped', 'calculator', 'pseo_hub', 'stuck_screen'];
const cut = (s) => String(s || '').slice(0, 120);
const base = (f) => String(f).split('/').pop();

// `git log --name-only --format=%x1e%h%x1f%s` çıktısını ayrıştırır.
export function parseGitLog(text) {
  return String(text || '').split('\x1e').filter((b) => b.trim()).map((b) => {
    const [head, ...rest] = b.split('\n');
    const [hash, subject = ''] = head.split('\x1f');
    return { hash: hash.trim(), subject: subject.trim(), files: rest.map((l) => l.trim()).filter(Boolean) };
  });
}

const words = (s) => new Set(String(s || '').toLocaleLowerCase('tr').match(/[\p{L}\p{N}]+/gu)?.filter((x) => x.length > 3) || []);
export function titleSimilarity(a, b) {
  const A = words(a), B = words(b);
  const union = new Set([...A, ...B]).size;
  if (!union) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / union;
}

function titleOf(text, file) {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const t = fm && /^title:\s*(.+?)\s*$/m.exec(fm[1]);
  if (t) { const v = t[1].replace(/^(["'])(.*)\1$/, '$2').trim(); if (v) return v; }
  const h = /^# +(.+?)\s*$/m.exec(text);
  return h ? h[1].trim() : base(file).replace(MD_FILE, '');
}

// Mevcut içerik: içerik klasörlerindeki (en az 5 Markdown dosyalı) yazıların başlıkları.
export function existingContent(sources) {
  const cand = [];
  for (const { files, rd, pre } of sources || []) {
    for (const f of files || []) {
      if (!MD_FILE.test(f) || !isEvidencePath(f) || /^(docs|\.github)\//.test(f) || EXCLUDED_NAME.test(base(f))) continue;
      const p = `${pre || ''}${f}`;
      const fdir = f.split('/').slice(0, -1).join('/'), dir = `${pre || ''}${fdir}`;
      if (CONTENT_DIR.test(fdir)) cand.push({ f, p, dir, rd });
    }
  }
  const perDir = new Map();
  for (const c of cand) perDir.set(c.dir, (perDir.get(c.dir) || 0) + 1);
  const titles = []; let count = 0, unreadable = 0;
  for (const c of cand) {
    if (perDir.get(c.dir) < 5) continue;
    const text = c.rd(c.f);
    if (text == null) { unreadable++; continue; }
    count++;
    if (titles.length < MAX_TITLES) titles.push(titleOf(String(text), c.f));
  }
  return { count, titles, unreadable };
}

const seed = (kind, key, title_hint, evidence, channels, handoff) => ({ id: `${kind}:${key}`, kind, key, title_hint, audience_hint: null, evidence, channels, handoff });

function undersoldSeeds(w) {
  return (w.registry_coverage.approved_not_on_site || []).map((x) => seed('undersold', x.id, cut(x.sentence), [`${x.registry}#${x.id}`], ['blog', 'social', 'storefront'], 'content'));
}

function shippedSeeds(w, commits) {
  const surf = new Set([...(w.surfaces?.panel?.files || []), ...(w.surfaces?.marketing?.files || [])]);
  const out = [];
  for (const c of commits) {
    if (!SHIPPED_SUBJECT.test(c.subject)) continue;
    const hit = (c.files || []).filter((f) => !TEST_CODE.test(f) && surf.has(f));
    if (hit.length) out.push(seed('shipped', c.hash, cut(c.subject), [c.hash, ...hit.slice(0, 3)], ['social', 'changelog', 'blog'], 'content'));
  }
  return out;
}

function calculatorSeed(p) {
  const tables = p.plan_tables || [], cfg = p.plan_config_files || [];
  const enf = p.limit_enforcement || [], syms = (p.limit_symbols || []).filter((s) => s.count >= 2);
  if (!(tables.length + cfg.length > 0 && (enf.length >= 2 || syms.length >= 2))) return null;
  const head = tables.length ? `table:${tables[0]}` : cfg[0];
  const limits = enf.length ? enf.map((e) => e.file) : syms.map((s) => s.sample?.[0]);
  return seed('calculator', 'pricing', 'Fiyat ve limit hesaplayıcı', [head, ...limits.filter(Boolean).slice(0, 3)], ['lead_magnet', 'free_tool'], 'free-tool');
}

function pseoSeeds(w) {
  return (w.seo.pseo.items || []).filter((i) => i.published === true && i.public === 'kanıtlı')
    .map((i) => seed('pseo_hub', i.entity, i.entity, (i.evidence || []).slice(0, 3), ['blog'], 'seo'));
}

function stuckSeeds(ps) {
  const byPage = new Map();
  for (const e of ps.empty_states || []) {
    if (e.empty_branch === 'var+eylem') continue;
    if (!(ps.pages || []).some((p) => p.file === e.page && (p.why === 'panel-yüzeyi' || p.why === 'auth-rota'))) continue;
    if (!byPage.has(e.page)) byPage.set(e.page, []);
    if (e.evidence) byPage.get(e.page).push(e.evidence);
  }
  return [...byPage].map(([page, ev]) => seed('stuck_screen', page, base(page), ev, ['help', 'onboarding_email', 'blog'], 'content'));
}

const BLOG_PATH = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:blog|bloglar|articles?|makaleler|news|haberler|posts|yazilar|guides|rehber|rehberler|insights|resources|kaynaklar)(?:\/|$)/i;

export function contentSeeds({ w = {}, gitCommits, existing }) {
  const skipped = [];
  const skip = (part, reason) => skipped.push({ part: `content:${part}`, reason });
  const by = Object.fromEntries(KIND_ORDER.map((k) => [k, []]));

  if (w.registry_coverage) by.undersold = undersoldSeeds(w); else skip('undersold', 'iddia kaydı yok');
  if (gitCommits === null || gitCommits === undefined) skip('shipped', 'git geçmişi yok');
  else if (!gitCommits.length) skip('shipped', 'son 14 günde commit yok');
  else by.shipped = shippedSeeds(w, gitCommits);
  const calc = w.pricing ? calculatorSeed(w.pricing) : null;
  if (calc) by.calculator = [calc];
  else if (!w.pricing || !((w.pricing.plan_tables || []).length + (w.pricing.plan_config_files || []).length)) skip('calculator', 'fiyat/plan kaynağı yok');
  if (w.seo?.pseo?.items) by.pseo_hub = pseoSeeds(w);
  const ps = w.panel_surfaces;
  if (!ps || (ps.coverage?.skipped || []).some((s) => s.part === 'all')) skip('stuck_screen', 'panel yüzeyi taranmadı');
  else by.stuck_screen = stuckSeeds(ps);
  if (existing?.unreadable > 0) skip('existing', `okunamadı: ${existing.unreadable} dosya`);
  // Markdown içerik yok ama blog/makale rotası varsa içerik veritabanından ya da seed'den geliyor olabilir: sıfır değil, bilinmiyor.
  let existingCount = existing?.count || 0;
  const blogRoute = !existingCount && (w.routes?.web || []).find((r) => BLOG_PATH.test(String(r.path || '')));
  if (blogRoute) { existingCount = null; skip('existing', `repoda Markdown içerik yok ama içerik rotası var (${blogRoute.path}); yazılar veritabanından ya da seed dosyasından geliyor olabilir, sayılmadı`); }

  // Tür sırası sabit; tür içinde kanıt sayısı azalan, sonra key.
  const all = KIND_ORDER.flatMap((k) => by[k].sort((a, b) => b.evidence.length - a.evidence.length || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)));
  const titles = existing?.titles || [];
  for (const s of all) {
    const dup = titles.find((t) => Math.max(titleSimilarity(s.title_hint, t), titleSimilarity(s.key, t)) >= 0.5);
    if (dup !== undefined) s.duplicate_of = dup;
  }
  return {
    seeds: all.slice(0, MAX_SEEDS), truncated: Math.max(0, all.length - MAX_SEEDS),
    existing: { count: existingCount, titles },
    coverage: { skipped },
  };
}
