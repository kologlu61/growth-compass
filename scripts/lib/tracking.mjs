// Ölçüm planı adayları: iş modeline göre olması gereken en fazla 8 huni olayı ve kodda
// tam nereye eklenebilecekleri (dosya:satır). Deterministiktir; ajan doğrular ve ürüne özel
// "ilk değer" olayını adlandırır. Ayrıca vitrinde rızasız yüklenen izleme pikseli denetimi.

const EVENTS = [
  { event: 'landing_viewed', funnel: 'acquisition', layer: 'storefront' },
  { event: 'signed_up', funnel: 'activation', layer: 'panel' },
  { event: 'first_value_reached', funnel: 'activation', layer: 'panel' },
  { event: 'checkout_started', funnel: 'revenue', layer: 'panel', revenue: true },
  { event: 'subscription_started', funnel: 'revenue', layer: 'backend', revenue: true },
  { event: 'payment_failed', funnel: 'revenue', layer: 'backend', revenue: true },
  { event: 'invite_sent', funnel: 'referral', layer: 'panel' },
  { event: 'subscription_canceled', funnel: 'retention', layer: 'panel', revenue: true },
  // Tür olayları: yalnız tür tespit edildiyse plana girer
  { event: 'api_key_created', funnel: 'activation', layer: 'panel', mode: 'api' },
  { event: 'first_api_call', funnel: 'activation', layer: 'backend', mode: 'api' },
  { event: 'app_installed', funnel: 'acquisition', layer: 'storefront', mode: 'mobile' },
  { event: 'deep_link_opened', funnel: 'acquisition', layer: 'panel', mode: 'mobile' },
  { event: 'seller_signed_up', funnel: 'activation', layer: 'panel', mode: 'marketplace' },
  { event: 'first_listing_created', funnel: 'activation', layer: 'panel', mode: 'marketplace' },
  { event: 'first_transaction', funnel: 'revenue', layer: 'backend', mode: 'marketplace' },
];
const MAX_EVENTS = 8;
// Kırpma sırası: ilk düşen başta. Bunda olmayanlar (signed_up, ilk değer, gelir olayı) hiç düşmez.
const TRIM_ORDER = ['invite_sent', 'payment_failed', 'subscription_canceled', 'deep_link_opened', 'landing_viewed', 'api_key_created', 'seller_signed_up', 'checkout_started', 'app_installed'];
export const TEMPLATE_EVENTS = EVENTS;

// Var olan olay adları bu eş anlamlılarla eşleşir ([._:-] yok sayılır, küçük harf).
const SYNONYMS = {
  landing_viewed: ['pageview', 'pageviewed', 'landing', 'landingviewed', 'viewcontent'],
  signed_up: ['signedup', 'signup', 'register', 'registered', 'userregistered', 'usercreated', 'accountcreated', 'completeregistration'],
  first_value_reached: ['firstvaluereached', 'activated', 'activation', 'onboardingcompleted', 'aha', /^first(?!visit|open|seen|pageview|apicall|listing|transaction)[a-z]+/],
  checkout_started: ['checkoutstarted', 'checkout', 'begincheckout', 'initiatecheckout'],
  subscription_started: ['subscriptionstarted', 'subscribed', 'subscriptioncreated', 'purchase', 'purchased'],
  payment_failed: ['paymentfailed', 'invoicepaymentfailed', 'chargefailed'],
  invite_sent: ['invitesent', 'invite', 'invited', 'invitationsent'],
  subscription_canceled: ['subscriptioncanceled', 'subscriptioncancelled', 'cancel', 'canceled', 'cancelled', 'churn', 'churned'],
  api_key_created: ['apikeycreated', 'apikeygenerated', 'createapikey', 'apitokencreated'],
  first_api_call: ['firstapicall', 'apicall', 'apicallmade', 'firstapirequest'],
  app_installed: ['appinstalled', 'applicationinstalled', 'install', 'installed', 'firstopen'],
  deep_link_opened: ['deeplinkopened', 'deeplink', 'deeplinkclicked', 'universallinkopened'],
  seller_signed_up: ['sellersignedup', 'sellersignup', 'sellerregistered', 'vendorsignedup', 'hostsignedup'],
  first_listing_created: ['firstlistingcreated', 'listingcreated', 'listingpublished', 'listingposted', 'gigcreated'],
  first_transaction: ['firsttransaction', 'transaction', 'transactioncompleted', 'ordercompleted', 'orderplaced', 'payoutcreated'],
};
const key = (s) => s.toLowerCase().replace(/[._:\s$-]/g, '');

// Yol parçasına bağlı; ilgisiz alanlar (bülten, cihaz, sipariş) dışarıda. Tümü yazma (POST/handler) ister.
const seg = (alt) => new RegExp(`(^|/)(${alt})(/|$)`, 'i');
const ROUTE_PATTERNS = {
  signed_up: seg('register|signup|sign-up|join'),
  checkout_started: seg('checkout|purchase|subscribe|billing/(start|new)'),
  invite_sent: seg('invite|invites|invitations?'),
  subscription_canceled: seg('cancel|unsubscribe'),
  api_key_created: seg('api[-_]?keys?|access[-_]?keys?|tokens?|keys?'),
  seller_signed_up: seg('sell|become-a-(seller|host)|(sellers?|vendors?|hosts?|merchants?)/(register|signup|sign-up|new|apply|onboarding)'),
  first_listing_created: seg('listings?|gigs?|ads|ilanlar|ilan'),
  first_transaction: seg('orders?|payouts?|transfers?|payments?|purchase'),
};
const ROUTE_EXCLUDE = /newsletter|devices?|orders?\/|webhooks?|teams?\/[^/]+\/join|mailing|push/i;
const ROUTE_CONTEXT = { subscription_canceled: /subscri|billing|plan|abonelik/i };
const FILE_PATTERNS = {
  signed_up: /(Register|Signup|SignUp|CreateNewUser)[A-Za-z]*\.(php|ts|tsx|js|py)$/,
  invite_sent: /Invit[A-Za-z]*\.(php|ts|tsx|js|py)$/,
  subscription_canceled: /Cancel[A-Za-z]*\.(php|ts|tsx|js|py)$/,
  api_key_created: /ApiKey[A-Za-z]*(Controller|Action)\.(php|ts|js|py)$/,
};
// Tür adayları: yol (guard/middleware) ya da içerik (linking, attribution SDK) ile bulunur
const API_AUTH_FILE = /(middleware|guard)/i;
const API_AUTH_NAME = /(api|key|token|auth)/i;
const LINKING = /expo-linking|\bLinking\.|uni_links|app_links|UniversalLink|onOpenURL/;
const ATTRIBUTION = /appsflyer|adjust(sdk|\.io)|branch\.io|react-native-branch|singular|kochava|firebase_analytics/i;
const WEBHOOK = /(webhook|callback)/i;
const PAY_PROVIDER = /stripe|iyzico|iyzipay|paddle|lemon|paypal|payment|billing/i;
const LAYOUT = /(^|\/)(layout|_app|_document)\.(tsx|jsx|ts|js)$|(Public|Marketing|Guest|Site)Layout\.(tsx|jsx|vue)$|views\/layouts\//i;

const PIXELS = [
  ['google', /googletagmanager|gtag\(/],
  ['meta', /connect\.facebook\.net|fbq\(/],
  ['posthog', /posthog\.init/],
  ['plausible', /plausible\.io/],
  ['hotjar', /static\.hotjar|\bhj\(/],
  ['clarity', /clarity\.ms/],
  ['tiktok', /analytics\.tiktok|ttq\./],
];
const CONSENT_TOOL = /cookiebot|onetrust|cookieyes|klaro|didomi|iubenda|usercentrics|termly|consentmanager|gtag\(\s*['"]consent['"]/i;
const CONSENT_FILE = /cookie.?(consent|banner)|consent.?(manager|banner)|kvkk.?(banner|consent)/i;
const isCode = (f, mobile = false) => (mobile ? /\.(php|ts|tsx|js|jsx|vue|py|dart|swift|kt)$/ : /\.(php|ts|tsx|js|jsx|vue|py|blade\.php)$/).test(f) && !/(^|\/)(tests?|__tests__|fixtures?)\/|\.(test|spec)\./.test(f);

export function buildTrackingPlan({ files, routes, events, stack, planTables, stateTraces, marketingFiles, rd, modes = [] }) {
  const modeSet = new Set(modes.map((m) => m.mode));
  const hasRevenue = (stack.payments || []).length > 0 || (planTables || []).length > 0;
  const codeFiles = files.filter((f) => isCode(f));
  const modeCode = modeSet.size ? files.filter((f) => isCode(f, true)) : [];
  const webhooks = codeFiles.filter((f) => WEBHOOK.test(f) && (PAY_PROVIDER.test(f) || PAY_PROVIDER.test(rd(f) || '')));
  const existingNames = [...new Set(events.map((e) => e.event))];

  const plan = EVENTS.filter((d) => !d.mode || modeSet.has(d.mode)).map((def) => {
    const cands = [];
    const add = (c) => { if (c && !cands.includes(c) && cands.length < 3) cands.push(c); };
    let confidence = 'low';
    const rp = ROUTE_PATTERNS[def.event];
    if (rp) for (const r of routes) {
      if (!rp.test(r.path) || ROUTE_EXCLUDE.test(r.path) || !/post|put|patch|delete|handler|resource/i.test(r.method || '')) continue;
      if (ROUTE_CONTEXT[def.event] && !ROUTE_CONTEXT[def.event].test(r.path)) continue;
      add(r.file); confidence = 'medium';
    }
    const fp = FILE_PATTERNS[def.event];
    if (fp) for (const f of codeFiles) if (fp.test(f)) { add(`${f}:1`); confidence = 'medium'; }
    if (def.event === 'landing_viewed') for (const f of marketingFiles.concat(codeFiles)) if (LAYOUT.test(f) && (marketingFiles.includes(f) || /marketing|public|guest|site/i.test(f))) { add(`${f}:1`); confidence = 'medium'; }
    if (def.event === 'first_value_reached') for (const f of stateTraces?.activation || []) add(`${f}:1`);
    if (def.event === 'subscription_started' || def.event === 'payment_failed') {
      for (const f of webhooks) {
        add(`${f}:1`);
        if (def.event === 'payment_failed' && /fail/i.test(rd(f) || '')) confidence = 'medium';
        else if (def.event === 'subscription_started') confidence = 'medium';
      }
    }
    if (def.event === 'first_api_call') for (const f of modeCode) if (API_AUTH_FILE.test(f) && API_AUTH_NAME.test(f.split('/').pop())) { add(`${f}:1`); confidence = 'medium'; }
    if (def.event === 'deep_link_opened') for (const f of modeCode) if (LINKING.test(rd(f) || '')) { add(`${f}:1`); confidence = 'medium'; }
    if (def.event === 'app_installed') for (const f of modeCode) if (ATTRIBUTION.test(rd(f) || '')) { add(`${f}:1`); confidence = 'medium'; }
    if (def.event === 'first_transaction') for (const f of webhooks) { add(`${f}:1`); confidence = 'medium'; }
    const syn = SYNONYMS[def.event];
    const existing = existingNames.filter((n) => { const k = key(n); return syn.some((s) => (s instanceof RegExp ? s.test(k) : s === k)); });
    let applies = true; let why = 'huni olayı';
    if (def.revenue && !hasRevenue) { applies = false; why = 'ödeme sağlayıcısı ve plan tablosu yok: uygulanmaz'; }
    if (def.event === 'invite_sent' && !cands.length) { applies = false; why = 'davet rotası/servisi yok: uygulanmaz'; }
    if (!cands.length && applies) why = 'aday yer bulunamadı; ajan koddan belirler';
    const item = { event: def.event, funnel: def.funnel, cell: `${def.funnel} × ${def.layer}`, applies, exists: existing.length > 0, existing, candidates: cands, confidence: cands.length ? confidence : 'low', why };
    if (def.mode) item.mode = def.mode;
    return item;
  });

  // Yer değiştirme: tür olayı genel olayın yerine geçer
  const byName = (n) => plan.find((e) => e.event === n);
  const replace = (n, why) => { const e = byName(n); if (e) { e.applies = false; e.why = why; } };
  if (modeSet.has('api')) replace('first_value_reached', 'api türü: first_api_call');
  if (modeSet.has('marketplace')) {
    replace('first_value_reached', 'marketplace türü: first_listing_created');
    if (!(planTables || []).length) replace('subscription_started', 'marketplace türü: first_transaction');
  }
  // Kayıtsız vitrin (hizmet, sales-led, yerel): public kayıt yoksa dönüşüm, talep ve doğrudan temastır.
  const su = byName('signed_up');
  if (su && !su.candidates.length && !su.exists) {
    const CONTACT = /wa\.me\/|api\.whatsapp\.com|href=["'{`]*tel:|mailto:/i;
    const FORM = /<form\b|useForm\(|onSubmit|\$request->validate|Form::/i;
    const contactFiles = marketingFiles.filter((f) => CONTACT.test(rd(f) || '')).map((f) => `${f}:1`).slice(0, 3);
    const formRoutes = routes.filter((r) => /post|handler|any/i.test(r.method || '') && /(contact|iletisim|demo|quote|teklif|lead|talep|randevu|appointment|inquiry|basvuru)/i.test(r.path)).map((r) => r.file).slice(0, 3);
    const formFiles = marketingFiles.filter((f) => FORM.test(rd(f) || '')).map((f) => `${f}:1`);
    const leadCands = [...new Set([...formRoutes, ...formFiles])].slice(0, 3);
    if (contactFiles.length || leadCands.length) {
      su.applies = false; su.why = 'public kayıt yok: dönüşüm lead_submitted / contact_clicked';
      const fv = byName('first_value_reached'); if (fv && !fv.candidates.length) { fv.applies = false; fv.why = 'public kayıt yok: ilk değer ziyaretçinin ilk temasıdır (lead_submitted)'; }
      const mk = (event, funnel, layer, cands) => ({ event, funnel, cell: `${funnel} × ${layer}`, applies: true, exists: false, existing: [], candidates: cands, confidence: cands.length ? 'medium' : 'low', why: cands.length ? 'kayıtsız vitrin dönüşümü' : 'aday yer bulunamadı; ajan koddan belirler' });
      plan.push(mk('lead_submitted', 'activation', 'storefront', leadCands));
      if (contactFiles.length) plan.push(mk('contact_clicked', 'acquisition', 'storefront', contactFiles));
      for (const [ev, re] of [['lead_submitted', /lead|inquiry|contactsubmit|formsubmit|demorequest|quoterequest|talep|basvuru|generatelead/], ['contact_clicked', /whatsapp|callclick|phoneclick|contactclick|clicktocall/]]) {
        const e = byName(ev); if (!e) continue;
        e.existing = existingNames.filter((n) => re.test(key(n))); e.exists = e.existing.length > 0;
      }
    }
  }
  // Sıkı kırpma: en fazla 8 uygulanabilir olay; exists: true ve korunanlar düşmez
  if (modeSet.size) {
    let n = plan.filter((e) => e.applies).length;
    for (const name of TRIM_ORDER) {
      if (n <= MAX_EVENTS) break;
      const e = byName(name);
      if (e && e.applies && !e.exists) { e.applies = false; e.why = 'en fazla 8 olay: öncelik'; n--; }
    }
  }

  const pixels = [];
  for (const f of codeFiles.filter((x) => marketingFiles.includes(x) || LAYOUT.test(x) || /views\/layouts|app\.blade\.php$|index\.html$/.test(x))) {
    const t = rd(f) || '';
    for (const [vendor, re] of PIXELS) if (re.test(t) && !pixels.some((p) => p.vendor === vendor && p.file === f)) pixels.push({ vendor, file: f });
  }
  const consent_components = files.filter((f) => CONSENT_FILE.test(f.split('/').pop()) && isCode(f));
  for (const p of new Set(pixels.map((x) => x.file))) if (CONSENT_TOOL.test(rd(p) || '') && !consent_components.includes(p)) consent_components.push(p);
  return { events: plan, consent: { pixels, consent_components, risk: pixels.length > 0 && consent_components.length === 0 } };
}
