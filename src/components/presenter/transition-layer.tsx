"use client";

import { AnimatePresence, motion, type TargetAndTransition, type Transition } from "framer-motion";
import { useState, type CSSProperties, type ReactNode } from "react";
import { easingCurve, TYPEWRITER_MAX_CHARS, type TextAnimation, type TransitionSpec } from "@/lib/live/transitions";

interface Variant {
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  exit: TargetAndTransition;
}

/** Cómo entra la diapositiva nueva y cómo sale la anterior. Solo opacidad, transform, filtro y recorte (GPU). */
function variantFor(spec: TransitionSpec): Variant {
  const d = spec.duration;
  switch (spec.kind) {
    case "cut":
      return { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0 } } };
    case "dissolve":
      // La anterior queda debajo hasta que la nueva termina de aparecer.
      return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: d * 0.5, delay: d * 0.5 } } };
    case "through-black":
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: d / 2, delay: d / 2 } },
        exit: { opacity: 0, transition: { duration: d / 2 } },
      };
    case "slide":
      return { initial: { x: "100%" }, animate: { x: "0%" }, exit: { opacity: 0, transition: { duration: d * 0.4 } } };
    case "push":
      return { initial: { x: "100%" }, animate: { x: "0%" }, exit: { x: "-100%" } };
    case "zoom":
      return { initial: { opacity: 0, scale: 1.12 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.94 } };
    case "blur":
      return {
        initial: { opacity: 0, filter: "blur(2.5cqh)" },
        animate: { opacity: 1, filter: "blur(0cqh)" },
        exit: { opacity: 0, filter: "blur(2.5cqh)" },
      };
    case "wipe":
      return {
        initial: { clipPath: "inset(0% 100% 0% 0%)" },
        animate: { clipPath: "inset(0% 0% 0% 0%)" },
        // La anterior se recorta al mismo ritmo: nunca se ven los dos textos encimados.
        exit: { clipPath: "inset(0% 0% 0% 100%)" },
      };
    default:
      return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };
  }
}

export function transitionTiming(spec: TransitionSpec): Transition {
  const ease = easingCurve(spec.easing);
  return { duration: spec.kind === "cut" ? 0 : spec.duration, ease };
}

const withTiming = (target: TargetAndTransition, spec: TransitionSpec): TargetAndTransition => ({
  ...target,
  transition: { ...transitionTiming(spec), ...(target.transition as Transition | undefined) },
});

const VARIANTS = {
  initial: (spec: TransitionSpec) => variantFor(spec).initial,
  animate: (spec: TransitionSpec) => withTiming(variantFor(spec).animate, spec),
  exit: (spec: TransitionSpec) => withTiming(variantFor(spec).exit, spec),
};

/**
 * Capa que cambia su contenido con la transición elegida. `contentKey` distinto = diapositiva nueva.
 * "A través de negro" oscurece también el fondo con un velo que sube y baja.
 */
export function TransitionLayer({ spec, contentKey, children }: { spec: TransitionSpec; contentKey: string; children: ReactNode }) {
  const [firstKey] = useState(contentKey);
  return (
    <>
      {spec.kind === "through-black" && contentKey !== firstKey ? (
        <motion.div
          key={`veil:${contentKey}`}
          className="pointer-events-none absolute inset-0 z-10 bg-black"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: spec.duration, times: [0, 0.5, 1], ease: "easeInOut" }}
        />
      ) : null}
      {/* `custom` hace que la diapositiva que sale use la transición NUEVA, no la con la que entró. */}
      <AnimatePresence mode={spec.kind === "through-black" ? "wait" : "sync"} initial={false} custom={spec}>
        <motion.div
          key={contentKey}
          data-transition={spec.kind}
          className="absolute inset-0 will-change-[opacity,transform]"
          custom={spec}
          variants={VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

/** Fondo con fundido propio: si el fondo no cambia, sigue corriendo sin reiniciarse. */
export function BackgroundTransition({ spec, bgKey, children }: { spec: TransitionSpec; bgKey: string; children: ReactNode }) {
  return (
    <AnimatePresence initial={false} custom={spec}>
      <motion.div key={bgKey} className="absolute inset-0" custom={spec} variants={BG_VARIANTS} initial="initial" animate="animate" exit="exit">
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

const bgDuration = (spec: TransitionSpec) => (spec.kind === "cut" ? 0 : Math.max(spec.duration, 0.3));
const BG_VARIANTS = {
  initial: { opacity: 0 },
  animate: (spec: TransitionSpec): TargetAndTransition => ({ opacity: 1, transition: { duration: bgDuration(spec), ease: "easeOut" } }),
  exit: (spec: TransitionSpec): TargetAndTransition => ({ opacity: 0, transition: { duration: bgDuration(spec) * 0.5, delay: bgDuration(spec) * 0.5 } }),
};

/** Retardo entre piezas de texto, acotado para que nada tarde más de ~2,5 s en aparecer. */
function stagger(kind: TextAnimation, pieces: number): number {
  const base = kind === "lines" ? 0.28 : kind === "words" ? 0.07 : kind === "typewriter" ? 0.03 : 0;
  if (pieces <= 1 || base === 0) return 0;
  return Math.min(base, 2.5 / pieces);
}

/**
 * Líneas de texto con animación de entrada. Divide en líneas, palabras o letras según el tipo.
 * La máquina de escribir pasa a palabras si el texto es largo (versículos).
 */
export function AnimatedLines({
  lines,
  animation,
  delay = 0,
  lineClassName,
  lineStyle,
}: {
  lines: string[];
  animation: TextAnimation;
  delay?: number;
  lineClassName?: string;
  lineStyle?: CSSProperties;
}) {
  const total = lines.reduce((n, l) => n + l.length, 0);
  const mode: TextAnimation = animation === "typewriter" && total > TYPEWRITER_MAX_CHARS ? "words" : animation;

  if (mode === "none") {
    return (
      <>
        {lines.map((line, i) => (
          <p key={i} className={lineClassName} style={lineStyle}>
            {line}
          </p>
        ))}
      </>
    );
  }

  if (mode === "rise" || mode === "scale") {
    return (
      <motion.div
        initial={mode === "rise" ? { opacity: 0, y: "3cqh" } : { opacity: 0, scale: 0.92 }}
        animate={mode === "rise" ? { opacity: 1, y: "0cqh" } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
      >
        {lines.map((line, i) => (
          <p key={i} className={lineClassName} style={lineStyle}>
            {line}
          </p>
        ))}
      </motion.div>
    );
  }

  if (mode === "lines") {
    const step = stagger("lines", lines.length);
    return (
      <>
        {lines.map((line, i) => (
          <motion.p
            key={i}
            className={lineClassName}
            style={lineStyle}
            initial={{ opacity: 0, y: "1.5cqh" }}
            animate={{ opacity: 1, y: "0cqh" }}
            transition={{ duration: 0.45, delay: delay + i * step, ease: [0.16, 1, 0.3, 1] }}
          >
            {line}
          </motion.p>
        ))}
      </>
    );
  }

  // Palabra por palabra o letra por letra: un solo contador para que el ritmo siga entre líneas.
  const byChar = mode === "typewriter";
  const pieceCount = byChar ? total : lines.reduce((n, l) => n + l.split(/\s+/).filter(Boolean).length, 0);
  const step = stagger(mode, pieceCount);
  let n = 0;
  return (
    <>
      {lines.map((line, i) => {
        const pieces = byChar ? Array.from(line) : line.split(/(\s+)/);
        return (
          <p key={i} className={lineClassName} style={lineStyle}>
            {pieces.map((piece, j) => {
              if (!byChar && /^\s+$/.test(piece)) return piece;
              const at = n++;
              return (
                <motion.span
                  key={j}
                  className="inline-block whitespace-pre"
                  initial={byChar ? { opacity: 0 } : { opacity: 0, y: "0.6cqh" }}
                  animate={byChar ? { opacity: 1 } : { opacity: 1, y: "0cqh" }}
                  transition={{ duration: byChar ? 0.01 : 0.35, delay: delay + at * step, ease: "easeOut" }}
                >
                  {piece}
                </motion.span>
              );
            })}
          </p>
        );
      })}
    </>
  );
}
