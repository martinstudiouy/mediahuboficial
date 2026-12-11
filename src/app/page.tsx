import {
  BookOpen,
  Brush,
  CloudOff,
  LayoutList,
  LogIn,
  Megaphone,
  MonitorPlay,
  Music,
  Plus,
  Smartphone,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/brand";
import { GoogleCta } from "@/components/landing/google-cta";
import { CountUp } from "@/components/landing/count-up";
import { CaptureButton, CaptureGallery } from "@/components/landing/gallery";
import { HeroCabin } from "@/components/landing/hero-cabin";
import { HeroSpotlight, Magnetic } from "@/components/landing/hero-fx";
import { Pricing } from "@/components/landing/pricing";
import { cn } from "@/lib/utils";

const TITLE = "Mediahub: software de proyección para iglesias";
const DESCRIPTION =
  "Letras, Biblia, anuncios, loops y transiciones en una sola cabina que funciona en el navegador, también sin internet. Empezá gratis con tu cuenta de Google.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  keywords: [
    "software de proyección para iglesias",
    "letras para la iglesia",
    "proyectar canciones",
    "Biblia en pantalla",
    "presentaciones para el culto",
    "alternativa a ProPresenter",
    "alternativa a EasyWorship",
  ],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Mediahub",
    locale: "es_419",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Mediahub: la cabina de proyección para tu iglesia" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.png"],
  },
};

const STEPS = [
  { icon: LogIn, title: "Entrá con Google", text: "Sin instalar nada ni cargar tarjetas. En un minuto tenés tu espacio y un servicio de ejemplo listo." },
  { icon: Upload, title: "Traé tus canciones", text: "Importá desde ProPresenter, EasyWorship, OpenLyrics, ChordPro o SongSelect, o pegá la letra y listo." },
  { icon: LayoutList, title: "Armá el servicio", text: "Ordená el culto en secciones de colores: bienvenida, alabanza, palabra y cierre, con sus tiempos." },
  { icon: MonitorPlay, title: "Proyectá", text: "Abrí la salida en el proyector, el escenario en otra pantalla y el control remoto en tu celular." },
];

type Module = {
  id: string;
  icon: typeof Music;
  eyebrow: string;
  title: string;
  text: string;
  points: string[];
  img: { src: string; w: number; h: number; alt: string };
  layout?: "portrait" | "phone" | "monitor";
};

const MODULES: Module[] = [
  {
    id: "letras",
    icon: Music,
    eyebrow: "Letras",
    title: "Cada canción, con el estilo que merece",
    text: "Editá la letra por secciones, dividí o uní diapositivas, y elegí tipografía, tamaño, contorno y sombra para toda la canción o para una sola diapositiva.",
    points: ["Más de 1.900 tipografías de Google", "Arreglos para cada versión", "Buscador de letras integrado"],
    img: { src: "/landing/letras.webp", w: 2880, h: 1800, alt: "Editor de letras con el panel de estilo abierto" },
  },
  {
    id: "biblia",
    icon: BookOpen,
    eyebrow: "Biblia",
    title: "El pasaje en pantalla antes de que termine de citarlo",
    text: "Escribí la referencia o una palabra, compará versiones y proyectá o sumá el pasaje al servicio. Mediahub lo reparte en diapositivas legibles.",
    points: ["Reina-Valera 1909, KJV y Bíblia Livre incluidas", "Importá otras versiones: Zefania, OSIS, USFM y más", "Búsqueda por referencia o por texto, también sin conexión"],
    img: { src: "/landing/biblia.webp", w: 2880, h: 1800, alt: "Cabina con Juan 3:16-17 al aire sobre un fondo en movimiento y la pestaña Biblia abierta" },
  },
  {
    id: "anuncios",
    icon: Megaphone,
    eyebrow: "Anuncios",
    title: "Los avisos pasan solos mientras llega la gente",
    text: "Armá una rotación con título, texto e imagen, elegí cuántos segundos dura cada una y dejala corriendo en bucle antes del culto.",
    points: ["Diseños de solo texto, imagen y texto o imagen completa", "Usa el fondo en vivo o uno propio", "Se mezcla con el resto del servicio"],
    img: { src: "/landing/anuncios.webp", w: 2880, h: 1800, alt: "Editor de anuncios con un aviso de retiro de jóvenes con imagen y texto" },
  },
  {
    id: "loops",
    icon: Sparkles,
    eyebrow: "Loops",
    title: "Fondos en movimiento, creados en tu equipo",
    text: "Elegí un estilo, ajustá colores y velocidad, y guardá un loop que se repite sin cortes. También podés exportarlo como video.",
    points: ["12 estilos cinematográficos y 32 puntos de partida", "Colores de tu marca con un clic", "Exportá en MP4 o WebM"],
    img: { src: "/landing/loops.webp", w: 2880, h: 1800, alt: "Creador de loops cinematográficos con el estilo Luz de gloria y sus capas" },
  },
  {
    id: "marca",
    icon: Brush,
    eyebrow: "Kit de marca",
    title: "Todo lo que se proyecta se ve como tu iglesia",
    text: "Definí colores, tipografías y logos una vez. Las letras, la Biblia y los anuncios los toman solos, y la licencia CCLI aparece al pie cuando corresponde.",
    points: ["Paleta, tipografías y logos", "Estilos por tipo de diapositiva", "Licencia CCLI en la última diapositiva"],
    img: { src: "/landing/marca.webp", w: 2880, h: 1800, alt: "Ajustes del kit de marca con vista previa de diapositivas" },
  },
  {
    id: "transiciones",
    icon: Wand2,
    eyebrow: "Transiciones",
    title: "Cambios suaves, nunca un salto brusco",
    text: "Elegí la transición general de la salida, una distinta para cada canción o incluso para una sola diapositiva, con su duración y su curva.",
    points: ["Corte, fundido, disolver y por negro", "Zoom, deslizar y desenfoque en Premium", "Animación de entrada del texto"],
    img: { src: "/landing/transiciones.webp", w: 1200, h: 1580, alt: "Panel de transición de la salida con tipos y duración" },
    layout: "portrait",
  },
  {
    id: "escenario",
    icon: MonitorPlay,
    eyebrow: "Escenario",
    title: "Los músicos saben qué viene, sin mirar atrás",
    text: "Una pantalla para el escenario con la diapositiva actual en grande, la siguiente y el reloj. Se abre en cualquier monitor o televisor.",
    points: ["Actual, siguiente y hora", "Letras grandes y de alto contraste", "Se actualiza al instante"],
    img: { src: "/landing/escenario.webp", w: 2880, h: 1800, alt: "Pantalla de escenario con la diapositiva actual y la siguiente" },
    layout: "monitor",
  },
  {
    id: "remoto",
    icon: Smartphone,
    eyebrow: "Control remoto",
    title: "Pasá las diapositivas desde el celular",
    text: "El pastor o el líder de alabanza pueden avanzar, ocultar el texto o poner negro desde su teléfono, estén donde estén en el salón.",
    points: ["Anterior y siguiente bien grandes", "Ver lo que viene a continuación", "Texto, negro, logo y limpiar"],
    img: { src: "/landing/remoto.webp", w: 780, h: 1688, alt: "Control remoto en un celular con botones de anterior y siguiente" },
    layout: "phone",
  },
];

const SHOTS = MODULES.map((m) => ({ src: m.img.src, w: m.img.w, h: m.img.h, alt: m.img.alt, title: m.eyebrow }));

const WHERE = ["Windows", "Mac", "Chromebook", "Tablet y celular", "Sin conexión", "Español · English · Português", "Salida, escenario y control remoto", "Kit de marca", "Loops cinematográficos", "Transiciones", "Licencia CCLI"];
const FORMATS = ["ProPresenter 6 y 7", "EasyWorship", "OpenLyrics", "OpenSong", "ChordPro", "FreeShow", "Holyrics", "SongSelect", "Zefania XML", "OSIS", "USFM y USX", "CSV y JSON"];

const STATS = [
  { value: 1900, suffix: "+", label: "tipografías de Google" },
  { value: 12, suffix: "", label: "estilos de loops cinematográficos" },
  { value: 3, suffix: "", label: "Biblias incluidas, y podés importar más" },
  { value: 10, suffix: "", label: "formatos de canciones para importar" },
];

const FAQ = [
  {
    q: "¿Tengo que instalar algo?",
    a: "No. Mediahub funciona en Chrome, Edge o Safari, en Windows, Mac o Chromebook. Si querés, lo instalás como aplicación desde el navegador con un clic.",
  },
  {
    q: "¿Funciona si se corta internet en medio del culto?",
    a: "Sí. Las canciones, la Biblia y tus medios quedan guardados en el equipo. Podés proyectar sin conexión y los cambios se sincronizan cuando vuelve internet.",
  },
  {
    q: "¿Puedo traer mis canciones de ProPresenter o EasyWorship?",
    a: "Sí. El importador lee archivos de ProPresenter 6 y 7, bases de EasyWorship, OpenLyrics, OpenSong, ChordPro, FreeShow, Holyrics y texto copiado de SongSelect. Antes de guardar ves una vista previa de cada canción.",
  },
  {
    q: "¿Puedo usar otra versión de la Biblia?",
    a: "Sí. Además de Reina-Valera 1909, KJV y Bíblia Livre, podés importar versiones en Zefania, OSIS, USFM/USX, OpenSong, JSON o CSV. Antes de guardar ves cuántos libros y versículos trae. Usá solo versiones que tu iglesia tenga derecho a proyectar.",
  },
  {
    q: "¿Cómo conecto el proyector?",
    a: "Tocá «Abrir salida»: se abre una ventana que llevás a la segunda pantalla y ponés en pantalla completa. El escenario y el control remoto se abren igual, en otra pantalla o en el celular.",
  },
  {
    q: "¿Qué pasa con los derechos de las letras?",
    a: "Cargá el número de licencia CCLI de tu iglesia y Mediahub lo muestra al pie de la última diapositiva de cada canción. Proyectar letras con derechos sigue siendo responsabilidad de cada iglesia.",
  },
  {
    q: "¿El plan gratuito es para siempre?",
    a: "Sí. Free no vence ni pide tarjeta. Cuando tu equipo necesite más, pasás a Premium o Pro y podés volver a Free cuando quieras.",
  },
  {
    q: "¿Quién puede ver los datos de mi iglesia?",
    a: "Solo las personas que invitás a tu espacio. Cada iglesia tiene sus datos separados y entrás con tu cuenta de Google, sin contraseñas nuevas.",
  },
];

const TESTIMONIALS = [
  {
    quote: "Antes tardábamos una hora en preparar las letras del domingo. Ahora el servicio queda listo el sábado en diez minutos.",
    who: "Laura",
    role: "Equipo de medios",
  },
  {
    quote: "Se cortó la luz del router a mitad de la alabanza y nadie se dio cuenta. Siguió proyectando como si nada.",
    who: "Andrés",
    role: "Operador de sonido y proyección",
  },
  {
    quote: "Paso las diapositivas desde el celular mientras predico. Ya no tengo que hacerle señas a nadie.",
    who: "Pastor Daniel",
    role: "Iglesia local",
  },
];

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://mediahub-iglesias.netlify.app";

const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Mediahub",
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web, Windows, macOS, ChromeOS, Android, iOS",
    description: DESCRIPTION,
    url: SITE,
    inLanguage: "es",
    offers: [
      { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
      { "@type": "Offer", name: "Premium", price: "8", priceCurrency: "USD" },
      { "@type": "Offer", name: "Pro", price: "20", priceCurrency: "USD" },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  },
];

const NAV = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#funciones", label: "Funciones" },
  { href: "#precios", label: "Precios" },
  { href: "#preguntas", label: "Preguntas" },
];

function SectionHead({ eyebrow, title, text, id }: { eyebrow: string; title: string; text?: string; id?: string }) {
  return (
    <div className="reveal mx-auto max-w-2xl text-center">
      <p className="label-tech text-sand">{eyebrow}</p>
      <h2 id={id} className="font-display mt-3 text-balance text-4xl leading-[1.05] sm:text-5xl">
        {title}
      </h2>
      {text ? <p className="mt-4 text-pretty text-lg text-muted">{text}</p> : null}
    </div>
  );
}

function ModuleRow({ m, index, flip }: { m: Module; index: number; flip: boolean }) {
  const Icon = m.icon;
  const image = (className: string, sizes: string) => <Image src={m.img.src} width={m.img.w} height={m.img.h} alt={m.img.alt} sizes={sizes} quality={85} className={className} />;
  return (
    <article id={m.id} aria-labelledby={`${m.id}-t`} className="grid scroll-mt-24 items-center gap-10 lg:grid-cols-12">
      <div className={cn("stagger", flip ? "lg:order-2 lg:col-span-5" : "lg:col-span-5")}>
        <p className="flex items-center gap-2 text-sm font-semibold text-sand" style={{ ["--i" as string]: 0 }}>
          <span className="flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent">
            <Icon className="size-4" aria-hidden />
          </span>
          {m.eyebrow}
        </p>
        <h3 id={`${m.id}-t`} className="font-display mt-4 text-balance text-3xl leading-tight sm:text-4xl" style={{ ["--i" as string]: 1 }}>
          {m.title}
        </h3>
        <p className="mt-4 text-pretty text-muted" style={{ ["--i" as string]: 2 }}>
          {m.text}
        </p>
        <ul className="mt-6 space-y-2 text-sm" style={{ ["--i" as string]: 3 }}>
          {m.points.map((p) => (
            <li key={p} className="flex items-center gap-2.5">
              <span className="size-1.5 rounded-full bg-orange" aria-hidden />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className={cn("reveal-media", flip ? "lg:order-1 lg:col-span-7" : "lg:col-span-7")}>
        <CaptureButton index={index} label={m.img.alt}>
          {m.layout === "portrait" ? (
            <div className="relative flex justify-center overflow-hidden rounded-3xl border border-border bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--accent)_28%,transparent),transparent_70%)] px-6 pt-10">
              {image("h-[460px] w-auto rounded-t-xl border border-b-0 border-white/10 object-cover object-top shadow-2xl", "(max-width: 1024px) 80vw, 380px")}
            </div>
          ) : m.layout === "phone" ? (
            <div className="flex justify-center rounded-3xl border border-border bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--accent)_28%,transparent),transparent_70%)] py-10">
              <div className="relative rounded-[2.6rem] bg-[linear-gradient(160deg,#3a3650,#15141e)] p-[9px] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.95)] ring-1 ring-white/10">
                <div className="overflow-hidden rounded-[2.05rem] bg-[#0b0a10] pt-8">
                  <span className="absolute left-1/2 top-[17px] h-[20px] w-[78px] -translate-x-1/2 rounded-full bg-black ring-1 ring-white/5" aria-hidden />
                  {image("h-[520px] w-auto", "260px")}
                </div>
              </div>
            </div>
          ) : m.layout === "monitor" ? (
            <div className="mx-auto max-w-[680px]">
              <div className="rounded-[18px] border border-white/10 bg-[linear-gradient(180deg,#2a2836,#15141e)] p-2.5 shadow-[0_40px_90px_-40px_rgb(0_0_0/0.95)]">
                <div className="overflow-hidden rounded-[10px] ring-1 ring-black/60">{image("h-auto w-full", "(max-width: 1024px) 92vw, 660px")}</div>
              </div>
              <div className="mx-auto h-10 w-24 bg-[linear-gradient(180deg,#1e1c2a,#15141e)] [clip-path:polygon(18%_0,82%_0,100%_100%,0_100%)]" aria-hidden />
              <div className="mx-auto h-2 w-56 rounded-full bg-[#1e1c2a] shadow-[0_10px_30px_-8px_rgb(0_0_0/0.9)]" aria-hidden />
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-[0_30px_80px_-40px_rgb(0_0_0/0.9)]">
              {image("h-auto w-full", "(max-width: 1024px) 100vw, 720px")}
            </div>
          )}
        </CaptureButton>
      </div>
    </article>
  );
}

/** Título de la portada: aparece palabra por palabra. */
function HeroTitle() {
  const words = [
    ...["El", "culto", "en", "pantalla,"].map((w) => ({ w, accent: false })),
    ...["sin", "estrés."].map((w) => ({ w, accent: true })),
  ];
  // El espacio va entre las palabras (dentro de un inline-block se perdería).
  return words.flatMap(({ w, accent }, i) => [
    i > 0 ? " " : null,
    <span key={w} className={cn("word-in", accent && "text-gradient")} style={{ ["--i" as string]: i }}>
      {w}
    </span>,
  ]);
}

function Marquee({ items, duration, reverse }: { items: string[]; duration: number; reverse?: boolean }) {
  const row = (hidden: boolean) =>
    items.map((t) => (
      <li key={`${hidden ? "b" : "a"}-${t}`} aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-3 pr-10">
        <span className="size-1.5 rounded-full bg-accent/70" aria-hidden />
        {t}
      </li>
    ));
  return (
    <div className="marquee overflow-hidden">
      <ul className={cn("marquee-track", reverse && "reverse")} style={{ ["--dur" as string]: `${duration}s` }}>
        {row(false)}
        {row(true)}
      </ul>
    </div>
  );
}

export default function Home() {
  return (
    <div className="relative overflow-x-clip bg-bg">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-white">
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-40 border-b border-transparent bg-bg/80 backdrop-blur-md supports-[backdrop-filter]:bg-bg/60">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-6">
          <Link href="/" aria-label="Mediahub, inicio">
            <Wordmark />
          </Link>
          <nav aria-label="Secciones" className="hidden items-center gap-7 text-sm text-muted md:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="transition-colors hover:text-fg">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm text-muted transition-colors hover:text-fg sm:block">
              Entrar
            </Link>
            <GoogleCta label="Empezar gratis" size="sm" showIcon={false} className="px-4" />
          </div>
        </div>
      </header>

      <main id="contenido">
        <CaptureGallery shots={SHOTS}>
        {/* Portada */}
        <section aria-labelledby="hero-t" className="relative">
          <div className="hero-glow pointer-events-none absolute -top-48 left-1/2 h-[640px] w-[1100px] -translate-x-1/2 rounded-full" aria-hidden />
          <HeroSpotlight />
          <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-16 sm:pt-24">
            <div className="hero-in mx-auto max-w-3xl text-center">
              <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-[12px] font-medium text-muted">
                <LogoMark className="size-4" /> Proyección para iglesias · en el navegador
              </p>
              <h1 id="hero-t" className="font-display mt-6 text-balance text-5xl leading-[1.02] sm:text-7xl">
                <HeroTitle />
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-muted sm:text-xl">
                Letras, Biblia, anuncios y fondos en movimiento en una sola cabina. Funciona sin internet y tu equipo la aprende en una tarde.
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Magnetic>
                  <GoogleCta className="cta-shine px-7" />
                </Magnetic>
                <Link
                  href="#como-funciona"
                  className="press inline-flex h-12 items-center rounded-full border border-border px-6 text-base text-fg transition-colors hover:bg-surface-2"
                >
                  Ver cómo funciona
                </Link>
              </div>
              <p className="mt-4 text-[13px] text-muted">Gratis para siempre · sin tarjeta · en español</p>
            </div>
            <div className="hero-in-late hero-tilt mx-auto mt-16 max-w-6xl">
              <div className="hero-tilt-card">
                <HeroCabin />
              </div>
            </div>
          </div>
        </section>

        {/* Cinta de funciones y formatos */}
        <section aria-label="Dónde funciona y qué formatos lee" className="space-y-3 border-y border-border bg-surface/40 py-5 text-sm text-muted">
          <Marquee items={WHERE} duration={46} />
          <Marquee items={FORMATS} duration={56} reverse />
        </section>

        {/* Cómo funciona */}
        <section id="como-funciona" aria-labelledby="como-t" className="scroll-mt-20 py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-6">
            <SectionHead id="como-t" eyebrow="Cómo funciona" title="Del sábado al domingo en cuatro pasos" text="Sin cursos ni manuales: lo que ya hacés cada semana, más ordenado." />
            <ol className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                return (
                  <li key={s.title} className="reveal relative rounded-2xl border border-border bg-surface p-6 transition-[transform,box-shadow] duration-300">
                    <span className="absolute right-5 top-4 font-display text-5xl text-white/5" aria-hidden>
                      {i + 1}
                    </span>
                    <span className="flex size-11 items-center justify-center rounded-full btn-brand">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h3 className="mt-5 text-lg font-bold">
                      <span className="sr-only">Paso {i + 1}: </span>
                      {s.title}
                    </h3>
                    <p className="mt-2 text-sm text-muted">{s.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* En números */}
        <section aria-label="Mediahub en números" className="section-line cv-auto px-6 pb-24 pt-16 sm:pb-32">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden rounded-3xl border border-border bg-border lg:grid-cols-4">
            {STATS.map((st, i) => (
              <div key={st.label} className="stagger bg-surface px-6 py-9 text-center" style={{ ["--i" as string]: i }}>
                <dt className="sr-only">{st.label}</dt>
                <dd className="font-display text-5xl text-gradient sm:text-6xl">
                  <CountUp value={st.value} suffix={st.suffix} />
                </dd>
                <dd className="mt-2 text-sm text-muted">{st.label}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Funciones */}
        <section id="funciones" aria-labelledby="funciones-t" className="section-line section-tint scroll-mt-20 py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-6">
            <SectionHead id="funciones-t" eyebrow="Funciones" title="Todo lo que se proyecta, en un solo lugar" text="Capturas reales de Mediahub, tal como lo vas a usar." />
            <nav aria-label="Funciones" className="mt-10 flex flex-wrap justify-center gap-2">
              {[...MODULES.map((m) => ({ id: m.id, l: m.eyebrow })), { id: "offline", l: "Sin conexión" }, { id: "ia", l: "IA" }].map((m) => (
                <a key={m.id} href={`#${m.id}`} className="press rounded-full border border-border bg-surface px-4 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-fg">
                  {m.l}
                </a>
              ))}
            </nav>
            <div className="mt-20 space-y-28">
              {MODULES.map((m, i) => (
                <div key={m.id} className="cv-auto [contain-intrinsic-size:auto_640px]">
                  <ModuleRow m={m} index={i} flip={i % 2 === 1} />
                </div>
              ))}
            </div>

            <div className="mt-28 grid gap-5 lg:grid-cols-2">
              <article id="offline" aria-labelledby="offline-t" className="reveal scroll-mt-24 overflow-hidden rounded-3xl border border-border bg-surface p-8 sm:p-10">
                <p className="flex items-center gap-2 text-sm font-semibold text-sand">
                  <span className="flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent"><CloudOff className="size-4" aria-hidden /></span>
                  Sin conexión
                </p>
                <h3 id="offline-t" className="font-display mt-4 text-3xl leading-tight">Si se cae internet, el culto sigue</h3>
                <p className="mt-4 text-muted">
                  Mediahub guarda todo en el equipo: canciones, Biblia, fondos y servicios. Proyectás igual, y cuando vuelve la conexión los cambios se sincronizan con el resto del equipo.
                </p>
                <div className="mt-8 space-y-2.5" aria-hidden>
                  {[
                    { l: "Sin conexión · proyectando", c: "bg-orange" },
                    { l: "Cambios guardados en este equipo", c: "bg-sand" },
                    { l: "Conectado · todo sincronizado", c: "bg-ok" },
                  ].map((r, i) => (
                    <div key={r.l} className="offline-row flex items-center gap-3 rounded-full border border-border bg-bg px-4 py-2.5 text-sm" style={{ animationDelay: `${i * 1.2}s` }}>
                      <span className={`size-2 rounded-full ${r.c}`} />
                      {r.l}
                    </div>
                  ))}
                </div>
              </article>
              <article id="ia" aria-labelledby="ia-t" className="reveal scroll-mt-24 relative overflow-hidden rounded-3xl border border-accent/40 bg-[radial-gradient(120%_120%_at_100%_0%,color-mix(in_oklab,var(--accent)_30%,transparent),transparent_60%),var(--surface)] p-8 sm:p-10">
                <span className="absolute right-6 top-6 rounded-full border border-orange/40 bg-orange/10 px-3 py-1 text-[12px] font-semibold text-orange">Próximamente</span>
                <p className="flex items-center gap-2 text-sm font-semibold text-sand">
                  <span className="flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent"><Sparkles className="size-4" aria-hidden /></span>
                  IA
                </p>
                <h3 id="ia-t" className="font-display mt-4 text-3xl leading-tight">Una mano extra para el equipo de medios</h3>
                <p className="mt-4 text-muted">
                  Estamos preparando funciones de IA para ahorrarte el trabajo repetitivo. Las claves y los modelos corren siempre en nuestros servidores, nunca en tu navegador.
                </p>
                <ul className="mt-8 grid gap-2.5 text-sm sm:grid-cols-2">
                  {["Armar el servicio a partir del tema", "Traducir las letras en vivo", "Separar una letra pegada en secciones", "Sugerir fondos y colores"].map((t) => (
                    <li key={t} className="rounded-2xl border border-border bg-bg/60 px-4 py-3">{t}</li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* Precios */}
        <section id="precios" aria-labelledby="precios-t" className="scroll-mt-20 section-line cv-auto py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-6">
            <SectionHead id="precios-t" eyebrow="Precios" title="Empezá gratis y crecé cuando lo necesites" text="Un precio por iglesia, no por pantalla ni por computadora." />
            <div className="reveal mt-12">
              <Pricing />
            </div>
            <p className="mt-8 text-center text-[13px] text-muted">
              Precios en dólares. Los pagos con tarjeta y Mercado Pago se habilitan en breve; mientras tanto, todas las iglesias empiezan en Free.
            </p>
          </div>
        </section>

        {/* Testimonios */}
        <section aria-labelledby="testimonios-t" className="section-line cv-auto py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-6">
            <SectionHead id="testimonios-t" eyebrow="Testimonios de ejemplo" title="Lo que buscamos que digan los equipos" text="Estos testimonios son ilustrativos: los vamos a reemplazar por los de las primeras iglesias que usen Mediahub." />
            <ul className="mt-14 grid gap-5 md:grid-cols-3">
              {TESTIMONIALS.map((t) => (
                <li key={t.who} className="reveal flex flex-col rounded-2xl border border-dashed border-border bg-surface p-7">
                  <span className="self-start rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Ejemplo</span>
                  <blockquote className="mt-5 flex-1 text-pretty text-lg leading-relaxed">“{t.quote}”</blockquote>
                  <p className="mt-6 text-sm">
                    <span className="font-semibold">{t.who}</span>
                    <span className="text-muted"> · {t.role}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Preguntas */}
        <section id="preguntas" aria-labelledby="preguntas-t" className="scroll-mt-20 section-line cv-auto py-24 sm:py-32">
          <div className="mx-auto max-w-3xl px-6">
            <SectionHead id="preguntas-t" eyebrow="Preguntas frecuentes" title="Lo que todos preguntan antes de empezar" />
            <div className="mt-12 divide-y divide-border rounded-2xl border border-border bg-surface">
              {FAQ.map((f) => (
                <details key={f.q} className="faq group px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left font-semibold">
                    {f.q}
                    <Plus className="size-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-45" aria-hidden />
                  </summary>
                  <p className="pb-5 text-pretty text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Llamado final */}
        <section aria-labelledby="final-t" className="cv-auto px-6 pb-24">
          <div className="reveal relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-accent/40 px-8 py-16 text-center sm:py-20">
            <div className="hero-glow pointer-events-none absolute inset-0 opacity-70" aria-hidden />
            <div className="relative">
              <LogoMark className="mx-auto size-12" />
              <h2 id="final-t" className="font-display mx-auto mt-6 max-w-2xl text-balance text-4xl leading-tight sm:text-5xl">
                Este domingo, proyectá con Mediahub
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-muted">Creá tu espacio en un minuto. Tenés un servicio de ejemplo esperándote.</p>
              <div className="mt-8 flex justify-center">
                <Magnetic>
                  <GoogleCta className="cta-shine px-7" />
                </Magnetic>
              </div>
            </div>
          </div>
        </section>
        </CaptureGallery>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Wordmark />
            <p className="max-w-xs text-sm text-muted">La cabina de proyección para iglesias de habla hispana. En la nube y sin conexión.</p>
          </div>
          <nav aria-label="Producto" className="text-sm">
            <p className="label-tech">Producto</p>
            <ul className="mt-4 space-y-2.5 text-muted">
              <li><a href="#funciones" className="hover:text-fg">Funciones</a></li>
              <li><a href="#precios" className="hover:text-fg">Precios</a></li>
              <li><a href="#preguntas" className="hover:text-fg">Preguntas frecuentes</a></li>
            </ul>
          </nav>
          <nav aria-label="Funciones destacadas" className="text-sm">
            <p className="label-tech">Funciones</p>
            <ul className="mt-4 space-y-2.5 text-muted">
              <li><a href="#letras" className="hover:text-fg">Letras</a></li>
              <li><a href="#biblia" className="hover:text-fg">Biblia</a></li>
              <li><a href="#loops" className="hover:text-fg">Loops</a></li>
              <li><a href="#remoto" className="hover:text-fg">Control remoto</a></li>
            </ul>
          </nav>
          <nav aria-label="Cuenta" className="text-sm">
            <p className="label-tech">Cuenta</p>
            <ul className="mt-4 space-y-2.5 text-muted">
              <li><Link href="/login" className="hover:text-fg">Entrar</Link></li>
              <li><Link href="/app" className="hover:text-fg">Abrir la cabina</Link></li>
            </ul>
          </nav>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto max-w-7xl px-6 py-6 text-[13px] text-muted">© 2026 Mediahub. ProPresenter, EasyWorship, SongSelect y CCLI son marcas de sus respectivos dueños.</p>
        </div>
      </footer>
    </div>
  );
}
