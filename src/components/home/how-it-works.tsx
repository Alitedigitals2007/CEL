import {
  CalendarClock,
  ClipboardCheck,
  Crown,
  GitBranch,
  ListOrdered,
  ShieldCheck,
  Swords,
} from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";

const STEPS = [
  {
    step: "01",
    title: "Register & pay",
    description:
      "Pick one or more games, pay the entry fee securely through Paystack, and lock your slot. Slots are capped per game.",
    icon: ClipboardCheck,
  },
  {
    step: "02",
    title: "Group stage",
    description:
      "Players are drawn into four groups per game and play a single round-robin. Fixtures are released daily at 8:00 PM.",
    icon: ListOrdered,
  },
  {
    step: "03",
    title: "Report & confirm",
    description:
      "Submit screenshot evidence after every match. Results auto-approve at 10:00 PM unless a complaint is raised.",
    icon: ShieldCheck,
  },
  {
    step: "04",
    title: "Knockout bracket",
    description:
      "Top finishers from each group advance into a randomly drawn single-elimination bracket with a third-place playoff.",
    icon: GitBranch,
  },
  {
    step: "05",
    title: "Championship crown",
    description:
      "Knockout placements earn championship points. Enter two or more games and your average decides the Overall Champion.",
    icon: Crown,
  },
];

const TIMELINE = [
  { label: "Group stage", value: "20 days", detail: "Groups of 7–8 · single round-robin" },
  { label: "Knockout stage", value: "10 days", detail: "Round of 16 → Final + 3rd place" },
  { label: "Daily release", value: "8:00 PM", detail: "Fixtures drop every evening (WAT)" },
  { label: "Submission deadline", value: "10:00 PM", detail: "Evidence due same night (WAT)" },
];

export function HowItWorks() {
  return (
    <section className="relative border-y border-line bg-night-900/40 py-16 sm:py-24">
      <div aria-hidden="true" className="bg-grid-sm pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">How the season runs</p>
          <h2 className="heading-display mt-3 text-4xl font-bold text-ink sm:text-5xl">
            From first whistle to
            <br />
            <span className="text-gradient-brand">the final trophy.</span>
          </h2>
        </Reveal>

        <Stagger className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.step} className="h-full">
                <article className="panel group relative flex h-full flex-col rounded-2xl p-5 transition-colors hover:border-white/20">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-volt transition-colors group-hover:border-volt/30 group-hover:bg-volt/10">
                      <Icon className="size-[1.15rem]" aria-hidden="true" />
                    </span>
                    <span className="font-display text-2xl font-bold text-white/10">{item.step}</span>
                  </div>
                  <h3 className="font-display mt-5 text-lg font-semibold tracking-tight text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                </article>
              </StaggerItem>
            );
          })}
        </Stagger>

        <Reveal className="mt-10" delay={0.1}>
          <div className="panel-strong grid gap-px overflow-hidden rounded-3xl bg-white/[0.04] sm:grid-cols-2 lg:grid-cols-4">
            {TIMELINE.map((item) => (
              <div key={item.label} className="bg-night-900/80 px-5 py-6 sm:px-6">
                <p className="flex items-center gap-2 text-[0.66rem] font-semibold tracking-[0.18em] text-faint uppercase">
                  {item.label === "Daily release" || item.label === "Submission deadline" ? (
                    <CalendarClock className="size-3.5 text-volt" aria-hidden="true" />
                  ) : (
                    <Swords className="size-3.5 text-volt" aria-hidden="true" />
                  )}
                  {item.label}
                </p>
                <p className="font-display mt-2 text-3xl font-bold tracking-tight text-ink">
                  {item.value}
                </p>
                <p className="mt-1 text-sm text-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
