/**
 * Manual completo de Mediahub. Tiene dos usos:
 *  - va entero en las instrucciones del asistente, para que conteste con lo que la app hace de verdad;
 *  - sin plan con IA o sin conexión, el panel busca acá y muestra el tema que corresponde.
 *
 * Al cambiar una función de la app, actualizá su tema.
 */
import { normalize } from "@/lib/utils";
import type { PageId, TargetId } from "./places";

export interface ManualTopic {
  id: string;
  title: string;
  /** Otras maneras de preguntarlo (es, en, pt). */
  keywords: string;
  body: string;
  page?: PageId;
  target?: TargetId;
}

export const MANUAL: ManualTopic[] = [
  {
    id: "primeros-pasos",
    title: "Primeros pasos",
    keywords: "empezar comenzar inicio principiante nuevo como funciona que es start begin getting started começar",
    body: `Mediahub proyecta letras, Biblia, anuncios y fondos en la iglesia. El recorrido básico es:
1. En **Letras** cargá las canciones: buscalas en internet, importalas o escribilas.
2. En **Presentar** armá el servicio (el orden del culto): arrastrá canciones, versículos y medios desde la biblioteca de abajo.
3. Tocá **Abrir salida** y llevá esa ventana al proyector, en pantalla completa.
4. Hacé clic en una diapositiva para proyectarla y avanzá con la flecha derecha o la barra espaciadora.
El recorrido guiado se repite desde el botón de ayuda (o la tecla ?), en "Ver el recorrido de nuevo".`,
    page: "presentar",
  },
  {
    id: "cabina",
    title: "La cabina (Presentar)",
    keywords: "presentar cabina operador pantalla principal paneles diseño layout inspector booth operator cabine tamaño panel plegar",
    body: `La página **Presentar** es la cabina del operador. Tiene el servicio a la izquierda, las diapositivas al centro, la salida a la derecha y la biblioteca abajo.
- La diapositiva al aire tiene borde naranja. "A continuación" muestra la que sigue.
- Los paneles se agrandan arrastrando sus bordes y se pliegan con doble clic en el borde. En el botón **Diseño** hay cuatro armados (Clásico, Foco en diapositivas, Biblioteca grande, Con inspector) y "Restablecer diseño".
- Clic derecho en una diapositiva: mandarla al aire, editar la letra o cambiar su transición.`,
    page: "presentar",
    target: "slides",
  },
  {
    id: "atajos",
    title: "Atajos de teclado",
    keywords: "teclas teclado atajo shortcut keyboard hotkey atalhos flecha espacio escape",
    body: `En la cabina:
- **Flecha derecha** o **Espacio**: siguiente. **Flecha izquierda**: anterior.
- **B**: pantalla en negro. **L**: logo. **C**: ocultar el texto y dejar el fondo.
- **Esc**: limpiar todo.
- **Ctrl+K** (⌘K en Mac): buscar canciones, versículos o acciones.
- **?**: ayuda y atajos.
Si no responden, hacé clic en un lugar vacío de la cabina: mientras el cursor está en un campo de texto o hay una ventana abierta, los atajos no actúan.`,
  },
  {
    id: "salida",
    title: "Proyectar en la segunda pantalla",
    keywords: "proyector segunda pantalla salida abrir ventana projector output second screen telão tv hdmi pantalla completa fullscreen no se ve monitor extender",
    body: `1. Conectá el proyector y poné la computadora en modo **Extender** (Windows: tecla Windows + P; Mac: Ajustes del Sistema, Pantallas, sin duplicar).
2. Tocá **Abrir salida**, arriba a la derecha. Chrome y Edge piden permiso para usar las pantallas: aceptalo y la ventana se abre sola en el proyector.
3. Si se abrió en tu pantalla, arrastrala al proyector.
4. Tocá la ventana para ponerla en pantalla completa; doble clic para salir.
Si no se abre nada, el navegador bloqueó la ventana emergente: permitila desde el ícono de la barra de direcciones. Conviene usar Chrome o Edge.`,
    target: "open-output",
  },
  {
    id: "servicio",
    title: "Armar el servicio",
    keywords: "culto orden servicio lista playlist agregar ordenar seccion bienvenida alabanza palabra service order plan duplicar plantilla culto programar",
    body: `El servicio es el orden del culto. Se arma en **Presentar** o se planifica en **Servicios**, con fecha, notas y duración.
- **Agregar**: arrastrá desde la biblioteca, hacé doble clic en una canción o tocá su **+** para elegir en qué lugar va.
- **Secciones** (Bienvenida, Alabanza, Palabra): botón **+ Sección**. Tienen color, se pliegan y se mueven con todo su contenido. Nunca se proyectan.
- **Reordenar**: arrastrá los ítems. **Quitar**: la X del ítem.
- **Duplicar como plantilla** copia el servicio para la semana siguiente.
- También se agregan títulos y notas para proyectar desde Servicios.`,
    page: "servicios",
    target: "service",
  },
  {
    id: "buscar-letras",
    title: "Buscar una letra en internet",
    keywords: "buscar letra internet cancion encontrar bajar descargar lyrics search find song letras web songselect lrclib buscador música",
    body: `En **Letras**, tocá el botón del globo ("Buscar letras") y escribí el título, el artista o una frase.
1. Elegí un resultado y tocá **Agregar a la biblioteca**.
2. Mediahub separa la letra en secciones y te deja revisarla antes de guardar.
Si no aparece, los accesos a SongSelect y a la web abren una ventana al costado: copiá la letra y volvé a **Pegar lo que copié**.
Proyectar canciones con derechos necesita la licencia correspondiente (por ejemplo CCLI); es responsabilidad de la iglesia.`,
    page: "letras",
    target: "find-lyrics",
  },
  {
    id: "importar-canciones",
    title: "Importar canciones de otro programa",
    keywords: "importar propresenter easyworship holyrics freeshow openlyrics opensong chordpro songselect rtf archivo pasar migrar import",
    body: `En **Letras**, botón **Importar canciones**. Podés pegar texto o elegir archivos.
Acepta ProPresenter 7 y 6, EasyWorship (elegí juntos Songs.db y SongWords.db, o un .ewsx), Holyrics, FreeShow, OpenLyrics, OpenSong, ChordPro, SongSelect, RTF y texto.
Antes de guardar ves la lista, marcás cuáles entran y podés descargar un informe con los archivos que fallaron.
Al pegar texto se reconocen los títulos Verso, Coro, Precoro y Puente, y los bloques que se repiten.`,
    page: "letras",
    target: "import-songs",
  },
  {
    id: "editar-letra",
    title: "Editar una letra y dividirla en diapositivas",
    keywords: "separar parrafos frases salto de linea dividir unir diapositiva seccion coro verso puente editar split merge lines slide parágrafos versos letra larga cortar",
    body: `Abrí la canción en **Letras**. Cada sección (Verso, Coro, Puente) tiene su cuadro de texto.
- **Enter** crea un renglón nuevo. Una **línea en blanco** corta y empieza otra diapositiva.
- Con **Dividir** partís la diapositiva elegida y con **Unir con la siguiente** la juntás. También podés editar el texto sobre la diapositiva.
- El **arreglo** es el orden en que se canta: arrastrá las secciones y repetí el coro las veces que haga falta sin copiar la letra. Una canción puede tener varios arreglos.
- Cuántas líneas entran por diapositiva, si no hay cortes a mano, se elige en Ajustes, Presentación.
Para que se lea bien de lejos: 2 a 4 renglones por diapositiva, hasta unos 35 o 40 caracteres por renglón, cortando donde se respira y sin dejar artículos ni preposiciones sueltos al final.
Los cambios se guardan solos, y Ctrl+Z deshace.`,
    page: "letras",
  },
  {
    id: "estilo-letra",
    title: "Cambiar el estilo de las letras",
    keywords: "tipografia fuente tamaño color sombra contorno fondo del texto posicion font style letra grande plantillas estilo aparência mayusculas",
    body: `En el editor de la canción, el panel de estilo cambia tipografía (Google Fonts), tamaño, color, contorno, sombra, fondo del texto, interlineado y posición.
**Aplicar a** define el alcance: toda la canción, solo la sección o solo esa diapositiva. Gana siempre lo más específico.
En **Plantillas de letras** hay 12 estilos listos. Para cambiar todas las canciones a la vez, usá el kit de marca.`,
    page: "letras",
  },
  {
    id: "biblia",
    title: "Buscar y proyectar la Biblia",
    keywords: "biblia versiculo pasaje referencia buscar proyectar bible verse scripture versículo comparar juan salmo",
    body: `En **Biblia** (o en la pestaña Biblia de la cabina) escribí una referencia como "Jn 3:16-18" o palabras del texto, como "amor de Dios".
- **Proyectar** la manda al aire. **Agregar al servicio** la deja lista para el culto. También podés arrastrarla.
- **Comparar** muestra dos versiones lado a lado.
- Los pasajes largos se dividen solos en varias diapositivas. El asistente puede además cortarlos por frases.
Funciona sin conexión.`,
    page: "biblia",
  },
  {
    id: "versiones-biblia",
    title: "Versiones de la Biblia",
    keywords: "version reina valera rvr1960 nvi ntv importar biblia zefania osis usfm bible version import tradução versão",
    body: `Vienen incluidas Reina Valera 1909, King James y Bíblia Livre. RVR1960, NVI y NTV tienen derechos de autor: Mediahub no las trae.
Si la iglesia tiene derecho a usar otra versión, importala en **Biblia**, botón **Importar versión**. Acepta Zefania, OSIS, USFM o USX, OpenSong, XML por libro y capítulo, JSON y CSV, sueltos o en .zip.
En Free se usan RV1909 y una versión más. Premium y Pro no tienen tope.`,
    page: "biblia",
  },
  {
    id: "fondos",
    title: "Fondos, imágenes y videos",
    keywords: "fondo imagen video loop subir medios background media upload movimiento animado foto carpeta quitar fondo",
    body: `Los fondos están en la biblioteca de la cabina: la pestaña **Escena** trae degradés, animados y animaciones para poner encima; **Medios** tiene tus archivos.
- Subí fotos y videos en **Medios** con "Subir imagen o video" (hasta 300 MB cada uno). Se ordenan en carpetas.
- Clic derecho en un medio: **Usar como fondo** (queda detrás de la letra) o **Al aire** (a pantalla completa).
- **Fondo**, en el panel de salida, lo quita sin tocar el texto.
- Sumar capas y los loops cinematográficos es Premium.`,
    page: "medios",
    target: "library",
  },
  {
    id: "loops",
    title: "Crear loops animados",
    keywords: "crear loop animacion cinematografico exportar video 4k mp4 loop creator particulas",
    body: `En **Medios**, "Crear loop": elegí estilo, paleta, velocidad y guardalo. **Variar** prueba combinaciones.
Los cinematográficos (rayos de luz, humo, agua, brasas y más) tienen capas, máscaras, acabado y cámara; guardarlos o ponerlos al aire es Premium.
**Exportar video** descarga el loop para usarlo en otro lado; en 4K es Pro.`,
    page: "medios",
  },
  {
    id: "sonido-video",
    title: "Sonido y repetición de los videos",
    keywords: "audio sonido video no suena mudo volumen repetir una vez sound mute loop som vídeo timeline",
    body: `Los videos suenan en la ventana de salida, no en la cabina. En el panel de salida tenés **Sonido de videos**, el volumen, **Repetir** o **Una vez**, y la línea de tiempo para saltar.
Si no se escucha:
1. Tocá una vez la ventana de salida: el navegador pide un clic para habilitar el sonido.
2. Fijate que no diga "Silenciado" ni "Este video no tiene audio".
3. Revisá qué salida de sonido usa la computadora (HDMI o consola).`,
    page: "presentar",
    target: "output",
  },
  {
    id: "transiciones",
    title: "Transiciones y animación del texto",
    keywords: "transicion fundido animacion efecto entrada fade transition cut disolver zoom transição",
    body: `La transición general se elige en el panel de salida. Un ítem del servicio o una sola diapositiva (clic derecho) puede tener la suya, que gana sobre la general.
Corte, Fundido, Disolver y Por negro están en todos los planes. Deslizar, Empujar, Zoom, Desenfoque, Barrido y la animación del texto son Premium.`,
    page: "presentar",
    target: "transitions",
  },
  {
    id: "cuenta-regresiva",
    title: "Cuenta regresiva",
    keywords: "cuenta regresiva countdown contador minutos empieza contagem timer inicio del culto",
    body: `En la cabina, biblioteca, pestaña **Escena**, **Cuenta regresiva**. Elegí minutos o una hora de inicio, el título, el texto del final y una plantilla (a pantalla completa o en una esquina), y tocá **Proyectar cuenta regresiva**. Se quita con **Quitar**.`,
    page: "presentar",
    target: "library",
  },
  {
    id: "stickers-tercios",
    title: "Stickers y tercios inferiores",
    keywords: "sticker tercio inferior nombre orador predicador lower third props zócalo cartel nombre pastor",
    body: `En la cabina, biblioteca, pestaña **Escena**:
- **Stickers**: tocá uno para ponerlo sobre la salida, y elegí posición, tamaño y animación.
- **Tercios**: el cartel con el nombre del orador. Escribí nombre y cargo, elegí entre 8 estilos y tocá **Mostrar**. Puede ocultarse solo, y se guarda para la próxima.`,
    page: "presentar",
    target: "library",
  },
  {
    id: "anuncios",
    title: "Anuncios",
    keywords: "anuncio rotacion avisos cartel evento diseño canva announcement plantilla aviso lienzo bucle",
    body: `En **Anuncios** armás rotaciones: grupos de diapositivas que pasan solas, ideales para antes del culto.
- **Plantillas** trae diseños de bienvenida, ofrenda, eventos y más. **Editar en el lienzo libre** permite mover textos, formas, imágenes y stickers como en Canva.
- **Importar de Canva**: en Canva usá Compartir, Descargar (PDF, PNG o MP4) y arrastrá acá el archivo.
- **Reproducir en bucle** la pone al aire; **Detener** la corta. También se arrastra al servicio.
Free incluye una rotación; Premium y Pro, sin tope.`,
    page: "anuncios",
  },
  {
    id: "marca",
    title: "Kit de marca y logo",
    keywords: "logo marca colores tipografia identidad brand kit licencia ccli marca de agua iglesia",
    body: `En **Ajustes**, "Abrir el kit de marca": colores, tipografías (podés subir la tuya), logos claro, oscuro y marca de agua, estilo de letras, versículos y títulos, y la transición inicial. Al cambiarlo se actualiza todo lo ya creado.
Ahí también se carga la **licencia CCLI** de la iglesia, que puede mostrarse en la última diapositiva de cada canción.
Sacar la paleta de una imagen es Premium.`,
    page: "marca",
  },
  {
    id: "escenario",
    title: "Pantalla de escenario",
    keywords: "escenario retorno monitor musicos stage display temporizador mensaje al escenario palco confianza timer predicador",
    body: `El botón **Escenario** abre una vista para los músicos y el orador: letra actual, lo que sigue, la sección, el reloj y el temporizador. Es Premium.
Desde el panel de salida de la cabina, en "Temporizador y escenario", mandás un temporizador o un mensaje que solo ven ellos.`,
    page: "presentar",
    target: "stage",
  },
  {
    id: "remoto",
    title: "Control remoto desde el celular",
    keywords: "celular remoto control telefono remote phone manejar desde el celular controle",
    body: `El botón **Remoto** abre el control para el celular. Es Premium. Copiá su enlace y abrilo en el teléfono con la misma cuenta.
Permite pasar diapositivas y elegir del servicio, las canciones, la Biblia y los fondos.
La cabina tiene que estar abierta en la computadora: si dice que no responde, abrila o recargala con Ctrl+F5.`,
    target: "remote",
  },
  {
    id: "pantallas",
    title: "Pantallas con enlace, TV y OBS",
    keywords: "tv otra pc enlace qr obs streaming transmision youtube croma pantallas hall screens link transmissão chroma",
    body: `El botón **Pantallas** crea enlaces para ver la salida en otro dispositivo sin iniciar sesión:
- **Pantalla** (Premium): abrí el enlace o escaneá el QR en la TV, otra PC o un celular.
- **OBS** (Pro): en OBS, Fuentes, +, Navegador, pegá el enlace con ancho 1920 y alto 1080. El fondo sale transparente o verde.
Quien tiene el enlace ve, pero no controla. Se puede **revocar** en cualquier momento. Necesita la cuenta en la nube e internet.`,
    target: "screens",
  },
  {
    id: "camara",
    title: "Letras sobre la cámara",
    keywords: "camara letra sobre video en vivo croma verde camera overlay câmera engranaje",
    body: `En la ventana de salida, el engranaje abre las opciones de esa pantalla: fondo Normal, **Cámara**, Verde o Transparente; letras como en la cabina o **Abajo**; y mostrar u ocultar anuncios.
Con Cámara, las letras se ven sobre la cámara conectada a esa computadora. Si no aparece, permití el acceso a la cámara en el navegador.`,
  },
  {
    id: "equipo",
    title: "Invitar al equipo y roles",
    keywords: "invitar persona usuario equipo rol permiso admin editor operador lector team invite member convidar compartir",
    body: `En **Ajustes**, sección Equipo: escribí el email, elegí el rol y compartí el enlace (vence en 14 días). La persona entra con la cuenta de Google de ese mismo email.
- **Admin**: todo, incluidos equipo y suscripción.
- **Editor**: canciones, servicios, medios y marca.
- **Operador**: arma el servicio y proyecta.
- **Lector**: solo mira.
Free es para una persona, Premium hasta 5 y Pro sin tope.`,
    page: "ajustes",
  },
  {
    id: "espacios",
    title: "Varios espacios de trabajo",
    keywords: "espacio iglesia sede campus workspace otra iglesia cambiar crear varias sedes",
    body: `Cada espacio es una iglesia, sede o ministerio, con sus canciones, servicios y medios separados. Se cambia o se crea desde el menú con tu nombre, arriba a la derecha.
Free incluye 1 espacio, Premium 3 y Pro sin tope.`,
  },
  {
    id: "sin-conexion",
    title: "Usar Mediahub sin internet",
    keywords: "sin internet offline conexion guardado sincronizar nube se corta wifi sync cloud guardar backup respaldo",
    body: `Mediahub guarda todo en la computadora y sincroniza cuando hay internet. Si se corta en pleno culto, seguís proyectando igual.
- El indicador de arriba dice "Guardado", "Sincronizando" o "Sin conexión, guardado en este equipo".
- Para usarlo sin conexión, ese equipo tiene que haber entrado una vez con internet y haber abierto lo que vas a usar.
- El buscador de letras, el asistente, las pantallas con enlace y el remoto por internet sí necesitan conexión.
- No borres los datos del navegador si hay cambios sin sincronizar.`,
  },
  {
    id: "planes",
    title: "Planes y precios",
    keywords: "plan precio pagar premium pro free gratis suscripcion mercado pago cancelar cuanto cuesta price billing plano corona coronita marca de agua limite",
    body: `- **Free**: 1 espacio, 1 persona, 50 canciones, 2 versiones de la Biblia, 500 MB, 1 rotación de anuncios y una marca de agua discreta en la salida.
- **Premium** ($320 por mes o $3.200 por año, en pesos uruguayos): 3 espacios, 5 personas, canciones y Biblias sin tope, 10 GB, escenario, remoto, pantallas con enlace, transiciones avanzadas, loops cinematográficos y asistente con IA.
- **Pro** ($800 por mes o $8.000 por año): todo sin tope, 100 GB, OBS, exportar en 4K y más uso del asistente.
Los espacios nuevos empiezan con 14 días de Pro. La coronita violeta marca lo que pide Premium y la naranja, Pro.
Se paga con Mercado Pago en **Ajustes**, Suscripción, y se cancela ahí mismo. Al cancelar, el espacio vuelve a Free.`,
    page: "ajustes",
  },
  {
    id: "idioma-tema",
    title: "Idioma y apariencia",
    keywords: "idioma ingles portugues español tema oscuro claro language english dark light theme aparência língua",
    body: `El idioma (español, inglés o portugués) se cambia en el menú con tu nombre o en **Ajustes**, Apariencia. Ahí también se elige el tema claro u oscuro.`,
    page: "ajustes",
  },
  {
    id: "problemas",
    title: "Solucionar problemas",
    keywords: "problema error no funciona no anda ayuda falla bug trabado lento congelado help fix broken problema erro travou recargar actualizar pantalla negra",
    body: `Según lo que pase:
- **La salida está en negro**: fijate si **Negro** (B) está activo, después si está **Logo** (L) o el texto oculto (C). Después tocá una diapositiva.
- **La salida no cambia**: cerrá esa ventana y tocá **Abrir salida** otra vez. Tiene que ser el mismo navegador y perfil que la cabina.
- **Las teclas no responden**: hacé clic en un lugar vacío de la cabina y cerrá las ventanas abiertas.
- **No veo un cambio en otro equipo**: mirá el indicador de guardado y que los dos estén en el mismo espacio.
- **"Error al sincronizar"**: suele ser internet o el tope de canciones del plan. Lo tuyo queda guardado en el equipo.
- **La app se ve vieja o rara**: recargá con Ctrl+F5 (⌘+Shift+R en Mac).
- **Los fondos se traban**: usá un fondo más simple, cerrá otras pestañas y enchufá la computadora.`,
  },
  {
    id: "asistente",
    title: "Qué puede hacer el asistente",
    keywords: "asistente ia inteligencia artificial chat ai assistant que podes hacer consultas",
    body: `Contesta cualquier duda sobre Mediahub y también hace el trabajo: busca letras, las guarda divididas para la pantalla, reacomoda canciones, agrega pasajes cortados por frases, arma servicios y revisa por qué algo no anda.
Cada cambio aparece en una tarjeta con **Deshacer**. Nunca proyecta por su cuenta.
La IA está en Premium (100 consultas por mes) y Pro (2.000; durante la prueba de 14 días, 100), y necesita internet. Sin IA, el panel busca en esta guía.`,
  },
];

const STOP = new Set(
  "a al algo and aca ayuda can como con cual cuando de del desde do does donde el en es esta este for hacer hago how i in is it la las lo los mas me mi my no o of on para pero por puedo que quiero se si sin sobre son su the to tu un una uno uma what y yo como eu posso the".split(" "),
);

function terms(q: string): string[] {
  return normalize(q)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** "canciones" y "cancion" tienen que coincidir: se compara por comienzo de palabra. */
function hits(words: string[], term: string): boolean {
  const stem = term.length > 5 ? term.slice(0, -2) : term;
  return words.some((w) => w === term || (stem.length > 3 && w.startsWith(stem)));
}

const INDEX = MANUAL.map((topic) => ({
  topic,
  title: normalize(topic.title).split(/[^\p{L}\p{N}]+/u),
  keywords: normalize(topic.keywords).split(/[^\p{L}\p{N}]+/u),
  body: normalize(topic.body).split(/[^\p{L}\p{N}]+/u),
}));

/** Temas del manual que mejor responden la pregunta, del más al menos relevante. */
export function searchManual(query: string, limit = 3): ManualTopic[] {
  const q = [...new Set(terms(query))];
  if (q.length === 0) return [];
  return INDEX.map((e) => ({
    topic: e.topic,
    score: q.reduce((n, t) => n + (hits(e.title, t) ? 4 : 0) + (hits(e.keywords, t) ? 3 : 0) + (hits(e.body, t) ? 1 : 0), 0),
  }))
    .filter((r) => r.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.topic);
}

export function manualText(): string {
  return MANUAL.map((t) => `## ${t.title}\n${t.body}`).join("\n\n");
}
