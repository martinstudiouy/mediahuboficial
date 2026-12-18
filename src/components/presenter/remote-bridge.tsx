"use client";

import { useEffect, useMemo, useRef } from "react";
import { itemLabel } from "@/components/services/playlist";
import { useImportedVersions } from "@/lib/bible/imported";
import { BIBLE_VERSIONS } from "@/lib/bible/versions";
import { useBrandKit } from "@/lib/brand/store";
import { usePrefs, useServices, useSongs } from "@/lib/db/hooks";
import type { ServiceItem } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import { bibleShape, targetSlides } from "@/lib/live/remote-host";
import type { RemoteCatalog, RemoteCommand, RemoteRequest, RemoteSlides } from "@/lib/live/types";
import { useLoops, useMediaList } from "@/lib/media/store";
import { useCurrentService } from "@/lib/services/current";

/**
 * Atiende al control remoto desde cualquier pantalla de la cabina (Presentar, Letras, Medios…):
 * contesta los pedidos de datos y, si la página Presentar no está abierta, también proyecta
 * y recorre siguiente/anterior.
 */
export function RemoteBridge({ workspaceId }: { workspaceId: string }) {
  const { t, locale } = useI18n();
  const live = useLive();
  const { setRequestHandler, setFallbackCommandHandler, goLive } = live;
  const songs = useSongs(workspaceId);
  const services = useServices(workspaceId);
  const { service, setCurrent } = useCurrentService(workspaceId);
  const [prefs] = usePrefs(workspaceId);
  const brand = useBrandKit(workspaceId);
  const imported = useImportedVersions(workspaceId);
  const loops = useLoops(workspaceId);
  const mediaList = useMediaList(workspaceId);
  const ccli = brand.church.showLicense ? brand.church.ccliLicense : "";
  const songMap = useMemo(() => new Map((songs ?? []).map((s) => [s.id, s])), [songs]);
  // Sin servicio elegido en este equipo, el más reciente (igual que la cabina).
  const activeService = service ?? services?.[0] ?? null;

  const ctx = useMemo(
    () => ({
      service: activeService,
      songs: songMap,
      opts: { maxLines: prefs.linesPerSlide, locale, ccliLicense: ccli },
      label: (item: ServiceItem) => itemLabel(item, songMap, t("common.untitled")),
    }),
    [activeService, songMap, prefs.linesPerSlide, locale, ccli, t],
  );

  useEffect(() => {
    setRequestHandler(async (req: RemoteRequest) => {
      if (req.kind === "slides") return targetSlides(req.target, ctx);
      if (req.kind === "bible") return bibleShape(req.versionId);
      const catalog: RemoteCatalog = {
        workspaceId,
        services: (services ?? []).map((s) => ({ id: s.id, title: s.title || t("common.untitled"), startsAt: s.starts_at })),
        serviceId: activeService?.id ?? null,
        items: (activeService?.items ?? []).map((i) => ({ id: i.id, kind: i.kind, title: ctx.label(i), color: i.kind === "header" ? i.color : undefined })),
        songs: (songs ?? []).map((s) => ({ id: s.id, title: s.title, author: s.author })),
        versions: [...BIBLE_VERSIONS.filter((v) => v.bundled), ...imported].map((v) => ({ id: v.id, name: v.name })),
        bibleVersion: prefs.bibleVersion,
        loops: (loops ?? []).map((l) => ({ id: l.id, name: l.name, config: l.config })),
        media: (mediaList ?? []).map((m) => ({ id: m.id, name: m.name, type: m.type })),
      };
      return catalog;
    });
    return () => setRequestHandler(null);
  }, [setRequestHandler, ctx, workspaceId, services, activeService, songs, imported, prefs.bibleVersion, loops, mediaList, t]);

  // Fuera de Presentar: lo último que se proyectó desde el remoto se recorre con siguiente/anterior.
  const lastRef = useRef<RemoteSlides | null>(null);
  const pointerRef = useRef(live.pointer);
  useEffect(() => {
    pointerRef.current = live.pointer;
  }, [live.pointer]);

  useEffect(() => {
    const show = (data: RemoteSlides, index: number) => {
      const i = Math.max(0, Math.min(index, data.slides.length - 1));
      if (!data.slides[i]) return;
      lastRef.current = data;
      goLive(data.slides[i], { itemId: data.key, index: i }, { next: data.slides[i + 1] ?? null, nav: { title: data.title, index: i, total: data.slides.length, key: data.key } });
    };
    setFallbackCommandHandler((cmd: RemoteCommand) => {
      if (cmd.action === "fire") {
        void targetSlides(cmd.target, ctx).then((data) => data && data.slides.length > 0 && show(data, cmd.index));
      } else if (cmd.action === "next" || cmd.action === "prev") {
        const last = lastRef.current;
        const p = pointerRef.current;
        if (!last || p.itemId !== last.key) return;
        const i = p.index + (cmd.action === "next" ? 1 : -1);
        if (i >= 0 && i < last.slides.length) show(last, i);
      } else if (cmd.action === "goto") {
        if (lastRef.current) show(lastRef.current, cmd.index);
      } else if (cmd.action === "service") {
        if (services?.some((s) => s.id === cmd.serviceId)) setCurrent(cmd.serviceId);
      }
    });
    return () => setFallbackCommandHandler(null);
  }, [setFallbackCommandHandler, ctx, goLive, services, setCurrent]);

  return null;
}
