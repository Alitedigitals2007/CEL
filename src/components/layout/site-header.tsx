"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { CelLogo } from "@/components/brand/cel-logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MORE_LINKS, PRIMARY_LINKS } from "./nav-links";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader({
  seasonSlug,
  registrationOpen,
}: {
  seasonSlug: string | null;
  registrationOpen: boolean;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const ctaHref = registrationOpen ? "/register" : seasonSlug ? `/seasons/${seasonSlug}` : "/seasons";
  const ctaLabel = registrationOpen ? "Register now" : "Season hub";

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled
          ? "border-white/[0.07] bg-night-950/82 backdrop-blur-xl supports-[backdrop-filter]:bg-night-950/70"
          : "border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[72px] lg:px-8">
        <CelLogo className="shrink-0" />

        <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
          {PRIMARY_LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                {link.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-volt"
                  />
                )}
              </Link>
            );
          })}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt data-[state=open]:text-ink",
                  MORE_LINKS.some((l) => isActive(pathname, l.href)) ? "text-ink" : "text-muted",
                )}
              >
                More
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel>Explore CEL</DropdownMenuLabel>
              {MORE_LINKS.map((link) => (
                <DropdownMenuItem key={link.href} asChild>
                  <Link href={link.href} className="flex-col items-start gap-0.5 py-2.5">
                    <span className="font-medium">{link.label}</span>
                    {link.description && (
                      <span className="text-xs text-faint">{link.description}</span>
                    )}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild size="sm" variant={registrationOpen ? "primary" : "secondary"} className="lg:hidden">
            <Link href={ctaHref}>{registrationOpen ? "Register" : "Season"}</Link>
          </Button>
          <Button asChild size="md" variant={registrationOpen ? "primary" : "secondary"} className="hidden lg:inline-flex">
            <Link href={ctaHref}>
              {ctaLabel}
              {registrationOpen && <ArrowUpRight aria-hidden="true" />}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
