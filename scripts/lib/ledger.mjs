// impact-ledger.json: yayına alınan değişikliği bir gözlem kartına bağlar.
// Sonuç her zaman GÖZLEMDİR; "X, Y'yi artırdı" cümlesi kurulmaz. Baseline/güncel değer live-telemetry.json'dan.
import fs from 'node:fs';
import path from 'node:path';

const NOTE = 'Gözlemdir, nedensellik değildir.';
const day = (d) => d.toISOString().slice(0, 10);
const spanDays = (w) => (w?.from && w?.to ? Math.round((Date.parse(w.to) - Date.parse(w.from)) / 86400000) : NaN);

export function readLedger(dir) {
  const p = path.join(dir, 'impact-ledger.json');
  let st; try { st = fs.lstatSync(p); } catch { return { cards: [], errors: [] }; }
  if (st.isSymbolicLink()) return { cards: [], errors: ['impact-ledger.json sembolik bağ; okunmadı'] };
  try {
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!j || !Array.isArray(j.cards)) return { cards: [], errors: ['impact-ledger.json: "cards" dizisi yok'] };
    const errors = [];
    j.cards.forEach((c, i) => {
      if (!c || typeof c !== 'object' || Array.isArray(c)) errors.push(`kart ${i}: nesne değil`);
      else if (typeof c.id !== 'string' || typeof c.status !== 'string' || !Array.isArray(c.observations) || typeof c.metric !== 'string' || typeof c.observe_after !== 'string') errors.push(`kart ${i} (${c.id ?? '?'}): id/status/metric/observe_after/observations eksik`);
    });
    return errors.length ? { cards: [], errors } : { cards: j.cards, errors: [] };
  } catch (e) { return { cards: [], errors: [`impact-ledger.json okunamadı: ${e.message}`] }; }
}

export function findMetric(telemetry, metric) {
  if (!telemetry?.cells) return null;
  for (const rows of Object.values(telemetry.cells)) for (const r of rows || []) if (r.metric === metric) return { value: r.value, source: r.source, window: r.window };
  return null;
}

export function addCard(cards, { task, hypothesis, metric, windowDays, now, telemetry }) {
  const n = cards.reduce((m, c) => Math.max(m, Number(String(c.id).replace(/\D/g, '')) || 0), 0) + 1;
  return {
    id: `L-${String(n).padStart(3, '0')}`, created_at: now.toISOString(), task, hypothesis, metric, window_days: windowDays,
    observe_after: day(new Date(now.getTime() + windowDays * 86400000)),
    baseline: findMetric(telemetry, metric), status: 'AÇIK', observations: [],
  };
}

export function observe(cards, { now, telemetry, threshold = 0.05, confounders }) {
  const changed = [];
  for (const c of cards) {
    if (c.status !== 'AÇIK' || day(now) < c.observe_after) continue;
    const cur = findMetric(telemetry, c.metric);
    let result; let change = null;
    // Güncel pencere kart açıldıktan SONRA başlamalı ve baseline penceresiyle aynı uzunlukta olmalı; yoksa bayat/kıyaslanamaz.
    const comparable = cur && c.baseline && cur.window?.from >= c.created_at.slice(0, 10) && spanDays(cur.window) === spanDays(c.baseline.window);
    if (!c.baseline || !cur || c.baseline.value === 0 || !comparable) result = 'VERİ YETERSİZ';
    else {
      change = (cur.value - c.baseline.value) / c.baseline.value;
      result = change > threshold ? 'GÖZLENDİ-ARTIŞ' : change < -threshold ? 'GÖZLENDİ-DÜŞÜŞ' : 'DEĞİŞİM YOK';
    }
    const conf = confounders(c.created_at, now.toISOString());
    const confidence = conf > 5 || !c.baseline || c.baseline.value < 30 ? 'düşük' : 'orta';
    c.observations.push({ at: now.toISOString(), value: cur?.value ?? null, change: change === null ? null : Math.round(change * 1000) / 1000, result, confounders: conf, confidence, note: NOTE });
    if (result !== 'VERİ YETERSİZ') c.status = 'GÖZLENDİ';
    changed.push(c);
  }
  return changed;
}
