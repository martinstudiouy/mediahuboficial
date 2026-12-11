import { type NextRequest, NextResponse } from "next/server";
import { mp, mpConfigured, mpCurrency, type Preapproval, requireWorkspaceAdmin } from "@/lib/billing/mercadopago";
import { isInterval, isPaidPlan, priceFor } from "@/lib/billing/prices";

/** Crea la suscripción en Mercado Pago y devuelve el link de pago (init_point). */
export async function POST(request: NextRequest) {
  if (!mpConfigured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { workspaceId?: string; plan?: string; interval?: string };
  const { workspaceId, plan, interval } = body;
  if (!workspaceId || !isPaidPlan(plan) || !isInterval(interval)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const user = await requireWorkspaceAdmin(request.headers.get("authorization"), workspaceId);
  if (!user) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!user.email) return NextResponse.json({ error: "no_email" }, { status: 400 });

  const currency = mpCurrency();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
  try {
    const pre = await mp<Preapproval>("/preapproval", {
      method: "POST",
      body: JSON.stringify({
        reason: `Mediahub ${plan === "pro" ? "Pro" : "Premium"} (${interval === "year" ? "anual" : "mensual"})`,
        external_reference: `${workspaceId}|${plan}|${interval}`,
        payer_email: user.email,
        auto_recurring: { frequency: interval === "year" ? 12 : 1, frequency_type: "months", transaction_amount: priceFor(currency, plan, interval), currency_id: currency },
        back_url: `${origin}/app/ajustes?pago=mercadopago`,
        status: "pending",
      }),
    });
    return NextResponse.json({ url: pre.init_point });
  } catch (e) {
    console.error("[mercadopago checkout]", e);
    return NextResponse.json({ error: "provider" }, { status: 502 });
  }
}
