import { Badge } from "@/components/ui/badge";
import { seasonStatusMeta } from "@/lib/seasons/status";
import type { SeasonStatus } from "@/db/schema/season-config";

export function SeasonStatusBadge({
  status,
  size = "md",
  isPaused = false,
}: {
  status: SeasonStatus | string;
  size?: "sm" | "md" | "lg";
  isPaused?: boolean;
}) {
  const meta = seasonStatusMeta(status);
  const pulse = meta.variant === "live" || meta.variant === "volt";
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge variant={meta.variant} size={size} dot={pulse}>
        {meta.label}
      </Badge>
      {isPaused && (
        <Badge variant="warning" size={size}>
          Paused
        </Badge>
      )}
    </span>
  );
}
