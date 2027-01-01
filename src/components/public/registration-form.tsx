"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { initializeRegistrationAction } from "@/app/(public)/register/actions";
import { getGameMeta } from "@/lib/games/meta";
import { registrationSchema } from "@/lib/validation/registration";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField, Input } from "@/components/ui/input";
import { cn, formatNaira } from "@/lib/utils";

export interface RegistrationFormGame {
  gameKey: string;
  name: string;
  feeKobo: number;
  capacity: number;
  remaining: number;
}

export interface RegistrationFormProps {
  seasonId: string;
  seasonLabel: string;
  games: RegistrationFormGame[];
  terms: string;
  reservationMinutes: number;
}

function issueKey(path: PropertyKey[], games: RegistrationFormGame[]): string {
  if (path[0] === "games" && typeof path[1] === "number") {
    const game = games[path[1]];
    if (game && path[2]) return `game.${game.gameKey}.${String(path[2])}`;
  }
  return path.map(String).join(".");
}

export function RegistrationForm({
  seasonId,
  seasonLabel,
  games,
  terms,
  reservationMinutes,
}: RegistrationFormProps) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<Record<string, boolean>>({});
  const [usernames, setUsernames] = React.useState<Record<string, string>>({});
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [whatsapp, setWhatsapp] = React.useState("");
  const [sameWhatsapp, setSameWhatsapp] = React.useState(true);
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const chosenGames = games.filter((game) => selected[game.gameKey]);
  const totalKobo = chosenGames.reduce((sum, game) => sum + game.feeKobo, 0);
  const effectiveWhatsapp = sameWhatsapp ? phone : whatsapp;

  const toggleGame = (game: RegistrationFormGame) => {
    if (game.remaining <= 0) return;
    setSelected((prev) => ({ ...prev, [game.gameKey]: !prev[game.gameKey] }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next["games"];
      delete next[`game.${game.gameKey}.gamingUsername`];
      delete next[`game.${game.gameKey}.gameKey`];
      return next;
    });
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setFieldErrors({});

    const payload = {
      seasonId,
      fullName,
      email,
      phone,
      whatsapp: effectiveWhatsapp,
      games: chosenGames.map((game) => ({
        gameKey: game.gameKey,
        gamingUsername: usernames[game.gameKey] ?? "",
      })),
      termsAccepted,
    };

    const parsed = registrationSchema.safeParse(payload);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issueKey(issue.path, chosenGames);
        if (!(key in errors)) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      setServerError("Please fix the highlighted fields to continue.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await initializeRegistrationAction(parsed.data);
      if (!result.ok) {
        setServerError(result.error);
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        setSubmitting(false);
        return;
      }
      if (result.data.mode === "activated") {
        toast.success("Registration confirmed");
        router.push(`/register/success?reference=${encodeURIComponent(result.data.reference)}`);
        return;
      }
      window.location.assign(result.data.authorizationUrl);
    } catch {
      setServerError("Could not start your registration. Check your connection and try again.");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="panel-strong rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Registration form</p>
          <h2 className="heading-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
            Register for {seasonLabel}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Pick one or more games. Your slots are held for {reservationMinutes} minutes while you
            complete payment; unpaid holds are released automatically.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-volt/25 bg-volt/10 px-3 py-1 text-xs font-semibold text-volt">
          <ShieldCheck className="size-3.5" aria-hidden="true" /> Server-verified
        </span>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {serverError}
        </div>
      )}

      <fieldset className="mt-7">
        <legend className="font-display text-lg font-semibold tracking-tight text-ink">
          1. Your details
        </legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <FormField
            label="Full name"
            htmlFor="reg-fullName"
            error={fieldErrors.fullName ?? fieldErrors["fullName"]}
            required
            className="sm:col-span-2"
          >
            <Input
              id="reg-fullName"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              placeholder="e.g. Ada Obi"
              aria-invalid={Boolean(fieldErrors.fullName) || undefined}
            />
          </FormField>
          <FormField label="Email address" htmlFor="reg-email" error={fieldErrors.email} required>
            <Input
              id="reg-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="you@campus.edu.ng"
              aria-invalid={Boolean(fieldErrors.email) || undefined}
            />
          </FormField>
          <FormField label="Phone number" htmlFor="reg-phone" error={fieldErrors.phone} required>
            <Input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              autoComplete="tel"
              placeholder="+234 801 234 5678"
              aria-invalid={Boolean(fieldErrors.phone) || undefined}
            />
          </FormField>
          <div className="sm:col-span-2">
            <Checkbox
              id="reg-same-whatsapp"
              label="My WhatsApp number is the same as my phone number"
              checked={sameWhatsapp}
              onChange={(event) => setSameWhatsapp(event.target.checked)}
            />
          </div>
          {!sameWhatsapp && (
            <FormField
              label="WhatsApp number"
              htmlFor="reg-whatsapp"
              error={fieldErrors.whatsapp}
              hint="We use this only for official league coordination."
              required
              className="sm:col-span-2"
            >
              <Input
                id="reg-whatsapp"
                type="tel"
                value={whatsapp}
                onChange={(event) => setWhatsapp(event.target.value)}
                autoComplete="tel"
                placeholder="+234 801 234 5678"
                aria-invalid={Boolean(fieldErrors.whatsapp) || undefined}
              />
            </FormField>
          )}
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="font-display text-lg font-semibold tracking-tight text-ink">
          2. Choose your games
        </legend>
        <p className="mt-1 text-sm text-muted">
          Entry fees are calculated from the games you select. Each selected game needs its own
          in-game username.
        </p>
        {fieldErrors.games && (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            {fieldErrors.games}
          </p>
        )}
        <div className="mt-4 space-y-3">
          {games.map((game) => {
            const meta = getGameMeta(game.gameKey, game.name);
            const Icon = meta.icon;
            const active = Boolean(selected[game.gameKey]);
            const full = game.remaining <= 0;
            const usernameError =
              fieldErrors[`game.${game.gameKey}.gamingUsername`] ??
              fieldErrors[`games.${game.gameKey}`];
            return (
              <div
                key={game.gameKey}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  active
                    ? "border-volt/40 bg-volt/[0.05]"
                    : "border-line bg-white/[0.02]",
                  full && "opacity-60",
                )}
              >
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3",
                    full && "cursor-not-allowed",
                  )}
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-4.5 shrink-0 cursor-pointer appearance-none rounded-md border border-line-strong bg-night-900 transition-all checked:border-volt checked:bg-volt checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22 fill=%22none%22 stroke=%22%2305070d%22 stroke-width=%222.5%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><path d=%22M3.5 8.5l3 3 6-6.5%22/></svg>')] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt disabled:cursor-not-allowed"
                    checked={active}
                    disabled={full}
                    onChange={() => toggleGame(game)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2.5">
                        <span
                          className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"
                          style={{ color: meta.accentHex }}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-ink">{game.name}</span>
                          <span className="block text-xs text-faint">
                            {full
                              ? "Full — no slots remaining"
                              : `${game.remaining} of ${game.capacity} slots available`}
                          </span>
                        </span>
                      </span>
                      <span className="font-display text-base font-semibold text-ink">
                        {formatNaira(game.feeKobo)}
                      </span>
                    </span>
                  </span>
                </label>

                {active && (
                  <div className="mt-4 pl-7">
                    <FormField
                      label={`${meta.shortName} gaming username`}
                      htmlFor={`username-${game.gameKey}`}
                      error={usernameError}
                      hint="Enter the exact in-game name your opponents will recognise."
                      required
                    >
                      <Input
                        id={`username-${game.gameKey}`}
                        value={usernames[game.gameKey] ?? ""}
                        onChange={(event) =>
                          setUsernames((prev) => ({
                            ...prev,
                            [game.gameKey]: event.target.value,
                          }))
                        }
                        maxLength={48}
                        placeholder={`Your ${meta.shortName} username`}
                        aria-invalid={Boolean(usernameError) || undefined}
                      />
                    </FormField>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="font-display text-lg font-semibold tracking-tight text-ink">
          3. Terms &amp; payment
        </legend>
        <div className="mt-4 rounded-2xl border border-line bg-night-950/50 p-4">
          <p className="text-sm leading-relaxed text-muted">{terms}</p>
        </div>
        <div className="mt-4">
          <Checkbox
            id="reg-terms"
            label="I have read and accept the competition rules and registration terms"
            description="Registration is only confirmed after Payment is verified server-side."
            checked={termsAccepted}
            onChange={(event) => setTermsAccepted(event.target.checked)}
          />
          {fieldErrors.termsAccepted && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {fieldErrors.termsAccepted}
            </p>
          )}
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-white/[0.03] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">
                Total to pay
              </p>
              <p className="mt-1 text-xs text-muted">
                {chosenGames.length === 0
                  ? "Select at least one game"
                  : `${chosenGames.length} game${chosenGames.length === 1 ? "" : "s"} selected · ${formatNaira(totalKobo)}`}
              </p>
            </div>
            <p className="font-display text-3xl font-bold tracking-tight text-ink tabular-nums">
              {formatNaira(totalKobo)}
            </p>
          </div>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="mt-4 w-full"
            loading={submitting}
            disabled={chosenGames.length === 0}
          >
            {submitting ? (
              "Starting secure payment…"
            ) : (
              <>
                Continue to secure payment <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-faint">
            <LockKeyhole className="size-3.5" aria-hidden="true" />
            Paystack checkout · verified on the server before activation
          </p>
          {chosenGames.length > 0 && (
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-faint">
              <CheckCircle2 className="size-3.5 text-volt" aria-hidden="true" />
              Slots reserved for {reservationMinutes} minutes while you pay
            </p>
          )}
        </div>
      </fieldset>
    </form>
  );
}
