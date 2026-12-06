// --url: canlı vitrini okur (Webflow/Framer/WordPress gibi kodu repoda olmayan siteler için).
// Yalnız kullanıcının verdiği hostta kalır; sitemap'ten en fazla MAX_PAGES sayfa; her istek zaman aşımlı.
import dnsCb from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
// Sayfalardan başlık, açıklama, h1/h2 ve iddia adayı cümleler çıkarılır. Hüküm vermez.

const MAX_PAGES = 25;
const TIMEOUT_MS = 10000;
const MAX_BODY = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;

// Güvenlik: yönlendirmeler elle izlenir; her adımda host aynı kalmalı. Hedef IP gerçek CIDR
// listesiyle denetlenir ve DENETLENEN adres bağlantıda kullanılır (özel lookup → DNS rebinding yok).
// Ayrı listeler: tek BlockList'te IPv4 adresi IPv6 '::ffff:0:0/96' kuralına da eşleşiyor.
const BLOCKED4 = new net.BlockList();
const BLOCKED6 = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) BLOCKED4.addSubnet(a, p, 'ipv4');
// IPv6: içine IPv4 gömen tüm biçimler (eşlenmiş, uyumlu, NAT64, 6to4, Teredo) toptan engellenir.
for (const [a, p] of [['::', 128], ['::1', 128], ['::ffff:0:0', 96], ['::ffff:0:0:0', 96], ['::', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['2002::', 16], ['2001::', 32], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8]]) BLOCKED6.addSubnet(a, p, 'ipv6');

export function isPrivateAddress(ip) {
  const fam = net.isIP(ip);
  if (!fam) return true;
  return fam === 4 ? BLOCKED4.check(ip, 'ipv4') : BLOCKED6.check(ip, 'ipv6');
}

function safeLookup(allowPrivate) {
  return (hostname, opts, cb) => {
    dnsCb.lookup(hostname, { all: true }, (err, addrs) => {
      if (err) return cb(err);
      const bad = addrs.find((a) => isPrivateAddress(a.address));
      if (!allowPrivate && (bad || !addrs.length)) return cb(new Error(`özel/yerel adrese istek reddedildi: ${hostname}`));
      const pick = addrs[0];
      if (opts && opts.all) return cb(null, [pick]);
      return cb(null, pick.address, pick.family);
    });
  };
}

function request(url, allowPrivate) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const mod = u.protocol === 'https:' ? https : http;
    const host = u.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(host) && !allowPrivate && isPrivateAddress(host)) return resolve({ status: 0, error: `özel/yerel adrese istek reddedildi: ${host}` });
    const req = mod.request(u, { method: 'GET', lookup: safeLookup(allowPrivate), timeout: TIMEOUT_MS, headers: { 'user-agent': 'growth-compass-scanner (+https://github.com/kologlu61/growth-compass)', accept: 'text/html,application/xml', 'accept-encoding': 'identity' } }, (res) => {
      const chunks = []; let size = 0;
      res.on('data', (c) => { size += c.length; if (size <= MAX_BODY) chunks.push(c); else res.destroy(); });
      const done = () => resolve({ status: res.statusCode, location: res.headers.location, text: Buffer.concat(chunks).toString('utf8') });
      res.on('end', done); res.on('close', done);
    });
    req.on('timeout', () => req.destroy(new Error('zaman aşımı')));
    req.on('error', (e) => resolve({ status: 0, error: String(e?.message || e) }));
    req.end();
  });
}

async function get(url, host, allowPrivate) {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let u;
    try { u = new URL(current); } catch { return { status: 0, url: current, text: '', error: 'geçersiz URL' }; }
    if (!/^https?:$/.test(u.protocol)) return { status: 0, url: current, text: '', error: 'yalnız http(s)' };
    if (u.host !== host) return { status: 0, url: current, text: '', error: `başka hosta yönlendirme izlenmedi: ${u.host}` };
    const r = await request(current, allowPrivate);
    if (r.error) return { status: 0, url: current, text: '', error: r.error };
    if (r.status >= 300 && r.status < 400 && r.location) { current = new URL(r.location, current).href; continue; }
    return { status: r.status, url: current, text: r.text };
  }
  return { status: 0, url: current, text: '', error: 'çok fazla yönlendirme' };
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const clean = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();


// ---------- JSON-LD (v0.5) ----------
// Sayfa metni dışarı çıkmaz: fiyat görünürlüğü ve yorum metni burada boolean'a indirgenir.
const NUM = String.raw`\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const CUR = String.raw`(?:\$|€|£|₺|¥|USD|EUR|GBP|TRY|TL)`;
const PRICE_TOKEN = new RegExp(`(?:${CUR}\\s?(${NUM})(?![\\d])|(?<![\\d.,])(${NUM})\\s?${CUR}(?![A-Za-z]))`, 'g');

// "1.299,00" / "1,299.00" / "29,00" / "29" -> sayı. Tek ayırıcı ve ardından tam 3 hane (kısa tam kısım) binliktir.
export function parsePriceNumber(raw) {
  const s = String(raw ?? '').trim().replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  const dot = s.lastIndexOf('.'); const comma = s.lastIndexOf(',');
  let n;
  if (dot >= 0 && comma >= 0) {
    const dec = dot > comma ? '.' : ',';
    n = s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.');
  } else if (dot >= 0 || comma >= 0) {
    const sep = dot >= 0 ? '.' : ',';
    const parts = s.split(sep);
    if (parts.length > 2) n = parts.join('');
    else n = parts[1].length === 3 && parts[0].length <= 3 && parts[0] !== '0' ? parts.join('') : `${parts[0]}.${parts[1]}`;
  } else n = s;
  const v = Number(n);
  return Number.isFinite(v) ? v : null;
}

const REVIEW_TEXT = /\breviews?\b|\btestimonials?\b|yorum|değerlendirme/i;
const asArray = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

function extractJsonLd(html, text) {
  const out = { types: [], offers: [], rating: null, has_review_text: REVIEW_TEXT.test(text), parse_errors: 0 };
  const prices = [...text.matchAll(PRICE_TOKEN)].map((m) => parsePriceNumber(m[1] ?? m[2])).filter((n) => n != null);
  const types = new Set();
  const walk = (node, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 8) return;
    if (Array.isArray(node)) { node.forEach((n) => walk(n, depth + 1)); return; }
    for (const t of asArray(node['@type'])) if (typeof t === 'string') types.add(t);
    for (const o of asArray(node.offers)) {
      if (!o || typeof o !== 'object') continue;
      const price = parsePriceNumber(o.price ?? o.lowPrice);
      out.offers.push({ price, currency: typeof o.priceCurrency === 'string' ? o.priceCurrency : null, visible: price == null || !prices.length ? null : prices.some((p) => Math.abs(p - price) < 0.005) });
    }
    const ar = node.aggregateRating;
    if (ar && typeof ar === 'object' && !out.rating) {
      const value = Number(ar.ratingValue); const count = Number(ar.reviewCount ?? ar.ratingCount);
      out.rating = { value: Number.isFinite(value) ? value : null, count: Number.isFinite(count) ? count : null };
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v, depth + 1);
  };
  for (const m of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let j;
    try { j = JSON.parse(m[1].trim()); } catch { out.parse_errors++; continue; }
    walk(j);
  }
  out.types = [...types];
  return out;
}

export function extractPage(html) {
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  const title = clean(body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
  const description = decode(body.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] || body.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i)?.[1] || '');
  const headings = [...body.matchAll(/<(h[12])[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => `${m[1]}: ${clean(m[2])}`).filter((h) => h.length > 4).slice(0, 30);
  const text = clean(body);
  const sentences = text.split(/(?<=[.!?])\s+|\s{2,}/).map((s) => s.trim()).filter((s) => s.length >= 12 && s.length <= 240);
  const ctas = [...body.matchAll(/<(a|button)[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => clean(m[2])).filter((s) => s && s.length <= 40);
  const ctaCounts = {};
  for (const c of ctas) ctaCounts[c] = (ctaCounts[c] || 0) + 1;
  // Mağaza bağlantıları ve hreflang: yalnız href/etiket değerleri (script içi metin sayılmaz)
  const store_links = [...new Set([...body.matchAll(/href=["'](https?:\/\/(?:apps\.apple\.com|itunes\.apple\.com|play\.google\.com\/store)[^"']*)["']/gi)].map((m) => decode(m[1])))];
  if (/<meta[^>]+name=["']apple-itunes-app["']/i.test(body)) store_links.push('meta:apple-itunes-app');
  const hreflang = [...new Set([...body.matchAll(/<(?:link|a)\b[^>]*>/gi)].map((m) => m[0].match(/\bhreflang=["']([^"']+)["']/i)?.[1]).filter(Boolean))];
  const jsonld = extractJsonLd(html, text);
  return { title, description, headings, sentences, store_links, hreflang, jsonld, ctas: Object.entries(ctaCounts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k), words: text.split(' ').length };
}

export async function scanLiveSite(startUrl, claimPatterns, { allowPrivate = false } = {}) {
  let base;
  try { base = new URL(startUrl); } catch { return { error: `geçersiz URL: ${startUrl}` }; }
  if (!/^https?:$/.test(base.protocol)) return { error: 'yalnız http(s)' };
  const host = base.host;
  const urls = new Set([base.href]);
  const sm = await get(new URL('/sitemap.xml', base).href, host, allowPrivate);
  if (sm.status === 200) {
    for (const m of sm.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
      try { const u = new URL(m[1]); if (u.host === host && !/\.xml$/.test(u.pathname)) urls.add(u.href); } catch { /* yok say */ }
      if (urls.size >= MAX_PAGES) break;
    }
  }
  const pages = [];
  for (const u of [...urls].slice(0, MAX_PAGES)) {
    const r = await get(u, host, allowPrivate);
    if (r.status !== 200) { pages.push({ url: u, status: r.status, error: r.error }); continue; }
    const p = extractPage(r.text);
    const claims = p.sentences.map((s) => ({ text: s, tags: claimPatterns.filter(([, re]) => re.test(s)).map(([t]) => t) })).filter((c) => c.tags.length).slice(0, 40);
    pages.push({ url: u, status: r.status, title: p.title, description: p.description, headings: p.headings, ctas: p.ctas, words: p.words, store_links: p.store_links, hreflang: p.hreflang, jsonld: p.jsonld, claim_candidates: claims });
  }
  return { start_url: base.href, host, sitemap_found: sm.status === 200, page_count: pages.length, pages };
}
