"use client";

import { Cast, Copy, ExternalLink, Loader2, MonitorSmartphone, QrCode, Trash2, Video } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { FeatureCrown, UpsellDialog } from "@/components/app-shell/plan-crown";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth/auth-provider";
import { useI18n } from "@/lib/i18n";
import {
  createOutputLink,
  defaultOverlay,
  loadOutputLinks,
  outputLinkUrl,
  revokeOutputLink,
  useOutputLinks,
  type OutputLink,
  type OutputLinkKind,
} from "@/lib/live/output-links";
import type { OutputOverlay } from "@/lib/live/types";
import { hasFeature } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

/**
 * "Pantallas y OBS": enlaces secretos para proyectar en una TV, otra PC o un celular
 * (Premium) y para sumar letras y gráficos a la transmisión en OBS (Pro).
 */
export function ScreensDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const { mode } = useAuth();
  const { current, plan, canOperate } = useWorkspace();
  const { links, viewers, loaded } = useOutputLinks(open ? current?.id : null);
  const [kind, setKind] = useState<OutputLinkKind>("screen");
  const [name, setName] = useState("");
  const [obsBg, setObsBg] = useState<OutputOverlay["bg"]>("transparent");
  const [obsLyrics, setObsLyrics] = useState<OutputOverlay["lyrics"]>("lower");
  const [busy, setBusy] = useState(false);
  const [upsell, setUpsell] = useState<"premium" | "pro" | null>(null);
  const feature = kind === "obs" ? "streaming" : "remote";
  const cloud = mode === "cloud";
  const wsId = current?.id;
  useEffect(() => {
    if (open && wsId) void loadOutputLinks(wsId);
  }, [open, wsId]);

  const create = async () => {
    if (!current) return;
    if (!hasFeature(plan, feature)) return setUpsell(kind === "obs" ? "pro" : "premium");
    if (!cloud) return toast(t("screens.localOnly"), "error");
    setBusy(true);
    const options: Partial<OutputOverlay> = kind === "obs" ? { ...defaultOverlay("obs"), bg: obsBg, lyrics: obsLyrics } : {};
    const fallback = kind === "obs" ? t("screens.defaultObs") : t("screens.defaultScreen", { n: links.filter((l) => l.kind === "screen").length + 1 });
    const res = await createOutputLink(current.id, name || fallback, kind, options);
    setBusy(false);
    if (!res.ok) {
      if (res.reason === "plan") setUpsell(kind === "obs" ? "pro" : "premium");
      else toast(t("screens.createError"), "error");
      return;
    }
    setName("");
    toast(t("screens.created"));
  };

  const seg = (active: boolean) =>
    cn(
      "relative flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[13px] transition",
      active ? "border-accent bg-accent/15 font-semibold text-fg" : "border-border bg-surface-2 text-muted hover:text-fg",
    );
  const chip = (active: boolean) =>
    cn("rounded-full px-3 py-1 text-[12px] transition", active ? "bg-accent font-semibold text-white" : "bg-surface-2 text-muted hover:text-fg");

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title={t("screens.title")} description={t("screens.description")} className="max-w-[640px]">
          <div className="flex flex-col gap-4" data-testid="screens-dialog">
            {!cloud ? <p className="rounded-xl border border-border bg-surface-2 p-3 text-[13px] text-muted">{t("screens.localOnly")}</p> : null}

            <div className="flex gap-2">
              <button className={seg(kind === "screen")} onClick={() => setKind("screen")} data-testid="screens-kind-screen">
                <MonitorSmartphone className="size-4" /> {t("screens.kindScreen")}
                <FeatureCrown feature="remote" size="xs" className="absolute -right-1 -top-1" />
              </button>
              <button className={seg(kind === "obs")} onClick={() => setKind("obs")} data-testid="screens-kind-obs">
                <Video className="size-4" /> {t("screens.kindObs")}
                <FeatureCrown feature="streaming" size="xs" className="absolute -right-1 -top-1" />
              </button>
            </div>
            <p className="-mt-2 text-[12.5px] text-muted">{t(kind === "obs" ? "screens.kindObsHint" : "screens.kindScreenHint")}</p>

            {kind === "obs" ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]">
                <span className="text-muted">{t("output.bg")}</span>
                <div className="flex gap-1">
                  {(["transparent", "green"] as const).map((b) => (
                    <button key={b} className={chip(obsBg === b)} onClick={() => setObsBg(b)}>
                      {t(`output.bg.${b}`)}
                    </button>
                  ))}
                </div>
                <span className="text-muted">{t("output.lyrics")}</span>
                <div className="flex gap-1">
                  {(["lower", "normal"] as const).map((l) => (
                    <button key={l} className={chip(obsLyrics === l)} onClick={() => setObsLyrics(l)}>
                      {t(`output.lyrics.${l}`)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void create();
              }}
            >
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t(kind === "obs" ? "screens.namePlaceholderObs" : "screens.namePlaceholder")}
                maxLength={80}
                className="flex-1"
                data-testid="screens-name"
              />
              <Button type="submit" variant="brand" disabled={busy || !canOperate || !current} data-testid="screens-create">
                {busy ? <Loader2 className="animate-spin" /> : <Cast />} {t("screens.create")}
              </Button>
            </form>

            <div className="flex max-h-[46vh] flex-col gap-2 overflow-y-auto">
              {cloud && !loaded ? <p className="text-[13px] text-muted">{t("common.loading")}</p> : null}
              {loaded && links.length === 0 ? <p className="text-[13px] text-muted">{t("screens.empty")}</p> : null}
              {links.map((link) => (
                <LinkRow key={link.id} link={link} viewers={viewers[link.token] ?? 0} canRevoke={canOperate} />
              ))}
            </div>
            <p className="text-[12px] leading-snug text-muted">{t("screens.securityHint")}</p>
          </div>
        </DialogContent>
      </Dialog>
      <UpsellDialog tier={upsell} open={upsell !== null} onOpenChange={(o) => !o && setUpsell(null)} />
    </>
  );
}

function LinkRow({ link, viewers, canRevoke }: { link: OutputLink; viewers: number; canRevoke: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [qr, setQr] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const url = typeof window !== "undefined" ? outputLinkUrl(link, window.location.origin) : "";

  useEffect(() => {
    if (!showQr || qr) return;
    void QRCode.toDataURL(url, { margin: 1, width: 240, color: { dark: "#0B0A10", light: "#FFFFFF" } }).then(setQr);
  }, [showQr, qr, url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(t("screens.copied"));
    } catch {
      toast(url);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-3" data-testid="screens-link">
      <div className="flex items-center gap-2">
        {link.kind === "obs" ? <Video className="size-4 text-[#FF7A59]" /> : <MonitorSmartphone className="size-4 text-accent" />}
        <p className="min-w-0 flex-1 truncate font-medium">{link.name}</p>
        <span
          className={cn("flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px]", viewers > 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-surface text-muted")}
          data-testid="screens-viewers"
        >
          <span className={cn("size-1.5 rounded-full", viewers > 0 ? "animate-pulse bg-emerald-400" : "bg-muted")} />
          {viewers > 0 ? t("screens.connected", { n: viewers }) : t("screens.noneConnected")}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        <input readOnly value={url} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface px-2 font-mono text-[11.5px] text-muted" onFocus={(e) => e.target.select()} data-testid="screens-url" />
        <Button size="icon-sm" variant="ghost" onClick={() => void copy()} title={t("screens.copy")} aria-label={t("screens.copy")}>
          <Copy />
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={() => setShowQr((s) => !s)} title={t("screens.qr")} aria-label={t("screens.qr")} data-testid="screens-qr">
          <QrCode />
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={() => window.open(url, "_blank", "noopener")} title={t("screens.open")} aria-label={t("screens.open")}>
          <ExternalLink />
        </Button>
        {canRevoke ? (
          confirm ? (
            <Button
              size="sm"
              variant="danger"
              onClick={() => void revokeOutputLink(link).then((ok) => toast(ok ? t("screens.revoked") : t("screens.createError"), ok ? "default" : "error"))}
              onBlur={() => setConfirm(false)}
              data-testid="screens-revoke-confirm"
            >
              {t("screens.revokeConfirm")}
            </Button>
          ) : (
            <Button size="icon-sm" variant="ghost" onClick={() => setConfirm(true)} title={t("screens.revoke")} aria-label={t("screens.revoke")}>
              <Trash2 />
            </Button>
          )
        ) : null}
      </div>
      {showQr ? (
        <div className="mt-3 flex items-center gap-3">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={t("screens.qr")} className="size-[132px] rounded-lg bg-white p-1" data-testid="screens-qr-img" />
          ) : (
            <Loader2 className="size-5 animate-spin text-muted" />
          )}
          <p className="text-[12.5px] text-muted">{t(link.kind === "obs" ? "screens.obsSteps" : "screens.qrHint")}</p>
        </div>
      ) : link.kind === "obs" ? (
        <p className="mt-2 text-[12px] text-muted">{t("screens.obsSteps")}</p>
      ) : null}
    </div>
  );
}
