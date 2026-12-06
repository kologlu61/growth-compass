// Stack DNA + eksik büyüme altyapısı → araç önerisi. Öneridir; kurulum yapılmaz.
// Affiliate/ortaklık bağlantısı YOK (tarafsızlık ilkesi). Her öneri neden önerildiğini (sinyal) taşır.

const DETECT = {
  analytics: /posthog|mixpanel|plausible\.io|data-domain=|umami\.(is|js)|data-website-id|gtag\(|googletagmanager|react-ga|@vercel\/analytics|amplitude|@segment\/|analytics\.js|matomo|usefathom/i,
  live_chat: /crisp|intercom|chatwoot|tawk|zendesk|freshchat|livechat|hubspot.*chat|tidio|olark/i,
  error_tracking: /sentry|bugsnag|rollbar|honeybadger|flare|highlight\.run/i,
  email: /resend|postmark|sendgrid|mailgun|ses|nodemailer|symfony\/mailer|mailjet|brevo/i,
  sitemap: /sitemap/i,
  feature_flags: /posthog|launchdarkly|unleash|growthbook|flagsmith|laravel\/pennant|statsig/i,
  status_page: /status|uptime/i,
};

const TOOLS = {
  analytics: {
    why: 'Kodda ürün içi dönüşüm olayı yok; huninin hangi halkasında kayıp olduğu ölçülemiyor (Pusula ölçüm katmanı ⚪/🔴).',
    js: ['PostHog (olay + funnel + feature flag, self-host seçeneği)', 'Plausible / Umami (çerezsiz sayfa analitiği)'],
    php: ['PostHog PHP SDK + JS snippet', 'Plausible / Umami'],
    python: ['PostHog Python SDK', 'Plausible / Umami'],
    any: ['PostHog', 'Plausible', 'Umami'],
  },
  live_chat: {
    why: 'Vitrinde/panelde canlı iletişim kanalı bulunamadı. Sales-led, ajans ya da yüksek biletli modelde karar vericinin muhatap bulması önemlidir — yanıtlayacak ekip yoksa ekleme.',
    any: ['Crisp', 'Chatwoot (açık kaynak, self-host)', 'Tawk.to'],
  },
  error_tracking: { why: 'Hata izleme bulunamadı; ilk 5 dakikadaki kırılmalar görünmez.', any: ['Sentry', 'Highlight'] },
  email: { why: 'İşlemsel e-posta sağlayıcısı bulunamadı; onboarding/aktivasyon e-postaları için gerekli.', any: ['Resend', 'Postmark', 'Amazon SES'] },
  sitemap: {
    why: 'Sitemap üretimi bulunamadı; vitrin sayfalarının indekslenmesi şansa kalır.',
    js: ['Next.js app/sitemap.ts', 'next-sitemap'], php: ['spatie/laravel-sitemap'], any: ['Çatının yerleşik sitemap desteği'],
  },
  feature_flags: { why: 'Özellik bayrağı altyapısı bulunamadı; vitrin görünürlüğünü koddaki gerçek duruma bağlamak (canlı/kapalı) zorlaşır.', js: ['PostHog flags', 'GrowthBook'], php: ['laravel/pennant'], any: ['GrowthBook', 'Unleash'] },
};

export function recommendTools({ stack, depsText, analyticsEventCount, flagCount, files, contactText = '' }) {
  const hay = depsText;
  const fileHay = files.join('\n');
  const lang = stack.languages.includes('php') ? 'php' : stack.languages.includes('python') ? 'python' : stack.languages.includes('javascript/typescript') ? 'js' : 'any';
  const present = Object.fromEntries(Object.entries(DETECT).map(([k, re]) => [k, re.test(hay) || (['sitemap', 'status_page'].includes(k) && re.test(fileHay))]));
  if (analyticsEventCount > 0) present.analytics = true;
  // Doğrudan iletişim hattı (WhatsApp, telefon) da bir canlı kanal: yerel hizmet ve satış odaklı vitrinlerde doğru kanal budur.
  if (/wa\.me\/|api\.whatsapp\.com|whatsapp:\/\/|href=["'{`]*tel:/i.test(contactText)) present.live_chat = true;
  if (flagCount >= 5) present.feature_flags = true;
  const recs = [];
  for (const need of ['analytics', 'live_chat', 'error_tracking', 'email', 'sitemap', 'feature_flags']) {
    if (present[need]) continue;
    const t = TOOLS[need];
    recs.push({ need, signal: t.why, options: t[lang] || t.any, note: 'Öneri; tarafsız liste, ortaklık bağlantısı yok. İş modeline uymuyorsa reddet (truth-overrides).' });
  }
  return { present, recommendations: recs };
}
