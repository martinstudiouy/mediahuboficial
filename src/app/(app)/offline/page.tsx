"use client";

import { CloudOff } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export default function OfflinePage() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <CloudOff className="size-8 text-warn" />
      <h1 className="text-lg font-semibold">{t("offline.title")}</h1>
      <p className="max-w-sm text-sm text-muted">{t("offline.body")}</p>
      <Button asChild variant="primary">
        <Link href="/app">{t("landing.cta")}</Link>
      </Button>
    </div>
  );
}
