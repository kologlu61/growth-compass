#!/usr/bin/env node
// growth-compass CLI — sıfır bağımlılık. Komutlar: scan | check | install-skills | help
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { safeCopy, safeWrite, assertNoLinkInside } from '../scripts/lib/safe-fs.mjs';
import { readOverrides } from '../scripts/lib/overrides.mjs';

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCAN = path.join(PKG_ROOT, 'scripts', 'scan-workspace.mjs');
const [cmd = 'help', ...rest] = process.argv.slice(2);

const opt = (name, def) => { const i = rest.indexOf(`--${name}`); return i >= 0 && rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : def; };
const root = path.resolve(opt('root', process.cwd()));
const out = path.resolve(opt('out', path.join(root, '.growth-context')));

function runScan(extra = []) {
  const r = spawnSync(process.execPath, [SCAN, '--root', root, '--out', out, ...passThrough(), ...extra], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
function passThrough() {
  const a = [];
  for (const k of ['landing', 'url']) { const v = opt(k); if (v) a.push(`--${k}`, v); }
  return a;
}

switch (cmd) {
  case 'scan':
  case 'init': {
    runScan();
    console.log(`\nSonraki adım: ajanınızda "growth-compass" skill'ini çalıştırın (ör. Claude Code: "growth compass ile projeyi analiz et").`);
    if (cmd === 'init') console.log(`Skill kurulu değilse: npx growth-compass install-skills --target claude|cursor|agents`);
    break;
  }
  case 'check': {
    // Drift: önceki taramayı sakla, yeniden tara, farkı raporla. Varsayılan engellemez (exit 0); --strict ile fark varsa exit 1.
    const cur = path.join(out, 'code-map.json');
    const prev = path.join(out, 'code-map.prev.json');
    if (!fs.existsSync(cur)) { console.log('Önce `growth-compass scan` çalıştırın.'); process.exit(0); }
    safeCopy(out, 'code-map.json', 'code-map.prev.json');
    runScan(['--quiet']);
    const a = JSON.parse(fs.readFileSync(prev, 'utf8')).workspace;
    const b = JSON.parse(fs.readFileSync(cur, 'utf8')).workspace;
    const diff = (name, xs, ys, key) => {
      const A = new Set(xs.map(key)); const B = new Set(ys.map(key));
      const added = [...B].filter((x) => !A.has(x)); const removed = [...A].filter((x) => !B.has(x));
      if (added.length || removed.length) console.log(`• ${name}: +${added.length} / -${removed.length}${added.length ? `\n   + ${added.slice(0, 10).join('\n   + ')}` : ''}${removed.length ? `\n   - ${removed.slice(0, 10).join('\n   - ')}` : ''}`);
      return added.length + removed.length;
    };
    let n = 0;
    n += diff('Rotalar', [...a.routes.web, ...a.routes.api], [...b.routes.web, ...b.routes.api], (r) => `${r.method} ${r.path}`);
    n += diff('Tablolar', a.schema.tables, b.schema.tables, (t) => t.name);
    n += diff('Bayraklar', a.flags.items, b.flags.items, (f) => `${f.key}=${f.default}`);
    n += diff('Vitrin iddia adayları', a.marketing_copy.claim_candidates, b.marketing_copy.claim_candidates, (c) => `${c.lang}:${c.key}=${c.text}`);
    n += diff('Vitrin sayfaları', a.surfaces.marketing.files.map((f) => ({ f })), b.surfaces.marketing.files.map((f) => ({ f })), (x) => x.f);
    n += diff('Plan limiti sütunları', a.pricing.limit_enforcement || [], b.pricing.limit_enforcement || [], (c) => `${c.table}.${c.column}`);
    n += diff('Hızlı sinyaller', a.quick_signals || [], b.quick_signals || [], (q) => q.id);
    const ov = readOverrides(out);
    if (ov.expired.length) console.log(`• Süresi geçen istisnalar (truth-overrides.yaml): ${ov.expired.join(', ')} — karar yeniden gözden geçirilmeli`);
    if (ov.errors.length) console.log(`• truth-overrides.yaml biçim hataları: ${ov.errors.join('; ')}`);
    if (!n) console.log('growth-compass check: kod ↔ vitrin yüzeyinde değişiklik yok.');
    else console.log(`\nNot: ${n} değişiklik vitrin iddialarını etkileyebilir. Ajanınızda "growth-compass truth audit" ile etkilenen iddiaları gözden geçirin.`);
    process.exit(n && rest.includes('--strict') ? 1 : 0);
  }
  case 'install-skills': {
    const target = opt('target', 'claude');
    const dest = { claude: '.claude/skills', cursor: '.cursor/skills', agents: '.agents/skills' }[target];
    if (!dest) { console.error('--target claude|cursor|agents'); process.exit(1); }
    const src = path.join(PKG_ROOT, 'skills');
    assertNoLinkInside(root, dest);
    for (const d of fs.readdirSync(src)) {
      assertNoLinkInside(root, `${dest}/growth-compass-${d}`);
      const to = path.join(root, dest, `growth-compass-${d}`);
      fs.cpSync(path.join(src, d), to, { recursive: true });
      console.log(`kuruldu: ${path.relative(root, to)}`);
    }
    // tarayıcı ve bağlayıcılar orkestratörün yanına
    const orch = path.join(root, dest, 'growth-compass-00-compass-orchestrator');
    fs.cpSync(path.join(PKG_ROOT, 'scripts'), path.join(orch, 'scripts'), { recursive: true });
    fs.cpSync(path.join(PKG_ROOT, 'connectors'), path.join(orch, 'connectors'), { recursive: true });
    break;
  }
  case 'hooks': {
    // Engellemeyen pre-push kancası: drift varsa bilgi notu basar, push'u durdurmaz.
    const hookDir = path.join(root, '.git', 'hooks');
    if (!fs.existsSync(path.join(root, '.git'))) { console.error('Git deposu değil.'); process.exit(1); }
    assertNoLinkInside(root, '.git/hooks');
    const hookPath = path.join(hookDir, 'pre-push');
    if (fs.existsSync(hookPath) && !fs.readFileSync(hookPath, 'utf8').includes('growth-compass')) {
      console.error(`Mevcut bir pre-push kancası var: ${hookPath}. Üzerine yazmıyorum; içine şu satırı elle ekleyin:\n  npx --yes growth-compass check || true`);
      process.exit(1);
    }
    safeWrite(hookDir, 'pre-push', `#!/bin/sh\n# growth-compass: engellemeyen drift notu (--strict ile engelleyen yapılabilir)\nnpx --yes growth-compass check || true\n`);
    fs.chmodSync(hookPath, 0o755);
    console.log(`kuruldu: ${path.relative(root, hookPath)} (engellemez; kaldırmak için dosyayı silin)`);
    break;
  }
  case 'rule': {
    // "Yaşayan pusula": projenin ajan kural dosyasına eklenecek parça. Dosyaya kendisi YAZMAZ; yazdırır.
    console.log(fs.readFileSync(path.join(PKG_ROOT, 'templates', 'compass-rule.md'), 'utf8'));
    console.log('\n↑ Bu parçayı CLAUDE.md / AGENTS.md / .cursorrules dosyanıza ekleyin.');
    break;
  }
  case 'overrides': {
    const ov = readOverrides(out);
    if (!ov.file) { console.log(`truth-overrides.yaml yok. Şablon: ${path.join(PKG_ROOT, 'templates', 'truth-overrides.yaml')}`); break; }
    console.log(`${ov.items.length} istisna · hata ${ov.errors.length} · süresi geçen ${ov.expired.length}`);
    for (const e of ov.errors) console.log(`  ✗ ${e}`);
    for (const id of ov.expired) console.log(`  ⏰ ${id}`);
    process.exit(ov.errors.length ? 1 : 0);
  }
  default:
    console.log(`growth-compass — kod ↔ vitrin ↔ büyüme pusulası

Kullanım:
  npx growth-compass scan   [--root .] [--landing ../site] [--url https://site] [--out .growth-context]
  npx growth-compass check  [--strict]      # drift: son taramadan beri değişen rota/tablo/bayrak/vitrin
  npx growth-compass install-skills --target claude|cursor|agents
  npx growth-compass hooks                  # engellemeyen pre-push drift notu
  npx growth-compass rule                   # "yaşayan pusula" kural parçasını yazdır (CLAUDE.md/AGENTS.md için)
  npx growth-compass overrides              # truth-overrides.yaml doğrula
`);
}
