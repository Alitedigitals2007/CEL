import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  Gamepad2,
  KeyRound,
  ShieldCheck,
  Swords,
  UserRound,
} from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import {
  ContactOpponentButton,
  PlayerLookupForm,
  PlayerRecoveryForm,
  PlayerSignOutButton,
} from "@/components/public/player-portal-forms";
import { PlayerFixtureActions } from "@/components/public/player-fixture-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { getPlayerPortalParticipantId } from "@/lib/auth/player-session";
import { getPlayerPortalData } from "@/lib/registration/registration-service";
import { getGameMeta } from "@/lib/games/meta";
import { formatDateTime } from "@/lib/datetime";
import { seasonStatusMeta } from "@/lib/seasons/status";
import type { SeasonStatus } from "@/db/schema/season-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Fixtures",
  description:
    "Players can look up their next opponents, submission status and deadlines with their CEL player ID.",
};

export default async function MyFixturesPage() {
  const participantId = await getPlayerPortalParticipantId();
  const data = participantId ? await getPlayerPortalData(participantId) : null;

  if (!data) {
    return (
      <>
        <PageHero
          eyebrow="Player portal"
          title={
            <>
              Your next match.
              <br />
              <span className="text-gradient-volt">One lookup away.</span>
            </>
          }
          description="Verified players can access their fixtures, game entries and deadlines with their private CEL Player ID — no password needed."
        />
        <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-6">
              <PlayerLookupForm />
              <PlayerRecoveryForm />
            </div>
            <aside className="space-y-4">
              <div className="panel rounded-3xl p-6">
                <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-ink">
                  <ShieldCheck className="size-4.5 text-volt" aria-hidden="true" /> Keep your ID safe
                </h2>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
                  <li className="flex items-start gap-2.5">
                    <KeyRound className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                    Your CEL Player ID is private and unguessable. Do not post it publicly.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <UserRound className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                    Lookup is rate-limited to stop guessing attempts.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Gamepad2 className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                    Opponents and deadlines will appear here once fixtures are generated and released.
                  </li>
                </ul>
              </div>
              <div className="rounded-3xl border border-line bg-white/[0.02] p-6 text-sm text-muted">
                Not registered yet?{" "}
                <Link href="/register" className="font-semibold text-volt underline-offset-4 hover:underline">
                  Start your registration
                </Link>
                .
              </div>
            </aside>
          </div>
        </section>
      </>
    );
  }

  const firstName = data.participant.fullName.split(" ")[0];

  return (
    <>
      <PageHero
        eyebrow="Player portal"
        title={
          <>
            Welcome back,
            <br />
            <span className="text-gradient-volt">{firstName}.</span>
          </>
        }
        description="Your entries, upcoming fixtures and deadlines appear here. Keep your CEL Player ID private."
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-muted">
            <KeyRound className="size-3.5 text-volt" aria-hidden="true" />
            {data.participant.celPlayerId}
          </span>
          <PlayerSignOutButton />
        </div>
      </PageHero>

      <section className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Fixtures</p>
              <h2 className="heading-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
                Your match schedule
              </h2>
            </div>
            <Link
              href="/schedule"
              className="inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors hover:text-ink"
            >
              Public schedule <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          {data.fixtures.length === 0 ? (
            <EmptyState
              className="mt-5"
              icon={<Swords className="size-5" aria-hidden="true" />}
              title="No fixtures released yet"
              description="Your registration is confirmed. Group draws and fixture releases will appear here as soon as the organising team publishes them."
              action={
                <Button asChild variant="secondary">
                  <Link href="/rules">Read the competition rules</Link>
                </Button>
              }
            />
          ) : (
            <div className="mt-5 grid gap-3">
              {data.fixtures.map((fixture) => {
                const meta = getGameMeta(fixture.gameKey);
                const Icon = meta.icon;
                return (
                  <article
                    key={fixture.id}
                    className="panel flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]"
                        style={{ color: meta.accentHex }}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-[0.66rem] font-semibold tracking-[0.14em] text-faint uppercase">
                          {meta.shortName} · {fixture.stage} round {fixture.roundNumber}
                          <Badge variant="outline" size="sm">
                            {fixture.status.replaceAll("_", " ")}
                          </Badge>
                        </p>
                        <h3 className="font-display mt-1 text-lg font-semibold tracking-tight text-ink">
                          {fixture.opponentName
                            ? `${fixture.home ? "vs" : "at"} ${fixture.opponentName}`
                            : "Opponent to be confirmed"}
                        </h3>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarClock className="size-3.5 text-faint" aria-hidden="true" />
                            {fixture.scheduledDate}
                          </span>
                          {fixture.deadlineAt && (
                            <span>Deadline {formatDateTime(fixture.deadlineAt)}</span>
                          )}
                          <span>{fixture.seasonName}</span>
                        </p>
                      </div>
                    </div>
                    {fixture.opponentName && fixture.opponentWhatsapp && fixture.status === "released" && (
                      <ContactOpponentButton
                        opponentName={fixture.opponentName}
                        opponentWhatsapp={fixture.opponentWhatsapp}
                        gameName={fixture.gameName}
                        scheduledDate={fixture.scheduledDate}
                        deadlineAt={fixture.deadlineAt ? formatDateTime(fixture.deadlineAt) : null}
                      />
                    )}
                    </div>
                    <PlayerFixtureActions
                      fixtureId={fixture.id}
                      seasonId={fixture.seasonId}
                      gameName={fixture.gameName}
                      myName={data.participant.fullName}
                      opponentName={fixture.opponentName}
                      home={fixture.home}
                      status={fixture.status}
                      mySubmission={fixture.mySubmission}
                      opponentSubmission={fixture.opponentSubmission}
                      officialResult={fixture.officialResult}
                      hasOpenComplaint={fixture.hasOpenComplaint}
                      evidenceRequired={fixture.evidenceRequired}
                      complaintsEnabled={fixture.complaintsEnabled}
                    />
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <p className="eyebrow">Registrations</p>
          <h2 className="heading-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
            Your game entries
          </h2>
          {data.registrations.length === 0 ? (
            <EmptyState
              className="mt-5"
              icon={<UserRound className="size-5" aria-hidden="true" />}
              title="No registrations found"
              description="Register for an open season to see your entries here."
              action={
                <Button asChild variant="primary">
                  <Link href="/register">Register now</Link>
                </Button>
              }
            />
          ) : (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {data.registrations.map((registration) => {
                const meta = seasonStatusMeta(registration.status as SeasonStatus);
                return (
                  <article key={registration.id} className="panel rounded-3xl p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">
                          {registration.seasonName}
                          {registration.seasonEdition ? ` · ${registration.seasonEdition}` : ""}
                        </p>
                        <h3 className="font-display mt-1.5 text-xl font-semibold tracking-tight text-ink">
                          {registration.seasonName}
                        </h3>
                      </div>
                      <Badge variant={registration.status === "active" ? "success" : "warning"} dot>
                        {registration.status.replaceAll("_", " ")}
                      </Badge>
                    </div>
                    <div className="mt-4 space-y-2">
                      {registration.games.length === 0 ? (
                        <p className="rounded-xl border border-line bg-night-950/40 px-3.5 py-3 text-xs text-muted">
                          Payment pending — your game entries activate after verification.
                        </p>
                      ) : (
                        registration.games.map((game) => {
                          const gameMeta = getGameMeta(game.gameKey, game.name);
                          const Icon = gameMeta.icon;
                          return (
                            <div
                              key={game.gameKey}
                              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-night-950/40 px-3.5 py-3"
                            >
                              <span className="flex items-center gap-3">
                                <span
                                  className="flex size-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]"
                                  style={{ color: gameMeta.accentHex }}
                                >
                                  <Icon className="size-4" aria-hidden="true" />
                                </span>
                                <span>
                                  <span className="block text-sm font-medium text-ink">
                                    {game.name}
                                  </span>
                                  <span className="block font-mono text-xs text-faint">
                                    {game.gamingUsername}
                                  </span>
                                </span>
                              </span>
                              <Badge variant="outline" size="sm">
                                {game.status}
                              </Badge>
                            </div>
                          );
                        })
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
                      <span>
                        {registration.activatedAt
                          ? `Activated ${formatDateTime(registration.activatedAt)}`
                          : meta.description}
                      </span>
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/seasons/${registration.seasonSlug}`}>
                          Season hub <ArrowUpRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
