// Güvenli yazma: taranan repo güvenilmez kabul edilir. Çıktı klasörü ya da dosyası
// sembolik bağ ise yazılmaz (repo dışına yazdırma saldırısı). Dosyalar geçici dosyaya
// yazılıp rename ile yerine konur; rename bağın hedefini değil bağın kendisini değiştirir.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function isLink(p) { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } }

export function ensureSafeDir(dir) {
  // Klasör ve var olan her üst bileşen (kök dosya sistemine kadar değil, ilk var olana kadar) bağ olmamalı
  if (isLink(dir)) throw new Error(`güvenlik: çıktı klasörü sembolik bağ, yazılmadı: ${dir}`);
  fs.mkdirSync(dir, { recursive: true });
  if (isLink(dir) || !fs.lstatSync(dir).isDirectory()) throw new Error(`güvenlik: çıktı klasörü gerçek bir klasör değil: ${dir}`);
  return fs.realpathSync(dir);
}

export function safeWrite(dir, name, data) {
  const real = ensureSafeDir(dir);
  const target = path.join(real, name);
  if (path.dirname(target) !== real) throw new Error(`güvenlik: geçersiz dosya adı: ${name}`);
  if (isLink(target)) throw new Error(`güvenlik: hedef dosya sembolik bağ, yazılmadı: ${target}`);
  const tmp = path.join(real, `.${name}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  const fd = fs.openSync(tmp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW ?? 0), 0o644);
  try { fs.writeSync(fd, data); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, target);
  return target;
}

export function safeCopy(dir, fromName, toName) {
  const real = ensureSafeDir(dir);
  const src = path.join(real, fromName);
  if (isLink(src)) throw new Error(`güvenlik: kaynak dosya sembolik bağ: ${src}`);
  return safeWrite(real, toName, fs.readFileSync(src));
}

export function assertNoLinkInside(root, rel) {
  // root altındaki rel yolunun hiçbir bileşeni bağ olmamalı (skill kurulumu için)
  let cur = root;
  for (const part of rel.split(/[\\/]/).filter(Boolean)) {
    cur = path.join(cur, part);
    if (isLink(cur)) throw new Error(`güvenlik: yol sembolik bağ içeriyor, kurulmadı: ${cur}`);
  }
}

// Kurulum klasörünü baştan yaratır: hiçbir bileşen bağ olamaz, mevcut içerik (içindeki bağlar dahil,
// bağlar izlenmeden) silinir, yeni klasörün gerçek yolu kökün altında kalmalıdır. Sonra kopya taze,
// bağsız bir hedefe yapılır. Yalnız growth-compass'ın kendi kurulum klasörleri için kullanılır.
export function freshInstallDir(root, rel) {
  assertNoLinkInside(root, rel);
  const dir = path.join(root, rel);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  assertNoLinkInside(root, rel);
  const realRoot = fs.realpathSync(root);
  const realDir = fs.realpathSync(dir);
  if (realDir !== realRoot && !realDir.startsWith(realRoot + path.sep)) throw new Error(`güvenlik: kurulum klasörü proje dışına çıkıyor: ${realDir}`);
  return dir;
}
