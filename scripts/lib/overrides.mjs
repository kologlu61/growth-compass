// truth-overrides.yaml — kullanıcının bilinçli istisnaları. Bağımlılık eklememek için
// yalnız şu düz biçimi okur (şablon: templates/truth-overrides.yaml):
//
// overrides:
//   - id: canli-sohbet
//     decision: keep-claim        # keep-claim | hide-feature | accept-gap | defer
//     reason: "2 hafta içinde yayında"
//     until: 2027-01-15           # isteğe bağlı; geçince check uyarır
//     owner: kologlu61            # isteğe bağlı
import fs from 'node:fs';
import path from 'node:path';

export const DECISIONS = new Set(['keep-claim', 'hide-feature', 'accept-gap', 'defer']);

export function parseOverrides(text) {
  const items = [];
  const errors = [];
  let cur = null;
  const lines = text.split('\n');
  lines.forEach((raw, i) => {
    const line = raw.replace(/(^|\s+)#.*$/, '').replace(/\s+$/, '');
    if (!line.trim() || /^overrides:\s*$/.test(line)) return;
    const start = line.match(/^\s*-\s+(\w+):\s*(.*)$/);
    const cont = line.match(/^\s+(\w+):\s*(.*)$/);
    if (start) { cur = {}; items.push(cur); cur[start[1]] = unquote(start[2]); }
    else if (cont && cur) cur[cont[1]] = unquote(cont[2]);
    else errors.push(`satır ${i + 1}: okunamadı: ${raw.trim()}`);
  });
  for (const [n, o] of items.entries()) {
    if (!o.id) errors.push(`kayıt ${n + 1}: id yok`);
    if (!DECISIONS.has(o.decision)) errors.push(`kayıt ${n + 1} (${o.id}): decision şunlardan biri olmalı: ${[...DECISIONS].join(', ')}`);
    if (!o.reason) errors.push(`kayıt ${n + 1} (${o.id}): reason (gerekçe) zorunlu`);
  }
  const today = new Date().toISOString().slice(0, 10);
  const expired = items.filter((o) => o.until && o.until < today).map((o) => o.id);
  return { items, errors, expired };
}

function unquote(v) { return v.replace(/^["'](.*)["']$/, '$1'); }

export function readOverrides(dir) {
  const p = path.join(dir, 'truth-overrides.yaml');
  try {
    if (fs.lstatSync(p).isSymbolicLink()) return { file: null, items: [], errors: ['truth-overrides.yaml sembolik bağ; okunmadı'], expired: [] };
  } catch { return { file: null, items: [], errors: [], expired: [] }; }
  return { file: p, ...parseOverrides(fs.readFileSync(p, 'utf8')) };
}
