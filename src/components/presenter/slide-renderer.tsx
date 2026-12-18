"use client";

import { useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import { AnimatedLines, BackgroundTransition, TransitionLayer } from "@/components/presenter/transition-layer";
import { DEFAULT_TRANSITION, effectiveTransition, mergeTransition, type TransitionSpec } from "@/lib/live/transitions";
import { BackgroundLayer, MediaImage } from "@/components/media/background-layer";
import { DEFAULT_KIT, fontStack, resolveColor, type BrandKitData, type TextRole } from "@/lib/brand/kit";
import type { Background, CountdownState, LowerThirdState, OutputOverlay, PlacedSticker, Slide } from "@/lib/live/types";
import { CameraFeed } from "@/components/output/camera-feed";
import { CountdownView } from "@/components/scene/countdown-view";
import { StickerLayer } from "@/components/scene/sticker";
import { DesignLayer } from "@/components/design/design-layer";
import { LowerThirdView } from "@/components/design/lower-third";
import { LogoMark } from "@/components/brand";
import { cn } from "@/lib/utils";
import { countdownTemplate } from "@/lib/scene/countdown";
import { useEnsureFont } from "@/lib/fonts/google";
import { applyLyricStyle, lineBackground } from "@/lib/songs/style";

interface Props {
  slide: Slide | null;
  /** Kit de marca: tipografías, colores y estilos de texto. */
  brand?: BrandKitData;
  blackout?: boolean;
  logo?: boolean;
  clearText?: boolean;
  watermark?: boolean;
  workspaceName?: string;
  animate?: boolean;
  className?: string;
  /** Fondo en vivo (loop o medio). Las diapositivas de anuncio pueden traer el suyo. */
  background?: Background | null;
  /** Dibuja un cuadro fijo del fondo (miniaturas). */
  stillBackground?: boolean;
  /** Transición global (la diapositiva puede traer la suya). Solo se usa con `animate`. */
  transition?: TransitionSpec;
  /** El plan permite transiciones avanzadas y animación de texto. */
  transitionsAdvanced?: boolean;
  /** Cuenta regresiva proyectada (encima del fondo; la de pantalla completa tapa el texto). */
  countdown?: CountdownState | null;
  /** Stickers de la salida (los del anuncio vienen en la diapositiva). */
  stickers?: PlacedSticker[];
  /** Tercio inferior al aire. */
  lowerThird?: LowerThirdState | null;
  /** Salida sobre video: fondo transparente, verde o la cámara, y letras abajo (OBS, letras sobre cámara). */
  overlay?: OutputOverlay | null;
}

/** Estilo CSS de un rol de texto del kit (letras, versículo, referencia, título, anuncio). */
export function roleStyle(brand: BrandKitData, role: TextRole, sizeCqh: number): CSSProperties {
  const st = brand.styles[role];
  const color = resolveColor(st.color, brand.palette);
  return {
    fontFamily: fontStack(st.font === "heading" ? brand.fonts.heading : brand.fonts.body),
    fontSize: `${sizeCqh * st.scale}cqh`,
    fontWeight: st.weight,
    lineHeight: st.lineHeight,
    textTransform: st.uppercase ? "uppercase" : undefined,
    letterSpacing: st.uppercase ? "0.04em" : undefined,
    color,
    textAlign: st.align,
    textShadow: st.shadow ? "0 0.25cqh 1.2cqh rgba(0,0,0,.65)" : undefined,
    WebkitTextStroke: st.outline ? "0.35cqh rgba(0,0,0,.85)" : undefined,
    paintOrder: st.outline ? "stroke fill" : undefined,
  };
}

const JUSTIFY = { top: "justify-start", center: "justify-center", bottom: "justify-end" } as const;

/**
 * El mismo componente dibuja miniaturas, vista previa y la salida del proyector,
 * así lo que ve el operador es exactamente lo que se proyecta.
 * Usa unidades de contenedor (cqh) para escalar el texto a cualquier tamaño.
 */
export function SlideRenderer({
  slide,
  brand = DEFAULT_KIT,
  blackout,
  logo,
  clearText,
  watermark,
  workspaceName,
  animate = false,
  className,
  background,
  stillBackground = false,
  transition = DEFAULT_TRANSITION,
  transitionsAdvanced = false,
  countdown = null,
  stickers,
  lowerThird = null,
  overlay = null,
}: Props) {
  const keyed = overlay ? overlay.bg !== "normal" : false;
  const lowerLyrics = overlay?.lyrics === "lower";
  const reducedMotion = useReducedMotion() ?? false;
  const spec = effectiveTransition(mergeTransition(transition, slide?.transition), { advanced: transitionsAdvanced, reducedMotion });
  const textAnim = animate ? spec.text : "none";
  const fullCountdown = !!countdown && !blackout && countdownTemplate(countdown.template).mode === "full";
  const showText = !blackout && !logo && !clearText && !fullCountdown && slide;
  const lineCount = Math.max(slide?.lines.length ?? 1, 1);
  const longest = Math.max(...(slide?.lines.map((l) => l.length) ?? [1]), 1);
  const totalChars = slide?.lines.reduce((n, l) => n + l.length, 0) ?? 1;
  const isScripture = slide?.kind === "scripture";
  const role: TextRole = isScripture ? "scripture" : slide?.kind === "title" ? "title" : "lyrics";
  const st = brand.styles[role];
  // Tamaño base: la Biblia escala por área (raíz de los caracteres); las letras por líneas y largo.
  const base = isScripture
    ? Math.max(4.6, Math.min(8.5, Math.sqrt(10500 / Math.max(totalChars, 1))))
    : slide?.kind === "title"
      ? 12
      : Math.max(5.2, Math.min(11, 62 / lineCount, 520 / longest));
  // Letras abajo (sobre cámara u OBS): más chicas para dejar ver la imagen.
  const sizeBase = lowerLyrics && slide?.kind !== "title" ? Math.min(base * 0.62, 6.4) : base;
  const ls = slide?.kind === "lyrics" ? slide.style : undefined;
  useEnsureFont(ls?.font);
  const textStyle = applyLyricStyle(roleStyle(brand, role, sizeBase), ls, sizeBase * st.scale);
  const position = lowerLyrics ? "bottom" : (ls?.position ?? st.position);
  const lineBg = lineBackground(ls);
  const offset = ls?.offsetX || ls?.offsetY ? { transform: `translate(${ls.offsetX ?? 0}cqw, ${ls.offsetY ?? 0}cqh)` } : undefined;
  const ref = brand.styles.reference;

  const isAnnouncement = slide?.kind === "announcement";
  const layout = slide?.layout ?? "text";
  const ann = brand.styles.announcement;
  const annTitle = roleStyle(brand, "announcement", layout === "split" ? 9 : 12);
  const annBody: CSSProperties = {
    fontFamily: fontStack(brand.fonts.body),
    fontSize: `${4.2 * ann.scale}cqh`,
    lineHeight: 1.3,
    color: annTitle.color,
    textShadow: annTitle.textShadow,
  };
  const logoId = brand.logos.light ?? brand.logos.dark ?? null;

  const content = showText && isAnnouncement && slide.design ? (
    <DesignLayer design={slide.design} brand={brand} animate={animate} />
  ) : showText && isAnnouncement ? (
    <div className={cn("flex h-full w-full", layout === "split" ? "flex-row" : "flex-col")}>
      {slide.mediaId && layout !== "text" ? (
        <div className={cn("relative overflow-hidden", layout === "split" ? "h-full w-1/2" : "absolute inset-0")}>
          <MediaImage id={slide.mediaId} className="h-full w-full object-cover" />
        </div>
      ) : null}
      {layout !== "image" || !slide.mediaId ? (
        <div
          className={cn(
            "relative flex flex-1 flex-col gap-[3cqh]",
            JUSTIFY[ann.position],
            layout === "split" || ann.align === "left" ? "items-start text-left" : "items-center text-center",
          )}
          style={{ padding: `${ann.margin}cqh ${ann.margin}cqw` }}
        >
          {slide.lines[0] ? (
            <AnimatedLines lines={[slide.lines[0]]} animation={textAnim} lineClassName="text-balance" lineStyle={{ ...annTitle, textAlign: undefined }} />
          ) : null}
          {slide.subtitle ? (
            <p className="max-w-[60ch] whitespace-pre-line text-pretty opacity-85" style={annBody}>
              {slide.subtitle}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  ) : showText ? (
    <div
      className={cn("flex h-full w-full flex-col items-center", JUSTIFY[position])}
      style={{ padding: lowerLyrics ? `4cqh ${st.margin}cqw ${slide.footer ? 9 : 6}cqh` : `${Math.max(st.margin, 4)}cqh ${st.margin}cqw` }}
    >
      {lowerLyrics && overlay?.bg !== "green" ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[42cqh] bg-[linear-gradient(to_top,rgba(0,0,0,.78),rgba(0,0,0,.45)_55%,transparent)]" data-lower-band />
      ) : null}
      <div style={{ ...textStyle, ...(lowerLyrics ? undefined : offset) }} className={cn("relative w-full", ls?.letterSpacing === undefined && "tracking-tight")} data-slide-text>
        <AnimatedLines lines={slide.lines} animation={textAnim} lineClassName="text-balance" lineStyle={lineBg} />
        {slide.subtitle ? (
          <p className="mt-[2cqh] font-normal opacity-75" style={{ fontSize: `${sizeBase * 0.45}cqh`, fontFamily: fontStack(brand.fonts.body) }}>
            {slide.subtitle}
          </p>
        ) : null}
      </div>
      {slide.footer ? (
        <p
          className={cn("absolute left-0 right-0 px-[4cqw] opacity-80", ref.position === "top" ? "top-0" : "bottom-0")}
          style={{ ...roleStyle(brand, "reference", 2.6), paddingTop: `${ref.margin}cqh`, paddingBottom: `${ref.margin}cqh`, letterSpacing: ref.uppercase ? "0.12em" : undefined }}
        >
          {slide.footer}
        </p>
      ) : null}
    </div>
  ) : logo && !blackout ? (
    <div className="flex h-full w-full flex-col items-center justify-center gap-[3cqh]">
      {logoId ? (
        <MediaImage id={logoId} className="max-h-[42cqh] max-w-[60cqw] object-contain" />
      ) : (
        <span className="text-white">
          <LogoMark className="h-[20cqh] w-[20cqh]" signal={brand.palette.primary} />
        </span>
      )}
      {workspaceName && !logoId ? (
        <p style={{ fontSize: "7cqh", fontFamily: fontStack(brand.fonts.heading), color: brand.palette.text }} className="tracking-wide">
          {workspaceName}
        </p>
      ) : null}
    </div>
  ) : null;

  // Sobre video, solo los anuncios con fondo propio lo muestran; el resto deja ver la cámara o el programa.
  const bgShown = blackout || logo ? null : keyed ? (showText && isAnnouncement ? (slide?.background ?? null) : null) : (slide?.background ?? background);
  const rootBg = keyed ? (overlay?.bg === "green" ? "#00b140" : overlay?.bg === "camera" ? "#000" : "transparent") : blackout ? "#000" : brand.palette.background;
  const key = blackout ? "black" : logo ? "logo" : clearText || !slide ? "empty" : slide.id;

  return (
    <div
      className={cn("relative aspect-video w-full overflow-hidden select-none [container-type:size]", className)}
      style={{ background: rootBg }}
      aria-live="polite"
      data-overlay={keyed ? overlay?.bg : undefined}
    >
      {overlay?.bg === "camera" && !blackout ? <CameraFeed deviceId={overlay.camera} className="absolute inset-0" /> : null}
      {animate ? (
        <BackgroundTransition spec={spec} bgKey={bgShown?.id ?? "none"}>
          <BackgroundLayer background={bgShown} still={stillBackground} />
        </BackgroundTransition>
      ) : (
        <BackgroundLayer key={bgShown?.id ?? "none"} background={bgShown} still={stillBackground} />
      )}
      {animate ? (
        <TransitionLayer spec={spec} contentKey={key}>
          {content}
        </TransitionLayer>
      ) : (
        <div className="absolute inset-0">{content}</div>
      )}
      {!blackout && !logo && !fullCountdown ? <StickerLayer key={slide?.id ?? "none"} stickers={showText && !slide?.design ? slide?.stickers : undefined} animate={animate} /> : null}
      {!blackout ? <StickerLayer stickers={stickers} animate={animate} /> : null}
      {!blackout ? <LowerThirdView state={lowerThird} brand={brand} animate={animate} /> : null}
      {countdown && !blackout ? <CountdownView countdown={countdown} brand={brand} still={!animate} /> : null}
      {brand.logos.watermark && !blackout && !logo ? (
        <MediaImage id={brand.logos.watermark} className="pointer-events-none absolute right-[2.5cqw] top-[3cqh] h-[7cqh] w-auto object-contain opacity-50" />
      ) : null}
      {watermark && !blackout ? (
        <span className="absolute bottom-[2cqh] right-[2cqw] font-semibold text-white/35" style={{ fontSize: "2cqh" }}>
          Mediahub
        </span>
      ) : null}
    </div>
  );
}
