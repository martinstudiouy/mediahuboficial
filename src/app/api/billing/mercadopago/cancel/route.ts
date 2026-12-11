import { type NextRequest, NextResponse } from "next/server";
import { admin, mp, mpConfigured, type Preapproval, requireWorkspaceAdmin, syncPreapproval } from "@/lib/billing/mercadopago";

/** Cancela la suscripción de Mercado Pago del espacio (deja de cobrar y vuelve a Free). */
export async function POST(request: NextRequest) {
  if (!mpConfigured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { workspaceId } = (await request.json().catch(() => ({}))) as { workspaceId?: string };
  if (!workspaceId) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (!(await requireWorkspaceAdmin(request.headers.get("authorization"), workspaceId))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { data: sub } = await admin().from("subscriptions").select("provider,provider_subscription_id").eq("workspace_id", workspaceId).maybeSingle();
  if (sub?.provider !== "mercadopago" || !sub.provider_subscription_id) return NextResponse.json({ error: "no_subscription" }, { status: 404 });
  try {
    const pre = await mp<Preapproval>(`/preapproval/${sub.provider_subscription_id}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
    await syncPreapproval(pre);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[mercadopago cancel]", e);
    return NextResponse.json({ error: "provider" }, { status: 502 });
  }
}
