import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Gamepad2,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";
import { getGameMeta } from "@/lib/games/meta";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";
import { getSeasonRegistrationAvailability } from "@/lib/registration/registration-service";
import { RegistrationForm } from "@/components/public/registration-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Register",
  description: "Register for the current CEL season — choose your games, pay securely and lock your slot.",
};

const STEPS = [
  {
    icon: UserPlus,
    title: "Create your player profile",
    body: "Your name, campus, matric number, phone and WhatsApp number. One profile works across every game.",
  },
  {
    icon: Gamepad2,
    title: "Choose your games",
    body: "Select one or more titles. Each game has its own slot cap and entry fee, and you need at least two games for the Overall Championship.",
  },
  {
    icon: CreditCard,
    title: "Pay securely with Paystack",
    body: "Payment is verified server-side before your slot is confirmed. A slot is only locked after successful verification.",
  },
  {
    icon: ShieldCheck,
    title: "Get confirmed",
    body: "You'll receive your player ID and be added to the official WhatsApp group for fixture releases and match coordination.",
  },
];

export default async function RegisterPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);
  const regOpen = view?.status === "registration_open";
  const games = view?.games.filter((g) => g.enabled) ?? [];
  const availability =
    regOpen && view
      ? await getSeasonRegistrationAvailability(view.id, {
          maxEntriesPerGame: view.config.registration.maxEntriesPerGame,
        })
      : {};

  return (
    <>
      <PageHero
        eyebrow="Registration"
        title={
          regOpen ? (
            <>
              Lock your slot for
              <br />
              <span className="text-gradient-volt">{label}.</span>
            </>
          ) : (
            <>
              The next registration
              <br />
              <span className="text-gradient-volt">window is opening soon.</span>
            </>
          )
        }
        description={
          regOpen
            ? "Registration is open. Pick your games, pay through Paystack and secure your place before slots fill up."
            : view?.status === "upcoming" && view.registrationOpensAt
              ? `Registration for ${label} opens ${formatDateTime(view.registrationOpensAt)} WAT. Here is exactly how it will work.`
              : "Online registration forms open with each season's registration window. Here is how the process works so you're ready."
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          {regOpen ? (
            <Badge variant="volt" size="lg" dot>
              Registration open
              {view?.registrationClosesAt ? ` · closes ${formatDate(view.registrationClosesAt)}` : ""}
            </Badge>
          ) : (
            <Badge variant="warning" size="lg">
              Registration not open yet
            </Badge>
          )}
          {view && (
            <Link
              href={`/seasons/${view.slug}`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-volt hover:underline"
            >
              Season details <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </PageHero>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {regOpen && view && games.length > 0 && (
          <div id="registration-form" className="mb-10 scroll-mt-24">
            <RegistrationForm
              seasonId={view.id}
              seasonLabel={label ?? view.name}
              terms={view.config.registration.terms}
              reservationMinutes={view.config.registration.slotReservationMinutes}
              games={games.map((game) => ({
                gameKey: game.gameKey,
                name: game.name,
                feeKobo: game.feeKobo,
                capacity: availability[game.gameKey]?.capacity ?? game.capacity,
                remaining:
                  availability[game.gameKey]?.remaining ??
                  Math.max(0, game.capacity - game.entries),
              }))}
            />
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="eyebrow">How registration works</p>
            <h2 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">
              Four steps to your slot
            </h2>
            <ol className="mt-7 space-y-3">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="panel flex items-start gap-4 rounded-2xl p-5">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-volt">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">
                        Step {index + 1}
                      </p>
                      <h3 className="font-display mt-0.5 text-lg font-semibold tracking-tight text-ink">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <aside className="space-y-5">
            <div className="panel-strong rounded-3xl p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-semibold text-ink">Games & entry fees</h2>
                {view && <Badge variant="outline">Season {String(view.seasonNumber).padStart(2, "0")}</Badge>}
              </div>
              <div className="mt-4 space-y-2.5">
                {(games.length > 0
                  ? games
                  : [
                      { gameKey: "efootball", name: "eFootball", feeKobo: 50000, capacity: 30, entries: 0 },
                      { gameKey: "dls", name: "Dream League Soccer", feeKobo: 50000, capacity: 30, entries: 0 },
                      { gameKey: "codm", name: "Call of Duty Mobile", feeKobo: 50000, capacity: 30, entries: 0 },
                      { gameKey: "freefire", name: "Free Fire", feeKobo: 50000, capacity: 30, entries: 0 },
                    ]
                ).map((game) => {
                  const meta = getGameMeta(game.gameKey, game.name);
                  const Icon = meta.icon;
                  return (
                    <div
                      key={game.gameKey}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-night-950/50 px-4 py-3"
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"
                          style={{ color: meta.accentHex }}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block text-sm font-medium text-ink">{meta.name}</span>
                          <span className="block text-xs text-faint">
                            {game.entries}/{game.capacity} slots taken
                          </span>
                        </span>
                      </span>
                      <span className="font-display text-base font-semibold text-ink">
                        {formatNaira(game.feeKobo)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-faint">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-volt" aria-hidden="true" />
                Payment is verified server-side. Your registration is only active once the Paystack
                transaction is confirmed.
              </p>
            </div>

            <div className="panel rounded-3xl p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-ink">
                <ClipboardList className="size-4.5 text-volt" aria-hidden="true" /> What you&apos;ll need
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {[
                  "Full name and campus / institution",
                  "Matric or student registration number",
                  "Active phone number and WhatsApp number",
                  "In-game username for each game you enter",
                  "Debit card or bank transfer for Paystack checkout",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {!regOpen && (
              <div className="rounded-3xl border border-volt/20 bg-volt/[0.05] p-6">
                <p className="text-[0.66rem] font-semibold tracking-[0.16em] text-volt uppercase">
                  Online registration form
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  The registration form is enabled automatically the moment the organising team opens
                  registration for a season. Follow the season hub for the official opening date.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button asChild variant="primary">
                    <Link href={view ? `/seasons/${view.slug}` : "/seasons"}>
                      {label ?? "Browse seasons"}
                    </Link>
                  </Button>
                  <Button asChild variant="secondary">
                    <Link href="/rules">Read the rules first</Link>
                  </Button>
                </div>
              </div>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
