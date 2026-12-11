import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseRef, validSignature } from "@/lib/billing/mercadopago";
import { priceFor } from "@/lib/billing/prices";

describe("Mercado Pago", () => {
  it("valida la firma x-signature del webhook", () => {
    process.env.MERCADOPAGO_WEBHOOK_SECRET = "secreto";
    const ts = "1704908010";
    const v1 = createHmac("sha256", "secreto").update(`id:abc123;request-id:req-1;ts:${ts};`).digest("hex");
    expect(validSignature(`ts=${ts},v1=${v1}`, "req-1", "ABC123")).toBe(true);
    expect(validSignature(`ts=${ts},v1=${v1}`, "req-2", "ABC123")).toBe(false);
    expect(validSignature(null, "req-1", "abc123")).toBe(false);
  });
  it("lee la referencia espacio|plan|frecuencia", () => {
    const ws = "0b8f2c1e-1111-4a2b-9c3d-123456789abc";
    expect(parseRef(`${ws}|pro|year`)).toEqual({ workspaceId: ws, plan: "pro", interval: "year" });
    expect(parseRef(`${ws}|gold|year`)).toBeNull();
    expect(parseRef("x|pro|month")).toBeNull();
  });
  it("precios en pesos uruguayos", () => {
    expect(priceFor("UYU", "premium", "month")).toBe(320);
    expect(priceFor("UYU", "pro", "year")).toBe(8000);
  });
});
