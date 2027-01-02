"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CircleHelp,
  Flame,
  GitBranch,
  Home,
  Info,
  ListChecks,
  Megaphone,
  Menu,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { BottomSheet } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CelMark } from "@/components/brand/cel-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

const PRIMARY_TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/schedule", label: "Fixtures", icon: CalendarDays },
  { href: "/results", label: "Results", icon: ListChecks },
  { href: "/brackets", label: "Brackets", icon: GitBranch },
] as const;

const SHEET_SECTIONS: {
  title: string;
  links: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    title: "Compete",
    links: [
      { href: "/seasons", label: "Seasons", icon: Trophy },
      { href: "/games", label: "Games", icon: Flame },
      { href: "/standings", label: "Group Standings", icon: BarChart3 },
      { href: "/champions", label: "Champions", icon: Trophy },
      { href: "/leaderboard", label: "Overall Leaderboard", icon: BarChart3 },
      { href: "/my-fixtures", label: "My Fixtures", icon: UserRound },
    ],
  },
  {
    title: "League",
    links: [
      { href: "/announcements", label: "Announcements", icon: Megaphone },
      { href: "/rules", label: "Competition Rules", icon: ShieldCheck },
      { href: "/faq", label: "FAQ", icon: CircleHelp },
      { href: "/about", label: "About CEL", icon: Info },
      { href: "/contact", label: "Contact", icon: Users },
    ],
  },
];

export function MobileNav({
  registrationOpen,
  seasonSlug,
}: {
  registrationOpen: boolean;
  seasonSlug: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  const isTabActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-night-950/92 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-stretch px-1.5">
          {PRIMARY_TABS.map((tab) => {
            const active = isTabActive(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 rounded-xl text-[0.62rem] font-semibold tracking-wide uppercase transition-colors active:scale-95",
                  active ? "text-volt" : "text-faint hover:text-ink",
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-volt shadow-[0_0_12px_rgba(200,255,77,0.8)]"
                  />
                )}
                <Icon className="size-[1.15rem]" aria-hidden="true" />
                {tab.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="flex flex-col items-center justify-center gap-1 rounded-xl text-[0.62rem] font-semibold tracking-wide text-faint uppercase transition-colors hover:text-ink active:scale-95"
          >
            <Menu className="size-[1.15rem]" aria-hidden="true" />
            More
          </button>
        </div>
      </nav>

      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title={
          <span className="flex items-center gap-2">
            <CelMark className="size-6" />
            CEL Menu
          </span>
        }
        description="Everything in the Campus Esports League."
      >
        <div className="space-y-5">
          <Button asChild variant="primary" size="lg" className="w-full">
            <Link
              href={registrationOpen ? "/register" : seasonSlug ? `/seasons/${seasonSlug}` : "/seasons"}
              onClick={() => setOpen(false)}
            >
              {registrationOpen ? "Register for the current season" : "Open the season hub"}
            </Link>
          </Button>

          <div className="flex items-center justify-between rounded-xl border border-line bg-white/[0.03] px-3 py-2.5">
            <span className="text-sm font-medium text-ink">Appearance</span>
            <ThemeToggle showLabel className="border-0 bg-transparent" />
          </div>

          {SHEET_SECTIONS.map((section) => (
            <div key={section.title}>
              <p className="mb-2 px-1 text-[0.66rem] font-semibold tracking-[0.18em] text-faint uppercase">
                {section.title}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {section.links.map((link) => {
                  const Icon = link.icon;
                  const active = isTabActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border px-3 py-3 text-sm font-medium transition-colors",
                        active
                          ? "border-volt/30 bg-volt/10 text-ink"
                          : "border-line bg-white/[0.03] text-ink/90 hover:bg-white/[0.06]",
                      )}
                    >
                      <Icon className="size-4 text-muted" aria-hidden="true" />
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
