import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const SCAN = path.resolve('scripts/scan-workspace.mjs');
const FIX = path.resolve('tests/fixtures');

// Fixture'ı geçici klasöre kopyala (git'siz, çıktı fixture'ı kirletmesin) ve tara.
export function scan(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `gc-${name}-`));
  fs.cpSync(path.join(FIX, name), dir, { recursive: true });
  execFileSync(process.execPath, [SCAN, '--root', dir, '--quiet']);
  return JSON.parse(fs.readFileSync(path.join(dir, '.growth-context', 'code-map.json'), 'utf8')).workspace;
}

// Hazır bir klasörü (ör. değiştirilmiş fixture kopyası) tara.
export function scanDir(dir, extraArgs = []) {
  execFileSync(process.execPath, [SCAN, '--root', dir, '--quiet', ...extraArgs]);
  return JSON.parse(fs.readFileSync(path.join(dir, '.growth-context', 'code-map.json'), 'utf8')).workspace;
}

// Tüm code-map.json (workspace + family + related) ve çıktı klasörü.
export function scanFull(dir, extraArgs = []) {
  const r = spawnSync(process.execPath, [SCAN, '--root', dir, '--quiet', ...extraArgs], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`scan failed: ${r.stderr}`);
  const out = path.join(dir, '.growth-context');
  return {
    map: JSON.parse(fs.readFileSync(path.join(out, 'code-map.json'), 'utf8')),
    summary: fs.readFileSync(path.join(out, 'code-map.summary.md'), 'utf8'),
    stderr: r.stderr, stdout: r.stdout,
  };
}

export function copyFixture(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `gc-${name}-`));
  fs.cpSync(path.join(FIX, name), dir, { recursive: true });
  return dir;
}
