// Emek haritası: son N günün commit'leri → katman × huni hücreleri.
// Sayımdır, tahmin değil; ama "commit = emek" DEĞİLDİR (özellikle ajanla yazılan projelerde).
// Bu yüzden commit sayısının yanında değişen dosya sayısı, hijyen kovası ve günlük hız da verilir.
// Eşleme projeye göre düzeltilebilir: .growth-context/cell-rules.yaml
//
// rules:
//   - match: app/Services/Billing/   # yol içinde geçen düz metin ya da /regex/
//     layer: backend                                  # isteğe bağlı
//     funnel: revenue                                 # isteğe bağlı
import fs from 'node:fs';
import path from 'node:path';

export const FUNNEL = ['acquisition', 'storefront-promise', 'activation', 'core-value', 'revenue', 'retention', 'referral', 'trust-ops', 'unknown'];

const FUNNEL_RULES = [
  ['revenue', /billing|payment|invoice|fatura|plan(s)?\b|subscription|checkout|pricing|price|iyzico|stripe|paddle|einvoice|refund|coupon|wallet|credit/],
  ['activation', /onboarding|welcome|signup|sign-up|register|wizard|first-?run|getting-?started|verify-?email|email\/verify|trial|deneme|free-?tier|freetier|ucretsiz|ücretsiz|sleep|wake|uyku|uyan/],
  ['acquisition', /seo|blog|sitemap|robots|landing|ads?\b|campaign|og-?image|schema|llms\.txt|utm|referrer/],
  ['referral', /invite|referral|affiliate|share|davet/],
  ['retention', /notification|alert|uptime|health|backup|support|ticket|digest|reminder|churn|winback|mail\b|email-?template/],
  ['trust-ops', /security|abuse|2fa|two-?factor|audit|guard|legal|kvkk|gdpr|privacy|policy|rate-?limit|throttle|firewall|admin|operator|ops\//],
  ['storefront-promise', /marketing|pricing-page|home|hero|features?-page|compare|alternatif|alternative/],
];

export function readCellRules(dir) {
  const p = path.join(dir, 'cell-rules.yaml');
  try { if (fs.lstatSync(p).isSymbolicLink()) return []; } catch { return []; }
  const rules = []; let cur = null;
  for (const raw of fs.readFileSync(p, 'utf8').split('\n')) {
    const line = raw.replace(/(^|\s+)#.*$/, '').replace(/\s+$/, '');
    if (!line.trim() || /^rules:\s*$/.test(line)) continue;
    const s = line.match(/^\s*-\s+(\w+):\s*(.*)$/); const c = line.match(/^\s+(\w+):\s*(.*)$/);
    if (s) { cur = { [s[1]]: s[2].replace(/^["']|["']$/g, '') }; rules.push(cur); } else if (c && cur) cur[c[1]] = c[2].replace(/^["']|["']$/g, '');
  }
  return rules.filter((r) => r.match).map((r) => ({ ...r, re: /^\/.*\/$/.test(r.match) ? new RegExp(r.match.slice(1, -1), 'i') : null }));
}

const HYGIENE = /^(style|chore)(\([^)]*\))?:|\b(lint|pint|prettier|eslint|biome|format(ting)?|phpstan|larastan|psalm|typecheck|tsc|rector|fix(es)? types?|bump|deps?|dependabot|renovate|whitespace|typo)\b/i;
const CLOSED_BORN = /closed until|kapalı (doğ|başla|kal)|behind (a |the )?flag|bayrak arkas|canlı kabul(e)? (dek|kadar)|live acceptance|feature[- ]flag(ged)? off|off by default/i;

// Ürünün asıl işi (genel sezgi; projeye göre cell-rules.yaml ile düzeltilir).
const CORE = /deploy|(^|\/)(build(er|s)?|release|projects?|sites?|workspaces?|editor|documents?|records?|orders?|bookings?|courses?|contents?|media|domains?|dns|servers?|databases?|storage|teams?|members?|runtime|containers?)(\/|[A-Z_.-]|$)|app\/models\//;

export function funnelOf(f, rules) {
  for (const r of rules) if (r.funnel && (r.re ? r.re.test(f) : f.includes(r.match))) return r.funnel;
  const p = f.toLowerCase();
  // Belgeler (plan/spec/not) huni emeği değildir: "pricing-plans.md" gelir sayılmaz.
  if (/(^|\/)(robots\.txt|llms(-full)?\.txt|sitemap[^/]*)$/.test(p)) return 'acquisition';
  if (/(^|\/)docs?\//.test(p) || /^[^/]+\.(md|mdx|txt|adoc)$/.test(p)) return 'unknown';
  for (const [cell, re] of FUNNEL_RULES) if (re.test(p)) return cell;
  if (/^\.github\/|\.(css|scss|less|ya?ml|lock)$/.test(p)) return 'unknown';
  return CORE.test(f) || CORE.test(p) ? 'core-value' : 'unknown';
}

export function effortMap(raw, layerOf, rules, days = 14) {
  if (!raw) return { window_days: days, commits: 0 };
  const commits = [];
  for (const block of raw.split('\u0001').filter((b) => b.trim())) {
    const [head, ...fl] = block.split('\n').filter(Boolean);
    const [sha, date, ...subj] = head.split('|');
    commits.push({ sha, date, subject: subj.join('|'), files: fl });
  }
  const layers = {}; const funnel = {}; const cells = {}; const daily = {};
  let filesChanged = 0; let hygiene = 0; let closedBorn = 0;
  const layerFor = (f) => { for (const r of rules) if (r.layer && (r.re ? r.re.test(f) : f.includes(r.match))) return r.layer; return layerOf(f); };
  for (const c of commits) {
    daily[c.date] = (daily[c.date] || 0) + 1;
    filesChanged += c.files.length;
    if (HYGIENE.test(c.subject)) { hygiene++; continue; }
    if (CLOSED_BORN.test(c.subject)) closedBorn++;
    const ls = new Set(); const fs_ = new Set(); const cs = new Set();
    for (const f of c.files) { const l = layerFor(f); const u = funnelOf(f, rules); ls.add(l); fs_.add(u); cs.add(`${u} × ${l}`); }
    // 'unknown' yalnız commit başka hiçbir huni hücresine dokunmadıysa sayılır (belge + kod commit'i şişirmesin).
    if (fs_.size > 1 && fs_.has('unknown')) { fs_.delete('unknown'); for (const x of [...cs]) if (x.startsWith('unknown × ')) cs.delete(x); }
    for (const l of ls) layers[l] = (layers[l] || 0) + 1;
    for (const u of fs_) funnel[u] = (funnel[u] || 0) + 1;
    for (const x of cs) cells[x] = (cells[x] || 0) + 1;
  }
  const perDay = Object.values(daily);
  const maxDay = perDay.length ? Math.max(...perDay) : 0;
  const sort = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));
  return {
    window_days: days, commits: commits.length, files_changed: filesChanged,
    hygiene_commits: hygiene, closed_born_commits: closedBorn,
    unit: 'commit sayısı (hijyen hariç; bir commit birden çok kovaya düşebilir)',
    layers: sort(layers), funnel: sort(funnel), top_cells: Object.fromEntries(Object.entries(sort(cells)).slice(0, 20)),
    daily: Object.fromEntries(Object.entries(daily).sort()),
    velocity: { max_per_day: maxDay, avg_per_day: Math.round((commits.length / days) * 10) / 10, agent_swarm_signature: maxDay >= 60 },
    caveat: maxDay >= 60 ? 'Günde 60+ commit: büyük olasılıkla ajanla üretim. Commit sayısı emeğin zayıf vekilidir; hücre dağılımını eğilim olarak okuyun.' : 'Commit sayısı emeğin vekilidir, kendisi değil.',
    rules_applied: rules.length,
    unknown_share: commits.length - hygiene ? Math.round(((funnel.unknown || 0) / (commits.length - hygiene)) * 100) / 100 : 0,
  };
}
