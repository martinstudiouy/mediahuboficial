# Mediahub 2.0 · Fase 2: transiciones y animaciones

Fecha: 2026-12-10 · https://mediahub-theta.vercel.app

## Qué se construyó
- **9 transiciones**: corte, fundido, disolver, por negro, deslizar, empujar, zoom, desenfoque y barrido. Cada una con duración de 0 a 2 s y 4 curvas.
- **6 entradas de texto**: aparecer, subir, línea por línea, palabra por palabra, máquina de escribir (pasa a palabras en textos largos) y escala suave.
- **Fondo y texto independientes**: si dos diapositivas comparten fondo, el fondo sigue corriendo y solo cambia el texto. Si cambia el fondo, se funde aparte.
- **Tres niveles, gana el más específico**:
  1. general, con el selector rápido debajo de la salida (Corte, Fundido, Disolver, Por negro y el panel completo);
  2. por ítem, con el botón "Transición" arriba de las diapositivas;
  3. por diapositiva, con clic derecho en la diapositiva. Las que tienen una propia llevan una etiqueta.
- Los ajustes por ítem y por diapositiva se guardan en el servicio y se sincronizan.
- La salida y el control remoto animan igual; el escenario siempre corta.
- Con "reducir movimiento" activado en el sistema, todo pasa a un fundido corto.
- **Plan**: Free tiene corte, fundido, disolver y por negro. Premium y Pro suman las transiciones con movimiento y la entrada del texto. En Free se ven con candado.

## Pruebas
tsc y eslint limpios · 58 unitarias · 5 de punta a punta, 4 corridas seguidas en verde · revisión cuadro a cuadro de la salida (se corrigió el barrido, que encimaba los textos, y que la diapositiva que sale usara la transición anterior).

## Qué falta / riesgos
- El nivel "global en el kit de marca" queda en el selector de la salida hasta la fase 3 (kit de marca), que lo va a tomar como valor por defecto.
- La meta de 60 fps se cuidó usando solo opacidad, transform, filtro y recorte; falta medirla en el equipo real del proyector.
- El desenfoque es la más pesada; en computadoras viejas conviene fundido.

## Próximo paso
Fase 3: kit de marca (tipografías, colores, logo) e importación de la paleta.
