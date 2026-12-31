import Link from "next/link";
import { ArrowLeft, Home, SearchX } from "lucide-react";
import { CelMark } from "@/components/brand/cel-logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-20 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-grid mask-fade-b absolute inset-0 opacity-60" />
        <div className="absolute -top-32 left-1/2 size-[32rem] -translate-x-1/2 rounded-full bg-brand/25 blur-[130px]" />
        <div className="absolute right-[10%] bottom-0 size-72 rounded-full bg-volt/[0.07] blur-[100px]" />
      </div>

      <CelMark className="size-14" />
      <p className="eyebrow mt-6">Error 404</p>
      <h1 className="heading-display mt-3 max-w-2xl text-4xl font-bold text-ink sm:text-6xl">
        This page has left <span className="text-gradient-volt">the arena.</span>
      </h1>
      <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
        The page you are looking for does not exist, or the season or match it belongs to is not
        public right now.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg" variant="primary">
          <Link href="/">
            <Home aria-hidden="true" /> Back to home
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/seasons">
            <ArrowLeft aria-hidden="true" /> Browse seasons
          </Link>
        </Button>
      </div>
      <p className="mt-10 flex items-center gap-2 text-xs text-faint">
        <SearchX className="size-3.5" aria-hidden="true" /> Looking for a fixture? Check the schedule
        once the season is live.
      </p>
    </main>
  );
}
