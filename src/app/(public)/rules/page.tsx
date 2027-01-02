import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  Crown,
  ListOrdered,
  MessageSquareWarning,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { formatNaira } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Competition Rules",
  description:
    "The official CEL competition rules — eligibility, registration, group stage, knockout, evidence, complaints, scoring and the Overall Championship.",
};

interface RuleSection {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  intro?: string;
  items: { heading?: string; body: string }[];
}

export default async function RulesPage() {
  const view = await getFeaturedSeasonView();
  const config = view?.config;
  const games = view?.games.filter((g) => g.enabled) ?? [];
  const firstGame = games[0];
  const fee = firstGame?.feeKobo ?? null;
  const capacity = firstGame?.capacity ?? null;
  const groupCount = config?.groups.groupCount ?? 4;
  const release = config?.calendar.dailyFixtureReleaseTime ?? "20:00";
  const deadline = config?.calendar.dailyMatchDeadline ?? "22:00";
  const autoApprove = config?.results.autoApprovalTime ?? "22:00";
  const pointsScale = config?.championship.pointsScale ?? [
    { position: "1st", points: 100 },
    { position: "2nd", points: 90 },
    { position: "3rd", points: 80 },
    { position: "4th", points: 75 },
    { position: "5th–8th", points: 65 },
    { position: "9th–12th", points: 50 },
    { position: "13th–16th", points: 35 },
    { position: "17th–20th", points: 20 },
    { position: "21st–30th", points: 10 },
  ];
  const minGames = config?.championship.minGamesForOverall ?? 2;
  const maxPerDay = config?.groups.maxMatchesPerParticipantPerDay ?? 5;
  const retries = config?.results.disconnectionRetries ?? 2;

  const sections: RuleSection[] = [
    {
      id: "eligibility",
      icon: Users,
      title: "1. Eligibility",
      intro: "Who can compete in the Campus Esports League.",
      items: [
        {
          body: config?.registration.eligibility ??
            "Open to all currently enrolled campus students. One account per participant.",
        },
        {
          body: "A participant may enter multiple games, but may hold only one player profile per season. Duplicate or falsified profiles are disqualified.",
        },
        {
          body: "Participants must provide accurate details — full name, campus, matric number, phone and WhatsApp number — and keep their in-game usernames up to date.",
        },
      ],
    },
    {
      id: "registration",
      icon: Wallet,
      title: "2. Registration & payment",
      items: [
        {
          body:
            capacity !== null && fee !== null
              ? `Each game has its own slot cap (currently ${capacity} players for ${firstGame?.name ?? "each title"}) and entry fee (${formatNaira(fee)} per game). Slots are allocated on a first-come, first-confirmed basis.`
              : "Each game has its own slot cap and entry fee, announced when a season is configured. Slots are allocated on a first-come, first-confirmed basis.",
        },
        {
          body: "Registration is only confirmed after payment has been verified server-side through Paystack. Unpaid reservations expire automatically after the reservation window and release the slot.",
        },
        {
          body: config?.registration.terms ??
            "By registering you agree to the CEL competition rules, fair-play policy and privacy notice.",
        },
        {
          body: "Entry fees are non-refundable once the competition has started, except where a game is cancelled by the organisers.",
        },
      ],
    },
    {
      id: "format",
      icon: ListOrdered,
      title: "3. Format — group stage & knockout",
      items: [
        {
          heading: "Group stage",
          body:
            capacity !== null
              ? `Each game is split into ${groupCount} groups of up to ${Math.floor(capacity / groupCount)} players. Groups play a single round-robin over ${config?.calendar.groupStageDays ?? 20} competition days. Groups are balanced so no group exceeds the smallest group by more than one participant.`
              : `Each game is split into groups that play a single round-robin. Group sizes, slot caps and competition days are announced when a season is configured, and groups are balanced so no group exceeds the smallest group by more than one participant.`,
        },
        {
          heading: "Group scoring",
          body: "Win = 3 points · Draw = 1 point · Loss = 0 points. Ties are broken by head-to-head record, then score difference, then goals/rounds scored, then fair play.",
        },
        {
          heading: "Advancing",
          body: "The top finishers in each group advance to the knockout stage, together with the best-ranked remaining players where the bracket size requires it.",
        },
        {
          heading: "Knockout stage",
          body: `Knockout matches run over ${config?.calendar.knockoutStageDays ?? 10} days. The bracket is generated by a random draw persisted server-side; no manual seeding is permitted. ${config?.knockout.thirdPlace !== false ? "A third-place playoff decides the final podium place." : ""}`,
        },
        {
          heading: "Random draws",
          body: "Group allocation and knockout brackets are produced by the backend's random draw and stored immutably. Each draw is recorded in the admin audit log.",
        },
      ],
    },
    {
      id: "calendar",
      icon: CalendarClock,
      title: "4. Daily schedule & deadlines",
      items: [
        {
          body: `Fixtures are released daily at ${release} West Africa Time (${config?.calendar.timezone ?? "Africa/Lagos"}). Each player plays no more than ${maxPerDay} matches per day across all games.`,
        },
        {
          body: `Both players must play and submit evidence before the daily deadline of ${deadline} WAT. Matches not played by the deadline are resolved as follows: if nobody submits, the match is recorded as an administrative 0–0 with no points awarded to either player; if only one player submits valid evidence of attendance and the other fails to show, the present player may be awarded a walkover.`,
        },
        {
          body: "Rescheduling is only permitted through an audited admin action. Players cannot privately agree to move a fixture to another day.",
        },
      ],
    },
    {
      id: "evidence",
      icon: Camera,
      title: "5. Match evidence & result approval",
      items: [
        {
          body: "Screenshot evidence of the final score is compulsory for every match. Results without valid evidence cannot be approved.",
        },
        {
          body: `The winner submits the result with evidence. The opponent is expected to confirm. If the opponent does not respond, the result auto-approves at ${autoApprove} WAT unless a complaint has been filed before then.`,
        },
        {
          body: "Pending results are never shown publicly. Only approved results feed group tables, brackets and championship points.",
        },
        {
          body: "Falsified screenshots, edited images or collusion lead to forfeiture of the match, deduction of points and possible disqualification from the season.",
        },
      ],
    },
    {
      id: "disconnections",
      icon: AlertTriangle,
      title: "6. Disconnections & technical issues",
      items: [
        {
          body: `If a player disconnects before the match is decided, the match is replayed from the start. Each player is allowed up to ${retries} reconnection retries per match, after which the Results Manager decides the outcome based on evidence.`,
        },
        {
          body: "Disconnections caused by a player leaving deliberately are treated as a forfeit of the match. Repeated disconnections may be reviewed as unsportsmanlike conduct.",
        },
      ],
    },
    {
      id: "complaints",
      icon: MessageSquareWarning,
      title: "7. Complaints & disputes",
      items: [
        {
          body: "A player may file a complaint against a submitted result, a no-show or a rule violation. Complaints must be filed before the daily deadline or within the complaint window set by the Complaint Manager.",
        },
        {
          body: "Filing a complaint freezes auto-approval until the Complaint Manager rules on it. Frivolous or abusive complaints may result in sanctions.",
        },
        {
          body: "The Complaint Manager reviews the evidence from both players and issues a written decision. Appeals must be filed within the window announced for the season; the Competition Manager's final ruling is binding.",
        },
      ],
    },
    {
      id: "championship",
      icon: Crown,
      title: "8. Overall Championship",
      intro: `Enter at least ${minGames} games and your average decides the crown.`,
      items: [
        {
          heading: "Championship points",
          body: `Knockout placements earn championship points per game on this scale: ${pointsScale.map((b) => `${b.position} = ${b.points}`).join(" · ")}.`,
        },
        {
          heading: "Overall Score",
          body: `Overall Score = total championship points from all games entered ÷ number of games entered. You must enter and compete in at least ${minGames} games to be eligible for the Overall Championship.`,
        },
        {
          heading: "Tie-breakers",
          body: (config?.championship.tieBreakers ?? [
            "Highest overall score",
            "Most games entered",
            "Most individual titles won",
            "Head-to-head championship points",
          ]).join(" → "),
        },
        {
          heading: "Withdrawals",
          body: config?.championship.withdrawalTreatment ??
            "Withdrawn participants forfeit championship points from the affected game. Entered games still count toward the overall divisor.",
        },
      ],
    },
    {
      id: "fair-play",
      icon: ShieldCheck,
      title: "9. Fair play & conduct",
      items: [
        {
          body: "Cheating, hacking, third-party software, account sharing, match-fixing, collusion and abusive behaviour toward opponents or officials are prohibited.",
        },
        {
          body: "All admin actions that affect competition outcomes — draws, result overrides, points deductions, disqualifications — are recorded in the admin audit log.",
        },
        {
          body: "The Competition Manager may sanction a participant with a warning, match forfeiture, points deduction or disqualification depending on the severity of the breach.",
        },
      ],
    },
  ];

  return (
    <>
      <PageHero
        eyebrow="Rulebook"
        title={
          <>
            The rules that keep
            <br />
            <span className="text-gradient-volt">the league fair.</span>
          </>
        }
        description="Every competition rule is enforced by the backend, not by hand. These are the official rules for CEL seasons, starting with the current season's configuration."
      >
        <div className="flex flex-wrap gap-2">
          <Badge variant="brand">Win 3 · Draw 1 · Loss 0</Badge>
          <Badge variant="volt">Evidence compulsory</Badge>
          <Badge variant="gold">
            Overall = points ÷ games entered ({minGames}+ games)
          </Badge>
        </div>
      </PageHero>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[15rem_1fr]">
          <nav aria-label="Rule sections" className="hidden lg:block">
            <div className="sticky top-24 space-y-1">
              <p className="mb-3 px-3 text-[0.64rem] font-semibold tracking-[0.18em] text-faint uppercase">
                On this page
              </p>
              {sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-white/[0.04] hover:text-ink"
                >
                  {section.title}
                </a>
              ))}
            </div>
          </nav>

          <div className="min-w-0 space-y-5">
            {sections.map((section, index) => {
              const Icon = section.icon;
              return (
                <Reveal key={section.id} delay={Math.min(index, 4) * 0.04}>
                  <article id={section.id} className="panel scroll-mt-28 rounded-3xl p-6 sm:p-8">
                    <div className="flex items-start gap-4">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-volt">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                          {section.title}
                        </h2>
                        {section.intro && (
                          <p className="mt-1.5 text-sm text-muted">{section.intro}</p>
                        )}
                        <div className="mt-5 space-y-4">
                          {section.items.map((item, itemIndex) => (
                            <div key={itemIndex}>
                              {item.heading && (
                                <h3 className="text-sm font-semibold text-ink">{item.heading}</h3>
                              )}
                              <p className="mt-1 text-sm leading-relaxed text-muted">{item.body}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}

            <div className="rounded-2xl border border-line bg-white/[0.02] p-6 text-sm leading-relaxed text-muted">
              Rules shown here reflect the current season&apos;s configuration and may be updated
              between seasons. Where a season&apos;s published configuration differs, the season
              configuration prevails. Questions?{" "}
              <Link href="/contact" className="font-semibold text-volt underline-offset-4 hover:underline">
                Contact the organising team
              </Link>
              .
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
