import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Archivos para las pantallas con enlace (TV, otra PC, OBS), que no tienen sesión.
 * Valida en el servidor que el enlace siga activo y que el archivo sea de ese espacio,
 * y redirige a una URL firmada de Storage. La clave de servicio nunca sale del servidor.
 *   GET /api/out/media?t=<token>&id=<media id>[&thumb=1]
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Una reunión larga no debe quedarse sin archivos: la firma dura 8 horas. */
const SIGNED_SECONDS = 8 * 60 * 60;

export async function GET(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const params = request.nextUrl.searchParams;
  const token = params.get("t") ?? "";
  const id = params.get("id") ?? "";
  const thumb = params.get("thumb") === "1";
  if (!UUID.test(token) || !UUID.test(id)) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: link } = await db.from("output_links").select("workspace_id").eq("token", token).is("revoked_at", null).maybeSingle();
  if (!link) return NextResponse.json({ error: "revoked" }, { status: 403 });
  const { data: media } = await db
    .from("media_files")
    .select("id,workspace_id,type,has_thumb,deleted_at")
    .eq("id", id)
    .eq("workspace_id", link.workspace_id)
    .maybeSingle();
  if (!media || media.deleted_at || !["image", "video", "font"].includes(media.type)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const path = thumb && media.has_thumb ? `${link.workspace_id}/${id}.thumb.jpg` : `${link.workspace_id}/${id}`;
  const { data: signed, error } = await db.storage.from("media").createSignedUrl(path, SIGNED_SECONDS);
  if (error || !signed) return NextResponse.json({ error: "storage" }, { status: 502 });
  const res = NextResponse.redirect(signed.signedUrl, 302);
  res.headers.set("Cache-Control", "private, max-age=3600");
  return res;
}
