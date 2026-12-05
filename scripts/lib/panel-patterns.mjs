// Şablon dili adaptörleri: liste / boş dal / eylem / görünür metin desenleri.
// Çekirdek (panel.mjs) yalnız bu tabloyu kullanır; yeni dil = yeni satır (+ test).
const has = (stack, re) => (stack?.frameworks || []).some((f) => re.test(f));
const IMPORTS = /(?:^|[;>])[ \t]*import\s+(?:(?:(?!import\b)[\w{}\s,*$]){1,300}?\s+from\s+)?['"]((?:\.{1,2}|@)\/[^'"]+)['"]/gm;
const HTML_TEXT = />\s*([^<>{}\n]{3,200}?)\s*</g;

export const TEMPLATE_ADAPTERS = [
  {
    id: 'blade', test: (f) => /\.blade\.php$/.test(f),
    list: /@foreach|@forelse/,
    empty: /@empty\b|@unless\s*\(\s*\$\w+->(count|isNotEmpty)|->isEmpty\(\)|count\(\$\w+\)\s*===?\s*0|->isNotEmpty\(\)[\s\S]{0,400}?@else\b/,
    action: /href=|route\(|<button|<x-button|wire:click/, text: HTML_TEXT, imports: null,
  },
  {
    id: 'jsx', test: (f, stack) => /\.(tsx|jsx)$/.test(f) || (/\.js$/.test(f) && /(^|\/)(screens|pages|app)\//.test(f) && !(/(^|\/)app\/assets\//.test(f) || (has(stack, /^Rails$/) && /(^|\/)app\/.*\.js$/.test(f)))),
    list: /\.map\(|<FlatList|<SectionList|<Table\b|<DataTable/,
    empty: /\.length\s*===?\s*0|\.length\s*<\s*1|!\s*[\w.]+(\?\.)?\.length\b|\.length\s*>\s*0\s*\?|\.length\s*\?|count\s*===?\s*0|isEmpty|<Empty\w*|ListEmptyComponent/,
    action: /<Link\b|href=|route\(|<Button\b|router\.(visit|push)|navigation\.navigate|onPress=/, text: HTML_TEXT, imports: IMPORTS,
  },
  {
    id: 'vue', test: (f) => /\.vue$/.test(f),
    list: /v-for=/,
    empty: /v-if="\s*!\s*[\w.]+(\?\.)?\.length|v-if="\s*[\w.]+(\?\.)?\.length\s*===?\s*0|<Empty\w*|\.length\s*===?\s*0/,
    action: /<(router-)?link\b|<RouterLink|<NuxtLink|href=|navigateTo\(|route\(|<button/, text: HTML_TEXT, imports: IMPORTS,
  },
  {
    id: 'svelte', test: (f) => /\.svelte$/.test(f),
    list: /\{#each/, empty: /\.length\s*===?\s*0/, eachElse: true,
    action: /href=|goto\(|<button|<a\s/, text: HTML_TEXT, imports: IMPORTS,
  },
  {
    id: 'django', test: (f, stack) => has(stack, /^(Django|Flask|FastAPI)$/) && (/(^|\/)templates\/.*\.html$/.test(f) || /\.(jinja2?|j2)$/.test(f)),
    list: /\{%\s*for\b/,
    empty: /\{%\s*empty\s*%\}|\{%\s*if\s+not\s+\w+|\|length\s*==\s*0|\{%\s*if\s+\w+\s*%\}\s*\{%\s*for\b[\s\S]{0,600}?\{%\s*else\s*%\}/,
    action: /\{%\s*url\b|href=|<button/, text: HTML_TEXT, imports: null,
  },
  {
    id: 'erb', test: (f) => /\.erb$/.test(f),
    list: /\.each\b|render\s+@?\w+s\b/, empty: /\.empty\?|\.blank\?|\.none\?/,
    action: /link_to|button_to|href=|_path\b/, text: HTML_TEXT, imports: null,
  },
  {
    id: 'dart', test: (f) => /(^|\/)lib\/.*\.dart$/.test(f),
    list: /ListView|GridView|\.map\(/, empty: /\.isEmpty\b|\.length\s*==\s*0/,
    action: /onPressed:|onTap:|Navigator\.|context\.(go|push)/, text: /Text\(\s*['"]([^'"\n]{3,200})['"]/g, imports: null,
  },
];

// Desteklenmeyen şablon etiketi (uzantı ya da angular) ya da null; vitrin dosyaları (surfaces.marketing) sayılmaz.
const NOT_APP = /(^|\/)(emails?|mail(ers?)?|notifications|charts?|helm|k8s|deploy|infra|ops|docker|terraform|ansible|\.github|scripts?|tests?|__tests__|spec|fixtures?|examples?|samples?|e2e|node_modules|vendor|dist|build)\//;
const UNSUP_EXT = /\.(astro|eex|mustache|phtml|templ|latte|tpl|twig|hbs|handlebars|cshtml|razor|liquid|ejs|pug|njk|heex|leex|haml|slim|tmpl|gohtml|jsp|ftl)$/;
const marketingOf = (s) => { const m = s?.marketing; return Array.isArray(m) ? m : m?.files || []; };
export function isUnsupportedTemplate(f, stack, surfaces) {
  if (NOT_APP.test(f) || marketingOf(surfaces).includes(f)) return null;
  if (/\.component\.html$/.test(f)) return 'angular';
  if (/\.(json|ya?ml|conf|nft|ini|env|toml|sh|xml|service|cfg|properties|txt)\.tpl$/i.test(f)) return null; // yapılandırma şablonu, arayüz değil
  const m = f.match(UNSUP_EXT); if (m) return m[1];
  if (has(stack, /^Angular$/) && /(^|\/)src\/app\/.*\.html$/.test(f)) return 'angular';
  return null;
}

// Geriye uyum için; yeni kod isUnsupportedTemplate kullanır.
export const UNSUPPORTED_TEMPLATE = /\.(twig|hbs|handlebars|cshtml|razor|liquid|ejs|pug|njk|heex|leex|haml|slim|tmpl|gohtml|jsp|ftl)$|\.component\.html$/;

export function adapterFor(file, stack) {
  return TEMPLATE_ADAPTERS.find((a) => a.test(file, stack)) || null;
}

// Çeviri çağrısı argümanında ya da görünür metinde "boş" sözcüğü (CSS sınıfları sayılmaz).
const WORD_KEY = /(?:\bt|__|\$t|trans|i18n\.t)\(\s*['"][^'"]*?(?<![\p{L}])(empty|none|no_\w+|henuz|bos)(?![\p{L}])/u;
const WORD_TEXT = />[^<>{}]{0,300}?(?<![\p{L}])(henüz|yok|boş|nothing|empty|no \w+ yet)(?![\p{L}])[^<>]{0,300}</iu;
const lineAt = (t, idx) => t.slice(0, idx).split('\n').length - 1;

// Svelte: {:else} yalnız en yakın açık blok {#each} ise boş daldır.
function svelteEachElse(text) {
  const re = /\{#(each|if|await)\b|\{\/(each|if|await)\}|\{:else\b[^}]*\}/g;
  const st = [];
  for (const m of text.matchAll(re)) {
    if (m[1]) st.push(m[1]);
    else if (m[2]) st.pop();
    else if (st[st.length - 1] === 'each') return m.index;
  }
  return -1;
}

// Boş dalın başladığı satır (0 tabanlı) ya da -1.
export function findEmpty(adapter, text) {
  if (!adapter) return -1;
  const hits = [];
  const m = text.match(adapter.empty);
  if (m) hits.push(lineAt(text, m.index + m[0].length - 1));
  if (adapter.eachElse) { const i = svelteEachElse(text); if (i >= 0) hits.push(lineAt(text, i)); }
  const k = text.match(WORD_KEY); if (k) hits.push(lineAt(text, k.index));
  const w = text.match(WORD_TEXT); if (w) hits.push(lineAt(text, w.index));
  return hits.length ? Math.min(...hits) : -1;
}
