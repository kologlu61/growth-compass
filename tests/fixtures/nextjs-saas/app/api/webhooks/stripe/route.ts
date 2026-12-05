export async function POST(req: Request) {
  const event = await req.json();
  if (event.type === 'invoice.payment_failed') return Response.json({ failed: true });
  return Response.json({ ok: true });
}
