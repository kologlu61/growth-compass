// --url: canlı vitrini okur (Webflow/Framer/WordPress gibi kodu repoda olmayan siteler için).
// Yalnız kullanıcının verdiği hostta kalır; sitemap'ten en fazla MAX_PAGES sayfa; her istek zaman aşımlı.
// Sayfalardan başlık, açıklama, h1/h2 ve iddia adayı cümleler çıkarılır. Hüküm vermez.

const MAX_PAGES = 25;
const TIMEOUT_MS = 10000;
const MAX_BODY = 2 * 1024 * 1024;

async function get(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'follow', headers: { 'user-agent': 'growth-compass-scanner (+https://github.com/kologlu61/growth-compass)', accept: 'text/html,application/xml' } });
    const buf = await r.arrayBuffer();
    return { status: r.status, url: r.url, text: new TextDecoder().decode(buf.slice(0, MAX_BODY)) };
  } catch (e) {
    return { status: 0, url, text: '', error: String(e?.message || e) };
  } finally { clearTimeout(t); }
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

export async function scanLiveSite(startUrl, claimPatterns) {
  let base;
  try { base = new URL(startUrl); } catch { return { error: `geçersiz URL: ${startUrl}` }; }
  if (!/^https?:$/.test(base.protocol)) return { error: 'yalnız http(s)' };
  const host = base.host;
  const urls = new Set([base.href]);
  const sm = await get(new URL('/sitemap.xml', base).href);
  if (sm.status === 200) {
    for (const m of sm.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
      try { const u = new URL(m[1]); if (u.host === host && !/\.xml$/.test(u.pathname)) urls.add(u.href); } catch { /* yok say */ }
      if (urls.size >= MAX_PAGES) break;
    }
  }
  const pages = [];
  for (const u of [...urls].slice(0, MAX_PAGES)) {
    const r = await get(u);
    if (r.status !== 200 || new URL(r.url).host !== host) { pages.push({ url: u, status: r.status, error: r.error }); continue; }
    const p = extractPage(r.text);
    const claims = p.sentences.map((s) => ({ text: s, tags: claimPatterns.filter(([, re]) => re.test(s)).map(([t]) => t) })).filter((c) => c.tags.length).slice(0, 40);
    pages.push({ url: u, status: r.status, title: p.title, description: p.description, headings: p.headings, ctas: p.ctas, words: p.words, claim_candidates: claims });
  }
  return { start_url: base.href, host, sitemap_found: sm.status === 200, page_count: pages.length, pages };
}
