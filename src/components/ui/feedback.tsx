import * as React from "react";
import { Loader2 } from "lucide-react";
import { CelMark } from "@/components/brand/cel-logo";
import { cn, clamp } from "@/lib/utils";

/* --------------------------------- Skeleton -------------------------------- */

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden="true" className={cn("skeleton rounded-xl", className)} {...props} />;
}

/* --------------------------------- Spinner --------------------------------- */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-hidden="true" className={cn("size-5 animate-spin", className)} />;
}

/** Branded CEL loader: emblem with an animated ring. */
export function CelLoader({
  label = "Loading",
  size = "md",
  className,
}: {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const ring = size === "sm" ? "size-11" : size === "lg" ? "size-20" : "size-14";
  const mark = size === "sm" ? "size-6" : size === "lg" ? "size-10" : "size-8";
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center gap-3", className)}
    >
      <div className={cn("relative flex items-center justify-center", ring)}>
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-volt [animation-duration:1.1s]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-1.5 rounded-full border border-white/5"
        />
        <CelMark className={cn("relative", mark)} />
      </div>
      <span className="text-xs font-medium tracking-[0.16em] text-muted uppercase">{label}</span>
    </div>
  );
}

/* --------------------------------- Progress -------------------------------- */

export function Progress({
  value,
  max = 100,
  className,
  barClassName,
  label,
}: {
  value: number;
  max?: number;
  className?: string;
  barClassName?: string;
  label?: string;
}) {
  const pct = clamp(max > 0 ? (value / max) * 100 : 0, 0, 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]", className)}
    >
      <div
        className={cn("h-full rounded-full bg-brand transition-[width] duration-500 ease-out", barClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ---------------------------------- Table ---------------------------------- */

export function TableWrap({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative overflow-x-auto rounded-2xl border border-line bg-night-900/50 shadow-[0_24px_60px_-48px_rgba(0,0,0,0.9)]",
        className,
      )}
      {...props}
    />
  );
}

export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return <table className={cn("w-full border-collapse text-sm", className)} {...props} />;
}

export function Th({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      className={cn(
        "border-b border-line bg-night-800/60 px-4 py-3.5 text-left text-[0.66rem] font-semibold tracking-[0.14em] whitespace-nowrap text-faint uppercase first:pl-5 last:pr-5",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      className={cn(
        "border-t border-line/60 px-4 py-3.5 align-middle text-ink/90 first:pl-5 last:pr-5",
        className,
      )}
      {...props}
    />
  );
}

/* -------------------------------- EmptyState -------------------------------- */

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-white/[0.015] px-6 py-12 text-center",
        className,
      )}
    >
      {icon && (
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-muted">
          {icon}
        </div>
      )}
      <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
