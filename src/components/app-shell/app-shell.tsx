"use client";

import { BookOpen, CalendarDays, ChevronDown, LogOut, Monitor, Music, Presentation, Search, Settings } from "lucide-react";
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
import { CommandPalette } from "./command-palette";
import { SaveStatus } from "./save-status";

const NAV: Array<{ href: string; key: MessageKey; icon: ReactNode }> = [
  { href: "/app", key: "nav.present", icon: <Presentation /> },
  { href: "/app/letras", key: "nav.songs", icon: <Music /> },
  { href: "/app/biblia", key: "nav.bible", icon: <BookOpen /> },
  { href: "/app/servicios", key: "nav.services", icon: <CalendarDays /> },
  { href: "/app/ajustes", key: "nav.settings", icon: <Settings /> },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const { current, workspaces, select } = useWorkspace();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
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
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface/70 px-3 backdrop-blur-md">
        <Link href="/app" className="mr-2 flex items-center gap-2 font-semibold tracking-tight" aria-label="Mediahub">
          <svg viewBox="0 0 512 512" className="size-6" aria-hidden>
            <path d="M256 96 400 256 256 416 112 256Z" fill="none" stroke="var(--accent)" strokeWidth="40" strokeLinejoin="round" />
            <circle cx="256" cy="256" r="48" fill="var(--accent)" />
          </svg>
          <span className="hidden md:inline">Mediahub</span>
        </Link>

        <nav className="flex items-center gap-0.5 overflow-x-auto" aria-label="Principal">
          {NAV.map((item) => {
            const active = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-lg px-3 text-sm transition-colors [&_svg]:size-4",
                  active ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2/60 hover:text-fg",
                )}
              >
                {item.icon}
                <span className="hidden lg:inline">{t(item.key)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {trial !== null && trial > 0 ? (
            <span className="hidden rounded-full bg-accent/15 px-2.5 py-1 text-xs text-accent xl:inline">{t("plan.trial", { days: trial })}</span>
          ) : null}
          <SaveStatus />
          <Button variant="ghost" size="sm" onClick={() => setPaletteOpen(true)} aria-label={t("palette.placeholder")}>
            <Search />
            <Kbd className="hidden sm:inline-flex">⌘K</Kbd>
          </Button>
          <Button variant="primary" size="sm" onClick={() => void openOutputWindow()} title={t("present.outputHint")}>
            <Monitor />
            <span className="hidden sm:inline">{t("present.openOutput")}</span>
          </Button>

          <div className="relative">
            <button
              className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-2"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              {user?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <span className="flex size-7 items-center justify-center rounded-full bg-accent/20 text-xs font-semibold text-accent">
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
                <div className="my-1 h-px bg-border" />
                {user?.email ? <p className="truncate px-3 py-1 text-xs text-muted">{user.email}</p> : null}
                <button role="menuitem" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg" onClick={() => void signOut()}>
                  <LogOut className="size-4" /> {t("auth.signOut")}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <main className="min-h-0 flex-1">{children}</main>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
