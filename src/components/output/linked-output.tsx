"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { OutputScreen, readOverlay, saveOverlay } from "@/components/output/output-screen";
import { useI18n } from "@/lib/i18n";
import { overlayFromParams, subscribeOutput, type OutputLinkKind } from "@/lib/live/output-links";
import { INITIAL_LIVE, type LiveState, type OutputOverlay } from "@/lib/live/types";
import { normalizeKit } from "@/lib/brand/kit";
import { MediaResolverProvider } from "@/lib/media/store";
import { isCloudConfigured } from "@/lib/supabase/client";
import { uid } from "@/lib/utils";

const STATE_KEY = (token: string) => `mediahub-out-state:${token.slice(0, 8)}`;
const OVERLAY_KEY = (token: string) => `mediahub-out-overlay:${token.slice(0, 8)}`;

function deviceId(): string {
  try {
    const existing = localStorage.getItem("mediahub-device");
    if (existing) return existing;
    const id = uid();
    localStorage.setItem("mediahub-device", id);
    return id;
  } catch {
    return uid();
  }
}

/** Salida de un enlace: recibe la cabina por Realtime y pide los archivos al servidor. */
export function LinkedOutput({ kind }: { kind: OutputLinkKind }) {
  const { t } = useI18n();
  const params = useSearchParams();
  const token = params.get("t") ?? "";
  const fromUrl = useMemo(() => overlayFromParams(params, kind), [params, kind]);
  const [overlay, setOverlay] = useState<OutputOverlay>(fromUrl);
  const [state, setState] = useState<LiveState>(INITIAL_LIVE);
  const [status, setStatus] = useState<"connecting" | "live" | "denied" | "local">("connecting");

  useEffect(() => {
    document.title = kind === "obs" ? "Mediahub · OBS" : "Mediahub · Pantalla";
    if (!token) return;
    try {
      const raw = localStorage.getItem(STATE_KEY(token));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LiveState>;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- último estado conocido, por si se corta la conexión
        setState({ ...INITIAL_LIVE, ...parsed, brand: normalizeKit(parsed.brand) });
      }
    } catch {
      // estado guardado ilegible: se espera a la cabina
    }
    // Las pantallas recuerdan sus opciones; OBS usa siempre las de la dirección.
    if (kind === "screen") setOverlay(readOverlay(OVERLAY_KEY(token), fromUrl));
    return subscribeOutput(
      token,
      { kind, device: deviceId() },
      (next) => {
        setState({ ...INITIAL_LIVE, ...next, brand: normalizeKit(next.brand) });
        try {
          localStorage.setItem(STATE_KEY(token), JSON.stringify(next));
        } catch {
          // sin almacenamiento
        }
      },
      setStatus,
    );
  }, [token, kind, fromUrl]);

  const resolve = useMemo(
    () =>
      isCloudConfigured && token
        ? {
            get: (id: string, which: "blob" | "thumb") => `/api/out/media?t=${encodeURIComponent(token)}&id=${encodeURIComponent(id)}${which === "thumb" ? "&thumb=1" : ""}`,
            subscribe: () => () => undefined,
          }
        : null,
    [token],
  );

  const notice = !token || status === "denied" ? t("output.invalidLink") : state.updatedAt === 0 ? t("output.waitingCabin") : null;

  return (
    <MediaResolverProvider resolve={resolve}>
      <OutputScreen
        state={state}
        overlay={overlay}
        chrome={kind === "screen"}
        transparent={kind === "obs" && overlay.bg === "transparent"}
        onOverlayChange={
          kind === "screen"
            ? (o) => {
                setOverlay(o);
                saveOverlay(OVERLAY_KEY(token), o);
              }
            : undefined
        }
        notice={notice}
      />
      <span hidden data-testid="output-status" data-status={status} />
    </MediaResolverProvider>
  );
}
