"use client";

import { Suspense } from "react";
import { LinkedOutput } from "@/components/output/linked-output";

/** Pantalla con enlace: una TV, otra PC o un celular muestran la salida en vivo sin iniciar sesión. */
export default function OutPage() {
  return (
    <Suspense>
      <LinkedOutput kind="screen" />
    </Suspense>
  );
}
