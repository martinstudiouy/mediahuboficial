"use client";

import { ArrowUp, BookOpen, CalendarDays, Check, Eye, MapPin, Music, RotateCcw, Settings, Sparkles, Square, SquarePen, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CrownBadge, FeatureCrown } from "@/components/app-shell/plan-crown";
import { Button } from "@/components/ui/button";
import type { ActionCard } from "@/lib/assistant/executor";
import type { ManualTopic } from "@/lib/assistant/manual";
import { MAX_INPUT } from "@/lib/assistant/protocol";
import { useAssistant, type ChatEntry } from "@/lib/assistant/use-assistant";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { RichText } from "./rich-text";
import { SpotlightLayer } from "./spotlight";

export function AssistantButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="assistant-panel"
      aria-label={t("nav.assistant")}
      title={t("ai.title")}
      data-testid="open-assistant"
      className={cn(
        "press relative flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-medium transition-colors [&_svg]:size-4",
        open ? "border-accent bg-accent/20 text-fg" : "border-accent/50 text-fg hover:border-accent hover:bg-accent/10",
      )}
    >
      <Sparkles className="text-sand" />
      <span className="hidden 2xl:inline">{t("nav.assistant")}</span>
      <FeatureCrown feature="ai_basic" size="xs" className="absolute -right-0.5 -top-0.5" />
    </button>
  );
}

const ICONS: Record<ActionCard["icon"], ReactNode> = { song: <Music />, bible: <BookOpen />, service: <CalendarDays />, settings: <Settings /> };

function Card({ card, undone, onUndo, onOpen }: { card: ActionCard; undone?: boolean; onUndo: () => Promise<void>; onOpen: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <div className={cn("rounded-xl border border-border bg-bg/60 p-3 transition-opacity", undone && "opacity-55")} data-testid="assistant-card">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/20 text-sand [&_svg]:size-3.5">{ICONS[card.icon]}</span>
        <div className="min-w-0 flex-1">
          <p className={cn("text-[13px] font-semibold leading-snug", undone && "line-through")}>{card.title}</p>
          {card.detail ? <p className="mt-0.5 text-[12px] text-muted">{card.detail}</p> : null}
        </div>
      </div>
      {card.preview?.length && !undone ? (
        <ul className="mt-2.5 grid grid-cols-2 gap-1.5" aria-label={t("present.slidesOf")}>
          {card.preview.map((lines, i) => (
            <li key={i} className="flex aspect-video flex-col items-center justify-center overflow-hidden rounded-md bg-black px-2 text-center text-[9px] font-semibold leading-[1.3] text-white">
              {lines.map((l, k) => (
                <span key={k} className="max-w-full text-balance">{l}</span>
              ))}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-2.5 flex items-center gap-1.5">
        {undone ? (
          <span className="flex items-center gap-1.5 text-[12px] text-muted"><Check className="size-3.5" /> {t("ai.undone")}</span>
        ) : (
          <>
            {card.open ? (
              <Button size="sm" className="h-7 px-2.5 text-[12px] [&_svg]:size-3.5" onClick={onOpen}>
                <Eye /> {t("ai.view")}
              </Button>
            ) : null}
            {card.undo ? (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2.5 text-[12px] [&_svg]:size-3.5"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onUndo().finally(() => setBusy(false));
                }}
              >
                <Undo2 /> {t("common.undo")}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function Topics({ topics, assistant }: { topics: ManualTopic[]; assistant: ReturnType<typeof useAssistant> }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(topics[0]);
  const { target, page } = shown;
  return (
    <div data-testid="assistant-topic">
      <h3 className="mb-1.5 text-[14px] font-semibold">{shown.title}</h3>
      <RichText text={shown.body} />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {target ? (
          <Button size="sm" className="h-7 px-2.5 text-[12px] [&_svg]:size-3.5" onClick={() => void assistant.showMe(target, shown.title)}>
            <MapPin /> {t("ai.show")}
          </Button>
        ) : page ? (
          <Button size="sm" className="h-7 px-2.5 text-[12px] [&_svg]:size-3.5" onClick={() => assistant.openPage(page)}>
            <Eye /> {t("ai.goTo")}
          </Button>
        ) : null}
      </div>
      {topics.length > 1 ? (
        <div className="mt-3 border-t border-border pt-2.5">
          <p className="mb-1.5 text-[11.5px] text-muted">{t("ai.related")}</p>
          <div className="flex flex-wrap gap-1.5">
            {topics.filter((x) => x !== shown).map((x) => (
              <button key={x.id} type="button" className="press rounded-full border border-border px-2.5 py-1 text-[12px] hover:border-accent" onClick={() => setShown(x)}>
                {x.title}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Entry({ entry, assistant }: { entry: ChatEntry; assistant: ReturnType<typeof useAssistant> }) {
  const { t } = useI18n();
  if (entry.role === "user") {
    const text = entry.parts[0]?.kind === "text" ? entry.parts[0].text : "";
    return (
      <div className="flex justify-end">
        <p className="max-h-52 max-w-[88%] overflow-y-auto whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-[13.5px] leading-relaxed text-white [overflow-wrap:anywhere]">{text}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2.5 [overflow-wrap:anywhere]" data-testid="assistant-reply">
      {entry.parts.map((p, i) =>
        p.kind === "text" ? (
          <RichText key={i} text={p.text} />
        ) : p.kind === "card" ? (
          <Card key={p.card.id} card={p.card} undone={p.undone} onUndo={() => assistant.undo(entry.id, p.card)} onOpen={() => p.card.open && assistant.openPage(p.card.open.page, p.card.open.songId)} />
        ) : (
          <Topics key={i} topics={p.topics} assistant={assistant} />
        ),
      )}
      {entry.notice ? (
        <div className="flex items-center gap-2 text-[12.5px] text-muted" role="status">
          <span>{t(entry.notice.key)}</span>
          {entry.notice.retry ? (
            <Button size="sm" className="h-7 shrink-0 px-2.5 text-[12px] [&_svg]:size-3.5" onClick={assistant.retry}>
              <RotateCcw /> {t("ai.retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const SUGGESTIONS: MessageKey[] = ["ai.s.lyrics", "ai.s.bible", "ai.s.service", "ai.s.output", "ai.s.fix"];
const LOCAL_SUGGESTIONS: MessageKey[] = ["ai.s.output", "ai.s.split", "ai.s.fix", "ai.s.offline"];

export function AssistantPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const assistant = useAssistant();
  const { entries, status, busy, quota, local, spotlight, clearSpotlight, openPage } = assistant;
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const doneSpot = useCallback(() => clearSpotlight(), [clearSpotlight]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  // Las teclas del chat no llegan a los atajos de la cabina, que escuchan en window (Espacio pasaría de diapositiva en pleno culto).
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.metaKey || e.ctrlKey) return;
    e.stopPropagation();
    if (e.key === "Escape") onClose();
  };

  // Sigue la respuesta, salvo que la persona haya subido a releer.
  const pinned = useRef(true);
  useEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [entries, status]);

  // Alto del campo según lo escrito.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [text, open]);

  const send = (value: string) => {
    if (busy || !value.trim()) return;
    pinned.current = true;
    assistant.send(value);
    setText("");
  };

  const suggest = (key: MessageKey) => {
    // "Buscá una letra" necesita el nombre: deja la frase empezada para completar.
    if (key === "ai.s.lyrics") {
      setText(t("ai.s.lyricsFill"));
      input.current?.focus();
    } else send(t(key));
  };

  const note = local === "plan" ? null : local === "quota" ? t("ai.note.quota", { limit: quota?.limit ?? "" }) : local ? t(`ai.note.${local}`) : null;

  return (
    <>
      {spotlight ? <SpotlightLayer spot={spotlight} onDone={doneSpot} /> : null}
      {open ? (
        <aside
          id="assistant-panel"
          aria-label={t("ai.title")}
          data-testid="assistant-panel"
          onKeyDown={onKeyDown}
          className="flex w-full flex-col border-l border-border bg-surface max-xl:fixed max-xl:bottom-0 max-xl:right-0 max-xl:top-14 max-xl:z-40 max-xl:max-w-[400px] max-xl:shadow-2xl xl:w-[380px] xl:shrink-0"
        >
          <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border pl-4 pr-2">
            <Sparkles className="size-4 text-sand" />
            <h2 className="flex-1 truncate text-[14px] font-semibold">{t("ai.title")}</h2>
            {entries.length ? (
              <Button variant="ghost" size="icon-sm" onClick={assistant.reset} aria-label={t("ai.new")} title={t("ai.new")}>
                <SquarePen />
              </Button>
            ) : null}
            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t("common.close")} title={t("common.close")}>
              <X />
            </Button>
          </header>

          <div
            ref={scroller}
            className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4"
            onScroll={(e) => {
              const el = e.currentTarget;
              pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            }}
          >
            {local === "plan" ? (
              <div className="rounded-xl border border-accent/40 bg-accent/10 p-3" data-testid="assistant-upsell">
                <p className="text-[13px] leading-relaxed">{t("ai.upsell")}</p>
                <Button size="sm" variant="primary" className="mt-2.5" onClick={() => openPage("ajustes")}>
                  <CrownBadge tier="premium" size="xs" /> {t("plan.seePlans")}
                </Button>
              </div>
            ) : note ? (
              <p className="rounded-xl bg-bg/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-muted" role="status">{note}</p>
            ) : null}
            {entries.length === 0 ? (
              <div>
                <h3 className="font-display text-2xl">{t("ai.hello")}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{t(local ? "ai.introLocal" : "ai.intro")}</p>
                <div className="mt-5 flex flex-col items-start gap-2">
                  {(local ? LOCAL_SUGGESTIONS : SUGGESTIONS).map((key) => (
                    <button key={key} type="button" onClick={() => suggest(key)} className="press rounded-2xl border border-border px-3.5 py-2 text-left text-[13px] leading-snug transition-colors hover:border-accent hover:bg-accent/10">
                      {t(key)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              entries.map((e) => <Entry key={e.id} entry={e} assistant={assistant} />)
            )}
            {status ? (
              <p className="flex items-center gap-2 text-[13px] text-muted" role="status" data-testid="assistant-status">
                <span className="assistant-pulse size-2 rounded-full bg-accent" /> {t(status)}
              </p>
            ) : null}
          </div>

          <form
            className="shrink-0 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <div className="flex items-end gap-2 rounded-2xl border border-border bg-bg p-1.5 pl-3.5 focus-within:border-accent">
              <textarea
                ref={input}
                value={text}
                rows={1}
                maxLength={MAX_INPUT}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(text);
                  }
                }}
                placeholder={t(local ? "ai.placeholderLocal" : "ai.placeholder")}
                aria-label={t(local ? "ai.placeholderLocal" : "ai.placeholder")}
                className="max-h-42 min-h-9 flex-1 resize-none bg-transparent py-2 text-[13.5px] leading-5 outline-none placeholder:text-muted"
              />
              {busy ? (
                <Button type="button" size="icon" onClick={assistant.stop} aria-label={t("ai.stop")} title={t("ai.stop")}>
                  <Square className="fill-current" />
                </Button>
              ) : (
                <Button type="submit" size="icon" variant="primary" disabled={!text.trim()} aria-label={t("ai.send")} title={t("ai.send")}>
                  <ArrowUp />
                </Button>
              )}
            </div>
            {local ? null : (
              <p className="mt-2 flex justify-between gap-3 px-1 text-[11px] text-muted">
                <span>{t("ai.disclaimer")}</span>
                {quota ? <span className="shrink-0 tabular-nums" title={t("ai.quota", quota)}>{quota.used}/{quota.limit}</span> : null}
              </p>
            )}
          </form>
        </aside>
      ) : null}
    </>
  );
}
