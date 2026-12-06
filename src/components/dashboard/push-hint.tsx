"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const KEY = "ff-push-hinweis-weg";

/** Hinweis „Benachrichtigungen einschalten“ im Dashboard – wegklickbar (merkt sich der Browser). */
export function PushHint() {
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- einmalig nach dem Laden aus dem Browser-Speicher lesen
      setHidden(window.localStorage.getItem(KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);
  if (hidden) return null;
  const dismiss = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      // ignorieren
    }
  };
  return (
    <Card className="relative flex flex-col gap-3 p-5 pr-12 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">Benachrichtigungen aufs Handy einschalten</p>
        <p className="mt-1 text-sm text-muted-foreground">Damit Sie Notfälle und neue Termine sofort mitbekommen – auch wenn FallFlow nicht offen ist. Am besten direkt auf Ihrem Handy einschalten.</p>
      </div>
      <Link href="/dashboard/assistant#benachrichtigungen" className={buttonStyles({ size: "sm", className: "shrink-0" })}>
        Einschalten
      </Link>
      <button type="button" onClick={dismiss} aria-label="Hinweis ausblenden" className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted">
        <X className="size-4" />
      </button>
    </Card>
  );
}
