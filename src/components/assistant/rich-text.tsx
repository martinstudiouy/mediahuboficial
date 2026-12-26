import type { ReactNode } from "react";

/** Negrita, código y enlaces http(s). Todo lo demás queda como texto: nunca se inserta HTML. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i} className="font-semibold text-fg">{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={i} className="rounded bg-bg px-1 py-0.5 text-[12px]">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link)
      return (
        <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer" className="text-sand underline underline-offset-2">
          {link[1]}
        </a>
      );
    return part;
  });
}

/** Formato mínimo de las respuestas: párrafos, listas y negrita. */
export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push(<p key={blocks.length}>{para.flatMap((l, i) => (i ? [<br key={`b${i}`} />, ...inline(l)] : inline(l)))}</p>);
    if (list) {
      const items = list.items.map((l, i) => <li key={i}>{inline(l)}</li>);
      blocks.push(
        list.ordered ? (
          <ol key={blocks.length} start={list.start} className="list-decimal space-y-1 pl-5 marker:text-sand">{items}</ol>
        ) : (
          <ul key={blocks.length} className="list-disc space-y-1 pl-5 marker:text-sand">{items}</ul>
        ),
      );
    }
    para = [];
    list = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const item = line.match(/^(?:([-*•])|(\d+)[.)])\s+(.*)$/);
    if (!line) flush();
    else if (item) {
      const ordered = Boolean(item[2]);
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, start: Number(item[2] ?? 1), items: [] };
      }
      list.items.push(item[3]);
    } else {
      if (list) flush();
      para.push(line.replace(/^#{1,4}\s+(.*)$/, "**$1**"));
    }
  }
  flush();
  return <div className="space-y-2 text-[13.5px] leading-relaxed">{blocks}</div>;
}
