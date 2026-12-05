#!/usr/bin/env node
// growth-compass CLI — sıfır bağımlılık. Komutlar: scan | check | brief | install-skills | install-hooks | hooks | rule | overrides | help
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { safeCopy, safeWrite, assertNoLinkInside } from '../scripts/lib/safe-fs.mjs';
import { readOverrides } from '../scripts/lib/overrides.mjs';
import { quickCheck } from '../scripts/lib/quick-check.mjs';
import { buildBrief } from '../scripts/lib/brief.mjs';

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCAN = path.join(PKG_ROOT, 'scripts', 'scan-workspace.mjs');
const [cmd = 'help', ...rest] = process.argv.slice(2);

const opt = (name, def) => { const i = rest.indexOf(`--${name}`); return i >= 0 && rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : def; };
const root = path.resolve(opt('root', process.env.CLAUDE_PROJECT_DIR || process.cwd()));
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
    if (rest.includes('--changed')) { await changedCheck(); break; }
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
    n += diff('Kapılar', a.gates?.items || [], b.gates?.items || [], (g) => `${g.kind}:${g.key}=${g.value ?? ''}`);
    n += diff('İzinli ama vitrinde olmayan iddialar', a.registry_coverage?.approved_not_on_site || [], b.registry_coverage?.approved_not_on_site || [], (x) => x.id);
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
  case 'brief': {
    const text = buildBrief(out);
    if (rest.includes('--hook')) {
      if (text) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }));
    } else console.log(text || 'Pusula yok: önce `growth-compass scan` çalıştırın.');
    break;
  }
  case 'install-hooks': {
    // Claude Code proje kancaları. Kalıcı yapılandırma olduğu için --yes olmadan yalnız planı gösterir.
    const target = opt('target', 'claude');
    if (target !== 'claude') { console.error('Şimdilik yalnız --target claude. Diğer ajanlar için: `growth-compass rule` + `growth-compass hooks` (git).'); process.exit(1); }
    const strict = rest.includes('--strict');
    const local = '.claude/growth-compass';
    const cliCmd = `node "$CLAUDE_PROJECT_DIR/${local}/bin/cli.js"`;
    const hooks = {
      SessionStart: [{ hooks: [{ type: 'command', command: `${cliCmd} brief --hook`, timeout: 10 }] }],
      Stop: [{ hooks: [{ type: 'command', command: `${cliCmd} check --changed --hook${strict ? ' --strict' : ''}`, timeout: 20 }] }],
    };
    const settingsPath = path.join(root, '.claude', 'settings.json');
    console.log(`Kurulacak (proje: ${root}):\n  1) ${local}/ ← CLI kopyası (bin, scripts, connectors; npm gerekmez)\n  2) .claude/settings.json → hooks:\n${JSON.stringify(hooks, null, 2).replace(/^/gm, '     ')}\n  SessionStart: pusula özetini (≤300 token) bağlama ekler; tarama yoksa sessiz.\n  Stop: tur sonunda değişen dosyalara hızlı denetim; ${strict ? 'uyarı varsa ajanı DURDURUP düzelttirir (strict)' : 'yalnız not düşer, engellemez'}.`);
    if (!rest.includes('--yes')) { console.log('\nYazmak için aynı komutu --yes ile çalıştırın. Kaldırmak: .claude/settings.json içindeki growth-compass kancalarını ve .claude/growth-compass/ klasörünü silin.'); break; }
    assertNoLinkInside(root, '.claude');
    const dest = path.join(root, local);
    fs.mkdirSync(dest, { recursive: true });
    for (const d of ['bin', 'scripts', 'connectors']) fs.cpSync(path.join(PKG_ROOT, d), path.join(dest, d), { recursive: true });
    fs.copyFileSync(path.join(PKG_ROOT, 'package.json'), path.join(dest, 'package.json'));
    let settings = {};
    if (fs.existsSync(settingsPath)) {
      try { settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8')); } catch { console.error('.claude/settings.json okunamadı (geçersiz JSON); dokunmuyorum.'); process.exit(1); }
    }
    settings.hooks ??= {};
    for (const [ev, list] of Object.entries(hooks)) {
      const kept = (settings.hooks[ev] || []).filter((h) => !JSON.stringify(h).includes('growth-compass'));
      settings.hooks[ev] = [...kept, ...list];
    }
    safeWrite(path.join(root, '.claude'), 'settings.json', JSON.stringify(settings, null, 2) + '\n');
    console.log('\nkuruldu. Yeni bir Claude Code oturumunda etkin olur.');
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
  npx growth-compass check --changed [dosya…] [--base HEAD]  # yalnız değişen cümle/kapılar, yeniden taramadan (<1 sn)
  npx growth-compass brief                  # oturum başı pusula özeti (≤300 token)
  npx growth-compass install-hooks [--yes] [--strict]  # Claude Code kancaları (SessionStart: brief, Stop: check --changed)
  npx growth-compass hooks                  # engellemeyen pre-push drift notu
  npx growth-compass rule                   # "yaşayan pusula" kural parçasını yazdır (CLAUDE.md/AGENTS.md için)
  npx growth-compass overrides              # truth-overrides.yaml doğrula
`);
}

async function changedCheck() {
  const cm = path.join(out, 'code-map.json');
  const hook = rest.includes('--hook');
  let hookInput = {};
  if (hook) { try { hookInput = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { hookInput = {}; } }
  if (hook && hookInput.stop_hook_active) process.exit(0); // kanca döngüsünü önle
  if (!fs.existsSync(cm)) { if (!hook) console.log('Önce `growth-compass scan` çalıştırın.'); process.exit(0); }
  const i = rest.indexOf('--changed');
  let files = [];
  for (let k = i + 1; k < rest.length && !rest[k].startsWith('--'); k++) files.push(...rest[k].split(','));
  if (!files.length) {
    const g = (a) => spawnSync('git', ['-C', root, ...a], { encoding: 'utf8' }).stdout || '';
    files = [...new Set([...g(['diff', '--name-only', 'HEAD']).split('\n'), ...g(['ls-files', '--others', '--exclude-standard']).split('\n')].filter(Boolean))];
  }
  const baseRef = opt('base', 'HEAD');
  const baseText = (f) => { const r = spawnSync('git', ['-C', root, 'show', `${baseRef}:${f}`], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }); return r.status === 0 ? r.stdout : null; };
  const notes = quickCheck({ root, codeMap: JSON.parse(fs.readFileSync(cm, 'utf8')), changed: files, baseText });
  const warn = notes.filter((n) => n.level === 'warn');
  const text = notes.length ? `growth-compass: ${notes.length} not (${warn.length} uyarı)\n` + notes.slice(0, 12).map((n) => `${n.level === 'warn' ? '⚠' : '•'} ${n.file}: ${n.text}`).join('\n') + (notes.length > 12 ? `\n… +${notes.length - 12}` : '') : '';
  if (hook) {
    if (!text) process.exit(0);
    if (rest.includes('--strict') && warn.length) process.stdout.write(JSON.stringify({ decision: 'block', reason: text + '\nUyarıları düzelt ya da gerekçesiyle truth-overrides.yaml\'a yaz.' }));
    else process.stdout.write(JSON.stringify({ systemMessage: text }));
    process.exit(0);
  }
  console.log(text || `growth-compass check --changed: ${files.length} dosyada vitrin/kapı/plan etkisi yok.`);
  process.exit(rest.includes('--strict') && warn.length ? 1 : 0);
}
