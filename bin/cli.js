#!/usr/bin/env node
// growth-compass CLI — sıfır bağımlılık. Komutlar: scan | check | brief | telemetry | install-skills | install-hooks | hooks | rule | overrides | help
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { safeCopy, safeWrite, assertNoLinkInside, freshInstallDir } from '../scripts/lib/safe-fs.mjs';
import { readOverrides } from '../scripts/lib/overrides.mjs';
import { quickCheck } from '../scripts/lib/quick-check.mjs';
import { buildBrief } from '../scripts/lib/brief.mjs';
import { readTelemetry } from '../scripts/lib/telemetry.mjs';
import { readLedger, addCard, observe } from '../scripts/lib/ledger.mjs';
import { loadConfig } from '../scripts/lib/config.mjs';

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCAN = path.join(PKG_ROOT, 'scripts', 'scan-workspace.mjs');
const [cmd = 'help', ...rest] = process.argv.slice(2);

// Bizim kancamız: komut cli.js'e 'brief --hook' ya da 'check --changed --hook' ile gider (yol klasör adından bağımsız).
const isOurHook = (h) => /cli\.js["']? (brief --hook|check --changed --hook)/.test(JSON.stringify(h).replace(/\\"/g, '"'));
const opt = (name, def) => { const i = rest.indexOf(`--${name}`); return i >= 0 && rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : def; };
const root = path.resolve(opt('root', process.env.CLAUDE_PROJECT_DIR || process.cwd()));
// growth-compass.json (varsa) yalnız komut satırında verilmeyen değerleri doldurur.
const cfg = loadConfig(root).config;
const out = path.resolve(opt('out', cfg.out ? path.resolve(root, cfg.out) : path.join(root, '.growth-context')));

function runScan(extra = []) {
  const r = spawnSync(process.execPath, [SCAN, '--root', root, '--out', out, ...passThrough(), ...extra], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
function passThrough() {
  const a = [];
  for (const k of ['landing', 'url', 'lang']) { const v = opt(k); if (v) a.push(`--${k}`, v); }
  if (rest.includes('--quiet')) a.push('--quiet');
  // --related tekrar edilebilir: her biri ayrı geçer.
  rest.forEach((x, i) => { if (x === '--related' && rest[i + 1] && !rest[i + 1].startsWith('--')) a.push('--related', rest[i + 1]); });
  return a;
}

switch (cmd) {
  case 'scan':
  case 'init': {
    runScan();
    if (rest.includes('--quiet')) break;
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
      const to = freshInstallDir(root, `${dest}/growth-compass-${d}`);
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
    const text = buildBrief(out, { inform: rest.includes('--inform') });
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
    const inform = rest.includes('--inform');
    // --local: yalnız kişisel (gitignore'daki) settings.local.json; CLI kopyalanmaz, bu paket mutlak yoldan çağrılır,
    // tarama çıktısı --out ile proje dışında tutulabilir. Projenin git'inde hiçbir şey değişmez.
    const localMode = rest.includes('--local');
    const local = '.claude/growth-compass';
    // Tek tırnak: kabuk $(…), `…` ve $değişken genişletmesi yapmaz; içteki ' güvenle kaçırılır.
    const q = (x) => `'${String(x).replace(/'/g, `'\\''`)}'`;
    const cliCmd = localMode ? `node ${q(path.join(PKG_ROOT, 'bin', 'cli.js'))}` : `node "$CLAUDE_PROJECT_DIR/${local}/bin/cli.js"`;
    const outArg = localMode ? ` --out ${q(out)}` : '';
    const hooks = {
      SessionStart: [{ hooks: [{ type: 'command', command: `${cliCmd} brief --hook${inform ? ' --inform' : ''}${outArg}`, timeout: 10 }] }],
      Stop: [{ hooks: [{ type: 'command', command: `${cliCmd} check --changed --hook${strict ? ' --strict' : ''}${outArg}`, timeout: 20 }] }],
    };
    const settingsName = localMode ? 'settings.local.json' : 'settings.json';
    const settingsPath = path.join(root, '.claude', settingsName);
    console.log(`Kurulacak (proje: ${root}):\n  1) ${localMode ? `CLI kopyalanmaz; kancalar ${PKG_ROOT} yolunu çağırır, çıktı: ${out}` : `${local}/ ← CLI kopyası (bin, scripts, connectors; npm gerekmez)`}\n  2) .claude/${settingsName} → hooks:\n${JSON.stringify(hooks, null, 2).replace(/^/gm, '     ')}\n  SessionStart: pusula özetini (≤300 token) bağlama ekler; tarama yoksa sessiz.\n  Stop: tur sonunda değişen dosyalara hızlı denetim; ${strict ? 'uyarı varsa ajanı DURDURUP düzelttirir (strict)' : 'yalnız not düşer, engellemez'}.`);
    if (!rest.includes('--yes')) { console.log(`\nYazmak için aynı komutu --yes ile çalıştırın. Kaldırmak: growth-compass uninstall-hooks${localMode ? ' --local' : ''}`); break; }
    assertNoLinkInside(root, `.claude/${settingsName}`);
    if (!localMode) {
      const dest = freshInstallDir(root, local);
      for (const d of ['bin', 'scripts', 'connectors']) fs.cpSync(path.join(PKG_ROOT, d), path.join(dest, d), { recursive: true });
      safeWrite(dest, 'package.json', fs.readFileSync(path.join(PKG_ROOT, 'package.json')));
    }
    let settings = {};
    if (fs.existsSync(settingsPath)) {
      try { settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8')); } catch { console.error('.claude/settings.json okunamadı (geçersiz JSON); dokunmuyorum.'); process.exit(1); }
    }
    settings.hooks ??= {};
    for (const [ev, list] of Object.entries(hooks)) {
      const kept = (settings.hooks[ev] || []).filter((h) => !isOurHook(h));
      settings.hooks[ev] = [...kept, ...list];
    }
    fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
    safeWrite(path.join(root, '.claude'), settingsName, JSON.stringify(settings, null, 2) + '\n');
    console.log('\nkuruldu. Yeni bir Claude Code oturumunda etkin olur.');
    break;
  }
  case 'uninstall-hooks': {
    const settingsName = rest.includes('--local') ? 'settings.local.json' : 'settings.json';
    const p = path.join(root, '.claude', settingsName);
    if (!fs.existsSync(p)) { console.log(`.claude/${settingsName} yok.`); break; }
    assertNoLinkInside(root, `.claude/${settingsName}`);
    const settings = JSON.parse(fs.readFileSync(p, 'utf8'));
    let removed = 0;
    for (const ev of Object.keys(settings.hooks || {})) {
      const kept = settings.hooks[ev].filter((h) => !isOurHook(h));
      removed += settings.hooks[ev].length - kept.length;
      if (kept.length) settings.hooks[ev] = kept; else delete settings.hooks[ev];
    }
    if (settings.hooks && !Object.keys(settings.hooks).length) delete settings.hooks;
    safeWrite(path.join(root, '.claude'), settingsName, JSON.stringify(settings, null, 2) + '\n');
    if (!rest.includes('--local')) { assertNoLinkInside(root, '.claude/growth-compass'); fs.rmSync(path.join(root, '.claude/growth-compass'), { recursive: true, force: true }); }
    console.log(`kaldırıldı: ${removed} kanca (.claude/${settingsName})`);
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
  case 'telemetry': {
    // live-telemetry.json doğrulayıcı (ajan MCP ile yazar; CLI ağ çağrısı yapmaz).
    if (rest[0] !== 'check') { console.log('Kullanım: growth-compass telemetry check [--out .growth-context]'); process.exit(1); }
    const t = readTelemetry(out);
    if (!t.file && !t.errors.length) { console.log(`live-telemetry.json yok (${out}). Şablon: ${path.join(PKG_ROOT, 'templates', 'live-telemetry.json')}`); break; }
    if (t.errors.length) { console.log(`✗ live-telemetry.json geçersiz (${t.errors.length}):`); for (const e of t.errors) console.log(`  - ${e}`); process.exit(1); }
    const cells = Object.entries(t.data.cells);
    console.log(`✓ live-telemetry.json geçerli · ${t.data.window.from}→${t.data.window.to} · kaynak ${t.data.sources.filter((s) => s.ok).length}/${t.data.sources.length} · hücre ${cells.length} · metrik ${cells.reduce((n, [, r]) => n + r.length, 0)}`);
    break;
  }
  case 'ledger': {
    // Gözlem kartları: sonuç nedensellik değil gözlemdir. Telemetri live-telemetry.json'dan (ajan yazar).
    const sub = rest[0];
    const led = readLedger(out);
    if (led.errors.length) { for (const e of led.errors) console.log(`✗ ${e}`); process.exit(1); }
    const tel = readTelemetry(out);
    const save = () => safeWrite(out, 'impact-ledger.json', JSON.stringify({ version: '0.3', cards: led.cards }, null, 2) + '\n');
    if (sub === 'add') {
      const task = opt('task'); const hypothesis = opt('hypothesis'); const metric = opt('metric'); const w = /^(\d+)d$/.exec(opt('window', '14d'));
      if (!task || !hypothesis || !metric || !w) { console.log('Kullanım: growth-compass ledger add --task T-003 --hypothesis "…" --metric signed_up --window 14d'); process.exit(1); }
      const c = addCard(led.cards, { task, hypothesis, metric, windowDays: Number(w[1]), now: new Date(), telemetry: tel.data });
      led.cards.push(c); save();
      console.log(`${c.id} açıldı · ${metric} · gözlem ${c.observe_after} sonrası · baseline ${c.baseline ? `${c.baseline.value} (${c.baseline.source})` : 'yok'}`);
    } else if (sub === 'observe') {
      const thr = Number(opt('threshold', '0.05'));
      const confounders = (from, to) => { const r = spawnSync('git', ['-C', root, 'log', `--since=${from}`, `--until=${to}`, '--format=%h'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.split('\n').filter(Boolean).length : 0; };
      const ch = observe(led.cards, { now: new Date(), telemetry: tel.data, threshold: Number.isFinite(thr) ? thr : 0.05, confounders });
      if (ch.length) save();
      console.log(`${ch.length} kart gözlendi${tel.data ? '' : ' (live-telemetry.json yok/geçersiz: VERİ YETERSİZ)'}`);
      for (const c of ch) { const o = c.observations.at(-1); console.log(`  ${c.id} ${c.metric}: ${o.result} · güven ${o.confidence} · aynı dönemde ${o.confounders} commit · ${o.note}`); }
    } else if (sub === 'list') {
      if (!led.cards.length) console.log('Kart yok. Başlat: growth-compass ledger add --task … --hypothesis … --metric … --window 14d');
      for (const c of led.cards) { const o = c.observations.at(-1); console.log(`${c.id} [${c.status}] ${c.task} · ${c.metric} · baseline ${c.baseline ? c.baseline.value : 'yok'} · ${o ? `${o.result} (${o.confidence})` : `gözlem ${c.observe_after} sonrası`}`); }
    } else { console.log('Kullanım: growth-compass ledger add|observe|list'); process.exit(1); }
    break;
  }
  default:
    console.log(`growth-compass — kod ↔ vitrin ↔ büyüme pusulası

Kullanım:
  npx growth-compass scan   [--root .] [--landing ../site] [--url https://site] [--related ../repo[:rol]] [--lang tr|en] [--out .growth-context]   (varsayılanlar: growth-compass.json)
  npx growth-compass check  [--strict]      # drift: son taramadan beri değişen rota/tablo/bayrak/vitrin
  npx growth-compass install-skills --target claude|cursor|agents
  npx growth-compass check --changed [dosya…] [--base HEAD]  # yalnız değişen cümle/kapılar, yeniden taramadan (<1 sn)
  npx growth-compass brief                  # oturum başı pusula özeti (≤300 token)
  npx growth-compass install-hooks [--yes] [--local] [--inform] [--strict]  # Claude Code kancaları (SessionStart: brief, Stop: check --changed)
  npx growth-compass uninstall-hooks [--local]
  npx growth-compass hooks                  # engellemeyen pre-push drift notu
  npx growth-compass rule                   # "yaşayan pusula" kural parçasını yazdır (CLAUDE.md/AGENTS.md için)
  npx growth-compass overrides              # truth-overrides.yaml doğrula
  npx growth-compass ledger add --task T-3 --hypothesis "..." --metric signed_up --window 14d | observe | list
  npx growth-compass telemetry check        # live-telemetry.json doğrula (kaynak, pencere, kişisel veri yok)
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
