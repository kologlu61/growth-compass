import fs from 'node:fs';
import path from 'node:path';

// Proje ayar dosyası: <root>/growth-compass.json. Yalnız tekrar yazılan tarama parametrelerini tutar;
// gizli değer (anahtar, token) için yeri yoktur. Komut satırında verilen değer her zaman önce gelir.
export const CONFIG_FILE = 'growth-compass.json';
const KEYS = { landing: 'string', url: 'string', lang: 'string', out: 'string', related: 'string[]' };

// Config'deki out yalnız proje kökünün içindeki göreli bir klasör olabilir (sembolik bağla da dışarı çıkamaz).
// Proje dışına yazmak için --out bayrağı açıkça verilir: başkasının reposundaki bir dosya çıktıyı başka yere yönlendiremez.
function outInside(root, rel) {
  if (path.isAbsolute(rel)) return false;
  const abs = path.resolve(root, rel);
  const inside = (base, p) => { const r = path.relative(base, p); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); };
  if (!inside(root, abs)) return false;
  let realRoot; try { realRoot = fs.realpathSync(root); } catch { return false; }
  let probe = abs; const tail = [];
  while (!fs.existsSync(probe)) { tail.unshift(path.basename(probe)); probe = path.dirname(probe); }
  let realProbe; try { realProbe = fs.realpathSync(probe); } catch { return false; }
  return inside(realRoot, path.join(realProbe, ...tail));
}

const typeOk = (t, v) => (t === 'string[]' ? Array.isArray(v) && v.every((x) => typeof x === 'string' && x) : typeof v === 'string' && v !== '');

export function loadConfig(root) {
  const file = path.join(root, CONFIG_FILE);
  if (!fs.existsSync(file)) return { config: {}, file: null, warnings: [] };
  let raw;
  try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {
    return { config: {}, file, warnings: [`${CONFIG_FILE} okunamadı (${e.message}); ayarlar yok sayıldı`] };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { config: {}, file, warnings: [`${CONFIG_FILE} bir JSON nesnesi değil; yok sayıldı`] };
  const config = {}; const warnings = [];
  for (const [k, v] of Object.entries(raw)) {
    if (!(k in KEYS)) { warnings.push(`${CONFIG_FILE}: bilinmeyen anahtar "${k}" yok sayıldı (geçerli: ${Object.keys(KEYS).join(', ')})`); continue; }
    if (!typeOk(KEYS[k], v)) { warnings.push(`${CONFIG_FILE}: "${k}" ${KEYS[k] === 'string[]' ? 'metin dizisi' : 'boş olmayan metin'} olmalı; yok sayıldı`); continue; }
    if (k === 'out' && !outInside(root, v)) { warnings.push(`${CONFIG_FILE}: "out" proje kökünün içinde göreli bir klasör olmalı; proje dışı için --out bayrağını kullanın. Yok sayıldı`); continue; }
    config[k] = v;
  }
  return { config, file, warnings };
}

// args: komut satırı; config: dosya. Klasör yolları köke göre çözülür (related, family.mjs tarafından köke göre çözülür).
export function mergeConfig(args, config, root) {
  const m = { ...args };
  for (const k of ['url', 'lang']) if (m[k] === undefined && config[k] !== undefined) m[k] = config[k];
  for (const k of ['landing', 'out']) if (m[k] === undefined && config[k] !== undefined) m[k] = path.resolve(root, config[k]);
  if (!(m.related && m.related.length) && config.related) m.related = [...config.related];
  return m;
}
