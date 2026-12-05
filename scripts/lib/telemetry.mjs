// live-telemetry.json: ajanın MCP ile çektiği salt okunur, TOPLU canlı veri. CLI yalnız okur/doğrular.
// Her sayı kaynak + pencere taşır; kişisel veri anahtarı (e-posta, kullanıcı kimliği…) reddedilir.
import fs from 'node:fs';
import path from 'node:path';

const PII_PARTS = new Set(['email', 'mail', 'phone', 'ip', 'uid', 'userid', 'distinctid', 'fullname', 'address', 'tckimlik', 'tc', 'ssn', 'iban']);
// camelCase ve tire/alt çizgi ayrılır; ardışık parçalar da birleştirilerek denenir (user_id → userid, e_mail → email).
function isPII(key) {
  const parts = String(key).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i < parts.length; i++) for (let j = i; j < Math.min(parts.length, i + 3); j++) if (PII_PARTS.has(parts.slice(i, j + 1).join(''))) return true;
  return false;
}
const PII_VALUE = [/[^\s@]+@[^\s@]+\.[a-z]{2,}/i, /(\+?\d[\d\s().-]{8,}\d)/];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function scanKeys(v, errors, seen = new Set()) {
  if (Array.isArray(v)) { for (const x of v) scanKeys(x, errors, seen); return; }
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v)) {
    if (isPII(k) && !seen.has(k)) { seen.add(k); errors.push(`kişisel veri anahtarı: ${k}`); }
    if (k === 'metric' && typeof x === 'string' && isPII(x) && !seen.has(x)) { seen.add(x); errors.push(`kişisel veri anahtarı: ${x}`); }
    if (typeof x === 'string' && !/^(generated_at|from|to|tool|unit|source|name|metric)$/.test(k) && PII_VALUE.some((re) => re.test(x))) errors.push(`kişisel veri değeri: ${k}`);
    scanKeys(x, errors, seen);
  }
}
const win = (w) => w && DATE.test(w.from) && DATE.test(w.to);

export function validateTelemetry(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['nesne değil'] };
  if (!obj.generated_at || Number.isNaN(Date.parse(obj.generated_at))) errors.push('generated_at ISO tarih değil');
  if (!win(obj.window)) errors.push('window {from,to} YYYY-MM-DD değil');
  const sources = Array.isArray(obj.sources) ? obj.sources : (errors.push('sources dizi değil'), []);
  const names = new Set();
  for (const s of sources) {
    if (!s || typeof s.name !== 'string' || typeof s.tool !== 'string' || typeof s.ok !== 'boolean') errors.push(`kaynak eksik alan: ${JSON.stringify(s)?.slice(0, 80)}`);
    else names.add(s.name);
  }
  if (!obj.cells || typeof obj.cells !== 'object' || Array.isArray(obj.cells)) errors.push('cells nesne değil');
  else for (const [cell, rows] of Object.entries(obj.cells)) {
    if (!/^[\w-]+ × [\w-]+$/.test(cell)) errors.push(`hücre adı "<huni> × <katman>" değil: ${cell}`);
    if (!Array.isArray(rows)) { errors.push(`${cell}: dizi değil`); continue; }
    for (const r of rows) {
      if (!r || typeof r.metric !== 'string') { errors.push(`${cell}: metric yok`); continue; }
      if (typeof r.value !== 'number' || !Number.isFinite(r.value)) errors.push(`${cell}/${r.metric}: value sonlu sayı değil`);
      if (typeof r.unit !== 'string') errors.push(`${cell}/${r.metric}: unit yok`);
      if (!names.has(r.source)) errors.push(`${cell}/${r.metric}: source "${r.source}" sources içinde yok`);
      if (!win(r.window)) errors.push(`${cell}/${r.metric}: window yok/bozuk`);
    }
  }
  scanKeys(obj, errors);
  return { ok: errors.length === 0, errors };
}

export function readTelemetry(dir) {
  const p = path.join(dir, 'live-telemetry.json');
  let st; try { st = fs.lstatSync(p); } catch { return { file: null, data: null, errors: [] }; }
  if (st.isSymbolicLink()) return { file: null, data: null, errors: ['live-telemetry.json sembolik bağ; okunmadı'] };
  let data; try { data = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return { file: p, data: null, errors: [`JSON okunamadı: ${e.message}`] }; }
  const v = validateTelemetry(data);
  return { file: p, data: v.ok ? data : null, errors: v.errors };
}
