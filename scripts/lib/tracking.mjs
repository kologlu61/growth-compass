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
];
export const TEMPLATE_EVENTS = EVENTS;

// Var olan olay adları bu eş anlamlılarla eşleşir ([._:-] yok sayılır, küçük harf).
const SYNONYMS = {
  landing_viewed: ['pageview', 'pageviewed', 'landing', 'landingviewed', 'viewcontent'],
  signed_up: ['signedup', 'signup', 'register', 'registered', 'userregistered', 'usercreated', 'accountcreated', 'completeregistration'],
  first_value_reached: ['firstvaluereached', 'activated', 'activation', 'onboardingcompleted', 'aha', /^first(?!visit|open|seen|pageview)[a-z]+/],
  checkout_started: ['checkoutstarted', 'checkout', 'begincheckout', 'initiatecheckout'],
  subscription_started: ['subscriptionstarted', 'subscribed', 'subscriptioncreated', 'purchase', 'purchased'],
  payment_failed: ['paymentfailed', 'invoicepaymentfailed', 'chargefailed'],
  invite_sent: ['invitesent', 'invite', 'invited', 'invitationsent'],
  subscription_canceled: ['subscriptioncanceled', 'subscriptioncancelled', 'cancel', 'canceled', 'cancelled', 'churn', 'churned'],
};
const key = (s) => s.toLowerCase().replace(/[._:\s$-]/g, '');

// Yol parçasına bağlı; ilgisiz alanlar (bülten, cihaz, sipariş) dışarıda. Tümü yazma (POST/handler) ister.
const seg = (alt) => new RegExp(`(^|/)(${alt})(/|$)`, 'i');
const ROUTE_PATTERNS = {
  signed_up: seg('register|signup|sign-up|join'),
  checkout_started: seg('checkout|purchase|subscribe|billing/(start|new)'),
  invite_sent: seg('invite|invites|invitations?'),
  subscription_canceled: seg('cancel|unsubscribe'),
};
const ROUTE_EXCLUDE = /newsletter|devices?|orders?\/|webhooks?|teams?\/[^/]+\/join|mailing|push/i;
const ROUTE_CONTEXT = { subscription_canceled: /subscri|billing|plan|abonelik/i };
const FILE_PATTERNS = {
  signed_up: /(Register|Signup|SignUp|CreateNewUser)[A-Za-z]*\.(php|ts|tsx|js|py)$/,
  invite_sent: /Invit[A-Za-z]*\.(php|ts|tsx|js|py)$/,
  subscription_canceled: /Cancel[A-Za-z]*\.(php|ts|tsx|js|py)$/,
};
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
const isCode = (f) => /\.(php|ts|tsx|js|jsx|vue|py|blade\.php)$/.test(f) && !/(^|\/)(tests?|__tests__|fixtures?)\/|\.(test|spec)\./.test(f);

export function buildTrackingPlan({ files, routes, events, stack, planTables, stateTraces, marketingFiles, rd }) {
  const hasRevenue = (stack.payments || []).length > 0 || (planTables || []).length > 0;
  const codeFiles = files.filter(isCode);
  const webhooks = codeFiles.filter((f) => WEBHOOK.test(f) && (PAY_PROVIDER.test(f) || PAY_PROVIDER.test(rd(f) || '')));
  const existingNames = [...new Set(events.map((e) => e.event))];

  const plan = EVENTS.map((def) => {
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
    const syn = SYNONYMS[def.event];
    const existing = existingNames.filter((n) => { const k = key(n); return syn.some((s) => (s instanceof RegExp ? s.test(k) : s === k)); });
    let applies = true; let why = 'huni olayı';
    if (def.revenue && !hasRevenue) { applies = false; why = 'ödeme sağlayıcısı ve plan tablosu yok: uygulanmaz'; }
    if (def.event === 'invite_sent' && !cands.length) { applies = false; why = 'davet rotası/servisi yok: uygulanmaz'; }
    if (!cands.length && applies) why = 'aday yer bulunamadı; ajan koddan belirler';
    return { event: def.event, funnel: def.funnel, cell: `${def.funnel} × ${def.layer}`, applies, exists: existing.length > 0, existing, candidates: cands, confidence: cands.length ? confidence : 'low', why };
  });

  const pixels = [];
  for (const f of codeFiles.filter((x) => marketingFiles.includes(x) || LAYOUT.test(x) || /views\/layouts|app\.blade\.php$|index\.html$/.test(x))) {
    const t = rd(f) || '';
    for (const [vendor, re] of PIXELS) if (re.test(t) && !pixels.some((p) => p.vendor === vendor && p.file === f)) pixels.push({ vendor, file: f });
  }
  const consent_components = files.filter((f) => CONSENT_FILE.test(f.split('/').pop()) && isCode(f));
  for (const p of new Set(pixels.map((x) => x.file))) if (CONSENT_TOOL.test(rd(p) || '') && !consent_components.includes(p)) consent_components.push(p);
  return { events: plan, consent: { pixels, consent_components, risk: pixels.length > 0 && consent_components.length === 0 } };
}
