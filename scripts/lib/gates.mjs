import { escapeRe } from './text.mjs';
// Kapı modeli: ürünün "kodda var ama açık değil" durumlarını tek listede toplar.
// Türler:
//   stub-driver      sürücü varsayılanı fake/null/log/array/sandbox (ör. ödeme sürücüsü 'fake')
//   literal-flag     env'siz true/false dizisi (ör. features => ['beta-export' => false])
//   status           durum dizesi live/soon/roadmap/beta/planned
//   evidence-list    "canlıda doğrulanmış yetenekler" listesi (boşsa her şey kapalı)
//   launch-guard     üretimde açılışı durduran bekçi (throw + production/isLive)
//   placeholder      "Yakında" iskelet sayfası ya da gövdesi boş controller metodu
// Her kapıya, açılması için beklenen kanıtın TÜRÜ tahmin edilir (hüküm değil):
//   ödeme-sağlayıcı · mali · hukuk · canlı-kabul · altyapı · dış-sağlayıcı · sahip-kararı (yalnız açık yorum kanıtıyla) · belirsiz
//   Bir kapı birden çok şey bekleyebilir: waits_for birincil tür, waits_for_all hepsi.
// Bu tür, Pusula'nın "Dış bağımlılık" sütununu besler: darboğaz kodda mı, insanda mı?

const STUB = /^(fake|null|log|array|none|disabled|sandbox|dummy|mock|noop|stub)$/i;
// Çatının kendi altyapı config'leri (cache=array, broadcasting=null…) ürün kapısı değildir.
const FRAMEWORK_CONFIG = /(^|\/)config\/(broadcasting|cache|filesystems|logging|session|database|view|hashing|auth|cors|queue|octane|horizon|telescope|pulse|reverb|sanctum)\.php$/;
const STATUS = /^(soon|roadmap|beta|alpha|planned|coming[-_ ]?soon|preview|deprecated|yakında|yakinda|planlandı)$/i;
const GATE_PARENT = /feature|flag|marketing|launch|capabilit|enabled|stacks?|pillars?|modules?|claims?|status|toggle/i;

const KINDS = [
  ['mali', /einvoice|e-?fatura|e-?arşiv|parasut|paraşüt|vat\b|kdv|tax|vergi|invoice|fatura|muhasebe|accountant|müşavir|musavir/],
  ['ödeme-sağlayıcı', /iyzico|stripe|paddle|payment|ödeme|odeme|gateway|checkout|lemon/],
  ['hukuk', /legal|hukuk|kvkk|gdpr|terms|sözleşme|sozlesme|privacy|aydınlatma|aydinlatma|consent|company|şirket|sirket|unvan|avukat|lawyer/],
  ['dış-sağlayıcı', /registrar|domainname/],
  ['canlı-kabul', /canlı kabul|canli kabul|live acceptance|doğrulanana dek|dogrulanana dek|until verified|canlıda doğrula/],
  ['altyapı', /server|sunucu|vm\b|(?<![a-z])host(?![a-z])|dns|ssl|cert|backup|yedek|storage|disk|mail|smtp|cdn|edge|cluster|node pool|kubernetes|docker/],
  ['dış-sağlayıcı', /(?<![a-z])api(?![a-z])|provider|sağlayıcı|saglayici|openai|anthropic|twilio|sendgrid|resend/],
  ['sahip-kararı', /sahibin kararı|sahibin karari|sahip karar|owner decision|karar verilmedi|seçilmedi|secilmedi|not chosen|undecided/],
];
// Açık sahip kararı yorumu varsa darboğaz odur: öne alınır.
const ownerFirst = (a) => (a.includes('sahip-kararı') ? ['sahip-kararı', ...a.filter((k) => k !== 'sahip-kararı')] : a);
export function dependencyKinds(text) {
  const t = String(text).toLowerCase(); const out = [];
  for (const [k, re] of KINDS) if (re.test(t) && !out.includes(k)) out.push(k);
  return ownerFirst(out);
}
// Kanıt yoksa 'belirsiz': "sahip kararı" yalnız açık yorum kanıtıyla verilir (ucuz kazanım sanılmasın).
export function dependencyKind(text) { return dependencyKinds(text)[0] || 'belirsiz'; }

// Önce adın kendisi (sınıf/anahtar/env), sonra çevre metni: birincil tür addan gelir.
const kindsOf = (name, ctx) => { const all = ownerFirst([...new Set([...dependencyKinds(name), ...dependencyKinds(ctx)])]); return all.length ? all : ['belirsiz']; };
const withKinds = (g, name, ctx) => { const all = kindsOf(name, ctx); return { ...g, waits_for: all[0], waits_for_all: all }; };
const PROD_CHECK = /isLive\(|isProduction\(|environment\(\s*['"]production|NODE_ENV\s*===?\s*['"]production|===?\s*['"]production['"]/;
const VIOLATION = /violation|forbid|refus|not allowed|must not|yasak|not live/i;
// Üretim kontrolü ile throw birbirine yakın olmalı (aynı yöntem); komut/seed/göç dosyaları bekçi değildir.
const nearThrow = (t) => { const L = t.split('\n'); const p = L.map((l, i) => (PROD_CHECK.test(l) ? i : -1)).filter((i) => i >= 0); const th = L.map((l, i) => (/\bthrow\b/.test(l) ? i : -1)).filter((i) => i >= 0); return p.some((a) => th.some((b) => Math.abs(a - b) <= 10)); };

export function detectGates(files, rd, lineOf) {
  const gates = [];
  const configFiles = files.filter((f) => /(^|\/)config\/[^/]+\.(php|ts|js|json)$|(^|\/)(feature[-_]?flags?|flags|features)\.(ts|js|json)$/i.test(f) && !FRAMEWORK_CONFIG.test(f));
  for (const f of configFiles) {
    const t = rd(f); if (!t) continue;
    // 1) stub sürücüler: 'driver' => env('X', 'fake') | driver: process.env.X ?? 'fake' | 'driver' => 'fake'
    for (const m of t.matchAll(/['"]?(\w*driver\w*)['"]?\s*(?:=>|:)\s*(?:env\(\s*['"]([A-Z0-9_]+)['"]\s*,\s*['"]([\w-]+)['"]\s*\)|process\.env\.([A-Z0-9_]+)\s*(?:\?\?|\|\|)\s*['"]([\w-]+)['"]|['"]([\w-]+)['"])/gi)) {
      const value = m[3] || m[5] || m[6];
      if (!STUB.test(value)) continue;
      const ctx = t.slice(Math.max(0, m.index - 300), m.index + 200);
      gates.push(withKinds({ kind: 'stub-driver', key: m[1], env: m[2] || m[4] || null, value, file: `${f}:${lineOf(t, m.index)}` }, `${m[1]} ${m[2] || m[4] || ''}`, ctx));
    }
    // 2) env'siz literal bayraklar ve durum dizeleri: üst anahtar adı kapı çağrıştırmalı
    const lines = t.split('\n');
    const stack = [];
    lines.forEach((line, i) => {
      const open = line.match(/['"]([\w.-]+)['"]\s*(?:=>|:)\s*[[{]\s*(?:\/\/.*)?$/);
      if (open) { stack.push(open[1]); return; }
      if (/^\s*[\]}]/.test(line)) { stack.pop(); return; }
      const parent = stack.join('.');
      const before = lines.slice(Math.max(0, i - 2), i).join(' ');
      // env-bool bayrak: varsayılanı false olan açma/onay anahtarı (varsayılanı true olan require_* kapı değildir)
      const eb = line.match(/['"]([\w.-]+)['"]\s*(?:=>|:)\s*(?:\(bool\)\s*)?env\(\s*['"]([A-Z0-9_]+)['"]\s*,\s*(false|'false'|"false"|0)\s*\)/);
      if (eb && /(^|[._])(enabled?|active|approved|confirmed|allowed|live|verified|features?|flags?)($|[._])|_(enabled|approved|confirmed|verified)$/i.test(`${parent}.${eb[1]}`) && !/(^|_)(private|debug|verbose|log|logging)(_|$)/i.test(eb[1])) gates.push(withKinds({ kind: 'env-flag', key: parent ? `${parent}.${eb[1]}` : eb[1], env: eb[2], value: 'false', file: `${f}:${i + 1}` }, `${eb[1]} ${eb[2]}`, before));
      // yığın/izin listesi: yalnız listede olanlar açık
      const sl = !/mime|ext|extension|type|origin|host|ip|header|method/i.test(line.split(/=>|:/)[0]) && line.match(/['"](\w*(?:stacks?|enabled_\w+|allowed_\w+))['"]\s*(?:=>|:)\s*(?:env\(\s*['"]([A-Z0-9_]+)['"]\s*,\s*)?['"]([\w-]+(?:\s*,\s*[\w-]+)+)['"]/);
      if (sl) gates.push(withKinds({ kind: 'stack-list', key: parent ? `${parent}.${sl[1]}` : sl[1], env: sl[2] || null, value: sl[3], file: `${f}:${i + 1}` }, sl[1], before));
      if (!GATE_PARENT.test(parent)) return;
      const lit = line.match(/^\s*['"]([\w.-]+)['"]\s*(?:=>|:)\s*(true|false)\s*,?\s*(?:\/\/.*)?$/);
      if (lit && lit[2] === 'false') gates.push(withKinds({ kind: 'literal-flag', key: `${parent}.${lit[1]}`, value: lit[2], file: `${f}:${i + 1}` }, lit[1], before));
      const st = line.match(/^\s*['"]([\w.-]+)['"]\s*(?:=>|:)\s*['"]([\w -]+)['"]\s*,?\s*(?:\/\/.*)?$/);
      if (st && STATUS.test(st[2])) gates.push(withKinds({ kind: 'status', key: `${parent}.${st[1]}`, value: st[2], file: `${f}:${i + 1}` }, st[1], before));
    });
    // 3) doğrulanmış yetenek listeleri
    for (const m of t.matchAll(/['"](\w*verified\w*|\w*capabilit\w*)['"]\s*(?:=>|:)[^\n]*?env\(\s*['"]([A-Z0-9_]+)['"]\s*(?:,\s*['"]([^'"]*)['"])?/gi)) {
      const isBool = /\(bool\)|filter_var|=== ?'true'|FILTER_VALIDATE_BOOL/i.test(t.slice(m.index, m.index + 200));
      if (isBool && /^(true|1)$/i.test(m[3] || '') ) continue;
      if (isBool && !m[3] && /env\(\s*['"][A-Z0-9_]+['"]\s*,\s*(true|1)\s*\)/.test(t.slice(m.index, m.index + 200))) continue;
      gates.push(withKinds({ kind: 'evidence-list', key: m[1], env: m[2], value: m[3] ? m[3] : isBool ? 'false' : '(boş = hepsi kapalı)', file: `${f}:${lineOf(t, m.index)}` }, m[2], t.slice(Math.max(0, m.index - 300), m.index)));
    }
  }
  // 4) açılış bekçileri: sınıf adı *LaunchGuard / *ProductionGuard ya da production/isLive + throw
  for (const f of files.filter((x) => /\.(php|ts|js)$/.test(x) && !/(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\./.test(x))) {
    const base = f.split('/').pop();
    const named = /(Launch|Production|GoLive|Readiness)Guard\.(php|ts|js)$/.test(base);
    if (!named && !/(^|\/)(app|src|Modules|lib)\//.test(f)) continue;
    const t = rd(f); if (!t || !/throw\s+new|throw\s/.test(t)) continue;
    // Adı bekçi olmayan sınıf: üretim/canlı kontrolü + throw + ihlal dili birlikte olmalı.
    if (!named && (/(^|\/)(Console\/Commands|database|seeders?|Seeders|migrations?|scripts)\//.test(f) || !(VIOLATION.test(t) && nearThrow(t)))) continue;
    if (!named && gates.filter((x) => x.kind === 'launch-guard' && !x.named).length >= 10) continue;
    const cls = base.replace(/\.(php|ts|js)$/, '');
    const callRe = new RegExp(`(^|[^\\w$])${escapeRe(cls)}(::|\\.|\\(|\\s*\\))`);
    const callers = files.filter((x) => x !== f && /\.(php|ts|js)$/.test(x) && !/(^|\/)(tests?|__tests__)\//.test(x) && callRe.test(rd(x) || '')).slice(0, 3);
    gates.push(withKinds({ kind: 'launch-guard', key: cls, named, file: f, invoked_from: callers, note: 'Üretimde açılışı durdurur; yaşam döngüsünün en güçlü sinyali.' }, cls.replace(/(Launch|Production|GoLive|Readiness)Guard$/, ''), t.slice(0, 4000)));
  }
  // 5) iskelet: kısa sayfada "Yakında / Coming soon" ya da gövdesi boş controller metodu (özellik vitrinde/menüde olabilir ama yok)
  const SOON = /(?<![\p{L}])(yakında|yakinda|çok yakında|coming soon|under construction|yapım aşamasında|yapim asamasinda)(?![\p{L}])/iu;
  for (const f of files.filter((x) => /(^|\/)(pages|views|screens|app|templates)\/.*\.(tsx|jsx|vue|svelte|astro|blade\.php|html)$/i.test(x) && !/\.(test|spec|stories)\./.test(x))) {
    const t = rd(f); if (!t || t.length > 2500) continue;
    const m = t.match(SOON); if (!m) continue;
    gates.push({ kind: 'placeholder', key: f.split('/').slice(-2).join('/'), value: m[1], file: `${f}:${lineOf(t, m.index)}`, waits_for: 'belirsiz', waits_for_all: ['belirsiz'], note: 'İskelet sayfa: menüde/vitrinde görünüyorsa kullanıcı boş sayfaya düşer.' });
  }
  for (const f of files.filter((x) => /Controllers?\/.*\.php$|controllers?\/.*\.(ts|js)$/.test(x) && !/(^|\/)tests?\//.test(x))) {
    const t = rd(f); if (!t) continue;
    const cls = f.split('/').pop().replace(/\.(php|ts|js)$/, '');
    for (const m of t.matchAll(/(?:public\s+)?(?:async\s+)?function\s+(\w+)\s*\([^)]*\)\s*(?::\s*[\w|\\?]+\s*)?\{(\s*(?:\/\/[^\n]*\s*|\/\*[\s\S]*?\*\/\s*)*)\}/g)) {
      if (/^(__construct|constructor|middleware)$/.test(m[1])) continue;
      gates.push({ kind: 'placeholder', key: `${cls}@${m[1]}`, value: 'boş gövde', file: `${f}:${lineOf(t, m.index)}`, waits_for: 'belirsiz', waits_for_all: ['belirsiz'], note: 'Rotaya bağlıysa istek hiçbir şey yapmadan döner.' });
    }
  }
  const byKind = {}; const byWait = {};
  for (const g of gates) { byKind[g.kind] = (byKind[g.kind] || 0) + 1; for (const k of g.waits_for_all) byWait[k] = (byWait[k] || 0) + 1; }
  return { count: gates.length, by_kind: byKind, by_dependency: byWait, items: gates.slice(0, 300) };
}
