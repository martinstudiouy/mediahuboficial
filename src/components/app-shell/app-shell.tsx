"use client";

import { BookOpen, CalendarDays, Cast, ChevronDown, Film, LogOut, Plus, Megaphone, Monitor, Music, Presentation, Search, Settings, Smartphone, SquareUser, CircleHelp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/misc";
import { useAuth } from "@/lib/auth/auth-provider";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { openOutputWindow } from "@/lib/live/output-window";
import { trialDaysLeft } from "@/lib/plans";
import { useWorkspace } from "@/lib/workspace/workspace-provider";
import { cn } from "@/lib/utils";
import { LogoMark, WordmarkText } from "@/components/brand";
import { CommandPalette } from "./command-palette";
import { LanguageSwitcher } from "./language-switcher";
import { FeatureCrown, LimitCrown, UpsellDialog } from "./plan-crown";
import { useOwnerPlan } from "./new-workspace";
import { NewWorkspaceDialog } from "./new-workspace";
import { canAdd, hasFeature, requiredPlan } from "@/lib/plans";
import { Clock } from "./clock";
import { AssistantButton, AssistantPanel } from "@/components/assistant/assistant-panel";
import { ScreensDialog } from "@/components/output/screens-dialog";
import { SaveStatus } from "./save-status";

const NAV: Array<{ href: string; key: MessageKey; icon: ReactNode }> = [
  { href: "/app", key: "nav.present", icon: <Presentation /> },
  { href: "/app/letras", key: "nav.songs", icon: <Music /> },
  { href: "/app/biblia", key: "nav.bible", icon: <BookOpen /> },
  { href: "/app/medios", key: "nav.media", icon: <Film /> },
  { href: "/app/anuncios", key: "nav.announcements", icon: <Megaphone /> },
  { href: "/app/servicios", key: "nav.services", icon: <CalendarDays /> },
  { href: "/app/ajustes", key: "nav.settings", icon: <Settings /> },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const { current, workspaces, select, plan } = useWorkspace();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [newWsOpen, setNewWsOpen] = useState(false);
  const [upsell, setUpsell] = useState<"premium" | "pro" | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [screensOpen, setScreensOpen] = useState(false);
  const owner = useOwnerPlan();
  const canNewWs = canAdd(owner.plan, "workspaces", owner.owned);
  /** Abre la función o, si el plan no la incluye, explica cuál hace falta. */
  const gated = (feature: "stage" | "remote", open: () => void) => () => {
    if (hasFeature(plan, feature)) return open();
    const need = requiredPlan(feature);
    setUpsell(need === "pro" ? "pro" : "premium");
  };
  const trial = trialDaysLeft(current?.subscription ?? null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-black/30 bg-surface px-3 shadow-sm">
        <Link href="/app" className="mr-2 flex items-center gap-2" aria-label="Mediahub">
          <LogoMark />
          <WordmarkText className="hidden xl:inline" />
        </Link>

        <nav className="flex h-full items-stretch overflow-x-auto" aria-label={t("a11y.mainNav")}>
          {NAV.map((item) => {
            const active = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "btn relative my-1.5 flex min-w-[62px] flex-col items-center justify-center gap-1 rounded-md px-2.5 text-[10.5px] font-medium transition-colors [&_svg]:size-[18px]",
                  active ? "bg-surface-2 text-fg [&_svg]:text-accent" : "text-muted hover:bg-surface-2/60 hover:text-fg",
                )}
              >
                                {item.icon}
                <span>{t(item.key)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {trial !== null && trial > 0 ? (
            <span className="hidden rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent xl:inline">{t("plan.trial", { days: trial })}</span>
          ) : null}
          <Clock />
          <SaveStatus />
          <Button variant="ghost" size="sm" onClick={() => setPaletteOpen(true)} aria-label={t("palette.placeholder")} data-tour="search">
            <Search />
            <Kbd className="hidden 2xl:inline-flex">⌘K</Kbd>
          </Button>
          <div className="hidden h-10 shrink-0 items-stretch overflow-hidden rounded-md bg-surface-2 md:flex">
            <button
              onClick={gated("stage", () => void openOutputWindow("/stage"))}
              className="relative flex flex-col items-center justify-center gap-0.5 px-2.5 text-[10px] text-muted hover:bg-surface-2 hover:text-fg [&_svg]:size-4"
              title={t("nav.stage")}
              data-tour="stage"
            >
              <SquareUser />
              {t("nav.stage")}
              <FeatureCrown feature="stage" size="xs" className="absolute right-0.5 top-0.5" />
            </button>
            <button
              onClick={gated("remote", () => window.open(`/remote?ws=${current?.id ?? ""}`, "mediahub-remote", "popup,width=420,height=800"))}
              className="relative flex flex-col items-center justify-center gap-0.5 border-l border-black/20 px-2.5 text-[10px] text-muted hover:bg-surface-2 hover:text-fg [&_svg]:size-4"
              title={t("remote.title")}
              data-tour="remote"
            >
              <Smartphone />
              {t("nav.remote")}
              <FeatureCrown feature="remote" size="xs" className="absolute right-0.5 top-0.5" />
            </button>
            <button
              onClick={() => setScreensOpen(true)}
              className="relative flex flex-col items-center justify-center gap-0.5 border-l border-black/20 px-2.5 text-[10px] text-muted hover:bg-surface-2 hover:text-fg [&_svg]:size-4"
              title={t("screens.title")}
              data-testid="open-screens"
            >
              <Cast />
              {t("nav.screens")}
              <FeatureCrown feature="remote" size="xs" className="absolute right-0.5 top-0.5" />
            </button>
          </div>
          <AssistantButton open={assistantOpen} onToggle={() => setAssistantOpen((o) => !o)} />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => window.dispatchEvent(new CustomEvent("mediahub:help"))}
            title={`${t("help.title")} (?)`}
            aria-label={t("help.title")}
            data-tour="help"
          >
            <CircleHelp />
          </Button>
          <Button variant="brand" size="sm" className="h-10" onClick={() => void openOutputWindow()} title={t("present.outputHint")} data-tour="open-output">
            <Monitor />
            <span className="hidden sm:inline">{t("present.openOutput")}</span>
          </Button>

          <div className="relative">
            <button
              className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-2"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              data-tour="account-menu"
            >
              {user?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <span className="flex size-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">
                  {(current?.name ?? "M").slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="hidden max-w-36 truncate md:inline">{current?.name}</span>
              <ChevronDown className="size-3.5 text-muted" />
            </button>
            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-11 z-40 w-64 rounded-lg border border-border bg-surface p-1 shadow-2xl"
                onMouseLeave={() => setMenuOpen(false)}
              >
                <p className="px-3 pb-1 pt-2 text-xs text-muted">{t("ws.switch")}</p>
                {workspaces.map((w) => (
                  <button
                    key={w.id}
                    role="menuitem"
                    className={cn("flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-surface-2", w.id === current?.id && "text-accent")}
                    onClick={() => {
                      void select(w.id);
                      setMenuOpen(false);
                    }}
                  >
                    <span className="truncate">{w.name}</span>
                    <span className="text-xs text-muted">{t(`role.${w.role}`)}</span>
                  </button>
                ))}
                <button
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-accent hover:bg-surface-2"
                  onClick={() => {
                    setMenuOpen(false);
                    setNewWsOpen(true);
                  }}
                >
                  <Plus className="size-4" /> <span className="flex-1">{t("ws.new")}</span>
                  {canNewWs ? null : <LimitCrown plan={owner.plan} size="xs" />}
                </button>
                <div className="my-1 h-px bg-border" />
                <div className="flex items-center justify-between px-3 py-1.5">
                  <span className="text-xs text-muted">{t("lang.label")}</span>
                  <LanguageSwitcher />
                </div>
                {user?.email ? <p className="truncate px-3 py-1 text-xs text-muted">{user.email}</p> : null}
                <button role="menuitem" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg" onClick={() => void signOut()}>
                  <LogOut className="size-4" /> {t("auth.signOut")}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <main className="min-h-0 min-w-0 flex-1">{children}</main>
        <AssistantPanel key={current?.id ?? "none"} open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <NewWorkspaceDialog open={newWsOpen} onOpenChange={setNewWsOpen} />
      <UpsellDialog tier={upsell} open={upsell !== null} onOpenChange={(o) => !o && setUpsell(null)} />
      <ScreensDialog open={screensOpen} onOpenChange={setScreensOpen} />
    </div>
  );
}
