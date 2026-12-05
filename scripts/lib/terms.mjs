// Panel ↔ vitrin terim tutarlılığı ve Laravel lang PHP dizileri (bağımlılıksız).
import fs from 'node:fs';
import path from 'node:path';
import { norm } from './text.mjs';

// Küçük belirteçleyici: dize, =>, [ ] ( ), virgül; diğer her şey 'x'.
function tokenize(t) {
  const out = [];
  let i = 0;
  while (i < t.length) {
    const c = t[i];
    if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; continue; }
    if (c === '#') { while (i < t.length && t[i] !== '\n') i++; continue; }
    if (c === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 2; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1; let s = '';
      while (j < t.length && t[j] !== c) { if (t[j] === '\\' && j + 1 < t.length) { s += t[j + 1]; j += 2; } else s += t[j++]; }
      out.push({ k: 's', v: s }); i = j + 1; continue;
    }
    if (c === '=' && t[i + 1] === '>') { out.push({ k: '=>' }); i += 2; continue; }
    if (c === '[' || c === '(') { out.push({ k: 'open' }); i++; continue; }
    if (c === ']' || c === ')') { out.push({ k: 'close' }); i++; continue; }
    if (c === ',') { out.push({ k: ',' }); i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    let j = i; while (j < t.length && !/[\s'"=[\](),]/.test(t[j])) j++;
    if (j === i) j++;
    out.push({ k: 'x', v: t.slice(i, j) }); i = j;
  }
  return out;
}
function skipValue(T, i) {
  let d = 0;
  for (; i < T.length; i++) {
    const k = T[i].k;
    if (k === 'open') d++;
    else if (k === 'close') { if (d === 0) return i; d--; }
    else if (k === ',' && d === 0) return i;
  }
  return i;
}
function parseArray(T, i, prefix, acc) {
  // T[i] açılış belirteci
  i++;
  while (i < T.length) {
    const t = T[i];
    if (t.k === 'close') return i + 1;
    if (t.k === ',') { i++; continue; }
    if (t.k === 's' && T[i + 1]?.k === '=>') {
      const key = prefix + t.v; const v = T[i + 2];
      if (v?.k === 's' && (T[i + 3]?.k === ',' || T[i + 3]?.k === 'close' || !T[i + 3])) { acc[key] = v.v; i += 3; continue; }
      if (v?.k === 'open') { i = parseArray(T, i + 2, `${key}.`, acc); continue; }
      if (v?.k === 'x' && v.v.toLowerCase() === 'array' && T[i + 3]?.k === 'open') { i = parseArray(T, i + 3, `${key}.`, acc); continue; }
      i = skipValue(T, i + 2); continue;
    }
    i = skipValue(T, i);
    if (T[i]?.k !== ',' && T[i]?.k !== 'close') i++;
  }
  return i;
}
export function parseLangPhp(text) {
  try {
    const T = tokenize(String(text));
    let start = T.findIndex((t, idx) => t.k === 'x' && /^return$/i.test(t.v) && T[idx + 1]);
    start = start >= 0 ? start + 1 : 0;
    if (T[start]?.k === 'x' && /^array$/i.test(T[start].v)) start++;
    const open = T.findIndex((t, idx) => idx >= start && t.k === 'open');
    if (open < 0) return {};
    const acc = {};
    parseArray(T, open, '', acc);
    return acc;
  } catch { return {}; }
}

// ---------- Terim kayması ----------

const STOP = new Set(('için ile veya daha çok tüm her gibi olan olarak sizin bizim kadar sonra önce şimdi hemen değil tıkla bunu şunu olur ancak ' +
  'with your from that this have will more than into free start just click about what when where which them they their there here').split(' '));

// Yerel kod → yalın dil (tr_TR, tr-TR, TR → tr).
export const normLang = (code) => String(code || '').split(/[-_]/)[0].slice(0, 2).toLowerCase();
const OTHER_LANG_CHARS = /[äßñéèàâêëîôûœãõìòùáíóú]/i;
const OTHER_LANG_WORDS = new Set('und der die das für mit nicht ist ein les des pour avec une dans el los las para con por una der het een voor'.split(' '));
const TR_WORDS = new Set('hazir icin ve ile bir yeni proje projeler yedek ayarlar giris kayit sifre hesap'.split(' '));
const TR_SUFFIX = /(leri|lari|leriniz|lariniz|lerimiz|larimiz|inizi|ınızı)$/;
// Dil tahmini: ipucu varsa o; yoksa tr / en, emin değilse null (sayılmaz).
export function textLang(text, hint) {
  if (hint) return normLang(hint);
  const t = String(text);
  const words = t.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  if (OTHER_LANG_CHARS.test(t) || words.some((w) => OTHER_LANG_WORDS.has(w))) return null;
  if (/[çğıöşüÇĞİÖŞÜ]/.test(t)) return 'tr';
  if (!/^[\x00-\x7F]*$/.test(t.replace(/[^\x00-\x7F\p{L}]/gu, ''))) return null;
  if (words.some((w) => TR_WORDS.has(w) || (w.length > 6 && TR_SUFFIX.test(w)))) return 'tr';
  return 'en';
}
const TR_A = /(ler|lar)(imiz|ımız|iniz|ınız)?(i|ı|e|a|de|da|den|dan|in|ın)?$/;
const TR_B = /(imiz|ımız|iniz|ınız)(i|ı|e|a|de|da|den|dan)?$/;
const TR_C = /(den|dan|ten|tan|de|da|te|ta|nin|nın|yi|yı|ye|ya)$/;
export function stem(word, lang) {
  const w = String(word);
  if (lang === 'tr') {
    for (const re of [TR_A, TR_B, TR_C]) { const m = w.match(re); if (m && w.length - m[0].length >= 4) return w.slice(0, w.length - m[0].length); }
    return w;
  }
  if (lang === 'en') {
    if (w.length >= 5 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length >= 5 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  }
  return w;
}
function counts(items) {
  const by = {};
  for (const { text, lang } of items) {
    const l = lang ? normLang(lang) : textLang(text);
    if (!l) continue;
    for (const w of norm(text).split(' ')) {
      if (w.length < 4 || STOP.has(w) || /^\d+$/.test(w)) continue;
      const s = stem(w, l); const m = (by[l] ??= new Map()); m.set(s, (m.get(s) || 0) + 1);
    }
  }
  return by;
}
export function nounCandidates(items, limit = 30) {
  const by = counts(items);
  return Object.entries(by).flatMap(([lang, m]) => [...m].map(([term, count]) => ({ term, lang, count })))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term)).slice(0, limit);
}
export function termDrift({ storefrontTexts = [], panelTexts = [], glossary = [] }) {
  const base = { storefront_top: [], missing_in_panel: [], panel_only: [], event: 'first_value_reached' };
  if (!storefrontTexts.length) return { ...base, skipped: 'vitrin metni yok' };
  if (!panelTexts.length) return { ...base, skipped: 'panel metni yok' };
  const top = nounCandidates(storefrontTexts, 30);
  const sf = counts(storefrontTexts); const pn = counts(panelTexts);
  if (!Object.keys(sf).some((l) => pn[l])) return { ...base, skipped: 'ortak dil yok' };
  const covered = (term, lang) => glossary.some(([a, b]) => stem(norm(a), lang) === term && pn[lang]?.has(stem(norm(b), lang)));
  const missing = top.filter((t) => t.count >= 2 && pn[t.lang] && !pn[t.lang].has(t.term) && !covered(t.term, t.lang)).map((t) => t.term);
  const panelOnly = Object.entries(pn).flatMap(([lang, m]) => [...m].filter(([term, c]) => c >= 3 && sf[lang] && !sf[lang].has(term)).map(([term, c]) => ({ term, c })))
    .sort((a, b) => b.c - a.c).slice(0, 10).map((x) => x.term);
  return { ...base, storefront_top: top, missing_in_panel: missing, panel_only: panelOnly };
}
export function readGlossary(dir) {
  try {
    const t = fs.readFileSync(path.join(dir, 'glossary.yaml'), 'utf8');
    return [...t.matchAll(/^\s*-\s*storefront:\s*(.+?)\s*\/\s*panel:\s*(.+?)\s*$/gm)].map((m) => [m[1], m[2]]);
  } catch { return []; }
}
// Dosya var, içerik var ama tek geçerli satır yok → biçim bozuk (kapsama yazılır).
export function glossaryBroken(dir) {
  let t; try { t = fs.readFileSync(path.join(dir, 'glossary.yaml'), 'utf8'); } catch { return false; }
  const content = t.split('\n').filter((l) => l.trim() && !/^\s*#/.test(l));
  return content.length > 0 && readGlossary(dir).length === 0;
}
