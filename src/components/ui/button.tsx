import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-[background-color,border-color,color,box-shadow,transform,filter] duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-volt text-night-950 shadow-[0_12px_32px_-14px_rgba(200,255,77,0.65)] hover:brightness-110 hover:shadow-[0_16px_40px_-14px_rgba(200,255,77,0.75)]",
        brand:
          "bg-brand text-[#f8fafc] shadow-[0_12px_32px_-14px_var(--accent)] hover:brightness-110",
        secondary:
          "border border-line-strong bg-white/[0.05] text-ink hover:border-white/25 hover:bg-white/[0.09]",
        outline:
          "border border-white/20 bg-transparent text-ink hover:border-white/35 hover:bg-white/[0.06]",
        ghost: "text-muted hover:bg-white/[0.06] hover:text-ink",
        danger:
          "bg-danger/90 text-night-950 hover:bg-danger shadow-[0_12px_32px_-14px_rgba(248,113,113,0.6)]",
        "danger-outline":
          "border border-danger/40 bg-danger/5 text-danger hover:bg-danger/10",
        success:
          "bg-success/90 text-night-950 hover:bg-success shadow-[0_12px_32px_-14px_rgba(52,211,153,0.55)]",
        gold: "bg-gold text-night-950 hover:brightness-110",
        link: "h-auto rounded-md px-0 text-volt underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-xs [&_svg]:size-3.5",
        md: "h-10 px-4 text-sm [&_svg]:size-4",
        lg: "h-12 px-5 text-[0.95rem] [&_svg]:size-[1.1rem]",
        xl: "h-14 px-7 text-base [&_svg]:size-5",
        icon: "h-10 w-10 [&_svg]:size-4",
        "icon-sm": "h-8 w-8 [&_svg]:size-4",
        "icon-lg": "h-12 w-12 [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <Slot.Root
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {children}
      </Slot.Root>
    );
  }

  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
