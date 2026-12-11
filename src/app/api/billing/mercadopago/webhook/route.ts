import { type NextRequest, NextResponse } from "next/server";
import { mp, mpConfigured, type Preapproval, syncPreapproval, validSignature } from "@/lib/billing/mercadopago";

/**
 * Notificaciones de Mercado Pago. Se valida la firma y después se vuelve a
 * pedir el estado a la API (nunca se confía en el cuerpo del aviso).
 */
export async function POST(request: NextRequest) {
  if (!mpConfigured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { type?: string; action?: string; data?: { id?: string } };
  const dataId = request.nextUrl.searchParams.get("data.id") ?? body.data?.id ?? null;
  const type = request.nextUrl.searchParams.get("type") ?? body.type ?? "";
  if (!validSignature(request.headers.get("x-signature"), request.headers.get("x-request-id"), dataId)) {
    return NextResponse.json({ error: "bad_signature" }, { status: 401 });
  }
  if (!dataId) return NextResponse.json({ ok: true });
  try {
    if (type === "subscription_preapproval") {
      await syncPreapproval(await mp<Preapproval>(`/preapproval/${dataId}`));
    } else if (type === "subscription_authorized_payment") {
      const pay = await mp<{ preapproval_id?: string }>(`/authorized_payments/${dataId}`);
      if (pay.preapproval_id) await syncPreapproval(await mp<Preapproval>(`/preapproval/${pay.preapproval_id}`));
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[mercadopago webhook]", type, dataId, e);
    // 500 para que Mercado Pago reintente.
    return NextResponse.json({ error: "sync" }, { status: 500 });
  }
}
