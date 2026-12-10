import { describe, expect, it } from "vitest";
import { canAdd, effectivePlan, hasFeature, parsePlanLimitError, trialDaysLeft } from "@/lib/plans";

describe("planes", () => {
  const now = new Date("2026-12-10T12:00:00Z");

  it("la prueba de 14 días da Pro y luego vuelve a Free", () => {
    const trial = { plan_id: "free" as const, status: "trialing" as const, trial_ends_at: "2026-12-20T12:00:00Z", current_period_end: null };
    expect(effectivePlan(trial, now)).toBe("pro");
    expect(trialDaysLeft(trial, now)).toBe(10);
    expect(effectivePlan(trial, new Date("2026-12-21T00:00:00Z"))).toBe("free");
  });

  it("una suscripción activa usa su plan; cancelada vuelve a Free", () => {
    expect(effectivePlan({ plan_id: "premium", status: "active", trial_ends_at: null, current_period_end: null })).toBe("premium");
    expect(effectivePlan({ plan_id: "pro", status: "canceled", trial_ends_at: null, current_period_end: null })).toBe("free");
    expect(effectivePlan(null)).toBe("free");
  });

  it("límites y funciones", () => {
    expect(canAdd("free", "songs", 49)).toBe(true);
    expect(canAdd("free", "songs", 50)).toBe(false);
    expect(canAdd("premium", "songs", 10_000)).toBe(true);
    expect(canAdd("premium", "members", 5)).toBe(false);
    expect(hasFeature("premium", "stage")).toBe(true);
    expect(hasFeature("premium", "ai_live")).toBe(false);
  });

  it("traduce errores del servidor", () => {
    expect(parsePlanLimitError('P0001: PLAN_LIMIT:songs')).toBe("songs");
    expect(parsePlanLimitError("otro error")).toBeNull();
  });
});
