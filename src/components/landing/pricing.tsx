"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { GoogleCta } from "./google-cta";
import { RollingNumber } from "./rolling-number";

type Tier = {
  id: "free" | "premium" | "pro";
  name: string;
  monthly: number;
  yearly: number;
  pitch: string;
  features: string[];
  cta: string;
  featured?: boolean;
};

const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    monthly: 0,
    yearly: 0,
    pitch: "Para empezar a proyectar este domingo.",
    features: [
      "1 operador",
      "Hasta 50 canciones",
      "2 versiones de la Biblia (una puede ser importada)",
      "Servicios con secciones y carpetas",
      "Transiciones básicas y kit de marca",
      "Funciona sin internet",
      "500 MB para tus medios",
    ],
    cta: "Empezar gratis con Google",
  },
  {
    id: "premium",
    name: "Premium",
    monthly: 8,
    yearly: 80,
    pitch: "Para el equipo de medios de cada semana.",
    features: [
      "Hasta 5 miembros del equipo",
      "Canciones ilimitadas",
      "Todas las Biblias, también las que importes",
      "Anuncios en rotación",
      "Loops cinematográficos",
      "Pantalla de escenario y control remoto",
      "Transiciones con movimiento y animación de texto",
      "Sin marca de agua · 10 GB",
    ],
    cta: "Elegir Premium",
    featured: true,
  },
  {
    id: "pro",
    name: "Pro",
    monthly: 20,
    yearly: 200,
    pitch: "Para varias sedes o equipos grandes.",
    features: [
      "Todo lo de Premium",
      "Miembros y espacios ilimitados",
      "Varias sedes",
      "Exportar loops en 4K",
      "Funciones de IA (cuando lleguen)",
      "Soporte prioritario",
      "100 GB para tus medios",
    ],
    cta: "Elegir Pro",
  },
];

function money(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
}

export function Pricing() {
  const [yearly, setYearly] = useState(false);
  return (
    <div>
      <div className="flex justify-center">
        <div role="group" aria-label="Período de facturación" className="inline-flex rounded-full border border-border bg-surface p-1 text-sm">
          {[
            { v: false, l: "Mensual" },
            { v: true, l: "Anual" },
          ].map((o) => (
            <button
              key={o.l}
              type="button"
              aria-pressed={yearly === o.v}
              onClick={() => setYearly(o.v)}
              className={cn(
                "press rounded-full px-5 py-2 font-medium transition-colors",
                yearly === o.v ? "bg-accent text-white" : "text-muted hover:text-fg",
              )}
            >
              {o.l}
              {o.v ? <span className={cn("ml-2 rounded-full px-2 py-0.5 text-[11px]", yearly ? "bg-white/20" : "bg-orange/15 text-orange")}>2 meses gratis</span> : null}
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-10 grid gap-5 lg:grid-cols-3">
        {TIERS.map((t) => {
          const price = yearly ? t.yearly : t.monthly;
          return (
            <li
              key={t.id}
              className={cn(
                "relative flex flex-col rounded-2xl border p-7",
                t.featured ? "border-accent/60 bg-[color-mix(in_oklab,var(--accent)_10%,var(--surface))] shadow-[0_30px_80px_-40px_rgb(110_75_255/0.7)]" : "border-border bg-surface",
              )}
            >
              {t.featured ? (
                <span className="btn-brand absolute -top-3 left-7 rounded-full px-3 py-1 text-[11px] font-semibold">La más elegida</span>
              ) : null}
              <h3 className="text-lg font-bold">{t.name}</h3>
              <p className="mt-1 text-sm text-muted">{t.pitch}</p>
              <p className="mt-6 flex items-end gap-1.5">
                <RollingNumber value={`USD ${money(price)}`} className="font-display text-5xl" testId={`price-${t.id}`} />
                <span className="pb-1.5 text-sm text-muted">{price === 0 ? "para siempre" : yearly ? "/ año" : "/ mes"}</span>
              </p>
              <p className="mt-1 h-5 text-[13px] text-muted">
                {yearly && price > 0 ? `Equivale a USD ${money(Math.round((price / 12) * 100) / 100)} por mes` : ""}
              </p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-sand" aria-hidden />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <GoogleCta
                label={t.cta}
                next={t.id === "free" ? "/app" : "/app/ajustes"}
                variant={t.featured ? "brand" : "secondary"}
                size="lg"
                showIcon={t.id === "free"}
                className="mt-8 w-full"
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
