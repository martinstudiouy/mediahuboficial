import { describe, expect, it } from "vitest";
import { computeTarget, SERVICE_END } from "@/components/services/service-dnd";
import type { ServiceItem } from "@/lib/db/types";

const items: ServiceItem[] = [
  { id: "h1", kind: "header", title: "Alabanza", color: "#f00", duration_sec: 0 },
  { id: "a", kind: "scripture", reference: "Juan 3:16", version_id: "rv1909", duration_sec: 10 },
  { id: "h2", kind: "header", title: "Palabra", color: "#00f", duration_sec: 0 },
  { id: "b", kind: "scripture", reference: "Juan 3:17", version_id: "rv1909", duration_sec: 10 },
];
const rect = { top: 100, height: 32 };

describe("lugar de inserción al arrastrar", () => {
  it("mitad de arriba de un ítem: antes; de abajo: después", () => {
    expect(computeTarget(items, "b", 105, rect)).toEqual({ index: 3, sectionId: "h2" });
    expect(computeTarget(items, "b", 125, rect)).toEqual({ index: 4, sectionId: "h2" });
  });
  it("encabezado: arriba queda al final de la sección anterior; abajo, primero de la suya", () => {
    expect(computeTarget(items, "h2", 105, rect)).toEqual({ index: 2, sectionId: "h1" });
    expect(computeTarget(items, "h2", 125, rect)).toEqual({ index: 3, sectionId: "h2" });
  });
  it("área vacía del servicio: al final", () => {
    expect(computeTarget(items, SERVICE_END, null, null)).toEqual({ index: 4, sectionId: "h2" });
    expect(computeTarget([], SERVICE_END, null, null)).toEqual({ index: 0, sectionId: null });
  });
});
