import { type NextRequest, NextResponse } from "next/server";

/**
 * Búsqueda de letras en LRCLIB (base abierta y gratuita, sin clave).
 * Pasa por el servidor: el navegador no habla con terceros, se limita el ritmo
 * (sin búsquedas masivas) y se devuelven como mucho 10 resultados.
 */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

interface LrclibTrack {
  id: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  instrumental?: boolean;
  plainLyrics?: string | null;
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 2) return NextResponse.json({ results: [] });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return NextResponse.json({ error: "rate" }, { status: 429 });

  try {
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
      headers: { "User-Agent": "Mediahub/1.0 (church presentation app)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return NextResponse.json({ error: "upstream" }, { status: 502 });
    const data = (await res.json()) as LrclibTrack[];
    const results = data
      .filter((t) => !t.instrumental && t.plainLyrics)
      .slice(0, 10)
      .map((t) => ({
        id: `lrclib:${t.id}`,
        title: t.trackName ?? "",
        artist: t.artistName ?? "",
        album: t.albumName ?? "",
        lyrics: (t.plainLyrics ?? "").slice(0, 12000),
        source: "lrclib",
      }));
    return NextResponse.json({ results }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
