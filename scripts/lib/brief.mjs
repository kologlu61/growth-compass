// brief: oturum başında ajana verilecek ≤ ~300 tokenlık pusula özeti.
// Girdi: code-map.json (+ varsa strategy-map.md, decisions.md). Kaynak yoksa boş döner (kanca sessiz kalır).
import fs from 'node:fs';
import path from 'node:path';

const MAX_CHARS = 1400;

function readIf(dir, name) {
  const p = path.join(dir, name);
  try { if (fs.lstatSync(p).isSymbolicLink()) return null; return fs.readFileSync(p, 'utf8'); } catch { return null; }
}

function weakestLinks(md) {
  if (!md) return [];
  const lines = md.split('\n');
  const i = lines.findIndex((l) => /^#{1,4}\s.*(en zayıf|weakest)/i.test(l));
  if (i < 0) return [];
  const level = lines[i].match(/^#+/)[0].length;
  const out = [];
  for (const l of lines.slice(i + 1)) {
    const h = l.match(/^(#{1,6})\s+(.*)$/);
    if (h && h[1].length <= level) break;
    if (h) { out.push(h[2].replace(/\*\*/g, '')); }
    else {
      const row = l.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/);
      if (row && !/^[-:\s]+$/.test(row[1]) && !/^(#|sıra|halka|kimlik|no)$/i.test(row[1].trim())) out.push(`${row[1]} — ${row[2]}`.replace(/\*\*/g, ''));
      const item = !row && l.match(/^\s*\d+\.\s+(.*)$/);
      if (item) out.push(item[1].replace(/\*\*/g, ''));
    }
    if (out.length >= 3) break;
  }
  return out.map((s) => (s.length > 160 ? s.slice(0, 157) + '…' : s));
}

export function buildBrief(out, { inform = false } = {}) {
  const cm = readIf(out, 'code-map.json');
  if (!cm) return '';
  let j; try { j = JSON.parse(cm); } catch { return ''; }
  const w = j.workspace || {};
  const ageDays = Math.floor((Date.now() - Date.parse(j.generated_at)) / 86400000);
  L(`🧭 growth-compass pusulası (tarama ${ageDays} gün önce${ageDays > 14 ? ' — ESKİ, `npx growth-compass scan` öner' : ''})`);
  const weak = weakestLinks(readIf(out, 'strategy-map.md'));
  if (weak.length) { L('En zayıf halkalar (strategy-map.md):'); weak.forEach((x, n) => L(`${n + 1}. ${x}`)); }
  else {
    L('En önemli sinyaller (strategy-map.md henüz yok):');
    for (const q of (w.quick_signals || []).slice(0, 3)) L(`- ${q.text.length > 150 ? q.text.slice(0, 147) + '…' : q.text}`);
  }
  const guards = (w.gates?.items || []).filter((g) => g.kind === 'launch-guard');
  if (guards.length) L(`Açılış kapıları: ${guards.map((g) => `${g.key}→${g.waits_for}`).join(', ')}`);
  const dec = readIf(out, 'decisions.md');
  const pending = dec ? (dec.match(/BEKLİYOR/g) || []).length : 0;
  if (pending) L(`Bekleyen karar: ${pending} (decisions.md)`);
  L(inform
    ? 'Bilgi amaçlı: kullanıcıya soru sorma, akışı durdurma. İş bitince raporuna tek satır ekle: işin koordinatı (huni × katman) ve yukarıdaki zayıf halkalarla ilişkisi.'
    : 'Kural: yeni işe başlamadan koordinatını (huni × katman) söyle; daha zayıf halka varsa kullanıcıya tek cümleyle sor.');
  let s = L.out.join('\n');
  if (s.length > MAX_CHARS) s = s.slice(0, MAX_CHARS - 1) + '…';
  return s;

  function L(x) { (L.out ??= []).push(x); }
}
