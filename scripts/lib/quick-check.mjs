// check --changed: yalnız değişen dosyalara bakan, yeniden tarama yapmayan hızlı denetim (< 1 sn).
// Ajan kancası (Stop) ve elle kullanım için. Hüküm vermez; "bakılacak yer" notu üretir.
//  - vitrin metni (i18n marketing ad alanı ya da vitrin sayfası): yeni iddia adayları kayıtla eşleşiyor mu?
//    yasak/koşullu satırın cümlesine benziyorsa uyarı; kayıtta karşılığı yoksa not
//  - config: kapı (sürücü/bayrak/durum) değişimi
//  - plan migration'ı: vitrin/katalog etkisi
//  - kayıt/defter belgesi: yeniden tarama önerisi
import fs from 'node:fs';
import path from 'node:path';
import { CLAIM_PATTERNS } from './claims.mjs';
import { parseRegistry } from './registry.mjs';
import { detectGates } from './gates.mjs';
import { tokens, STOREFRONT_NS, gatedAt } from './text.mjs';

const MARKETING_NS = new RegExp(`(?:^|/)(?:locales|lang|i18n|messages)/[a-z]{2}(?:[-_][A-Za-z]{2})?/(${STOREFRONT_NS})\\.json$`, 'i');
const overlap = (a, b) => { const ta = tokens(a); if (ta.length < 2) return 0; const tb = new Set(tokens(b)); return ta.filter((w) => tb.has(w)).length / ta.length; };

function flatStrings(o, pre = '', acc = []) {
  if (typeof o === 'string') acc.push([pre, o]);
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flatStrings(v, pre ? `${pre}.${k}` : k, acc);
  return acc;
}

function readSafe(root, rel) {
  const p = path.resolve(root, rel);
  if (!p.startsWith(path.resolve(root) + path.sep)) return null;
  try { const st = fs.lstatSync(p); if (!st.isFile() || st.size > 1024 * 1024) return null; return fs.readFileSync(p, 'utf8'); } catch { return null; }
}

export function quickCheck({ root, codeMap, changed, baseText = () => null }) {
  const w = codeMap?.workspace || {};
  const notes = [];
  const marketingFiles = new Set(w.surfaces?.marketing?.files || []);
  const registryFiles = (w.context?.claim_registries || []).map((r) => r.file);
  const rows = [];
  for (const f of registryFiles) { const t = readSafe(root, f); if (t) rows.push(...parseRegistry(t, f)); }
  const lineOf = (txt, idx) => txt.slice(0, idx).split('\n').length;

  for (const f of changed) {
    const t = readSafe(root, f);
    if (t == null) continue;
    // 1) vitrin metni
    if (MARKETING_NS.test(f) || marketingFiles.has(f)) {
      let strings = [];
      if (f.endsWith('.json')) { try { strings = flatStrings(JSON.parse(t)); } catch { notes.push({ level: 'warn', file: f, text: 'JSON okunamadı' }); continue; } }
      else strings = [...t.matchAll(/>\s*([^<>{}\n]{12,200}?)\s*</g)].map((m) => [`satır ${lineOf(t, m.index)}`, m[1].trim(), gatedAt(t, lineOf(t, m.index) - 1)]);
      // i18n anahtarı: vitrin dosyalarında TAM anahtarın kullanıldığı satır koşul içinde mi?
      const keyGated = (key) => { for (const mf of marketingFiles) { const mt = mf === f ? null : readSafe(root, mf); if (!mt) continue; const i = mt.split('\n').findIndex((l) => l.includes(`'${key}'`) || l.includes(`"${key}"`) || l.includes(`:${key}'`) || l.includes(`:${key}"`)); if (i >= 0) return gatedAt(mt, i); } return false; };
      if (f.endsWith('.json')) strings = strings.map(([k, v]) => [k, v, keyGated(k)]);
      // Yalnız yeni/değişen cümleler: önceki sürümde (HEAD) aynı metin varsa atla
      const prev = baseText(f);
      if (prev) {
        let old = [];
        if (f.endsWith('.json')) { try { old = flatStrings(JSON.parse(prev)).map(([, v]) => v); } catch { old = []; } }
        else old = [...prev.matchAll(/>\s*([^<>{}\n]{12,200}?)\s*</g)].map((m) => m[1].trim());
        const seen = new Set(old);
        strings = strings.filter(([, v]) => !seen.has(v));
      }
      for (const [key, val, isGated] of strings) {
        const tags = CLAIM_PATTERNS.filter(([, re]) => re.test(val)).map(([tg]) => tg);
        let best = null;
        for (const r of rows) for (const s of r.sentences) { const sc = overlap(s, val); if (!best || sc > best.sc) best = { sc, r }; }
        // Yasak/koşullu satıra benzerlik iddia etiketinden bağımsız kontrol edilir.
        if (best && best.sc >= 0.8 && (best.r.section === 'forbidden' || best.r.section === 'conditional')) {
          const kind = best.r.section === 'forbidden' ? 'YASAK' : 'KOŞULLU';
          if (isGated) notes.push({ level: 'info', file: `${f}#${key}`, text: `kapılı (koşul arkasında) ${kind} satır cümlesi (\`${best.r.id}\`): kapının kapalıyken gizlediğini doğrula: "${val.slice(0, 90)}"` });
          else notes.push({ level: 'warn', file: `${f}#${key}`, text: `${kind} kayıt satırına benziyor (\`${best.r.id}\`, ${best.r.file}): "${val.slice(0, 90)}"` });
          continue;
        }
        if (!tags.length) continue;
        if (!rows.length) { if (tags.includes('absolute')) notes.push({ level: 'info', file: `${f}#${key}`, text: `mutlak iddia adayı (iddia kaydı yok): "${val.slice(0, 90)}"` }); continue; }
        if (!best || best.sc < 0.6) notes.push({ level: 'info', file: `${f}#${key}`, text: `kayıtta karşılığı olmayan iddia adayı [${tags.join(',')}]: "${val.slice(0, 90)}"` });
      }
    }
    // 2) config kapıları
    if (/(^|\/)config\/[^/]+\.(php|ts|js|json)$/.test(f)) {
      const now = detectGates([f], (x) => (x === f ? t : null), lineOf).items;
      const before = (w.gates?.items || []).filter((g) => g.file.split(':')[0] === f);
      const key = (g) => `${g.kind}:${g.key}=${g.value ?? ''}`;
      const A = new Set(before.map(key)); const B = new Set(now.map(key));
      for (const k of B) if (!A.has(k)) notes.push({ level: 'info', file: f, text: `kapı değişti/eklendi: ${k}` });
      for (const k of A) if (!B.has(k)) notes.push({ level: 'info', file: f, text: `kapı kaldırıldı/değişti: ${k}` });
    }
    // 3) plan migration'ı
    if (/migrations\/.*\.php$|\.prisma$/.test(f) && (w.pricing?.plan_tables || []).some((pt) => new RegExp(`['"\\s]${pt}['"\\s{]`).test(t))) {
      notes.push({ level: 'info', file: f, text: `plan tablosu değişiyor (${w.pricing.plan_tables.join(', ')}): fiyat sayfası ve iddia kaydındaki limit cümleleri etkilenebilir` });
    }
    // 4) kayıt/defter
    if (registryFiles.includes(f) || (w.context?.doc_types?.evidence_ledgers || []).some((l) => l.startsWith(f + ' '))) {
      notes.push({ level: 'info', file: f, text: 'iddia kaydı/kanıt defteri değişti: `growth-compass scan` ile ters kapsamı yenileyin' });
    }
  }
  return notes;
}
