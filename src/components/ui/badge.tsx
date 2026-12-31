import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em]",
  {
    variants: {
      variant: {
        default: "border-line-strong bg-white/[0.06] text-ink/85",
        brand: "border-brand/30 bg-brand/12 text-[color:var(--accent)]",
        volt: "border-volt/30 bg-volt/12 text-volt",
        success: "border-success/30 bg-success/12 text-success",
        warning: "border-warning/30 bg-warning/12 text-warning",
        danger: "border-danger/30 bg-danger/12 text-danger",
        gold: "border-gold/35 bg-gold/12 text-gold",
        outline: "border-line-strong bg-transparent text-muted",
        live: "border-danger/40 bg-danger/15 text-danger",
      },
      size: {
        sm: "px-2 py-0.5 text-[0.62rem]",
        md: "px-2.5 py-0.5",
        lg: "px-3 py-1 text-xs",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);

export interface BadgeProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, size, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full bg-current",
            variant === "live" && "animate-pulse",
          )}
        />
      )}
      {children}
    </span>
  );
}
