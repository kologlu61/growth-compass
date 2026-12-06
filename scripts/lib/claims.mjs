// Vitrin iddia adayı desenleri: tarayıcı, canlı site okuyucu ve check --changed ortak kullanır.
export const CLAIM_PATTERNS = [
  ['number_or_percent', /(\d[\d.,]*\s?%|%\s?\d+|\b\d+[\d.,]*\s?(?:\+|k\b|bin\b|milyon\b))/i],
  ['money', /([₺$€£]\s?\d|\d[\d.,]*\s?(?:TL|USD|EUR|₺|\$|€)\b)/],
  // Türkçe ekleri de yakalar: "5 saniyede", "30 dakikada", "2 günlük"
  ['duration', /(?<![\p{L}\p{N}])\d+[\d.,]*\s?(?:saniye|sn|dakika|dk|saat|gün|hafta|seconds?|secs?|minutes?|mins?|hours?|days?|weeks?|ms)(?:\p{L}*)(?![\p{L}\p{N}])/iu],
  ['absolute', /(?<![\p{L}])(sınırsız|limitsiz|unlimited|garanti(?:li|lidir)?|guarantee[sd]?|kesintisiz|%\s?100|100\s?%|24\/7|7\/24|anında|instant(?:ly)?|en hızlı|fastest|en ucuz|cheapest|hiçbir zaman|asla|hata yapmaz|hatasız|her zaman doğru|never stored|always accurate|error-free|never fails?|sıfır kesinti|zero downtime)(?![\p{L}])/iu],
  // Güven/uyum sözcükleri ayrı etiket: tek başına aşırı vaat değildir, kanıt/hukuk teyidi ister
  ['trust_compliance', /(?<![\p{L}])(güvenli|secure|kvkk|gdpr|hipaa|soc ?2|iso ?27001|uptime|sla|şifreli|encrypted|pci)(?![\p{L}])/iu],
  ['social_proof', /\b(müşteri|customers?|kullanıcı|users?|ajans|agencies|şirket|companies|teams?)\b.*\b\d/i],
  ['competitor', /\b(vercel|netlify|heroku|cpanel|natro|turhost|godaddy|wix|webflow|squarespace|shopify|wordpress\.com|hostinger)\b/i],
];
