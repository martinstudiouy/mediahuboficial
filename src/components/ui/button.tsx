import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type React from "react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "btn relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full text-[13px] font-medium disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "btn-primary bg-accent text-accent-fg hover:bg-accent-2",
        brand: "btn-primary btn-brand",
        secondary: "btn-secondary bg-surface-2 text-fg border border-border hover:bg-[color-mix(in_oklab,var(--surface-2)_85%,white)]",
        ghost: "text-muted hover:text-fg hover:bg-surface-2",
        danger: "btn-danger bg-live/10 text-live border border-live/30 hover:bg-live/20",
        live: "btn-live bg-live text-white hover:brightness-110",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
        icon: "size-9",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/** Onda que nace donde se hizo clic; se limpia sola al terminar la animación. */
function ripple(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const rect = el.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const span = document.createElement("span");
  span.className = "btn-ripple";
  span.style.width = span.style.height = `${size}px`;
  span.style.left = `${e.clientX - rect.left - size / 2}px`;
  span.style.top = `${e.clientY - rect.top - size / 2}px`;
  span.addEventListener("animationend", () => span.remove());
  el.appendChild(span);
}

export function Button({ className, variant, size, asChild, type, onPointerDown, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      type={asChild ? undefined : (type ?? "button")}
      onPointerDown={(e: React.PointerEvent<HTMLButtonElement>) => {
        if (!asChild) ripple(e);
        onPointerDown?.(e);
      }}
      {...props}
    />
  );
}

export { buttonVariants };
