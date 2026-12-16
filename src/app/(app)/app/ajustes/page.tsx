"use client";

import { LimitCrown } from "@/components/app-shell/plan-crown";
import { Check, ChevronRight, Copy, Loader2, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { BillingCard } from "@/components/billing/billing-card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge, Panel } from "@/components/ui/misc";
import { useAuth } from "@/lib/auth/auth-provider";
import { useBrandKit } from "@/lib/brand/store";
import { usePrefs, useSongs } from "@/lib/db/hooks";
import type { Role } from "@/lib/db/types";
import { useI18n, type Locale } from "@/lib/i18n";
import { canAdd, parsePlanLimitError, PLANS, trialDaysLeft } from "@/lib/plans";
import { getSupabase } from "@/lib/supabase/client";
import { useTheme } from "@/lib/theme";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

interface Member {
  user_id: string;
  role: Role;
  name: string;
  avatar_url: string | null;
}
interface Invitation {
  id: string;
  email: string;
  role: Role;
  token: string;
  expires_at: string;
}

const ROLES: Role[] = ["admin", "editor", "operator", "viewer"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Panel className="p-5">
      <h2 className="label-tech mb-4">{title}</h2>
      {children}
    </Panel>
  );
}

function Team() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { current, plan, role } = useWorkspace();
  const isAdmin = role === "admin";
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("editor");
  const [busy, setBusy] = useState(false);
  const [limitHit, setLimitHit] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const supabase = getSupabase();

  const load = useCallback(async () => {
    if (!supabase || !current) return;
    const { data: rows } = await supabase.from("workspace_members").select("user_id, role").eq("workspace_id", current.id);
    const ids = (rows ?? []).map((r) => r.user_id as string);
    const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, full_name, avatar_url").in("id", ids) : { data: [] };
    const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
    setMembers(
      (rows ?? []).map((r) => ({
        user_id: r.user_id as string,
        role: r.role as Role,
        name: (byId.get(r.user_id as string)?.full_name as string | null) ?? "—",
        avatar_url: (byId.get(r.user_id as string)?.avatar_url as string | null) ?? null,
      })),
    );
    if (isAdmin) {
      const { data: inv } = await supabase
        .from("invitations")
        .select("id, email, role, token, expires_at")
        .eq("workspace_id", current.id)
        .is("accepted_at", null)
        .gt("expires_at", new Date().toISOString());
      setInvites((inv ?? []) as Invitation[]);
    }
  }, [supabase, current, isAdmin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga remota del equipo
    void load();
  }, [load]);

  if (!supabase || current?.is_local) return <p className="text-sm text-muted">{t("settings.localOnly")}</p>;

  const link = (token: string) => `${window.location.origin}/invite?token=${token}`;
  const copy = async (token: string) => {
    await navigator.clipboard.writeText(link(token));
    setCopied(token);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="space-y-5">
      <ul className="divide-y divide-border rounded-lg border border-border">
        {members.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3 px-3 py-2">
            {m.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.avatar_url} alt="" className="size-8 grayscale" referrerPolicy="no-referrer" />
            ) : (
              <span className="flex size-8 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold">{m.name.slice(0, 1)}</span>
            )}
            <span className="flex-1 truncate text-sm">{m.name}</span>
            {isAdmin && m.user_id !== user?.id ? (
              <>
                <Select
                  value={m.role}
                  className="h-8 w-32"
                  aria-label={t("settings.role")}
                  onChange={async (e) => {
                    await supabase.from("workspace_members").update({ role: e.target.value }).eq("workspace_id", current!.id).eq("user_id", m.user_id);
                    void load();
                  }}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`role.${r}`)}
                    </option>
                  ))}
                </Select>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("common.delete")}
                  onClick={async () => {
                    await supabase.from("workspace_members").delete().eq("workspace_id", current!.id).eq("user_id", m.user_id);
                    void load();
                  }}
                >
                  <Trash2 />
                </Button>
              </>
            ) : (
              <Badge>{t(`role.${m.role}`)}</Badge>
            )}
          </li>
        ))}
      </ul>

      {isAdmin ? (
        <form
          className="grid gap-2 sm:grid-cols-[1fr_160px_auto]"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            if (!canAdd(plan, "members", members.length + invites.length)) {
              setLimitHit(true);
              return;
            }
            setBusy(true);
            const { data, error: err } = await supabase
              .from("invitations")
              .insert({ workspace_id: current!.id, email: email.trim().toLowerCase(), role: inviteRole, invited_by: user!.id })
              .select("id, email, role, token, expires_at")
              .single();
            setBusy(false);
            if (err) {
              const limit = parsePlanLimitError(err.message);
              if (limit) setLimitHit(true);
              else setError(err.message);
              return;
            }
            setEmail("");
            setInvites((list) => [...list, data as Invitation]);
            void copy((data as Invitation).token);
          }}
        >
          <div>
            <Label htmlFor="inv-email">{t("settings.inviteEmail")}</Label>
            <Input id="inv-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("ph.inviteEmail")} />
          </div>
          <div>
            <Label htmlFor="inv-role">{t("settings.role")}</Label>
            <Select id="inv-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as Role)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`role.${r}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit" variant="primary" disabled={busy || !email.trim()}>
              {busy ? <Loader2 className="animate-spin" /> : <UserPlus />} {t("settings.invite")}
              {canAdd(plan, "members", members.length + invites.length) ? null : <LimitCrown plan={plan} size="xs" />}
            </Button>
          </div>
        </form>
      ) : null}
      {limitHit ? <UpgradeNotice kind="members" plan={plan} /> : null}
      {error ? <p className="text-sm text-live">{error}</p> : null}

      {invites.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{t("settings.pendingInvites")}</h3>
          <p className="text-xs text-muted">{t("settings.inviteLinkHint")}</p>
          <ul className="space-y-1">
            {invites.map((inv) => (
              <li key={inv.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                <span className="flex-1 truncate">{inv.email}</span>
                <Badge>{t(`role.${inv.role}`)}</Badge>
                <Button size="sm" variant="ghost" onClick={() => void copy(inv.token)}>
                  {copied === inv.token ? <Check /> : <Copy />} {copied === inv.token ? t("common.copied") : t("settings.inviteLink")}
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("common.delete")}
                  onClick={async () => {
                    await supabase.from("invitations").delete().eq("id", inv.id);
                    setInvites((list) => list.filter((x) => x.id !== inv.id));
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function BrandSwatches() {
  const { current } = useWorkspace();
  const kit = useBrandKit(current?.id);
  return (
    <div className="flex h-10 w-24 shrink-0 overflow-hidden rounded-md ring-1 ring-border" aria-hidden>
      {[kit.palette.background, kit.palette.primary, kit.palette.secondary, ...kit.palette.accents.slice(0, 2)].map((c, i) => (
        <span key={i} className="flex-1" style={{ background: c }} />
      ))}
    </div>
  );
}

export default function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { current, plan, role, refresh } = useWorkspace();
  const songs = useSongs(current!.id);
  const [prefs, setPrefs] = usePrefs(current!.id);
  const [theme, setTheme] = useTheme();
  const [name, setName] = useState(current!.name);
  const trial = trialDaysLeft(current!.subscription);
  const planInfo = PLANS[plan];
  const [returnedFromPayment] = useState(() => typeof window !== "undefined" && new URLSearchParams(location.search).get("pago") === "mercadopago");
  useEffect(() => {
    // Al volver de Mercado Pago, el aviso del pago puede tardar unos segundos.
    if (!returnedFromPayment) return;
    const timers = [3000, 10000, 25000].map((ms) => setTimeout(() => void refresh(), ms));
    return () => timers.forEach(clearTimeout);
  }, [returnedFromPayment, refresh]);

  return (
    <div className="mx-auto max-w-3xl space-y-4 overflow-y-auto p-4" style={{ maxHeight: "100%" }}>
      <h1 className="font-display text-3xl">{t("settings.title")}</h1>

      <Section title={t("settings.workspace")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ws-name">{t("ws.name")}</Label>
            <Input
              id="ws-name"
              value={name}
              readOnly={role !== "admin"}
              onChange={(e) => setName(e.target.value)}
              onBlur={async () => {
                if (name.trim() && name !== current!.name && !current!.is_local) {
                  await getSupabase()?.from("workspaces").update({ name: name.trim() }).eq("id", current!.id);
                  await refresh();
                }
              }}
            />
          </div>
          <div>
            <Label>{t("plan.current")}</Label>
            <div className="flex h-10 items-center gap-2">
              <Badge className="border-accent/40 text-accent">{planInfo.name}</Badge>
              {trial !== null && trial > 0 ? <span className="text-xs text-muted">{t("plan.trial", { days: trial })}</span> : null}
            </div>
          </div>
          <div className="text-sm text-muted">
            {t("plan.usageSongs")}: <span className="text-fg">{songs?.length ?? 0}</span> / {planInfo.maxSongs ?? t("plan.unlimited")}
          </div>
          <div className="text-sm text-muted">
            {t("plan.usageMembers")}: {planInfo.maxMembers ?? t("plan.unlimited")}
          </div>
        </div>
      </Section>

      {!current!.is_local && role === "admin" ? (
        <Section title={t("billing.title")}>
          {returnedFromPayment ? <p className="mb-3 rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent">{t("billing.returned")}</p> : null}
          <BillingCard workspaceId={current!.id} plan={plan} subscription={current!.subscription} />
        </Section>
      ) : null}

      <Section title={t("brand.title")}>
        <Link
          href="/app/ajustes/marca"
          className="lift flex items-center gap-4 rounded-lg border border-border bg-surface-2 p-3 hover:border-accent/60"
          data-testid="brand-card"
        >
          <BrandSwatches />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">{t("brand.open")}</p>
            <p className="text-[12px] text-muted">{t("brand.cardHint")}</p>
          </div>
          <ChevronRight className="size-4 text-muted" />
        </Link>
      </Section>

      <Section title={t("settings.members")}>
        <Team />
      </Section>

      <Section title={t("settings.presentation")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="lines">{t("settings.linesPerSlide")}</Label>
            <Select id="lines" value={prefs.linesPerSlide} onChange={(e) => setPrefs({ linesPerSlide: Number(e.target.value) })}>
              {[1, 2, 3, 4, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Section>

      <Section title={t("settings.appearance")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="theme">{t("settings.theme")}</Label>
            <Select id="theme" value={theme} onChange={(e) => setTheme(e.target.value as "dark" | "light")}>
              <option value="dark">{t("settings.dark")}</option>
              <option value="light">{t("settings.light")}</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="lang">{t("settings.language")}</Label>
            <Select id="lang" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
              <option value="es">Español</option>
              <option value="en">English</option>
              <option value="pt">Português</option>
            </Select>
          </div>
        </div>
      </Section>
    </div>
  );
}
