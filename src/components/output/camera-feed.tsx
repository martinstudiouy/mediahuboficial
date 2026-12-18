"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

/** Cámara del equipo como fondo de la salida (letras sobre la cámara). */
export function CameraFeed({ deviceId, className }: { deviceId?: string; className?: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    const constraints: MediaStreamConstraints = {
      audio: false,
      video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1920 }, height: { ideal: 1080 } },
    };
    navigator.mediaDevices
      ?.getUserMedia(constraints)
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        setError(false);
        if (ref.current) {
          ref.current.srcObject = s;
          void ref.current.play().catch(() => undefined);
        }
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [deviceId]);

  return (
    <div className={className} data-camera={error ? "error" : "on"}>
      <video ref={ref} muted playsInline autoPlay className="h-full w-full object-cover" />
      {error ? (
        <p className="absolute inset-x-0 top-[45%] text-center text-white/50" style={{ fontSize: "2.4cqh" }}>
          {t("output.cameraError")}
        </p>
      ) : null}
    </div>
  );
}

/** Cámaras disponibles (los nombres aparecen una vez que se dio permiso). */
export async function listCameras(): Promise<{ id: string; label: string }[]> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === "videoinput").map((d, i) => ({ id: d.deviceId, label: d.label || `Cámara ${i + 1}` }));
  } catch {
    return [];
  }
}
