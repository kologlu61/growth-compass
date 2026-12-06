import fs from 'node:fs';
import path from 'node:path';

const FIX = path.resolve('tests/fixtures');
const LIMIT = 512 * 1024;
const SKIP = new Set(['node_modules', '.git', '.growth-context']);

function walk(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(dir, r));
    else out.push(r);
  }
  return out;
}

// Fixture'dan bağlam: { files, rd, routes, stack, schema }. Rotalar ve şema testte elle verilir.
export function fixtureCtx(name, routes = [], { stack, schema } = {}) {
  const root = path.join(FIX, name);
  const files = walk(root).sort();
  const rd = (f) => {
    try {
      const p = path.join(root, f);
      return fs.statSync(p).size > LIMIT ? null : fs.readFileSync(p, 'utf8');
    } catch { return null; }
  };
  const emptyStack = { languages: [], frameworks: [], frontend: [], database: [], payments: [], analytics: [], infra: [], i18n: [], testing: [], other: [] };
  return { files, rd, routes, stack: { ...emptyStack, ...(stack || {}) }, schema: schema || [] };
}
