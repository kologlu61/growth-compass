// Ek rota adaptörleri (Django, Rails, SvelteKit, Nuxt, Astro). Her biri (files, rd, stack) -> Route[]
// Route = { method, path, file, kind, name?, auth: true|false|null, page? }. Yalnız yığında ilgili framework varsa çalışır.
const has = (stack, re) => (stack?.frameworks || []).some((f) => re.test(f));
const lineAt = (t, idx) => t.slice(0, idx).split('\n').length;
const kindOf = (p) => (/^\/api(\/|$)/.test(p) ? 'api' : 'web');

// ---------- Django ----------
export function djangoRoutes(files, rd, stack) {
  if (!has(stack, /^Django$/)) return [];
  const urlFiles = files.filter((f) => /(^|\/)urls\.py$/.test(f));
  const modFile = (mod) => files.find((f) => f === `${mod.replace(/\./g, '/')}.py` || f.endsWith(`/${mod.replace(/\./g, '/')}.py`));
  // Tek seviye include önekleri
  const prefix = {};
  for (const f of urlFiles) {
    const t = rd(f) || '';
    for (const m of t.matchAll(/(?:re_)?path\(\s*r?['"]([^'"]*)['"]\s*,\s*include\(\s*['"]([\w.]+)['"]/g)) { const target = modFile(m[2]); if (target) prefix[target] = m[1].replace(/^\^/, ''); }
  }
  const out = [];
  for (const f of urlFiles) {
    const t = rd(f) || '';
    const dir = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '';
    const app = t.match(/^app_name\s*=\s*['"]([\w-]+)['"]/m)?.[1];
    const viewsMod = (alias) => {
      const imp = t.match(new RegExp(`from\\s+([\\w.]+)\\s+import\\s+[^\\n]*\\b${alias}\\b`));
      if (imp && imp[1] !== '.') return modFile(`${imp[1]}.${alias}`) || modFile(imp[1]);
      return files.find((x) => x === (dir ? `${dir}/${alias}.py` : `${alias}.py`));
    };
    for (const m of t.matchAll(/(?:re_)?path\(\s*r?['"]([^'"]*)['"]\s*,\s*([\w.]+)(?:\.as_view\(\))?\s*(?:,[^)]*?name\s*=\s*['"]([\w-]+)['"])?/g)) {
      if (m[2] === 'include') continue;
      const route = (prefix[f] || '') + m[1].replace(/^\^|\$$/g, '');
      const p = '/' + route.replace(/^\/+/, '');
      const r = { method: 'any', path: p, file: `${f}:${lineAt(t, m.index)}`, kind: kindOf(p), auth: null };
      if (m[3]) r.name = app ? `${app}:${m[3]}` : m[3];
      const [alias, fn] = m[2].includes('.') ? m[2].split('.').slice(-2) : [null, m[2]];
      const vf = alias ? viewsMod(alias) : null;
      const src = vf ? rd(vf) || '' : '';
      const def = src.search(new RegExp(`(def|class)\\s+${fn}\\b`));
      if (def >= 0) {
        const before = src.slice(Math.max(0, src.lastIndexOf('\n\n', def)), def);
        const head = src.slice(def, src.indexOf('\n', def) + 1 || undefined);
        const rest = src.slice(def + 1); const end = rest.search(/\n(def|class)\s/);
        const body = end < 0 ? rest : rest.slice(0, end);
        // Üç değerli: giriş kanıtı true, açıkça herkese açık false, kanıt yoksa null
        if (/@login_required|@permission_required/.test(before) || /LoginRequiredMixin|PermissionRequiredMixin/.test(head)) r.auth = true;
        else if (/@login_not_required|\bAllowAny\b/.test(before + head + body)) r.auth = false;
        const tpl = body.match(/render\(\s*request\s*,\s*['"]([^'"]+)['"]/)?.[1] || body.match(/template_name\s*=\s*['"]([^'"]+)['"]/)?.[1];
        if (tpl) { const page = files.find((x) => x.endsWith(`templates/${tpl}`)); if (page) r.page = page; }
      }
      out.push(r);
    }
  }
  return out;
}

// ---------- Rails ----------
const singular = (w) => (w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.endsWith('s') ? w.slice(0, -1) : w);
export function railsRoutes(files, rd, stack) {
  if (!has(stack, /^Rails$/)) return [];
  const f = files.find((x) => /(^|\/)config\/routes\.rb$/.test(x)); if (!f) return [];
  const t = rd(f) || '';
  const ctrlAuth = (c) => {
    const src = rd(files.find((x) => x.endsWith(`app/controllers/${c}_controller.rb`)) || '') || '';
    if (/skip_before_action\s+:authenticate_\w+/.test(src)) return false;
    if (/before_action\s+:authenticate_\w+/.test(src)) return true;
    const appC = rd(files.find((x) => x.endsWith('app/controllers/application_controller.rb')) || '') || '';
    return /before_action\s+:authenticate_\w+/.test(appC) ? true : null;
  };
  const view = (c, a) => files.find((x) => x.endsWith(`app/views/${c}/${a}.html.erb`));
  const out = [];
  const stackB = []; // { auth, prefix }
  const lines = t.split('\n');
  lines.forEach((l, i) => {
    const s = l.trim();
    const inAuth = stackB.some((b) => b.auth);
    const pre = stackB.map((b) => b.prefix).filter(Boolean).join('');
    const push = (method, p, name, c, a) => {
      const path = (pre + p).replace(/\/+/g, '/').replace(/(.)\/$/, '$1') || '/';
      const r = { method, path, file: `${f}:${i + 1}`, kind: kindOf(path), auth: inAuth ? true : c ? ctrlAuth(c) : null };
      if (name) r.name = name;
      const pg = c && a ? view(c, a) : null; if (pg) r.page = pg;
      out.push(r);
    };
    let m;
    if ((m = s.match(/^(get|post|put|patch|delete|match)\s+['"]([^'"]+)['"](?:\s*=>\s*['"](\w+)#(\w+)['"])?(?:.*?to:\s*['"](\w+)#(\w+)['"])?(?:.*?as:\s*[:'"]?(\w+))?/))) {
      const c = m[3] || m[5]; const a = m[4] || m[6];
      push(m[1], '/' + m[2].replace(/^\//, ''), m[7] || (/^[\w/]+$/.test(m[2]) ? m[2].replace(/^\//, '').replace(/\//g, '_') : undefined), c, a);
    } else if ((m = s.match(/^root\s+(?:to:\s*)?['"](\w+)#(\w+)['"]/))) push('get', '/', 'root', m[1], m[2]);
    else if ((m = s.match(/^resources\s+:(\w+)/))) {
      const r = m[1]; const one = singular(r);
      push('get', `/${r}`, r, r, 'index'); push('get', `/${r}/new`, `new_${one}`, r, 'new'); push('get', `/${r}/:id`, one, r, 'show'); push('post', `/${r}`, undefined, r, 'create');
    } else if ((m = s.match(/^resource\s+:(\w+)/))) push('get', `/${m[1]}`, m[1], `${m[1]}s`, 'show');
    // Yığına yalnız do blokları ve satır başı açılışlar girer (son ek `x if y` girmez); end en üsttekini kapatır
    if (/\bdo\b(\s*\|[^|]*\|)?\s*$/.test(s)) {
      const ns = s.match(/^namespace\s+:(\w+)/)?.[1]; const sc = s.match(/^scope\s+(?:path:\s*)?['"]\/?([\w/-]+)['"]/)?.[1];
      stackB.push({ auth: /^authenticate(d)?\b/.test(s), prefix: ns ? `/${ns}` : sc ? `/${sc}` : '' });
    } else if (/^(if|unless|case|begin|while|until|def|class|module)\b/.test(s)) stackB.push({ auth: false, prefix: '' });
    else if (/^end\b/.test(s)) stackB.pop();
  });
  return out;
}

// ---------- SvelteKit ----------
const fileRoutePath = (rel) => '/' + rel.split('/').filter((p) => p && !/^\(.*\)$/.test(p)).map((p) => p.replace(/^\[\.\.\.(\w+)\]$/, '*').replace(/^\[\[?(\w+)\]?\]$/, ':$1')).join('/');
export function sveltekitRoutes(files, rd, stack) {
  if (!has(stack, /^SvelteKit$/)) return [];
  const out = [];
  const guardedDirs = files.filter((f) => /(^|\/)src\/routes\/(.*\/)?\+layout\.server\.(ts|js)$/.test(f) && /redirect\(/.test(rd(f) || '') && /login|signin|giris/i.test(rd(f) || '')).map((f) => f.replace(/\+layout\.server\.(ts|js)$/, ''));
  for (const f of files) {
    const m = f.match(/(?:^|\/)src\/routes\/(.*?)\/?\+(page\.svelte|server\.(?:ts|js))$/); if (!m) continue;
    const p = fileRoutePath(m[1]) .replace(/\/$/, '') || '/';
    const grouped = /(^|\/)\((app|dashboard|protected|auth-required|authed)\)(\/|$)/.test(m[1]);
    const auth = grouped || guardedDirs.some((d) => f.startsWith(d)) ? true : null;
    out.push({ method: m[2] === 'page.svelte' ? 'page' : 'handler', path: p, file: f, kind: m[2] === 'page.svelte' ? kindOf(p) : 'api', auth, ...(m[2] === 'page.svelte' ? { page: f } : {}) });
  }
  return out;
}

// ---------- Nuxt ----------
export function nuxtRoutes(files, rd, stack) {
  if (!has(stack, /^Nuxt$/)) return [];
  const out = [];
  for (const f of files) {
    const m = f.match(/^(?:.*\/)?pages\/(.+)\.vue$/); if (!m || /(^|\/)components\//.test(f)) continue;
    const p = fileRoutePath(m[1].replace(/(^|\/)index$/, '')).replace(/\/$/, '') || '/';
    const meta = (rd(f) || '').match(/definePageMeta\(\s*\{[\s\S]*?\}\s*\)/)?.[0] || '';
    const auth = /middleware\s*:\s*(\[[^\]]*['"]auth[\w-]*['"][^\]]*\]|['"]auth[\w-]*['"])/.test(meta) ? true : null;
    out.push({ method: 'page', path: p, file: f, kind: kindOf(p), auth, page: f });
  }
  return out;
}

// ---------- Astro ----------
export function astroRoutes(files, rd, stack) {
  if (!has(stack, /^Astro$/)) return [];
  const out = [];
  for (const f of files) {
    const m = f.match(/(?:^|\/)src\/pages\/(.+)\.(astro|md|mdx|html|ts|js)$/); if (!m) continue;
    if (m[1].split('/').some((s) => s.startsWith('_'))) continue; // Astro kuralı: _ ile başlayan dosya/klasör rota değildir
    if (/^(ts|js)$/.test(m[2])) { // uç nokta: rss.xml.js -> /rss.xml
      const p = fileRoutePath(m[1].replace(/(^|\/)index$/, '')).replace(/\/$/, '') || '/';
      out.push({ method: 'handler', path: p, file: f, kind: 'api', auth: null });
      continue;
    }
    const p = fileRoutePath(m[1].replace(/(^|\/)index$/, '')).replace(/\/$/, '') || '/';
    out.push({ method: 'page', path: p, file: f, kind: kindOf(p), auth: null, page: f });
  }
  return out;
}
