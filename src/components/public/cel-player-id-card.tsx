"use client";

import * as React from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CelPlayerIdCard({
  celPlayerId,
  playerName,
}: {
  celPlayerId: string;
  playerName: string;
}) {
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(celPlayerId);
      setCopied(true);
      toast.success("CEL Player ID copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Select and copy the ID instead.");
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl border border-volt/30 bg-gradient-to-br from-volt/[0.12] via-night-900 to-night-950 p-6 sm:p-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-volt/15 blur-[80px]"
      />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[0.66rem] font-semibold tracking-[0.18em] text-volt uppercase">
            <KeyRound className="size-3.5" aria-hidden="true" /> Your private CEL Player ID
          </p>
          <p className="font-display mt-2 text-2xl font-semibold tracking-tight text-ink">
            {playerName}
          </p>
          <p className="mt-1 text-sm text-muted">
            Keep this ID private. Use it on the My Fixtures page to access your player portal.
          </p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={copy}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Copied" : "Copy ID"}
        </Button>
      </div>
      <p
        className="relative mt-5 rounded-2xl border border-volt/25 bg-night-950/70 px-4 py-4 text-center font-mono text-xl font-bold tracking-[0.16em] text-volt select-all sm:text-2xl"
        aria-label={`CEL Player ID ${celPlayerId}`}
      >
        {celPlayerId}
      </p>
    </div>
  );
}
