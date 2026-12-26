# Asistente de IA

Chat lateral (botón con destellos, arriba a la derecha) que conoce todo Mediahub, responde dudas y hace el trabajo: busca letras, las guarda divididas para la pantalla, agrega pasajes cortados por frases, arma el servicio y ayuda a resolver problemas.

## Para activarlo

1. Aplicar la migración `supabase/migrations/20261226120000_assistant_quota.sql`.
2. Cargar en Netlify `ANTHROPIC_API_KEY` (y `SUPABASE_SERVICE_ROLE_KEY` si falta).
3. Volver a publicar.

Sin la clave, el panel funciona como buscador de la guía. Lo mismo pasa sin conexión, en modo local, en Free y cuando se termina el cupo.

| Variable | Para qué |
| --- | --- |
| `ANTHROPIC_API_KEY` | Clave de la API de Claude. Solo la lee el servidor. |
| `ASSISTANT_MODEL` | Modelo. Por defecto, `claude-sonnet-5-5`. |
| `ASSISTANT_WEB_SEARCH` | `off` apaga la búsqueda web (que se cobra aparte de los tokens). |

## Cómo está hecho

- `src/app/api/assistant/route.ts`: valida la sesión, descuenta el cupo, llama a Claude y transmite la respuesta línea por línea (NDJSON). Instrucciones, modelo y herramientas se fijan acá, no los manda el navegador. Está activada la alternativa automática del proveedor cuando un modelo rechaza un pedido (`fallbacks`).
- `src/lib/assistant/agent.ts`: el ciclo. El modelo pide una herramienta, el navegador la ejecuta y devuelve el resultado, hasta 16 vueltas.
- `src/lib/assistant/tools.ts` y `executor.ts`: las herramientas. Corren en el navegador sobre la base local, igual que si lo hiciera la persona: respetan rol y plan, se sincronizan y cada cambio deja una tarjeta con vista previa y "Deshacer".
- `src/lib/assistant/lyrics.ts` y `passage.ts`: el modelo **no escribe** la letra ni el versículo. Indica qué líneas y palabras de la fuente van en cada renglón, y el código arma el texto. Así no puede inventar ni cambiar palabras.
- `src/lib/assistant/manual.ts`: el manual completo. Es lo que lee el modelo y lo que busca la guía sin IA. **Al cambiar una función de la app hay que actualizarlo.** Por ahora está en español; la IA contesta en el idioma de la persona.

El asistente no puede proyectar ni cambiar lo que está al aire.

## Cupo

Lo controla `consume_ai` en la base: Free 0, Premium 100 y Pro 2000 consultas por mes y por espacio; la prueba gratis tiene tope de 100. Las vueltas para usar herramientas no gastan consultas, con un tope propio de 12 por consulta del plan. Si la IA falla antes de contestar, la consulta se devuelve. Los tokens de cada llamada quedan en `ai_usage`.

## Pruebas

- `src/test/assistant.test.ts` y `src/test/assistant-route.test.ts` (contra una API de mentira).
- `supabase/tests/80_assistant_quota.sql`.
- `e2e/assistant.spec.ts`. En modo local, `localStorage["mediahub-assistant-force"] = "1"` obliga al panel a llamar a la ruta.
