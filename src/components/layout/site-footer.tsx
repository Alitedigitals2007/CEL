import Link from "next/link";
import { CelLogo } from "@/components/brand/cel-logo";
import { FOOTER_SECTIONS } from "./nav-links";

export function SiteFooter({ seasonName }: { seasonName?: string | null }) {
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-24 border-t border-line bg-night-900/60">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent" />
      <div className="mx-auto max-w-7xl px-4 pt-14 pb-28 sm:px-6 lg:px-8 lg:pb-12">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <CelLogo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              The multi-game, season-based esports league for campus players. Four games, one
              crown, and a permanent home for every season.
            </p>
            {seasonName && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1.5 text-xs text-muted">
                <span className="size-1.5 rounded-full bg-volt" aria-hidden="true" />
                Now featuring {seasonName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {FOOTER_SECTIONS.map((section) => (
              <div key={section.title}>
                <h3 className="text-[0.68rem] font-semibold tracking-[0.18em] text-faint uppercase">
                  {section.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {section.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-sm text-muted transition-colors hover:text-ink"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Campus Esports League. All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span>The frontend makes CEL exciting.</span>
            <span className="hidden text-faint/50 sm:inline">•</span>
            <span className="hidden sm:inline">The backend makes it fair.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
