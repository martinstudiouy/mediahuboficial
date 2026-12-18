"use client";

import { Suspense } from "react";
import { LinkedOutput } from "@/components/output/linked-output";

/** Fuente de navegador para OBS: letras y gráficos con fondo transparente (o verde) sobre el programa. */
export default function ObsPage() {
  return (
    <Suspense>
      <LinkedOutput kind="obs" />
    </Suspense>
  );
}
