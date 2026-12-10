"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell/app-shell";
import { AppGate } from "@/components/app-shell/gates";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppGate>
      <AppShell>{children}</AppShell>
    </AppGate>
  );
}
