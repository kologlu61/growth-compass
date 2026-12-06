// Oturumsuz API rotası adayı: rota dosyasında oturum/anahtar kontrolü görülmüyor ama kullanıcı kimliği
// istek gövdesinden/sorgudan alınıyor. Aday; middleware ya da çatı düzeyinde koruma varsa yanlış pozitif olabilir.
const AUTH_HINT = /getServerSession|auth\(\)|currentUser|getUser\(|getSession\(|supabase\.auth|createRouteHandlerClient|createServerClient|clerk|verifyToken|jwt\.verify|jwtVerify|requireAuth|withAuth|authenticate|authorization|x-api-key|api[_-]?key|bearer|lucia|iron-session|cookies\(\)|stripe\.webhooks\.constructEvent|constructEvent|verifySignature|signature/i;
const USER_FROM_INPUT = /(?:\{[^}]*\b(?:userId|user_id|accountId|account_id|ownerId|owner_id)\b[^}]*\}\s*=\s*await\s+\w+\.json\(\))|(?:(?:body|req\.body|searchParams|query|params)\s*(?:\.|\?\.|\.get\(\s*['"])\s*(?:userId|user_id|accountId|account_id|ownerId|owner_id))/;

export function unauthApiRoutes({ routes = [], rd = () => null, files = [] }) {
  const items = []; const skipped = [];
  const mw = files.find((f) => /(^|\/)(src\/)?middleware\.(ts|js)$/.test(f));
  const mwText = mw ? rd(mw) || '' : '';
  const mwCoversApi = mw && (!/matcher/.test(mwText) || /['"`]\/api/.test(mwText) || /\(\?!/.test(mwText));
  for (const r of routes.filter((x) => x.kind === 'api' && x.auth !== true)) {
    if (/webhook|cron|health|status|og\b/i.test(r.path)) continue;
    const file = String(r.file).replace(/:\d+$/, '');
    const t = rd(file); if (!t) continue;
    if (AUTH_HINT.test(t)) continue;
    if (!USER_FROM_INPUT.test(t)) continue;
    items.push({ path: r.path, file });
  }
  if (items.length && mwCoversApi) skipped.push({ part: 'api:auth', reason: `${mw} API rotalarını kapsıyor olabilir; rota içi oturum kontrolü yok sayılmadı, middleware elle doğrulanmalı` });
  return { items: mwCoversApi ? [] : items, candidates_behind_middleware: mwCoversApi ? items : [], coverage: { skipped } };
}
