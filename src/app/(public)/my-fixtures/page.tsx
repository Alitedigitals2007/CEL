import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  Gamepad2,
  KeyRound,
  Mail,
  Phone,
  Play,
  ShieldCheck,
  Swords,
  Trophy,
  UserRound,
  Zap,
  Shield,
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

export const metadata = {
  title: "My Dashboard",
  description:
    "Your CEL player profile, fixtures, results and game entries — all in one place.",
};

const GAME_ORDER = ["efootball", "dls", "codm", "freefire"] as const;

function CollapsibleSection({
  title,
  icon: Icon,
  accentHex,
  children,
  open,
}: {
  title: string;
  icon: React.ElementType;
  accentHex: string;
  children: React.ReactNode;
  open?: boolean;
}) {
  return (
    <details
      open={open}
      className="group overflow-hidden rounded-2xl border border-white/10 bg-night-900/50"
    >
      <summary
        className="flex w-full items-center gap-3 px-4 py-3 text-left list-none cursor-pointer select-none"
      >
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
          <Icon className="size-5" aria-hidden="true" style={{ color: accentHex }} />
        </div>
        <h3 className="font-display text-sm font-semibold tracking-tight text-ink">
          {title}
        </h3>
        <span className="ml-auto text-faint group-open:rotate-180 transition-transform duration-200">
          ▾
        </span>
      </summary>
      <div className="px-4 pb-3">{children}</div>
    </details>
  );
}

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

  const fullName = data.participant.fullName;
  const firstName = fullName.split(" ")[0];

  const fixturesByGame = new Map<string, (typeof data.fixtures)[number][]>();
  for (const f of data.fixtures) {
    const list = fixturesByGame.get(f.gameKey) ?? [];
    list.push(f);
    fixturesByGame.set(f.gameKey, list);
  }

  const orderedGames = GAME_ORDER.filter((k) => fixturesByGame.has(k));
  const otherGames = [...fixturesByGame.keys()].filter(
    (k) => !GAME_ORDER.includes(k as (typeof GAME_ORDER)[number]),
  );
  const gameKeys = [...orderedGames, ...otherGames];

  const releasedFixtures = data.fixtures.filter(
    (f) => f.status === "released" || f.status === "awaiting_result" || f.status === "result_submitted",
  );

  return (
    <>
      <PageHero
        eyebrow="My Dashboard"
        title={
          <>
            Welcome back,
            <br />
            <span className="text-gradient-volt">{firstName}.</span>
          </>
        }
        description="Your profile, fixtures, results and game entries — all in one place."
      >
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-brand/20 bg-gradient-to-br from-brand/10 to-night-950 p-6 animate-fade-up">
            <div className="absolute -top-10 -right-10 size-32 rounded-full bg-volt/10 blur-[120px]" />
            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
                <div className="relative flex size-18 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
                  <Trophy className="size-8 text-brand" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <p className="text-[0.64rem] font-semibold tracking-[0.18em] text-faint uppercase">
                    CEL Player ID
                  </p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-ink tracking-tight">
                    {data.participant.celPlayerId}
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold text-ink sm:text-3xl">
                    {fullName}
                  </h2>
                </div>
              </div>
              <div className="flex items-end gap-3 sm:flex-col sm:gap-4 sm:justify-end">
                <PlayerSignOutButton />
                <div className="flex flex-col gap-1">
                  <p className="text-[0.62rem] text-muted">
                    <Mail className="mr-1.5 size-4 shrink-0" /> {data.participant.email}
                  </p>
                  <p className="text-[0.62rem] text-muted">
                    <Phone className="mr-1.5 size-4 shrink-0" /> {data.participant.phone}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-4">
            {[data.fixtures.length, data.registrations.length, releasedFixtures.length, data.fixtures.filter((f) => f.status === "approved").length].map(
              (value, i) => {
                const labels = ["Fixtures", "Registrations", "Live", "Completed"];
                const icons = [CalendarClock, UserRound, Zap, Trophy];
                const Icon = icons[i];
                return (
                  <div key={i} className="panel rounded-2xl p-5 flex items-center gap-3 animate-fade-up" style={{ animationDelay: `${i * 0.08}s` }}>
                    <div className="flex size-10 items-center justify-center rounded-xl border border-line bg-white/[0.03]">
                      <Icon className="size-5 text-faint" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-[0.62rem] font-semibold tracking-[0.16em] text-faint uppercase">
                        {labels[i]}
                      </p>
                      <p className="mt-0.5 text-2xl font-bold text-ink tabular-nums">{value}</p>
                    </div>
                  </div>
                );
              },
            )}
          </div>

          {releasedFixtures.length > 0 && (
            <div className="mt-10 animate-fade-up" style={{ animationDelay: "0.15s" }}>
              <div>
                <p className="eyebrow">Active fixtures</p>
                <h2 className="heading-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
                  Now playing
                </h2>
              </div>
              <div className="mt-4 grid gap-3">
                {releasedFixtures.map((fixture) => {
                  const meta = getGameMeta(fixture.gameKey);
                  return (
                    <div
                      key={fixture.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-night-900/40 p-3 hover:border-white/20 transition-all duration-200 group animate-fade-up"
                      style={{ animationDelay: `${0.2 + releasedFixtures.indexOf(fixture) * 0.04}s` }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="brand" size="sm">
                            {fixture.stage.toUpperCase()}
                          </Badge>
                          <Badge variant={fixture.status === "approved" ? "success" : "warning"} size="sm">
                            {fixture.status.replaceAll("_", " ").toUpperCase()}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-lg font-semibold text-ink leading-tight">
                          {fixture.opponentName ? `${fixture.home ? "vs" : "at"} ${fixture.opponentName}` : "Opponent"}
                        </p>
                        <p className="text-[0.64rem] text-muted flex items-center gap-1">
                          {fixture.scheduledDate}
                          {fixture.deadlineAt && (
                            <>
                              <span className="mx-1">|</span>
                              Deadline {formatDateTime(fixture.deadlineAt)}
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {fixture.officialResult ? (
                          <span className="font-mono text-sm tabular-nums text-success">
                            {fixture.officialResult.homeScore}-{fixture.officialResult.awayScore}
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-faint">Pending</span>
                        )}
                      </div>
                      {fixture.opponentName && fixture.opponentWhatsapp && (
                        <ContactOpponentButton
                          opponentName={fixture.opponentName}
                          opponentWhatsapp={fixture.opponentWhatsapp}
                          gameName={fixture.gameName}
                          scheduledDate={fixture.scheduledDate}
                          deadlineAt={fixture.deadlineAt ? formatDateTime(fixture.deadlineAt) : null}
                        />
                      )}
                      <PlayerFixtureActions
                        fixtureId={fixture.id}
                        seasonId={fixture.seasonId}
                        gameName={fixture.gameName}
                        myName={fullName}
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
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {gameKeys.length > 0 && (
            <div className="mt-10 animate-fade-up" style={{ animationDelay: "0.3s" }}>
              <div>
                <p className="eyebrow">Upcoming fixtures</p>
                <h2 className="heading-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
                  By game
                </h2>
              </div>
              <div className="mt-5 space-y-2">
                {gameKeys.map((gameKey) => {
                  const rows = fixturesByGame.get(gameKey)!;
                  const hasReleased = rows.some((f) => f.status !== "scheduled");
                  const meta = getGameMeta(gameKey);
                  const releasedCount = rows.filter((f) => f.status !== "scheduled").length;
                  return (
                    <CollapsibleSection
                      key={gameKey}
                      title={`${meta.name} ${releasedCount > 0 ? `(${releasedCount} live)` : ""}`}
                      icon={meta.icon}
                      accentHex={meta.accentHex}
                      open={hasReleased}
                    >
                      <div className="space-y-2">
                        {rows.map((fixture) => {
                          const released = fixture.status !== "scheduled";
                          return (
                            <div
                              key={fixture.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-night-900/40 p-3 hover:border-white/20 transition-all duration-200 group"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <Badge variant={released ? "brand" : "outline"} size="sm">
                                    {fixture.status.replaceAll("_", " ").toUpperCase()}
                                  </Badge>
                                </div>
                                <p className="mt-0.5 text-lg font-semibold text-ink leading-tight">
                                  {fixture.opponentName ? `${fixture.home ? "vs" : "at"} ${fixture.opponentName}` : "Opponent to be confirmed"}
                                </p>
                                <p className="text-[0.64rem] text-muted flex items-center gap-1">
                                  {fixture.scheduledDate}
                                  {fixture.deadlineAt && (
                                    <>
                                      <span className="mx-1">|</span>
                                      Deadline {formatDateTime(fixture.deadlineAt)}
                                    </>
                                  )}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1">
                                {fixture.officialResult ? (
                                  <span className="font-mono text-sm tabular-nums text-success">
                                    {fixture.officialResult.homeScore}-{fixture.officialResult.awayScore}
                                  </span>
                                ) : (
                                  <span className="font-mono text-xs text-faint">Pending</span>
                                )}
                              </div>
                              {released && fixture.opponentName && fixture.opponentWhatsapp && (
                                <ContactOpponentButton
                                  opponentName={fixture.opponentName}
                                  opponentWhatsapp={fixture.opponentWhatsapp}
                                  gameName={fixture.gameName}
                                  scheduledDate={fixture.scheduledDate}
                                  deadlineAt={fixture.deadlineAt ? formatDateTime(fixture.deadlineAt) : null}
                                />
                              )}
                              <PlayerFixtureActions
                                fixtureId={fixture.id}
                                seasonId={fixture.seasonId}
                                gameName={fixture.gameName}
                                myName={fullName}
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
                            </div>
                          );
                        })}
                      </div>
                    </CollapsibleSection>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-12 animate-fade-up" style={{ animationDelay: "0.4s" }}>
            <div>
              <p className="eyebrow">Registrations</p>
              <h2 className="heading-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
                Your game entries
              </h2>
            </div>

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
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.registrations.map((registration) => {
                  const meta = seasonStatusMeta(registration.status as SeasonStatus);
                  return (
                    <div key={registration.id} className="panel rounded-3xl p-5 sm:p-6 relative overflow-hidden animate-fade-up" style={{ animationDelay: `${0.45 + data.registrations.indexOf(registration) * 0.06}s` }}>
                      <div className="absolute top-0 left-0 size-3 bg-volt rounded-tr-md rounded-br-md" />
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
                              <div key={game.gameKey} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.02] px-3.5 py-3 hover:border-white/20 transition-colors">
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
                            <Play className="size-3.5 mr-1.5" aria-hidden="true" /> Season hub
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-10 flex items-center gap-2 border-t border-line pt-6 text-xs leading-relaxed text-faint">
            <Shield className="size-4 shrink-0 text-volt" aria-hidden="true" />
            <span>
              Pending results never appear publicly. Only official, approved results feed standings and
              championship points.
            </span>
          </div>
        </div>
      </PageHero>
    </>
  );
}
