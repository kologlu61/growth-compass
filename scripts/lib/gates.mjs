// Kapı modeli: ürünün "kodda var ama açık değil" durumlarını tek listede toplar.
// Türler:
//   stub-driver      sürücü varsayılanı fake/null/log/array/sandbox (ör. ödeme sürücüsü 'fake')
//   literal-flag     env'siz true/false dizisi (ör. features => ['beta-export' => false])
//   status           durum dizesi live/soon/roadmap/beta/planned
//   evidence-list    "canlıda doğrulanmış yetenekler" listesi (boşsa her şey kapalı)
//   launch-guard     üretimde açılışı durduran bekçi (throw + production/isLive)
// Her kapıya, açılması için beklenen kanıtın TÜRÜ tahmin edilir (hüküm değil):
//   ödeme-sağlayıcı · mali · hukuk · altyapı · dış-sağlayıcı · sahip-kararı
// Bu tür, Pusula'nın "Dış bağımlılık" sütununu besler: darboğaz kodda mı, insanda mı?

const STUB = /^(fake|null|log|array|none|disabled|sandbox|dummy|mock|noop|stub)$/i;
// Çatının kendi altyapı config'leri (cache=array, broadcasting=null…) ürün kapısı değildir.
const FRAMEWORK_CONFIG = /(^|\/)config\/(broadcasting|cache|filesystems|logging|session|database|view|hashing|auth|cors|queue|octane|horizon|telescope|pulse|reverb|sanctum)\.php$/;
const STATUS = /^(live|soon|roadmap|beta|alpha|planned|coming[-_ ]?soon|preview|deprecated|yakında|yakinda|planlandı)$/i;
const GATE_PARENT = /feature|flag|marketing|launch|capabilit|enabled|stacks?|pillars?|modules?|claims?|status|toggle/i;

export function dependencyKind(text) {
  const t = text.toLowerCase();
  if (/einvoice|e-?fatura|e-?arşiv|parasut|paraşüt|vat\b|kdv|tax|vergi|invoice|fatura|muhasebe|accountant/.test(t)) return 'mali';
  if (/iyzico|stripe|paddle|payment|ödeme|odeme|gateway|checkout|lemon/.test(t)) return 'ödeme-sağlayıcı';
  if (/legal|hukuk|kvkk|gdpr|terms|sözleşme|sozlesme|privacy|aydınlatma|aydinlatma|consent|company|şirket|sirket|unvan/.test(t)) return 'hukuk';
  if (/registrar|domainname/.test(t)) return 'dış-sağlayıcı';
  if (/server|sunucu|vm\b|host|dns|ssl|cert|backup|yedek|storage|disk|mail|smtp|cdn|edge|cluster|node pool|kubernetes|docker/.test(t)) return 'altyapı';
  if (/api|provider|sağlayıcı|saglayici|openai|anthropic|twilio|sendgrid|resend/.test(t)) return 'dış-sağlayıcı';
  return 'sahip-kararı';
}

// Önce adın kendisi (sınıf/anahtar/env), bulamazsa çevre metni: içerik yanıltabilir.
const kindOf = (name, ctx) => { const k = dependencyKind(name); return k !== 'sahip-kararı' ? k : dependencyKind(ctx); };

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
      gates.push({ kind: 'stub-driver', key: m[1], env: m[2] || m[4] || null, value, file: `${f}:${lineOf(t, m.index)}`, waits_for: kindOf(`${m[1]} ${m[2] || m[4] || ''}`, ctx) });
    }
    // 2) env'siz literal bayraklar ve durum dizeleri: üst anahtar adı kapı çağrıştırmalı
    const lines = t.split('\n');
    const stack = [];
    lines.forEach((line, i) => {
      const open = line.match(/['"]([\w.-]+)['"]\s*(?:=>|:)\s*[[{]\s*(?:\/\/.*)?$/);
      if (open) { stack.push(open[1]); return; }
      if (/^\s*[\]}]/.test(line)) { stack.pop(); return; }
      const parent = stack.join('.');
      if (!GATE_PARENT.test(parent)) return;
      const lit = line.match(/^\s*['"]([\w.-]+)['"]\s*(?:=>|:)\s*(true|false)\s*,?\s*(?:\/\/.*)?$/);
      if (lit) gates.push({ kind: 'literal-flag', key: `${parent}.${lit[1]}`, value: lit[2], file: `${f}:${i + 1}`, waits_for: kindOf(lit[1], lines.slice(Math.max(0, i - 2), i).join(' ')) });
      const st = line.match(/^\s*['"]([\w.-]+)['"]\s*(?:=>|:)\s*['"]([\w -]+)['"]\s*,?\s*(?:\/\/.*)?$/);
      if (st && STATUS.test(st[2])) gates.push({ kind: 'status', key: `${parent}.${st[1]}`, value: st[2], file: `${f}:${i + 1}`, waits_for: kindOf(st[1], lines.slice(Math.max(0, i - 2), i).join(' ')) });
    });
    // 3) doğrulanmış yetenek listeleri
    for (const m of t.matchAll(/['"](\w*verified\w*|\w*capabilit\w*)['"]\s*(?:=>|:)[^\n]*?env\(\s*['"]([A-Z0-9_]+)['"]\s*(?:,\s*['"]([^'"]*)['"])?/gi)) {
      gates.push({ kind: 'evidence-list', key: m[1], env: m[2], value: m[3] ? m[3] : '(boş = hepsi kapalı)', file: `${f}:${lineOf(t, m.index)}`, waits_for: kindOf(m[2], t.slice(Math.max(0, m.index - 300), m.index)) });
    }
  }
  // 4) açılış bekçileri: sınıf adı *LaunchGuard / *ProductionGuard ya da production/isLive + throw
  for (const f of files.filter((x) => /\.(php|ts|js)$/.test(x) && !/(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\./.test(x))) {
    const base = f.split('/').pop();
    const named = /(Launch|Production|GoLive|Readiness)Guard\.(php|ts|js)$/.test(base);
    if (!named) continue;
    const t = rd(f); if (!t || !/throw\s+new|throw\s/.test(t)) continue;
    const cls = base.replace(/\.(php|ts|js)$/, '');
    const callers = files.filter((x) => x !== f && /\.(php|ts|js)$/.test(x) && !/(^|\/)(tests?|__tests__)\//.test(x) && (rd(x) || '').includes(`${cls}::`)).slice(0, 3);
    gates.push({ kind: 'launch-guard', key: cls, file: f, invoked_from: callers, waits_for: kindOf(cls.replace(/(Launch|Production|GoLive|Readiness)Guard$/, ''), t.slice(0, 4000)), note: 'Üretimde açılışı durdurur; yaşam döngüsünün en güçlü sinyali.' });
  }
  const byKind = {}; const byWait = {};
  for (const g of gates) { byKind[g.kind] = (byKind[g.kind] || 0) + 1; byWait[g.waits_for] = (byWait[g.waits_for] || 0) + 1; }
  return { count: gates.length, by_kind: byKind, by_dependency: byWait, items: gates.slice(0, 300) };
}
