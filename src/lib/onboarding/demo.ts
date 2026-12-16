/**
 * Las cuentas nuevas arrancan vacías (pedido de Martin, 2026-12-16): sin culto,
 * canciones, anuncios ni loops de ejemplo. El contenido de ejemplo queda solo para
 * pruebas y capturas, activándolo con localStorage "mediahub-demo" = "1".
 */
export function demoContentEnabled(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem("mediahub-demo") === "1";
  } catch {
    return false;
  }
}
