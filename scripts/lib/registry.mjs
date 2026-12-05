import { norm, tokens, gatedAt, lineOfPhrase } from './text.mjs';
// Kayıt modu: projede iddia kaydı (| `kimlik` | "cümle" | ... | durum |) varsa
// tarayıcı yeniden iddia çıkarmaz, kaydı GİRDİ kabul eder ve şunları hesaplar:
//   approved_not_on_site  kayıtta izinli + açık, ama vitrin metninde karşılığı yok  → "ürünü küçük satmak"
//   on_site_not_approved  koşullu/yasak satırın cümlesi vitrinde geçiyor            → aşırı vaat adayı
//   verified_not_in_registry  kanıt defterinde DOĞRULANDI, kayıtta satırı yok        → gizli değer adayı
// Eşleştirme sözcük örtüşmesiyle yapılır (yaklaşık); hüküm ajanındır, her satır kanıt taşır.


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
    const m = line.match(/^\|\s*`([\p{Ll}\p{N}][\p{Ll}\p{N}-]*)`\s*\|(.*)\|\s*$/u);
    if (!m) return;
    const cols = m[2].split('|').map((c) => c.trim());
    let sentences = [...(cols[0] || '').matchAll(/"([^"]{8,})"/g)].map((x) => x[1]);
    // Cümlesiz satır (yasak/koşullu konu başlığı): ilk sütun anahtar ifade olarak kullanılır.
    let phrase = false;
    if (!sentences.length && /[\p{L}]{4,}/u.test(cols[0] || '')) { sentences = [(cols[0] || '').replace(/[`*_]/g, '').trim()]; phrase = true; }
    const status = cols[cols.length - 1] || '';
    rows.push({
      id: m[1], section, heading, sentences, phrase, status: status.slice(0, 80), evidence: cols.slice(1, -1).join(' | ').slice(0, 200),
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
  const corpus = storefrontTexts.map((t) => ({ ...t, tok: new Set(tokens(t.text)), words: new Set(norm(t.text).split(' ')) }));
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
  const codeRef = (id) => storefrontCode.some(({ text: t }) => t.includes(`'${id}'`) || t.includes(`"${id}"`) || t.includes(`.${id}`));
  // Kapı tespiti: cümlenin geçtiği (ya da i18n anahtarının kullanıldığı) satır ve üstündeki 4 satırda koşul.
  const gated = (where, sentence) => {
    const [file, key] = where.split('#');
    if (key) {
      // Yalnız tam anahtar (ad alanı önekiyle de olur: 'ns:anahtar'); yaprak ("title") başka anahtarlarla karışır.
      for (const { text } of storefrontCode) { const i = text.split('\n').findIndex((l) => l.includes(`'${key}'`) || l.includes(`"${key}"`) || l.includes(`:${key}'`) || l.includes(`:${key}"`) || l.includes(`\`${key}\``)); if (i >= 0) return gatedAt(text, i); }
      return false;
    }
    const src = storefrontCode.find((c) => c.file === file); if (!src) return false;
    const i = lineOfPhrase(src.text, sentence);
    return i >= 0 && gatedAt(src.text, i);
  };
  const approvedMissing = []; const notApprovedOnSite = []; const gatedOnSite = []; const termsOnSite = [];
  // Paket satır (birçok konuyu sayan cümlesiz yasak satır): ayırt edici terimler tek tek aranır.
  const distinctTerms = (phrase) => [...new Set(phrase.split(/[\s,/+;()]+/).filter((w, i) => w && ((i > 0 && /^\p{Lu}\p{Ll}{3,}/u.test(w)) || /^[A-Z]{3,}$/.test(w) || /hook|cron|sdk/i.test(w))).map((w) => norm(w)))];
  for (const r of rows) {
    const matches = r.sentences.map(best).filter(Boolean);
    const top = matches.sort((a, b) => b.score - a.score)[0];
    const onSite = (top && top.score >= 0.6) || codeRef(r.id);
    if (r.section === 'allowed' && !r.closed && !onSite) approvedMissing.push({ id: r.id, sentence: (r.sentences[0] || '').slice(0, 160), status: r.status, registry: r.file, best_match: top ? Math.round(top.score * 100) / 100 : 0, best_where: top?.where || null });
    if ((r.section === 'forbidden' || r.section === 'conditional') && top && top.score >= 0.8) {
      const item = { id: r.id, section: r.section, sentence: (r.sentences[0] || '').slice(0, 160), where: top.where, registry: r.file };
      (gated(top.where, r.sentences[0] || '') ? gatedOnSite : notApprovedOnSite).push(item);
    } else if (r.phrase && (r.section === 'forbidden' || r.section === 'conditional')) {
      for (const term of distinctTerms(r.sentences[0] || '')) {
        const hit = corpus.find((c) => c.words.has(term));
        if (hit && !gated(hit.where, term) && termsOnSite.length < 30 && termsOnSite.filter((x) => x.id === r.id).length < 3) termsOnSite.push({ id: r.id, term, where: hit.where, registry: r.file });
      }
    }
  }
  const regIds = new Set(rows.map((r) => r.id));
  const verified = [];
  const ledgerIds = new Set(); const invalidById = new Map();
  for (const l of ledgers) {
    for (const id of l.verified_ids) { ledgerIds.add(id); if (!regIds.has(id)) verified.push({ id, ledger: l.file }); }
    for (const x of l.invalid_marks || []) invalidById.set(x.id, x.line);
  }
  // Kanıt iddiası: 'defter' ile 'doğrulandı' yakın ve koşul/olumsuzluk dili yok ("…olmadan geçemez" kanıt değil, kuraldır).
  const claimsLedger = (t) => { const m = t.match(/(defter|ledger)[^|]{0,30}?(doğrulandı|dogrulandi|DOĞRULANDI|verified)|(doğrulandı|DOĞRULANDI|verified)[^|]{0,30}?(defter|ledger)/i); return !!m && !/olmadan|without|gerek|ister|yoksa|unless|geçemez|gecemez/i.test(t.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)); };
  // Ters kontrol: kayıt satırı defter/doğrulandı kanıtı gösteriyor ama defterde geçerli işaret yok.
  const evidenceMissing = ledgers.length ? rows.filter((r) => claimsLedger(`${r.evidence || ''} ${r.status}`) && !ledgerIds.has(r.id))
    .map((r) => ({ id: r.id, registry: r.file, invalid_mark: invalidById.get(r.id) || null })) : [];
  return {
    registry_rows: rows.length,
    by_section: rows.reduce((a, r) => ((a[r.section] = (a[r.section] || 0) + 1), a), {}),
    allowed_open: rows.filter((r) => r.section === 'allowed' && r.open).length,
    approved_not_on_site: approvedMissing,
    on_site_not_approved: notApprovedOnSite,
    on_site_gated: gatedOnSite,
    forbidden_terms_on_site: termsOnSite,
    verified_not_in_registry: verified,
    registry_claims_evidence_missing: evidenceMissing,
    invalid_ledger_marks: [...invalidById].map(([id, line]) => ({ id, line })),
    method: 'Sözcük örtüşmesi (≥4 harfli sözcükler, ≥%60) ya da vitrin kodunda kimlik referansı. Yaklaşıktır; ajan doğrular.',
  };
}

const ID = '[\\p{Ll}\\p{N}][\\p{Ll}\\p{N}-]*';
// Geçerli işaret satır başında: "DOĞRULANDI: kimlik" ya da tablo satırı. Madde imli/girintili işaret
// (ör. "- DOĞRULANDI: x") birçok defter okuyucusu için geçersizdir: ayrı listelenir, doğrulanmış sayılmaz.
export function parseLedger(text, file) {
  const ids = new Set(); const invalid = [];
  text.split('\n').forEach((line, i) => {
    let m = line.match(new RegExp(`^(?:DOĞRULANDI|VERIFIED):\\s*(${ID})`, 'u'));
    if (m) { ids.add(m[1]); return; }
    m = line.match(new RegExp(`^\\|\\s*\`(${ID})\`\\s*\\|.*?(?<![\\p{L}])(DOĞRULANDI|VERIFIED)(?![\\p{L}])`, 'u'));
    if (m && !/(NOT|DEĞİL|DEGIL)\s+(DOĞRULANDI|VERIFIED)|(DOĞRULANDI|VERIFIED)\s+(DEĞİL|DEGIL)/i.test(line)) { ids.add(m[1]); return; }
    m = line.match(/^\s*(?:[-*+]|\d+\.)?\s*(?:\*\*)?(?:doğrulandı|DOĞRULANDI|verified|VERIFIED|Verified|Doğrulandı)(?:\*\*)?:\s*`?([\p{L}\p{N}][\p{L}\p{N}-]*)/u);
    if (m) invalid.push({ id: m[1], line: `${file}:${i + 1}` });
  });
  return { file, verified_ids: [...ids], invalid_marks: invalid };
}
