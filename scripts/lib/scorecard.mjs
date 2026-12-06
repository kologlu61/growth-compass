// Skor kartı: code-map.json'dan saf fonksiyonlarla SVG kart, rozet ve markdown özeti üretir.
// Yalnız sayılar ve sabit etiketler yazılır; ad, yol, rota, host asla çıkmaz. Date.now kullanılmaz.
import path from 'node:path';

// Renkler: açık arka planda (#ffffff) metin kontrastı en az 4.5:1.
export const COLORS = {
  bg: '#ffffff', text: '#111827', muted: '#4b5563',
  high: '#b91c1c', medium: '#92400e', low: '#4b5563',
  badgeLeft: '#4b5563', badgeHigh: '#b91c1c', badgeMed: '#92400e', badgeOk: '#166534',
};
const FONT = 'system-ui, -apple-system, Segoe UI, sans-serif';
const REPO = 'github.com/kologlu61/growth-compass';

// Dil sözlüğü: yeni dil eklemek yalnız bir girdi eklemektir.
const DICT = {
  en: {
    title: 'growth-compass', signals: 'Signals', high: 'high', medium: 'medium', low: 'low',
    checks: 'Checks', done: 'done', skipped: 'skipped', pseo: 'pSEO', candidates: 'candidates',
    published: 'published', jsonld: 'with JSON-LD', claims: 'Claim candidates', content: 'Content seeds', family: 'Related repos',
    badgeHigh: 'high', badgeMed: 'med', noSignals: 'no signals', date: 'Date',
    mdTitle: 'growth-compass scorecard', mdMetric: 'Metric', mdValue: 'Count',
    surfaces: 'Surfaces', storefront: 'storefront', panel: 'panel', routes: 'routes', registry: 'registry rows',
    note: 'Note before sharing: counts only; no names, paths or routes.',
    fallback: 'Note: card labels are not available in the requested language; written in English.',
  },
  tr: {
    title: 'growth-compass', signals: 'Sinyaller', high: 'yüksek', medium: 'orta', low: 'düşük',
    checks: 'Kontroller', done: 'yapılan', skipped: 'yapılamayan', pseo: 'pSEO', candidates: 'aday',
    published: 'yayında', jsonld: 'JSON-LD\'li', claims: 'İddia adayları', content: 'İçerik tohumu', family: 'İlişkili repolar',
    badgeHigh: 'yüksek', badgeMed: 'orta', noSignals: 'sinyal yok', date: 'Tarih',
    mdTitle: 'growth-compass skor kartı', mdMetric: 'Ölçüt', mdValue: 'Sayı',
    surfaces: 'Yüzeyler', storefront: 'vitrin', panel: 'panel', routes: 'rota', registry: 'kayıt satırı',
    note: 'Paylaşmadan önce not: yalnız sayım; ad, yol ve rota içermez.',
    fallback: 'Not: kart etiketleri bu dilde yok, İngilizce yazıldı.',
  },
};

// Dil çözümü: argLang > LC_ALL > LANG; true (değersiz --lang) yok sayılır.
export function resolveLang(argLang, env = {}) {
  const pick = (typeof argLang === 'string' && argLang.trim()) || (env && (env.LC_ALL || env.LANG)) || '';
  const code = String(pick).trim().split(/[._@-]/)[0].toLowerCase();
  if (!code || code === 'c' || code === 'posix') return { lang: 'en', fallback: false };
  if (Object.prototype.hasOwnProperty.call(DICT, code)) return { lang: code, fallback: false };
  return { lang: 'en', fallback: true };
}

const arr = (x) => (Array.isArray(x) ? x : []);
const num = (x) => (Number.isFinite(x) ? x : 0);
const obj = (x) => (x && typeof x === 'object' ? x : {});

export function scorecardCounts(codeMap) {
  const cm = obj(codeMap), w = obj(cm.workspace), l = obj(cm.landing);
  const signals = { high: 0, medium: 0, low: 0 };
  for (const s of arr(w.quick_signals)) {
    if (s?.severity === 3) signals.high++; else if (s?.severity === 2) signals.medium++; else if (s?.severity === 1) signals.low++;
  }
  let done = 0, skipped = 0;
  const tally = (list) => {
    for (const c of arr(list)) {
      if (c?.status === 'var' || c?.status === 'yok') done++;
      else if (c?.status === 'kontrol edilmedi' && c.applicable !== false) skipped++;
    }
  };
  for (const list of Object.values(obj(w.mode_checks))) tally(list);
  for (const f of arr(cm.family)) tally(obj(f).checks);
  tally(obj(w.seo).checks);
  for (const r of arr(obj(obj(w.panel_surfaces).coverage).skipped)) {
    if (!/^(mode|family|seo|content):/.test(String(r?.part ?? ''))) skipped++;
  }
  const routeN = (x) => arr(obj(x.routes).web).length + arr(obj(x.routes).api).length;
  const items = arr(obj(obj(w.seo).pseo).items);
  return {
    signals,
    checks: { done, skipped },
    surfaces: {
      storefront: num(obj(obj(w.surfaces).marketing).count) + num(obj(obj(l.surfaces).marketing).count),
      panel: num(obj(obj(w.surfaces).panel).count),
      routes: routeN(w) + routeN(l),
    },
    pseo: {
      candidates: items.length,
      published: items.filter((i) => i?.published === true).length,
      with_jsonld: items.filter((i) => arr(i?.jsonld_types).length > 0).length,
    },
    claims: {
      candidates: arr(obj(w.marketing_copy).claim_candidates).length + arr(obj(l.marketing_copy).claim_candidates).length,
      registry_rows: arr(obj(w.context).claim_registries).reduce((n, r) => n + (Number.isFinite(obj(r).row_ids) ? obj(r).row_ids : arr(obj(r).row_ids).length), 0),
    },
    content: { seeds: arr(obj(w.content).seeds).length },
    // İlişkili repo sayısı: related varsa onun, yoksa family listesinin uzunluğu.
    family: arr(cm.related).length || arr(cm.family).length,
  };
}

// README'ye gömme yolu: çıktı kökün içindeyse göreli, değilse yalnız ./badge.svg.
export function badgeEmbedPath(rootAbs, outAbs) {
  const rel = path.relative(path.resolve(String(rootAbs)), path.resolve(String(outAbs)));
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return './badge.svg';
  return `./${rel.split(path.sep).join('/')}/badge.svg`;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function versionLine(codeMap) {
  const g = obj(codeMap).generated_by;
  return typeof g === 'string' && /^growth-compass [a-z-]+ \d[\w.+-]{0,20}$/.test(g) ? g : null;
}

function renderBadge(c, t) {
  const { high, medium } = c.signals;
  const right = high + medium === 0 ? t.noSignals : `${high} ${t.badgeHigh} · ${medium} ${t.badgeMed}`;
  const fill = high > 0 ? COLORS.badgeHigh : medium > 0 ? COLORS.badgeMed : COLORS.badgeOk;
  const lw = 6 + 'growth-compass'.length * 7 + 6, rw = 12 + [...right].length * 7, W = lw + rw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="20" role="img" aria-label="${esc(`growth-compass: ${right}`)}">` +
    `<rect width="${lw}" height="20" fill="${COLORS.badgeLeft}"/><rect x="${lw}" width="${rw}" height="20" fill="${fill}"/>` +
    `<g fill="#ffffff" font-family="${FONT}" font-size="11" text-anchor="middle">` +
    `<text x="${lw / 2}" y="14">growth-compass</text><text x="${lw + rw / 2}" y="14">${esc(right)}</text></g></svg>\n`;
}

function renderSvg(c, t, date, version) {
  const rows = [];
  const row = (label, value, color) => rows.push({ label, value, color });
  row(t.signals, `${c.signals.high} ${t.high} · ${c.signals.medium} ${t.medium} · ${c.signals.low} ${t.low}`, COLORS.text);
  row(t.checks, `${c.checks.done} ${t.done} · ${c.checks.skipped} ${t.skipped}`, COLORS.text);
  row(t.pseo, `${c.pseo.candidates} ${t.candidates} · ${c.pseo.published} ${t.published} · ${c.pseo.with_jsonld} ${t.jsonld}`, COLORS.text);
  row(t.claims, String(c.claims.candidates), COLORS.text);
  row(t.content, String(c.content.seeds), COLORS.text);
  if (c.family > 0) row(t.family, String(c.family), COLORS.text);
  let y = 78, body = '';
  for (const r of rows) {
    body += `<text x="24" y="${y}" font-size="13" font-weight="600" fill="${COLORS.muted}">${esc(r.label)}</text>`;
    body += `<text x="190" y="${y}" font-size="13" fill="${r.color}">${esc(r.value)}</text>`;
    y += 28;
  }
  const bar = `<rect x="24" y="46" width="8" height="14" fill="${COLORS.high}"/><rect x="36" y="46" width="8" height="14" fill="${COLORS.medium}"/><rect x="48" y="46" width="8" height="14" fill="${COLORS.low}"/>`;
  const head = `<text x="24" y="34" font-size="18" font-weight="700" fill="${COLORS.text}">${esc(t.title)}</text>` +
    (version ? `<text x="456" y="34" font-size="11" text-anchor="end" fill="${COLORS.muted}">${esc(version)}</text>` : '');
  const foot = `<text x="24" y="246" font-size="11" fill="${COLORS.muted}">${esc(REPO)}</text>` +
    (date ? `<text x="456" y="246" font-size="11" text-anchor="end" fill="${COLORS.muted}">${esc(date)}</text>` : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="260" viewBox="0 0 480 260" role="img" aria-label="growth-compass scorecard" font-family="${FONT}">` +
    `<rect width="480" height="260" fill="${COLORS.bg}"/>${head}${bar}${body}${foot}</svg>\n`;
}

function renderMd(c, t, opts) {
  const lines = [];
  if (opts.fallback) lines.push(t.fallback, '');
  lines.push(`# ${t.mdTitle}`, '');
  if (opts.date) lines.push(`${t.date}: ${opts.date}`, '');
  lines.push(`| ${t.mdMetric} | ${t.mdValue} |`, '|---|---|');
  const r = (k, v) => lines.push(`| ${k} | ${v} |`);
  r(`${t.signals} (${t.high})`, c.signals.high);
  r(`${t.signals} (${t.medium})`, c.signals.medium);
  r(`${t.signals} (${t.low})`, c.signals.low);
  r(`${t.checks} (${t.done})`, c.checks.done);
  r(`${t.checks} (${t.skipped})`, c.checks.skipped);
  r(`${t.surfaces} (${t.storefront})`, c.surfaces.storefront);
  r(`${t.surfaces} (${t.panel})`, c.surfaces.panel);
  r(`${t.surfaces} (${t.routes})`, c.surfaces.routes);
  r(`${t.pseo} (${t.candidates})`, c.pseo.candidates);
  r(`${t.pseo} (${t.published})`, c.pseo.published);
  r(`${t.pseo} (${t.jsonld})`, c.pseo.with_jsonld);
  r(`${t.claims}`, c.claims.candidates);
  r(`${t.claims} (${t.registry})`, c.claims.registry_rows);
  r(t.content, c.content.seeds);
  if (c.family > 0) r(t.family, c.family);
  lines.push('', `![growth-compass](${opts.embedPath || './badge.svg'})`, '', t.note, '');
  return lines.join('\n');
}

export function buildScorecard(codeMap, { lang = 'en', fallback = false, date, embedPath } = {}) {
  const t = DICT[lang] || DICT.en;
  const iso = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const counts = scorecardCounts(codeMap);
  return {
    counts,
    svg: renderSvg(counts, t, iso, versionLine(codeMap)),
    badge: renderBadge(counts, t),
    md: renderMd(counts, t, { fallback, date: iso, embedPath }),
  };
}
