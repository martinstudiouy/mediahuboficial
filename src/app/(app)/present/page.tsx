"use client";

import { useEffect, useState } from "react";
import { NORMAL_OVERLAY, OutputScreen, readOverlay, saveOverlay } from "@/components/output/output-screen";
import { useI18n } from "@/lib/i18n";
import type { OutputOverlay } from "@/lib/live/types";
import { useLiveReceiver } from "@/lib/live/use-live-receiver";

const OVERLAY_KEY = "mediahub-present-overlay";

/**
 * Ventana de salida para el proyector. No tiene lógica: dibuja el estado en vivo que
 * publica el operador por BroadcastChannel (y lo recupera de localStorage al recargar).
 * Con `?ws=<espacio>` también escucha la cabina desde otro equipo con la misma cuenta.
 * El engranaje permite proyectar las letras sobre la cámara del equipo, en verde o transparente.
 */
export default function PresentPage() {
  const { t } = useI18n();
  const ws = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("ws") : null;
  const { state } = useLiveReceiver(ws);
  const [overlay, setOverlay] = useState<OutputOverlay>(NORMAL_OVERLAY);

  useEffect(() => {
    document.title = "Mediahub · Salida";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferencia guardada en este equipo
    setOverlay(readOverlay(OVERLAY_KEY, NORMAL_OVERLAY));
  }, []);

  return (
    <OutputScreen
      state={state}
      overlay={overlay}
      onOverlayChange={(o) => {
        setOverlay(o);
        saveOverlay(OVERLAY_KEY, o);
      }}
      notice={state.updatedAt === 0 ? t("present.waiting") : null}
    />
  );
}
