"use client";

const DIGITS = "0123456789";

/** Número cuyas cifras ruedan como un contador mecánico cuando cambia el valor. */
export function RollingNumber({ value, className, testId }: { value: string; className?: string; testId?: string }) {
  const chars = value.split("");
  return (
    <span className={className} data-testid={testId}>
      <span className="sr-only" data-value>
        {value}
      </span>
      <span aria-hidden className="inline-flex">
        {chars.map((c, i) => {
          // La clave cuenta desde la derecha: las unidades siguen siendo la misma columna.
          const key = chars.length - i;
          if (!DIGITS.includes(c)) return <span key={`s${key}`}>{c === " " ? "\u00a0" : c}</span>;
          return (
            <span key={key} className="roll-digit">
              <span className="roll-strip" style={{ transform: `translateY(-${Number(c) * 1.15}em)` }}>
                {DIGITS.split("").map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
