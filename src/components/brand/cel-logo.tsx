import Link from "next/link";
import { cn } from "@/lib/utils";

export function CelMark({
  className,
  title = "CEL",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label={`${title} emblem`}
      className={cn("h-9 w-9", className)}
    >
      <defs>
        <linearGradient id="cel-mark-gradient" x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5b93ff" />
          <stop offset="0.55" stopColor="#3d7bff" />
          <stop offset="1" stopColor="#1f4fd6" />
        </linearGradient>
        <linearGradient id="cel-mark-sheen" x1="10" y1="4" x2="44" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill="url(#cel-mark-gradient)" />
      <rect x="3" y="3" width="58" height="58" rx="17" fill="none" stroke="url(#cel-mark-sheen)" strokeWidth="1.5" />
      <path
        d="M43.5 20.6A17.2 17.2 0 1 0 43.5 43.4"
        fill="none"
        stroke="#ffffff"
        strokeWidth="6.6"
        strokeLinecap="round"
      />
      <path
        d="M37.2 13.6 26.2 33.2h7.6l-3.3 17.2 12.3-21.9h-7.5l1.9-14.9Z"
        fill="#c8ff4d"
      />
    </svg>
  );
}

export function CelWordmark({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={cn("flex flex-col leading-none", className)}>
      <span className="font-display text-[1.35rem] font-bold leading-none tracking-tight text-ink">
        CEL
      </span>
      {!compact && (
        <span className="mt-1 text-[0.56rem] font-semibold uppercase leading-none tracking-[0.22em] text-muted">
          Campus Esports League
        </span>
      )}
    </span>
  );
}

export function CelLogo({
  href = "/",
  compact = false,
  className,
  markClassName,
}: {
  href?: string | null;
  compact?: boolean;
  className?: string;
  markClassName?: string;
}) {
  const content = (
    <span className={cn("group inline-flex items-center gap-2.5", className)}>
      <CelMark
        className={cn(
          "h-10 w-10 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105",
          markClassName,
        )}
      />
      <CelWordmark compact={compact} />
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} aria-label="CEL — Campus Esports League home" className="rounded-xl">
      {content}
    </Link>
  );
}
