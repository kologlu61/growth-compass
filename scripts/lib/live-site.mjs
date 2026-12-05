// --url: canlı vitrini okur (Webflow/Framer/WordPress gibi kodu repoda olmayan siteler için).
// Yalnız kullanıcının verdiği hostta kalır; sitemap'ten en fazla MAX_PAGES sayfa; her istek zaman aşımlı.
import dns from 'node:dns/promises';
import net from 'node:net';
// Sayfalardan başlık, açıklama, h1/h2 ve iddia adayı cümleler çıkarılır. Hüküm vermez.

const MAX_PAGES = 25;
const TIMEOUT_MS = 10000;
const MAX_BODY = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;

// Güvenlik: yönlendirmeler elle izlenir; her adımda host aynı kalmalı ve hedef IP
// özel/yerel/link-local olmamalı (CI'da bulut metadata servisine SSRF'yi önler).
export function isPrivateAddress(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateAddress(v.slice(7));
  return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb');
}

async function assertPublicHost(hostname) {
  const h = hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(h) ? [{ address: h }] : await dns.lookup(h, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new Error(`özel/yerel adrese istek reddedildi: ${hostname}`);
}

async function get(url, host, allowPrivate) {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const u = new URL(current);
      if (!/^https?:$/.test(u.protocol)) return { status: 0, url: current, text: '', error: 'yalnız http(s)' };
      if (u.host !== host) return { status: 0, url: current, text: '', error: `başka hosta yönlendirme izlenmedi: ${u.host}` };
      if (!allowPrivate) await assertPublicHost(u.hostname);
      const r = await fetch(current, { signal: ctl.signal, redirect: 'manual', headers: { 'user-agent': 'growth-compass-scanner (+https://github.com/kologlu61/growth-compass)', accept: 'text/html,application/xml' } });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { current = new URL(r.headers.get('location'), current).href; continue; }
      const buf = await r.arrayBuffer();
      return { status: r.status, url: current, text: new TextDecoder().decode(buf.slice(0, MAX_BODY)) };
    } catch (e) {
      return { status: 0, url: current, text: '', error: String(e?.message || e) };
    } finally { clearTimeout(t); }
  }
  return { status: 0, url: current, text: '', error: 'çok fazla yönlendirme' };
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const clean = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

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
  return { title, description, headings, sentences, ctas: Object.entries(ctaCounts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k), words: text.split(' ').length };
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
    pages.push({ url: u, status: r.status, title: p.title, description: p.description, headings: p.headings, ctas: p.ctas, words: p.words, claim_candidates: claims });
  }
  return { start_url: base.href, host, sitemap_found: sm.status === 200, page_count: pages.length, pages };
}
