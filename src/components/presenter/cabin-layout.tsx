"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, LayoutPanelLeft } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Group, Panel, Separator, useGroupRef, usePanelRef, type GroupImperativeHandle, type Layout, type PanelImperativeHandle } from "react-resizable-panels";
import { ContextMenu } from "@/components/ui/context-menu";
import { useAuth } from "@/lib/auth/auth-provider";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Diseño de la cabina: tamaños (en %) del grupo vertical y del horizontal. */
export interface CabinLayout {
  v: Layout;
  h: Layout;
}

export const LAYOUT_PRESETS = {
  classic: { v: { top: 66, library: 34 }, h: { service: 20, slides: 52, inspector: 0, output: 28 } },
  slides: { v: { top: 80, library: 20 }, h: { service: 15, slides: 63, inspector: 0, output: 22 } },
  library: { v: { top: 50, library: 50 }, h: { service: 22, slides: 50, inspector: 0, output: 28 } },
  inspector: { v: { top: 66, library: 34 }, h: { service: 18, slides: 42, inspector: 16, output: 24 } },
} satisfies Record<string, CabinLayout>;
export type LayoutPreset = keyof typeof LAYOUT_PRESETS;

const STORAGE_KEY = "mediahub-cabin-layout";
const CLOUD_KEY = "mediahub_cabin_layout";

function valid(l: unknown): l is CabinLayout {
  const x = l as CabinLayout | null;
  const ok = (o: unknown, keys: string[]) => !!o && typeof o === "object" && keys.every((k) => typeof (o as Layout)[k] === "number");
  return !!x && ok(x.v, ["top", "library"]) && ok(x.h, ["service", "slides", "inspector", "output"]);
}

function readLocal(): CabinLayout | null {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return valid(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Guarda el diseño en este equipo al instante y en la cuenta (metadatos del
 * usuario de Supabase) con una pausa, así el operador lo encuentra en otro equipo.
 */
function useStoredLayout() {
  const { mode, status } = useAuth();
  const [initial] = useState<CabinLayout>(() => readLocal() ?? LAYOUT_PRESETS.classic);
  const [remote, setRemote] = useState<CabinLayout | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloud = mode === "cloud" && status === "signed-in";

  useEffect(() => {
    if (!cloud || readLocal()) return;
    const sb = getSupabase();
    void sb?.auth.getUser().then(({ data }) => {
      const l = (data.user?.user_metadata as Record<string, unknown> | undefined)?.[CLOUD_KEY];
      if (valid(l)) setRemote(l);
    });
  }, [cloud]);

  const save = useCallback(
    (layout: CabinLayout) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
      if (!cloud) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        void getSupabase()?.auth.updateUser({ data: { [CLOUD_KEY]: layout } });
      }, 1500);
    },
    [cloud],
  );
  return { initial, remote, save };
}

function Handle({
  dir,
  target,
  side,
  label,
  collapsed,
}: {
  dir: "row" | "col";
  target: RefObject<PanelImperativeHandle | null>;
  /** De qué lado del divisor está el panel que se pliega. */
  side: "before" | "after";
  label: string;
  collapsed: boolean;
}) {
  const toggle = () => {
    const p = target.current;
    if (!p) return;
    if (p.isCollapsed()) p.expand();
    else p.collapse();
  };
  const Icon =
    dir === "row" ? ((side === "before") !== collapsed ? ChevronLeft : ChevronRight) : (side === "after") !== collapsed ? ChevronDown : ChevronUp;
  return (
    <Separator
      disableDoubleClick
      onDoubleClick={toggle}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          toggle();
        }
      }}
      aria-label={label}
      title={label}
      className={cn(
        "group relative z-10 flex shrink-0 items-center justify-center bg-bg outline-none transition-colors data-[separator=hover]:bg-accent/30 data-[separator=active]:bg-accent/60 focus-visible:bg-accent/50",
        dir === "row" ? "w-1.5" : "h-1.5",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onPointerDown={(e) => e.stopPropagation()}
        onClick={toggle}
        className={cn(
          "absolute flex items-center justify-center rounded-full border border-border bg-surface-2 text-muted opacity-0 shadow transition-opacity hover:text-fg group-hover:opacity-100 group-focus-visible:opacity-100",
          collapsed && "opacity-100",
          dir === "row" ? "h-8 w-4" : "h-4 w-8",
        )}
      >
        <Icon className="size-3" />
      </button>
    </Separator>
  );
}

/**
 * Cabina con paneles acoplables: servicio, diapositivas, inspector y salida
 * arriba; biblioteca a todo el ancho abajo. Todos se redimensionan arrastrando
 * los divisores (mouse, dedo o flechas del teclado) y se pliegan con un clic en
 * la flecha, doble clic o Enter sobre el divisor.
 */
export function DockedCabin({ service, slides, inspector, output, library }: Record<"service" | "slides" | "inspector" | "output" | "library", ReactNode>) {
  const { t } = useI18n();
  const { initial, remote, save } = useStoredLayout();
  const vRef = useGroupRef();
  const hRef = useGroupRef();
  const refs = { service: usePanelRef(), inspector: usePanelRef(), output: usePanelRef(), library: usePanelRef() };
  const current = useRef<CabinLayout>(initial);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const track = (layout: Layout) =>
    setCollapsed((c) => {
      const next = { ...c };
      for (const k of ["service", "inspector", "output", "library"]) if (k in layout) next[k] = layout[k] < 0.5;
      return next;
    });

  const apply = useCallback((l: CabinLayout) => {
    (vRef.current as GroupImperativeHandle | null)?.setLayout(l.v);
    (hRef.current as GroupImperativeHandle | null)?.setLayout(l.h);
  }, [vRef, hRef]);

  useEffect(() => {
    if (remote) apply(remote);
  }, [remote, apply]);

  // El menú "Diseño" vive en la barra de diapositivas: se comunica por un evento.
  useEffect(() => {
    const onPreset = (e: Event) => {
      const id = (e as CustomEvent<LayoutPreset>).detail;
      const l = LAYOUT_PRESETS[id];
      apply(l);
      current.current = l;
      save(l);
    };
    window.addEventListener("mediahub-layout", onPreset);
    return () => window.removeEventListener("mediahub-layout", onPreset);
  }, [apply, save]);

  return (
    <Group id="cab-v" orientation="vertical" groupRef={vRef} defaultLayout={initial.v} className="h-full min-h-0" onLayoutChanged={(l) => {
      current.current = { ...current.current, v: l };
      track(l);
      save(current.current);
    }}>
      <Panel id="top" minSize="30%">
        <Group id="cab-h" orientation="horizontal" groupRef={hRef} defaultLayout={initial.h} className="h-full" onLayoutChanged={(l) => {
          current.current = { ...current.current, h: l };
          track(l);
          save(current.current);
        }}>
          <Panel id="service" panelRef={refs.service} collapsible minSize={200} maxSize="45%" className="flex min-h-0 flex-col bg-surface">
            {service}
          </Panel>
          <Handle dir="row" target={refs.service} side="before" label={t("layout.service")} collapsed={!!collapsed.service} />
          <Panel id="slides" minSize="25%" className="flex min-h-0 min-w-0 flex-col">
            {slides}
          </Panel>
          <Handle dir="row" target={refs.inspector} side="after" label={t("layout.inspectorHandle")} collapsed={!!collapsed.inspector} />
          <Panel id="inspector" panelRef={refs.inspector} collapsible minSize={220} maxSize="35%" className="flex min-h-0 flex-col bg-surface">
            {inspector}
          </Panel>
          <Handle dir="row" target={refs.output} side="after" label={t("layout.output")} collapsed={!!collapsed.output} />
          <Panel id="output" panelRef={refs.output} collapsible minSize={260} maxSize="45%" className="flex min-h-0 flex-col overflow-y-auto bg-surface" data-tour="output">
            {output}
          </Panel>
        </Group>
      </Panel>
      <Handle dir="col" target={refs.library} side="after" label={t("layout.library")} collapsed={!!collapsed.library} />
      <Panel id="library" panelRef={refs.library} collapsible minSize={150} maxSize="70%" className="flex min-h-0 flex-col bg-surface">
        {library}
      </Panel>
    </Group>
  );
}

/** Botón "Diseño": presets y restablecer. */
export function LayoutMenu() {
  const { t } = useI18n();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const pick = (id: LayoutPreset) => window.dispatchEvent(new CustomEvent("mediahub-layout", { detail: id }));
  const close = useCallback(() => setMenu(null), []);
  return (
    <>
      <button
        type="button"
        className="press flex h-7 items-center gap-1.5 rounded-full px-2 text-[11px] text-muted hover:bg-surface-2 hover:text-fg"
        aria-haspopup="menu"
        aria-label={t("layout.menu")}
        title={t("layout.menu")}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setMenu({ x: r.right - 220, y: r.bottom + 6 });
        }}
      >
        <LayoutPanelLeft className="size-3.5" />
        <span className="hidden 2xl:inline">{t("layout.menu")}</span>
      </button>
      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={close}
          entries={[
            ...(Object.keys(LAYOUT_PRESETS) as LayoutPreset[]).map((id) => ({ label: t(`layout.preset.${id}` as MessageKey), onSelect: () => pick(id) })),
            "separator",
            { label: t("layout.reset"), onSelect: () => pick("classic") },
          ]}
        />
      ) : null}
    </>
  );
}
