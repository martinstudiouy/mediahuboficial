"use client";

import { BookOpen, CalendarDays, Heading, Music, Plus, Presentation, StickyNote, Trash2, Type } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Playlist, totalDuration } from "@/components/services/playlist";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState, Panel } from "@/components/ui/misc";
import { parseReference, formatReference } from "@/lib/bible/reference";
import { useAutosave } from "@/lib/db/autosave";
import { usePrefs, useServices, useSongs } from "@/lib/db/hooks";
import { insertRecord, mutateRecord, newService, softDelete } from "@/lib/db/repo";
import { HEADER_COLORS } from "@/lib/songs/colors";
import type { Service, ServiceItem } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { useCurrentService } from "@/lib/services/current";
import { cn, formatDuration, uid } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ServiceEditor({ service, editable }: { service: Service; editable: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { current } = useWorkspace();
  const songs = useSongs(current!.id);
  const [prefs] = usePrefs(current!.id);
  const { setCurrent } = useCurrentService(current!.id);
  const save = useAutosave<Service>("services", service.id);
  const [title, setTitle] = useState(service.title);
  const [notes, setNotes] = useState(service.notes);
  const [adding, setAdding] = useState<ServiceItem["kind"] | null>(null);
  const [color, setColor] = useState<string>(HEADER_COLORS[service.items.filter((i) => i.kind === "header").length % HEADER_COLORS.length]);
  const [songId, setSongId] = useState("");
  const [reference, setReference] = useState("");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const addItem = (item: ServiceItem) => {
    void mutateRecord<Service>("services", service.id, (s) => ({ items: [...s.items, item] }));
    setAdding(null);
    setSongId("");
    setReference("");
    setText("");
  };

  const ref = parseReference(reference, locale);

  return (
    <div className="space-y-6 p-5">
      <div className="flex flex-wrap items-start gap-3">
        <input
          value={title}
          readOnly={!editable}
          onChange={(e) => {
            setTitle(e.target.value);
            save({ title: e.target.value });
          }}
          placeholder={t("services.fieldTitle")}
          aria-label={t("services.fieldTitle")}
          className="font-display min-w-0 flex-1 bg-transparent text-3xl outline-none placeholder:text-muted/50"
        />
        <Button
          variant="primary"
          onClick={() => {
            setCurrent(service.id);
            router.push("/app");
          }}
        >
          <Presentation /> {t("nav.present")}
        </Button>
        {editable ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("common.delete")}
            onClick={() => void softDelete("services", service.id)}
          >
            <Trash2 />
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-[240px_1fr]">
        <div>
          <Label htmlFor="svc-start">{t("services.startsAt")}</Label>
          <Input
            id="svc-start"
            type="datetime-local"
            readOnly={!editable}
            value={toLocalInput(service.starts_at)}
            onChange={(e) => save({ starts_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
          />
        </div>
        <div className="flex items-end text-sm text-muted">
          {t("services.total")}: <span className="ml-1 font-mono text-fg tabular-nums">{formatDuration(totalDuration(service))}</span>
        </div>
      </div>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{t("services.items")}</h3>
        <Panel>
          <Playlist service={service} songs={songs} selectedId={selected} onSelect={(i) => setSelected(i.id)} editable={editable} />
        </Panel>

        {editable ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["header", <Heading key="h" />, t("services.addSection")],
                  ["song", <Music key="s" />, t("services.addSong")],
                  ["scripture", <BookOpen key="b" />, t("services.addScripture")],
                  ["title", <Type key="t" />, t("services.addTitle")],
                  ["note", <StickyNote key="n" />, t("services.addNote")],
                ] as const
              ).map(([kind, icon, label]) => (
                <Button key={kind} size="sm" variant={adding === kind ? "primary" : "secondary"} onClick={() => setAdding(adding === kind ? null : kind)}>
                  <Plus /> {icon} {label}
                </Button>
              ))}
            </div>

            {adding === "header" ? (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!text.trim()) return;
                  addItem({ id: uid(), kind: "header", title: text.trim(), color, duration_sec: 0 });
                  setColor(HEADER_COLORS[(HEADER_COLORS.indexOf(color) + 1) % HEADER_COLORS.length]);
                }}
              >
                <Input className="min-w-48 flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("services.sectionPlaceholder")} aria-label={t("services.sectionName")} autoFocus />
                <span className="flex gap-1" role="radiogroup" aria-label={t("services.sectionColor")}>
                  {HEADER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={c === color}
                      aria-label={c}
                      onClick={() => setColor(c)}
                      className={cn("size-6 rounded-full", c === color && "ring-2 ring-fg ring-offset-2 ring-offset-surface")}
                      style={{ background: c }}
                    />
                  ))}
                </span>
                <Button type="submit" variant="primary" disabled={!text.trim()}>
                  {t("common.add")}
                </Button>
              </form>
            ) : null}
            {adding === "song" ? (
              <div className="flex gap-2">
                <Select value={songId} onChange={(e) => setSongId(e.target.value)} aria-label={t("services.addSong")}>
                  <option value="">—</option>
                  {(songs ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title || t("common.untitled")}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="primary"
                  disabled={!songId}
                  onClick={() => {
                    const song = songs?.find((s) => s.id === songId);
                    addItem({ id: uid(), kind: "song", song_id: songId, arrangement_id: song?.arrangements[0]?.id ?? null, duration_sec: 300 });
                  }}
                >
                  {t("common.add")}
                </Button>
              </div>
            ) : null}
            {adding === "scripture" ? (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (ref) addItem({ id: uid(), kind: "scripture", reference: formatReference(ref, locale), version_id: prefs.bibleVersion, duration_sec: 120 });
                }}
              >
                <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder={t("bible.referencePlaceholder")} autoFocus />
                <Button type="submit" variant="primary" disabled={!ref}>
                  {ref ? formatReference(ref, locale) : t("common.add")}
                </Button>
              </form>
            ) : null}
            {adding === "title" || adding === "note" ? (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!text.trim()) return;
                  addItem(
                    adding === "title"
                      ? { id: uid(), kind: "title", title: text.trim(), subtitle: "", duration_sec: 180 }
                      : { id: uid(), kind: "note", text: text.trim(), duration_sec: 60 },
                  );
                }}
              >
                <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={adding === "title" ? t("services.titlePlaceholder") : t("services.notePlaceholder")} autoFocus />
                <Button type="submit" variant="primary" disabled={!text.trim()}>
                  {t("common.add")}
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}
      </section>

      <section>
        <Label htmlFor="svc-notes">{t("services.notes")}</Label>
        <Textarea
          id="svc-notes"
          value={notes}
          readOnly={!editable}
          onChange={(e) => {
            setNotes(e.target.value);
            save({ notes: e.target.value });
          }}
        />
      </section>
    </div>
  );
}

export default function ServicesPage() {
  const { t, locale } = useI18n();
  const { current, canOperate } = useWorkspace();
  const wsId = current!.id;
  const services = useServices(wsId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = services?.find((s) => s.id === selectedId) ?? services?.[0] ?? null;

  const create = async () => {
    const start = new Date();
    // Próximo domingo a las 10:00 como punto de partida razonable.
    start.setDate(start.getDate() + ((7 - start.getDay()) % 7 || 7));
    start.setHours(10, 0, 0, 0);
    const s = newService(wsId, { title: t("services.defaultTitle"), starts_at: start.toISOString() });
    await insertRecord("services", s);
    setSelectedId(s.id);
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-2 p-2 md:grid-cols-[300px_minmax(0,1fr)]">
      <Panel className="flex min-h-[240px] flex-col overflow-hidden md:min-h-0">
        <div className="flex h-12 items-center justify-between border-b border-border px-3">
          <h1 className="text-sm font-semibold">{t("services.title")}</h1>
          {canOperate ? (
            <Button size="sm" variant="primary" onClick={() => void create()}>
              <Plus /> {t("common.new")}
            </Button>
          ) : null}
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {services?.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted">{t("services.empty")}</li> : null}
          {(services ?? []).map((s) => (
            <li key={s.id}>
              <button
                onClick={() => setSelectedId(s.id)}
                className={cn("w-full rounded-md px-3 py-2 text-left", s.id === selected?.id ? "bg-accent/10" : "hover:bg-surface-2")}
              >
                <p className="truncate text-sm">{s.title || t("common.untitled")}</p>
                <p className="text-xs text-muted">
                  {s.starts_at ? new Date(s.starts_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : "—"} ·{" "}
                  {s.items.length} · {formatDuration(totalDuration(s))}
                </p>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel className="min-h-0 overflow-y-auto">
        {selected ? (
          <ServiceEditor key={selected.id} service={selected} editable={canOperate} />
        ) : (
          <EmptyState icon={<CalendarDays />} title={t("services.empty")}>
            {canOperate ? (
              <Button variant="primary" onClick={() => void create()}>
                <Plus /> {t("services.new")}
              </Button>
            ) : null}
          </EmptyState>
        )}
      </Panel>
    </div>
  );
}
