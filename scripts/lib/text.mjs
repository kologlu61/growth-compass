// Tarayıcı, kayıt kapsamı ve hızlı kontrolün ortak metin kuralları (tek kaynak: davranışlar ayrışmasın).

// 'İ'.toLowerCase() = 'i' + birleşik nokta: önce düz 'i' yap, yoksa sözcük kırılır.
export const norm = (s) => String(s).replace(/İ/g, 'i').toLowerCase().replace(/\{\{[^}]*\}\}/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
export const tokens = (s) => [...new Set(norm(s).split(' ').filter((w) => w.length >= 4))];

// Vitrin sayılan i18n ad alanları (yardım/durum/SSS/belgeler dahil).
export const STOREFRONT_NS = 'marketing|landing|home|welcome|pricing|public|site|website|features?|seo|blog|agency|ajans|security|guvenlik|help|yardim|status|durum|faq|sss|docs|legal';
export const STOREFRONT_NS_RE = new RegExp(`^(${STOREFRONT_NS})$`, 'i');

// Satır bir koşulun KAPSAMI içinde mi? Yakında bir && görmek yetmez:
// aynı satırda koşul; üstte "x && (" / "x ? (" açılıp satıra kadar kapanmamış parantez;
// hemen üst satırda "x &&" / v-if; ya da kapanmamış @if / {#if bloğu.
export function gatedAt(text, idx) {
  const L = text.split('\n');
  if (idx < 0 || idx >= L.length) return false;
  if (/&&|\?\s*[(<]|v-if=|v-show=/.test(L[idx] || '')) return true;
  for (let j = idx - 1; j >= Math.max(0, idx - 8); j--) {
    const l = L[j];
    if (/(&&|\?)\s*\(\s*$/.test(l)) { let bal = 0; for (const x of L.slice(j, idx)) bal += (x.match(/\(/g) || []).length - (x.match(/\)/g) || []).length; if (bal > 0) return true; }
    if (j === idx - 1 && (/(&&|\?)\s*$/.test(l) || /v-if=|v-show=/.test(l))) return true;
  }
  const block = L.slice(Math.max(0, idx - 30), idx).join('\n');
  const open = (o, c) => (block.match(o) || []).length - (block.match(c) || []).length > 0;
  return open(/@(if|can|auth|feature)\b/g, /@end(if|can|auth|feature)\b/g) || open(/\{#if\b/g, /\{\/if\}/g);
}

// Metinde ifadenin (sözcükleri ya da kısa terimin kendisi) geçtiği ilk satır.
export function lineOfPhrase(text, phrase) {
  const st = tokens(phrase).sort((a, b) => b.length - a.length).slice(0, 2);
  const want = st.length ? st : [norm(phrase)].filter(Boolean);
  if (!want.length) return -1;
  return text.split('\n').findIndex((l) => { const words = new Set(norm(l).split(' ')); return want.every((w) => (w.includes(' ') ? norm(l).includes(w) : words.has(w))); });
}

export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
