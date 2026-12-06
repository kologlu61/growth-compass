import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import http from 'node:http';
import { promisify } from 'node:util';
import { scanDir } from './helpers.mjs';
import { finalizeModeChecks } from '../scripts/lib/modes.mjs';

const FIX = path.resolve('tests/fixtures');
// Fixture'ı geçici klasöre kopyala; edit(dir) ile değiştir.
function copy(name, edit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `gc-ms-${name}-`));
  fs.cpSync(path.join(FIX, name), dir, { recursive: true });
  if (edit) edit(dir);
  return dir;
}
const put = (dir, f, txt) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), txt); };
const rm = (dir, f) => fs.rmSync(path.join(dir, f), { recursive: true, force: true });
const sig = (w, id) => w.quick_signals.find((s) => s.id === id);
const chk = (w, mode, c) => (w.mode_checks[mode] || []).find((x) => x.check === c);
const STORE_PAGE = 'export default function Home() { return <main><h1>Hello</h1></main>; }\n';

// ---- sinyaller: çıkar / çıkmaz ----
test('api-no-quickstart çıkar: README siz api-only', () => {
  const w = scanDir(copy('api-only', (d) => { rm(d, 'README.md'); put(d, 'docs/reference/intro.md', '# API\n\nBilgi.\n'); }));
  assert.equal(chk(w, 'api', 'quickstart').status, 'yok');
  const s = sig(w, 'api-no-quickstart');
  assert.equal(w.product_modes.modes.find((m) => m.mode === 'api').confidence, 'yüksek');
  assert.ok(s); assert.equal(s.severity, 2);
});
test('api-no-quickstart çıkmaz: api-only', () => {
  const w = scanDir(copy('api-only'));
  assert.equal(sig(w, 'api-no-quickstart'), undefined);
});
test('api-key-path-missing çıkar: keys.js siz kopya', () => {
  const w = scanDir(copy('api-only', (d) => rm(d, 'src/keys.js')));
  assert.equal(chk(w, 'api', 'key_path').status, 'yok');
  assert.ok(sig(w, 'api-key-path-missing'));
});
test('api-key-path-missing çıkmaz: api-only', () => {
  assert.equal(sig(scanDir(copy('api-only')), 'api-key-path-missing'), undefined);
});
test('mobile-no-deep-link çıkar: scheme siz mobile-expo', () => {
  const w = scanDir(copy('mobile-expo', (d) => put(d, 'app.json', '{ "expo": { "name": "x" } }')));
  assert.equal(chk(w, 'mobile', 'deep_links').status, 'yok');
  assert.equal(sig(w, 'mobile-no-deep-link').severity, 1);
});
test('mobile-no-deep-link çıkmaz: mobile-expo', () => {
  assert.equal(sig(scanDir(copy('mobile-expo')), 'mobile-no-deep-link'), undefined);
});
test('mobile-no-store-link çıkar: vitrin var, bağlantı yok', () => {
  const w = scanDir(copy('mobile-expo', (d) => put(d, 'app/(marketing)/page.tsx', STORE_PAGE)));
  assert.equal(chk(w, 'mobile', 'store_links').status, 'yok');
  assert.equal(sig(w, 'mobile-no-store-link').severity, 2);
});
test('mobile-no-store-link çıkmaz: bağlantılı vitrin', () => {
  const w = scanDir(copy('mobile-expo', (d) => put(d, 'app/(marketing)/page.tsx', 'export default () => <a href="https://apps.apple.com/app/id1">App Store</a>;\n')));
  assert.equal(chk(w, 'mobile', 'store_links').status, 'var');
  assert.equal(sig(w, 'mobile-no-store-link'), undefined);
});
test('mobile-no-store-link çıkmaz: vitrin yokken kontrol edilmedi', () => {
  const w = scanDir(copy('mobile-expo'));
  assert.equal(chk(w, 'mobile', 'store_links').status, 'kontrol edilmedi');
  assert.equal(sig(w, 'mobile-no-store-link'), undefined);
});
test('marketplace-one-sided-onboarding çıkar: app/sell ve satıcı rolü olmadan', () => {
  const w = scanDir(copy('marketplace-mini', (d) => {
    rm(d, 'app/sell');
    // signup SELLER sözcüğü geçiyor (var sayılır): etkisizleştir
    put(d, 'app/signup/page.tsx', 'export default function Signup() { return <form><input name="email" /></form>; }\n');
  }));
  assert.equal(chk(w, 'marketplace', 'two_sided_onboarding').status, 'yok');
  assert.ok(sig(w, 'marketplace-one-sided-onboarding'));
});
test('marketplace-one-sided-onboarding çıkmaz: tam fixture', () => {
  assert.equal(sig(scanDir(copy('marketplace-mini')), 'marketplace-one-sided-onboarding'), undefined);
});
test('i18n-no-hreflang çıkar: vitrinli i18n-mini', () => {
  const w = scanDir(copy('i18n-mini', (d) => put(d, 'app/[locale]/(marketing)/page.tsx', STORE_PAGE)));
  assert.equal(chk(w, 'i18n', 'hreflang').status, 'yok');
  assert.equal(sig(w, 'i18n-no-hreflang').severity, 1);
});
test('i18n-no-hreflang çıkmaz: hreflang li kopya', () => {
  const w = scanDir(copy('i18n-mini', (d) => {
    put(d, 'app/[locale]/(marketing)/page.tsx', STORE_PAGE);
    put(d, 'app/[locale]/head.tsx', 'export const alternates = { languages: { en: "/en", tr: "/tr" } }; // hreflang\n');
  }));
  assert.equal(chk(w, 'i18n', 'hreflang').status, 'var');
  assert.equal(sig(w, 'i18n-no-hreflang'), undefined);
});

// ---- güven ve önem ----
test('orta güven önem 1 ve doğrula ile biter', () => {
  // api: README siz + openapi yok + CLI yok; güçlü kanıt yalnız anahtar tablosu + sdk => yüksek; sdk yi at => orta
  const w = scanDir(copy('api-only', (d) => { rm(d, 'README.md'); rm(d, 'sdks'); put(d, 'docs/reference/intro.md', '# API\n\nBilgi.\n'); }));
  const m = w.product_modes.modes.find((x) => x.mode === 'api');
  assert.equal(m.confidence, 'orta');
  const s = sig(w, 'api-no-quickstart');
  assert.equal(s.severity, 1);
  assert.match(s.text, /doğrula$/);
});
test('yüksek güven api-no-quickstart önem 2', () => {
  const w = scanDir(copy('api-only', (d) => { rm(d, 'README.md'); put(d, 'docs/reference/intro.md', '# API\n\nBilgi.\n'); }));
  const m = w.product_modes.modes.find((x) => x.mode === 'api');
  assert.equal(m.confidence, 'yüksek');
  assert.equal(sig(w, 'api-no-quickstart').severity, 2);
});

// ---- çıktı biçimi ----
test('api-only tür ve panel', () => {
  const w = scanDir(copy('api-only'));
  assert.equal(w.product_modes.modes[0].mode, 'api');
  assert.ok(w.panel_surfaces.coverage.skipped.some((s) => s.part === 'all'));
  assert.equal(w.quick_signals.filter((s) => /^panel-/.test(s.id)).length, 0);
  assert.equal(w.mode_checks.api.length, 3);
});
test('_raw ve _mode_hints çıktıya yazılmaz', () => {
  const dir = copy('i18n-mini');
  scanDir(dir);
  const txt = fs.readFileSync(path.join(dir, '.growth-context', 'code-map.json'), 'utf8');
  assert.ok(!txt.includes('"_raw"')); assert.ok(!txt.includes('_mode_hints'));
});
test('sıra: ölçüm planı türü görür', () => {
  const w = scanDir(copy('api-only'));
  const ev = w.tracking_plan.events.find((e) => e.event === 'first_api_call');
  assert.ok(ev); assert.equal(ev.applies, true);
});
test('panel kapsamı sırası: api-only de tür için API-only kanıtı kullanılır', () => {
  // api-only fixture'da yalnız UI'sız yüzey + (anahtar tablosu, sdk, openapi): tür api
  assert.ok(scanDir(copy('api-only')).product_modes.modes.some((m) => m.mode === 'api'));
});
test('kontrol edilmedi kayıtları kapsama düşer (sessiz sıfır yok)', () => {
  const w = scanDir(copy('mobile-expo'));
  const sk = w.panel_surfaces.coverage.skipped.filter((s) => /^mode/.test(s.part));
  assert.ok(sk.some((s) => s.part === 'mode:mobile' && /store_links/.test(s.reason)), JSON.stringify(sk));
  const n = Object.values(w.mode_checks).flat().filter((c) => c.status === 'kontrol edilmedi').length;
  assert.ok(sk.length >= n);
});
test('unchecked kayıtları kapsama düşer', () => {
  const w = scanDir(copy('api-only', (d) => {
    rm(d, 'prisma'); rm(d, 'src/server.js'); rm(d, 'src/keys.js');
    put(d, 'config/routes.rb', 'Rails.application.routes.draw do\nend\n');
    put(d, 'Gemfile', "gem 'rails'\n");
  }));
  for (const u of w.product_modes.unchecked) assert.ok(w.panel_surfaces.coverage.skipped.some((s) => s.part === `mode:${u.mode}` && s.reason.includes(u.reason)), u.mode);
});
test('mod kaydı panel açığı sayılmaz', () => {
  const w = scanDir(copy('mobile-expo'));
  assert.ok(w.panel_surfaces.coverage.skipped.some((s) => /^mode/.test(s.part)));
  const gap = sig(w, 'panel-coverage-gap');
  if (gap) assert.ok(!/mode/.test(gap.text), gap.text);
});
test('özet Ürün türleri bölümü', () => {
  const dir = copy('mobile-expo');
  scanDir(dir);
  const md = fs.readFileSync(path.join(dir, '.growth-context', 'code-map.summary.md'), 'utf8');
  assert.match(md, /## Ürün türleri/);
  assert.match(md, /mobile[^\n]*yüksek/);
  assert.match(md, /kontrol edilmedi[^\n]*store_links/);
});
test('tür yoksa özet bölümü yazmaz', () => {
  const dir = copy('nextjs-saas');
  const w = scanDir(dir);
  if (w.product_modes.modes.length === 0 && w.product_modes.unchecked.length === 0) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, '.growth-context', 'code-map.summary.md'), 'utf8'), /## Ürün türleri/);
  }
});

// ---- --url / --landing ----
const QS_UNK = { api: [{ check: 'quickstart', status: 'kontrol edilmedi', evidence: [], reason: 'repoda docs/ ve README API başlığı yok; doküman ayrı repoda olabilir' }] };
const livePage = (o) => ({ pages: [{ status: 200, title: 'X', headings: [], ...o }] });
test('quickstart --url: canlı kanıt yoksa kontrol edilmedi kalır, yok olmaz', () => {
  const r = finalizeModeChecks(QS_UNK, { liveSite: livePage({ url: 'https://x.test/' }) }).api[0];
  assert.equal(r.status, 'kontrol edilmedi');
  assert.equal(r.reason, 'canlı sitede (aynı host, ≤25 sayfa) bulunamadı; doküman başka hostta olabilir');
  assert.equal(finalizeModeChecks(QS_UNK, { liveSite: { error: 'x', pages: [] } }).api[0].status, 'kontrol edilmedi');
  assert.equal(finalizeModeChecks(QS_UNK, {}).api[0].status, 'kontrol edilmedi');
});
test('quickstart --url: canlı sayfada başlangıç kanıtı var', () => {
  for (const o of [{ url: 'https://x.test/docs/quickstart' }, { url: 'https://x.test/docs/getting-started' }, { url: 'https://x.test/get-started' }, { url: 'https://x.test/hizli-baslangic' },
    { url: 'https://x.test/docs/api' }, { url: 'https://x.test/docs/reference' }, { url: 'https://x.test/d', title: 'Quickstart | X' }, { url: 'https://x.test/d', headings: ['h1: Getting started'] },
    { url: 'https://x.test/d', headings: ['h2: Hızlı başlangıç'] }, { url: 'https://x.test/d', title: 'API reference' }]) {
    assert.equal(finalizeModeChecks(QS_UNK, { liveSite: livePage(o) }).api[0].status, 'var', JSON.stringify(o));
  }
});
test('quickstart --url: yalnız /docs/billing sayfası var sayılmaz', () => {
  for (const o of [{ url: 'https://x.test/docs/billing', title: 'Billing' }, { url: 'https://x.test/docs/' , title: 'Docs' }]) {
    assert.equal(finalizeModeChecks(QS_UNK, { liveSite: livePage(o) }).api[0].status, 'kontrol edilmedi', JSON.stringify(o));
  }
});
test('--url ile docs siz api: kontrol edilmedi ve api-no-quickstart sinyali yok', async () => {
  const srv = http.createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end('<html><head><title>Home</title></head><body><h1>Hello</h1></body></html>'); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const dir = copy('api-only', (d) => { rm(d, 'README.md'); });
    await promisify(execFile)(process.execPath, [path.resolve('scripts/scan-workspace.mjs'), '--root', dir, '--quiet', '--url', `http://127.0.0.1:${srv.address().port}/`, '--allow-private']);
    const w = JSON.parse(fs.readFileSync(path.join(dir, '.growth-context', 'code-map.json'), 'utf8')).workspace;
    assert.equal(chk(w, 'api', 'quickstart').status, 'kontrol edilmedi');
    assert.equal(sig(w, 'api-no-quickstart'), undefined);
    assert.ok(w.panel_surfaces.coverage.skipped.some((x) => x.part === 'mode:api' && /quickstart/.test(x.reason)));
  } finally { srv.close(); }
});
test('--landing i18n birleşimi ve vitrin sayılır', () => {
  const root = copy('mobile-expo');
  const land = copy('i18n-mini', (d) => put(d, 'app/[locale]/(marketing)/page.tsx', STORE_PAGE));
  const w = scanDir(root, ['--landing', land]);
  assert.ok(w.product_modes.modes.some((m) => m.mode === 'i18n'));
  assert.ok(chk(w, 'i18n', 'hreflang'));
  // landing verildi: vitrin var, mobil store_links kontrol edilmedi değil
  assert.equal(chk(w, 'mobile', 'store_links').status, 'yok');
});
test('--landing yalnız i18n türü çalıştırır', () => {
  const root = copy('nextjs-saas');
  const land = copy('api-only');
  const dir = root;
  const w = scanDir(dir, ['--landing', land]);
  assert.ok(!w.product_modes.modes.some((m) => m.mode === 'api'));
  const cm = JSON.parse(fs.readFileSync(path.join(dir, '.growth-context', 'code-map.json'), 'utf8'));
  assert.ok(!cm.landing.product_modes.modes.some((m) => m.mode === 'api'));
});

// ---- devirler ----
test('her yeni sinyal bir devirde, devir sayısı 17', () => {
  const j = JSON.parse(fs.readFileSync('connectors/trusted-skills.json', 'utf8'));
  assert.equal(j.handoffs.length, 17);
  const need = (id) => j.handoffs.find((h) => (h.signals || []).includes(id))?.need;
  assert.equal(need('api-no-quickstart'), 'cro');
  assert.equal(need('api-key-path-missing'), 'cro');
  assert.equal(need('marketplace-one-sided-onboarding'), 'cro');
  assert.equal(need('mobile-no-deep-link'), 'aso');
  assert.equal(need('mobile-no-store-link'), 'aso');
  assert.equal(need('i18n-no-hreflang'), 'i18n');
  assert.deepEqual(j.handoffs.find((h) => h.need === 'aso').skills, ['marketing-skills:aso']);
  assert.equal(j.handoffs.find((h) => h.need === 'aso').when, 'Mobil mağaza ve uygulamaya geçiş');
});
test('sinyal devir listesinde görünür', () => {
  const w = scanDir(copy('mobile-expo', (d) => put(d, 'app.json', '{ "expo": { "name": "x" } }')));
  assert.ok(w.skill_handoffs.some((h) => h.need === 'aso' && h.because.includes('mobile-no-deep-link')));
});

test('yapılandırma .tpl dosyaları panel-coverage-gap üretmez', () => {
  const w = scanDir(copy('api-only', (d) => { put(d, 'etc/app.conf.tpl', 'a=1\n'); put(d, 'cfg/edge.yaml.tpl', 'a: 1\n'); put(d, 'ops/daemon.json.tpl', '{}\n'); }));
  assert.equal(sig(w, 'panel-coverage-gap'), undefined);
  assert.ok(!w.panel_surfaces.coverage.skipped.some((s) => /tpl/.test(s.reason || '')));
});
