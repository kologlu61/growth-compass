// Kayıt modu: projede iddia kaydı (| `kimlik` | "cümle" | ... | durum |) varsa
// tarayıcı yeniden iddia çıkarmaz, kaydı GİRDİ kabul eder ve şunları hesaplar:
//   approved_not_on_site  kayıtta izinli + açık, ama vitrin metninde karşılığı yok  → "ürünü küçük satmak"
//   on_site_not_approved  koşullu/yasak satırın cümlesi vitrinde geçiyor            → aşırı vaat adayı
//   verified_not_in_registry  kanıt defterinde DOĞRULANDI, kayıtta satırı yok        → gizli değer adayı
// Eşleştirme sözcük örtüşmesiyle yapılır (yaklaşık); hüküm ajanındır, her satır kanıt taşır.

const norm = (s) => s.toLowerCase().replace(/\{\{[^}]*\}\}/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const tokens = (s) => [...new Set(norm(s).split(' ').filter((w) => w.length >= 4))];

function sectionKind(heading) {
  const h = heading.toLowerCase();
  if (/yazılmaz|yazilmaz|yasak|forbidden|never|asla|do not/.test(h)) return 'forbidden';
  if (/koşullu|kosullu|conditional|şartlı/.test(h)) return 'conditional';
  if (/yazılır|yazilir|izinli|allowed|approved|may say|serbest/.test(h)) return 'allowed';
  return 'unknown';
}

export function parseRegistry(text, file) {
  const rows = [];
  let section = 'unknown'; let heading = '';
  text.split('\n').forEach((line, i) => {
    const h = line.match(/^#{2,4}\s+(.*)$/);
    if (h) { heading = h[1].trim(); section = sectionKind(heading); return; }
    const m = line.match(/^\|\s*`([a-z0-9][a-z0-9-]*)`\s*\|(.*)\|\s*$/);
    if (!m) return;
    const cols = m[2].split('|').map((c) => c.trim());
    const sentences = [...(cols[0] || '').matchAll(/"([^"]{8,})"/g)].map((x) => x[1]);
    const status = cols[cols.length - 1] || '';
    rows.push({
      id: m[1], section, heading, sentences, status: status.slice(0, 80),
      open: /^(açık|acik|open|live|canlı|canli|yes|evet)(?![\p{L}])/iu.test(status),
      closed: /^(kapalı|kapali|closed|bekliyor|pending|no|hayır)(?![\p{L}])/iu.test(status),
      file: `${file}:${i + 1}`,
    });
  });
  return rows;
}

export function registryCoverage({ registries, storefrontTexts, storefrontCode, ledgers }) {
  // Aynı kimlik birden çok belgede geçebilir: en çok satırlı (asıl) kayıt kazanır.
  const seen = new Set(); const rows = [];
  for (const r of [...registries].sort((a, b) => b.rows.length - a.rows.length)) for (const row of r.rows) if (!seen.has(row.id)) { seen.add(row.id); rows.push(row); }
  const corpus = storefrontTexts.map((t) => ({ ...t, tok: new Set(tokens(t.text)) }));
  const best = (sentence) => {
    const st = tokens(sentence); if (st.length < 2) return null;
    let top = null;
    for (const c of corpus) {
      let hit = 0; for (const w of st) if (c.tok.has(w)) hit++;
      const score = hit / st.length;
      if (!top || score > top.score) top = { score, where: c.where };
    }
    return top;
  };
  const codeRef = (id) => storefrontCode.some((t) => t.includes(`'${id}'`) || t.includes(`"${id}"`) || t.includes(`.${id}`));
  const approvedMissing = []; const notApprovedOnSite = [];
  for (const r of rows) {
    const matches = r.sentences.map(best).filter(Boolean);
    const top = matches.sort((a, b) => b.score - a.score)[0];
    const onSite = (top && top.score >= 0.6) || codeRef(r.id);
    if (r.section === 'allowed' && !r.closed && !onSite) approvedMissing.push({ id: r.id, sentence: (r.sentences[0] || '').slice(0, 160), status: r.status, registry: r.file, best_match: top ? Math.round(top.score * 100) / 100 : 0 });
    if ((r.section === 'forbidden' || r.section === 'conditional') && top && top.score >= 0.8) notApprovedOnSite.push({ id: r.id, section: r.section, sentence: (r.sentences[0] || '').slice(0, 160), where: top.where, registry: r.file });
  }
  const regIds = new Set(rows.map((r) => r.id));
  const verified = [];
  for (const l of ledgers) {
    for (const id of l.verified_ids) if (!regIds.has(id)) verified.push({ id, ledger: l.file });
  }
  return {
    registry_rows: rows.length,
    by_section: rows.reduce((a, r) => ((a[r.section] = (a[r.section] || 0) + 1), a), {}),
    allowed_open: rows.filter((r) => r.section === 'allowed' && r.open).length,
    approved_not_on_site: approvedMissing,
    on_site_not_approved: notApprovedOnSite,
    verified_not_in_registry: verified,
    method: 'Sözcük örtüşmesi (≥4 harfli sözcükler, ≥%60) ya da vitrin kodunda kimlik referansı. Yaklaşıktır; ajan doğrular.',
  };
}

export function parseLedger(text, file) {
  const ids = new Set();
  for (const m of text.matchAll(/^DOĞRULANDI:\s*([a-z0-9][a-z0-9-]*)/gmi)) ids.add(m[1]);
  for (const m of text.matchAll(/^VERIFIED:\s*([a-z0-9][a-z0-9-]*)/gmi)) ids.add(m[1]);
  for (const line of text.split('\n')) {
    const m = line.match(/^\|\s*`([a-z0-9][a-z0-9-]*)`\s*\|.*\b(DOĞRULANDI|VERIFIED)\b/);
    if (m) ids.add(m[1]);
  }
  return { file, verified_ids: [...ids] };
}
