"use client";

import * as React from "react";
import {
  Dices,
  GripVertical,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  ASSIGNABLE_ROLE_KEYS,
  SYSTEM_ROLES,
} from "@/lib/auth/permissions";
import { getGameMeta } from "@/lib/games/meta";
import { diffCalendarDays } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";
import type {
  BrandingStepInput,
  CalendarStepInput,
  ChampionshipStepInput,
  GameConfigInput,
  GamesStepInput,
  GroupsStepInput,
  IdentityStepInput,
  KnockoutStepInput,
  OperationsStepInput,
  RegistrationStepInput,
  ResultsStepInput,
} from "@/lib/validation/season-setup";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

export type FieldErrors = Record<string, string>;

const toNumber = (raw: string): number => (raw === "" ? 0 : Number(raw));

/* -------------------------------------------------------------------------- */
/*  Shared bits                                                               */
/* -------------------------------------------------------------------------- */

function ToggleChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? "rounded-full border border-volt/40 bg-volt/12 px-3.5 py-1.5 text-xs font-semibold text-volt transition-colors"
          : "rounded-full border border-line bg-white/[0.03] px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-white/20 hover:text-ink"
      }
    >
      {children}
    </button>
  );
}

function SwitchRow({
  id,
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-line bg-white/[0.02] px-4 py-3.5">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-sm font-medium text-ink">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} className="mt-0.5 shrink-0" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 1 — Identity                                                         */
/* -------------------------------------------------------------------------- */

export function IdentityStepForm({
  value,
  errors,
  onChange,
}: {
  value: IdentityStepInput;
  errors: FieldErrors;
  onChange: (next: IdentityStepInput) => void;
}) {
  const set = <K extends keyof IdentityStepInput>(key: K, v: IdentityStepInput[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Season name" htmlFor="identity-name" error={errors.name} required>
          <Input
            id="identity-name"
            value={value.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="CEL Season 2"
            aria-invalid={Boolean(errors.name) || undefined}
          />
        </FormField>
        <FormField
          label="Public URL slug"
          htmlFor="identity-slug"
          error={errors.slug}
          hint={`Public page: /seasons/${value.slug || "your-slug"}`}
          required
        >
          <Input
            id="identity-slug"
            value={value.slug}
            onChange={(e) => set("slug", e.target.value.toLowerCase())}
            placeholder="season-2-2027"
            aria-invalid={Boolean(errors.slug) || undefined}
          />
        </FormField>
        <FormField label="Season number" htmlFor="identity-number" error={errors.seasonNumber} required>
          <Input
            id="identity-number"
            type="number"
            min={1}
            max={999}
            value={Number.isFinite(value.seasonNumber) ? value.seasonNumber : ""}
            onChange={(e) => set("seasonNumber", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.seasonNumber) || undefined}
          />
        </FormField>
        <FormField label="Edition" htmlFor="identity-edition" error={errors.edition} hint="Short label shown beside the season name." required>
          <Input
            id="identity-edition"
            value={value.edition}
            onChange={(e) => set("edition", e.target.value)}
            placeholder="2027"
            aria-invalid={Boolean(errors.edition) || undefined}
          />
        </FormField>
      </div>

      <FormField
        label="Season description"
        htmlFor="identity-description"
        error={errors.description}
        optional
        hint="Appears on the season hub and in search previews."
      >
        <Textarea
          id="identity-description"
          rows={4}
          value={value.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="What makes this season special?"
          aria-invalid={Boolean(errors.description) || undefined}
        />
      </FormField>

      <FormField label="Organising team" htmlFor="identity-organiser" error={errors.organiser} required>
        <Input
          id="identity-organiser"
          value={value.organiser}
          onChange={(e) => set("organiser", e.target.value)}
          placeholder="Campus Esports League Organising Committee"
          aria-invalid={Boolean(errors.organiser) || undefined}
        />
      </FormField>

      <fieldset className="rounded-2xl border border-line bg-white/[0.02] p-4 sm:p-5">
        <legend className="px-1 text-xs font-semibold tracking-[0.14em] text-faint uppercase">
          Artwork links (optional)
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <FormField label="Logo URL" htmlFor="identity-logo" error={errors.logoUrl}>
            <Input
              id="identity-logo"
              value={value.logoUrl}
              onChange={(e) => set("logoUrl", e.target.value)}
              placeholder="https://… or /brand/logo.png"
              aria-invalid={Boolean(errors.logoUrl) || undefined}
            />
          </FormField>
          <FormField label="Banner URL" htmlFor="identity-banner" error={errors.bannerUrl}>
            <Input
              id="identity-banner"
              value={value.bannerUrl}
              onChange={(e) => set("bannerUrl", e.target.value)}
              placeholder="https://…"
              aria-invalid={Boolean(errors.bannerUrl) || undefined}
            />
          </FormField>
          <FormField label="Hero image URL" htmlFor="identity-hero" error={errors.heroImageUrl}>
            <Input
              id="identity-hero"
              value={value.heroImageUrl}
              onChange={(e) => set("heroImageUrl", e.target.value)}
              placeholder="https://…"
              aria-invalid={Boolean(errors.heroImageUrl) || undefined}
            />
          </FormField>
        </div>
      </fieldset>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 2 — Games                                                            */
/* -------------------------------------------------------------------------- */

const QUALIFICATION_LABELS: Record<string, string> = {
  auto: "Auto (computed from participants)",
  top2: "Top 2 per group",
  top4: "Top 4 per group",
};

export function GamesStepForm({
  value,
  errors,
  onChange,
}: {
  value: GameConfigInput[];
  errors: FieldErrors;
  onChange: (next: GameConfigInput[]) => void;
}) {
  const update = (index: number, patch: Partial<GameConfigInput>) =>
    onChange(value.map((game, i) => (i === index ? { ...game, ...patch } : game)));

  return (
    <div className="space-y-4">
      {errors.games && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {errors.games}
        </p>
      )}

      {value.map((game, index) => {
        const meta = getGameMeta(game.gameKey, game.name);
        const Icon = meta.icon;
        const err = (field: string) => errors[`games.${index}.${field}`];
        return (
          <section
            key={game.gameKey}
            className={
              game.enabled
                ? "rounded-2xl border border-line-strong bg-white/[0.03] p-4 sm:p-5"
                : "rounded-2xl border border-line bg-white/[0.015] p-4 opacity-75 transition-opacity focus-within:opacity-100 sm:p-5"
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-night-950/50"
                  style={{ color: meta.accentHex }}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    {meta.name}
                    {!game.enabled && <Badge variant="outline">Disabled</Badge>}
                  </p>
                  <p className="text-[0.68rem] text-faint">
                    {game.enabled
                      ? `${formatNaira(game.feeKobo)} · ${game.capacity} slots · ${game.groupCount} groups`
                      : "Not part of this season"}
                  </p>
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-muted">
                <span>{game.enabled ? "Enabled" : "Disabled"}</span>
                <Switch
                  checked={game.enabled}
                  onCheckedChange={(checked) => update(index, { enabled: checked })}
                  aria-label={`Enable ${game.name}`}
                />
              </label>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="Display name" htmlFor={`game-${index}-name`} error={err("name")}>
                <Input
                  id={`game-${index}-name`}
                  value={game.name}
                  onChange={(e) => update(index, { name: e.target.value })}
                  aria-invalid={Boolean(err("name")) || undefined}
                />
              </FormField>
              <FormField label="Capacity" htmlFor={`game-${index}-capacity`} error={err("capacity")}>
                <Input
                  id={`game-${index}-capacity`}
                  type="number"
                  min={4}
                  max={256}
                  value={Number.isFinite(game.capacity) ? game.capacity : ""}
                  onChange={(e) => update(index, { capacity: toNumber(e.target.value) })}
                  aria-invalid={Boolean(err("capacity")) || undefined}
                />
              </FormField>
              <FormField
                label="Entry fee (₦)"
                htmlFor={`game-${index}-fee`}
                error={errors[`games.${index}.feeKobo`]}
                hint="Charged per player via Paystack."
              >
                <Input
                  id={`game-${index}-fee`}
                  type="number"
                  min={0}
                  step={50}
                  value={Number.isFinite(game.feeKobo) ? game.feeKobo / 100 : ""}
                  onChange={(e) => update(index, { feeKobo: Math.round(toNumber(e.target.value) * 100) })}
                  aria-invalid={Boolean(errors[`games.${index}.feeKobo`]) || undefined}
                />
              </FormField>
              <FormField label="Minimum participants" htmlFor={`game-${index}-min`} error={err("minParticipants")}>
                <Input
                  id={`game-${index}-min`}
                  type="number"
                  min={2}
                  max={256}
                  value={Number.isFinite(game.minParticipants) ? game.minParticipants : ""}
                  onChange={(e) => update(index, { minParticipants: toNumber(e.target.value) })}
                  aria-invalid={Boolean(err("minParticipants")) || undefined}
                />
              </FormField>
              <FormField label="Groups" htmlFor={`game-${index}-groups`} error={err("groupCount")}>
                <Input
                  id={`game-${index}-groups`}
                  type="number"
                  min={1}
                  max={16}
                  value={Number.isFinite(game.groupCount) ? game.groupCount : ""}
                  onChange={(e) => update(index, { groupCount: toNumber(e.target.value) })}
                  aria-invalid={Boolean(err("groupCount")) || undefined}
                />
              </FormField>
              <FormField label="Group stage days" htmlFor={`game-${index}-days`} error={err("groupDurationDays")}>
                <Input
                  id={`game-${index}-days`}
                  type="number"
                  min={1}
                  max={120}
                  value={Number.isFinite(game.groupDurationDays) ? game.groupDurationDays : ""}
                  onChange={(e) => update(index, { groupDurationDays: toNumber(e.target.value) })}
                  aria-invalid={Boolean(err("groupDurationDays")) || undefined}
                />
              </FormField>
              <FormField label="Qualification" htmlFor={`game-${index}-qual`} error={err("qualification.mode")}>
                <Select
                  id={`game-${index}-qual`}
                  value={game.qualification.mode}
                  onChange={(e) =>
                    update(index, {
                      qualification: { ...game.qualification, mode: e.target.value as "auto" | "top2" | "top4" },
                    })
                  }
                >
                  {Object.entries(QUALIFICATION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Sort order" htmlFor={`game-${index}-sort`} error={err("sortOrder")} hint="Lower shows first.">
                <Input
                  id={`game-${index}-sort`}
                  type="number"
                  min={0}
                  max={999}
                  value={Number.isFinite(game.sortOrder) ? game.sortOrder : ""}
                  onChange={(e) => update(index, { sortOrder: toNumber(e.target.value) })}
                />
              </FormField>
              <FormField label="Match format" htmlFor={`game-${index}-format`} error={err("matchFormat")} className="sm:col-span-2">
                <Input
                  id={`game-${index}-format`}
                  value={game.matchFormat}
                  onChange={(e) => update(index, { matchFormat: e.target.value })}
                  aria-invalid={Boolean(err("matchFormat")) || undefined}
                />
              </FormField>
              <FormField
                label="Scoring format"
                htmlFor={`game-${index}-scoring`}
                error={err("scoringFormat")}
                className="sm:col-span-2"
              >
                <Input
                  id={`game-${index}-scoring`}
                  value={game.scoringFormat}
                  onChange={(e) => update(index, { scoringFormat: e.target.value })}
                  aria-invalid={Boolean(err("scoringFormat")) || undefined}
                />
              </FormField>
            </div>

            <div className="mt-4">
              <Label>Knockout rounds for this game</Label>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2.5">
                {(
                  [
                    ["roundOf16", "Round of 16"],
                    ["quarterFinals", "Quarter-finals"],
                    ["semiFinals", "Semi-finals"],
                    ["thirdPlace", "Third-place playoff"],
                    ["final", "Final"],
                  ] as const
                ).map(([key, label]) => (
                  <Checkbox
                    key={key}
                    checked={game.knockout[key]}
                    onChange={(e) =>
                      update(index, { knockout: { ...game.knockout, [key]: e.target.checked } })
                    }
                    label={<span className="text-sm text-ink/90">{label}</span>}
                  />
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 3 — Registration                                                     */
/* -------------------------------------------------------------------------- */

const REQUIRED_FIELD_OPTIONS: { key: string; label: string }[] = [
  { key: "fullName", label: "Full name" },
  { key: "email", label: "Email address" },
  { key: "phone", label: "Phone number" },
  { key: "whatsapp", label: "WhatsApp number" },
  { key: "campus", label: "Campus / institution" },
  { key: "matricNumber", label: "Matric / student number" },
  { key: "inGameUsername", label: "In-game username" },
];

export function RegistrationStepForm({
  value,
  errors,
  onChange,
}: {
  value: RegistrationStepInput;
  errors: FieldErrors;
  onChange: (next: RegistrationStepInput) => void;
}) {
  const set = <K extends keyof RegistrationStepInput>(key: K, v: RegistrationStepInput[K]) =>
    onChange({ ...value, [key]: v });

  const toggleRequired = (key: string) => {
    const has = value.requiredFields.includes(key);
    const next = has
      ? value.requiredFields.filter((f) => f !== key)
      : [...value.requiredFields, key];
    set("requiredFields", next);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Registration opens"
          htmlFor="reg-opens"
          error={errors.registrationOpensAt}
          hint="West Africa Time (Africa/Lagos)."
          required
        >
          <Input
            id="reg-opens"
            type="datetime-local"
            value={value.registrationOpensAt}
            onChange={(e) => set("registrationOpensAt", e.target.value)}
            aria-invalid={Boolean(errors.registrationOpensAt) || undefined}
          />
        </FormField>
        <FormField
          label="Registration closes"
          htmlFor="reg-closes"
          error={errors.registrationClosesAt}
          hint="Must be after the opening time."
          required
        >
          <Input
            id="reg-closes"
            type="datetime-local"
            value={value.registrationClosesAt}
            onChange={(e) => set("registrationClosesAt", e.target.value)}
            aria-invalid={Boolean(errors.registrationClosesAt) || undefined}
          />
        </FormField>
      </div>

      <FormField label="Eligibility" htmlFor="reg-eligibility" error={errors.eligibility} required>
        <Textarea
          id="reg-eligibility"
          rows={3}
          value={value.eligibility}
          onChange={(e) => set("eligibility", e.target.value)}
          aria-invalid={Boolean(errors.eligibility) || undefined}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Max entries per game" htmlFor="reg-max" error={errors.maxEntriesPerGame}>
          <Input
            id="reg-max"
            type="number"
            min={4}
            max={256}
            value={Number.isFinite(value.maxEntriesPerGame) ? value.maxEntriesPerGame : ""}
            onChange={(e) => set("maxEntriesPerGame", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.maxEntriesPerGame) || undefined}
          />
        </FormField>
        <FormField
          label="Slot reservation (minutes)"
          htmlFor="reg-hold"
          error={errors.slotReservationMinutes}
          hint="Unpaid reservations expire after this window."
        >
          <Input
            id="reg-hold"
            type="number"
            min={5}
            max={240}
            value={Number.isFinite(value.slotReservationMinutes) ? value.slotReservationMinutes : ""}
            onChange={(e) => set("slotReservationMinutes", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.slotReservationMinutes) || undefined}
          />
        </FormField>
        <div className="rounded-2xl border border-line bg-white/[0.02] px-4 py-3">
          <p className="text-[0.64rem] font-semibold tracking-[0.14em] text-faint uppercase">Payment</p>
          <p className="mt-1.5 flex items-center gap-2 text-sm font-medium text-ink">
            Paystack <span className="text-faint">·</span> NGN
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Verified server-side before a slot is confirmed.
          </p>
        </div>
      </div>

      <div>
        <Label>Required registration fields</Label>
        <div className="mt-2 flex flex-wrap gap-2">
          {REQUIRED_FIELD_OPTIONS.map((option) => (
            <ToggleChip
              key={option.key}
              active={value.requiredFields.includes(option.key)}
              onClick={() => toggleRequired(option.key)}
            >
              {option.label}
            </ToggleChip>
          ))}
        </div>
        {errors.requiredFields && <p className="mt-1.5 text-xs text-danger">{errors.requiredFields}</p>}
      </div>

      <FormField label="Registration terms" htmlFor="reg-terms" error={errors.terms} required>
        <Textarea
          id="reg-terms"
          rows={3}
          value={value.terms}
          onChange={(e) => set("terms", e.target.value)}
          aria-invalid={Boolean(errors.terms) || undefined}
        />
      </FormField>

      <SwitchRow
        id="reg-auto-open"
        checked={value.autoOpenRegistrationOnPublish}
        onChange={(checked) => set("autoOpenRegistrationOnPublish", checked)}
        label="Open registration immediately on publish"
        description="When off, the season publishes as Upcoming and registration opens when you trigger it (or at the opening time)."
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 4 — Calendar                                                         */
/* -------------------------------------------------------------------------- */

const TIMEZONES = [
  "Africa/Lagos",
  "Africa/Accra",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "Africa/Cairo",
  "Europe/London",
  "UTC",
];

export function CalendarStepForm({
  value,
  errors,
  onChange,
}: {
  value: CalendarStepInput;
  errors: FieldErrors;
  onChange: (next: CalendarStepInput) => void;
}) {
  const set = <K extends keyof CalendarStepInput>(key: K, v: CalendarStepInput[K]) =>
    onChange({ ...value, [key]: v });

  const windowDays =
    value.competitionStartDate && value.competitionEndDate
      ? diffCalendarDays(value.competitionStartDate, value.competitionEndDate) + 1
      : null;
  const requiredDays =
    (Number(value.groupStageDays) || 0) + (Number(value.knockoutStageDays) || 0);
  const fits = windowDays !== null && windowDays >= requiredDays && windowDays >= 1;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Competition start date" htmlFor="cal-start" error={errors.competitionStartDate} required>
          <Input
            id="cal-start"
            type="date"
            value={value.competitionStartDate}
            onChange={(e) => set("competitionStartDate", e.target.value)}
            aria-invalid={Boolean(errors.competitionStartDate) || undefined}
          />
        </FormField>
        <FormField label="Competition end date" htmlFor="cal-end" error={errors.competitionEndDate} required>
          <Input
            id="cal-end"
            type="date"
            value={value.competitionEndDate}
            onChange={(e) => set("competitionEndDate", e.target.value)}
            aria-invalid={Boolean(errors.competitionEndDate) || undefined}
          />
        </FormField>
        <FormField label="Group stage days" htmlFor="cal-group" error={errors.groupStageDays} required>
          <Input
            id="cal-group"
            type="number"
            min={1}
            max={120}
            value={Number.isFinite(value.groupStageDays) ? value.groupStageDays : ""}
            onChange={(e) => set("groupStageDays", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.groupStageDays) || undefined}
          />
        </FormField>
        <FormField label="Knockout stage days" htmlFor="cal-knockout" error={errors.knockoutStageDays} required>
          <Input
            id="cal-knockout"
            type="number"
            min={1}
            max={60}
            value={Number.isFinite(value.knockoutStageDays) ? value.knockoutStageDays : ""}
            onChange={(e) => set("knockoutStageDays", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.knockoutStageDays) || undefined}
          />
        </FormField>
      </div>

      <div
        className={
          fits
            ? "flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/25 bg-success/[0.06] px-4 py-3 text-xs text-success"
            : "flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning/[0.07] px-4 py-3 text-xs text-warning"
        }
      >
        <span>
          {windowDays === null
            ? "Pick the competition start and end dates to check the window."
            : `Competition window: ${windowDays} day${windowDays === 1 ? "" : "s"} · required: ${requiredDays} days (group + knockout).`}
        </span>
        {windowDays !== null && (
          <strong className="font-semibold">{fits ? "Fits the window" : "Does not fit — extend the window or shorten a stage"}</strong>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField
          label="Daily fixture release"
          htmlFor="cal-release"
          error={errors.dailyFixtureReleaseTime}
          hint="24-hour HH:mm"
          required
        >
          <Input
            id="cal-release"
            type="time"
            value={value.dailyFixtureReleaseTime}
            onChange={(e) => set("dailyFixtureReleaseTime", e.target.value)}
            aria-invalid={Boolean(errors.dailyFixtureReleaseTime) || undefined}
          />
        </FormField>
        <FormField
          label="Daily match deadline"
          htmlFor="cal-deadline"
          error={errors.dailyMatchDeadline}
          hint="Evidence due by this time."
          required
        >
          <Input
            id="cal-deadline"
            type="time"
            value={value.dailyMatchDeadline}
            onChange={(e) => set("dailyMatchDeadline", e.target.value)}
            aria-invalid={Boolean(errors.dailyMatchDeadline) || undefined}
          />
        </FormField>
        <FormField label="Timezone" htmlFor="cal-tz" error={errors.timezone} required>
          <Select
            id="cal-tz"
            value={value.timezone}
            onChange={(e) => set("timezone", e.target.value)}
            aria-invalid={Boolean(errors.timezone) || undefined}
          >
            {(TIMEZONES.includes(value.timezone) ? TIMEZONES : [value.timezone, ...TIMEZONES]).map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Buffer days" htmlFor="cal-buffer" error={errors.bufferDays} hint="Catch-up days after the stages.">
          <Input
            id="cal-buffer"
            type="number"
            min={0}
            max={30}
            value={Number.isFinite(value.bufferDays) ? value.bufferDays : ""}
            onChange={(e) => set("bufferDays", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.bufferDays) || undefined}
          />
        </FormField>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 5 — Groups & fixtures                                                */
/* -------------------------------------------------------------------------- */

export function GroupsStepForm({
  value,
  errors,
  onChange,
}: {
  value: GroupsStepInput;
  errors: FieldErrors;
  onChange: (next: GroupsStepInput) => void;
}) {
  const set = <K extends keyof GroupsStepInput>(key: K, v: GroupsStepInput[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="space-y-5">
      {errors.games && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {errors.games}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="Group count" htmlFor="grp-count" error={errors.groupCount} required>
          <Input
            id="grp-count"
            type="number"
            min={1}
            max={16}
            value={Number.isFinite(value.groupCount) ? value.groupCount : ""}
            onChange={(e) => set("groupCount", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.groupCount) || undefined}
          />
        </FormField>
        <FormField
          label="Group allocation"
          htmlFor="grp-alloc"
          error={errors.allocationMethod}
          hint="Snake seeding keeps groups balanced."
        >
          <Select
            id="grp-alloc"
            value={value.allocationMethod}
            onChange={(e) => set("allocationMethod", e.target.value as "snake" | "random")}
          >
            <option value="snake">Snake seeding</option>
            <option value="random">Random draw</option>
          </Select>
        </FormField>
        <FormField
          label="Round-robin format"
          htmlFor="grp-rr"
          error={errors.roundRobinFormat}
          hint="Fixed for CEL competition integrity."
        >
          <Input id="grp-rr" value="Single round-robin" readOnly disabled />
        </FormField>
        <FormField
          label="Fixture distribution days"
          htmlFor="grp-dist"
          error={errors.fixtureDistributionDays}
          hint="Days over which group fixtures are spread."
          required
        >
          <Input
            id="grp-dist"
            type="number"
            min={1}
            max={60}
            value={Number.isFinite(value.fixtureDistributionDays) ? value.fixtureDistributionDays : ""}
            onChange={(e) => set("fixtureDistributionDays", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.fixtureDistributionDays) || undefined}
          />
        </FormField>
        <FormField
          label="Max matches per player per day"
          htmlFor="grp-max"
          error={errors.maxMatchesPerParticipantPerDay}
          hint="Across all games combined."
          required
        >
          <Input
            id="grp-max"
            type="number"
            min={1}
            max={10}
            value={Number.isFinite(value.maxMatchesPerParticipantPerDay) ? value.maxMatchesPerParticipantPerDay : ""}
            onChange={(e) => set("maxMatchesPerParticipantPerDay", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.maxMatchesPerParticipantPerDay) || undefined}
          />
        </FormField>
        <FormField
          label="Release lead days"
          htmlFor="grp-lead"
          error={errors.releaseLeadDays}
          hint="How many days ahead fixtures become visible."
        >
          <Input
            id="grp-lead"
            type="number"
            min={0}
            max={7}
            value={Number.isFinite(value.releaseLeadDays) ? value.releaseLeadDays : ""}
            onChange={(e) => set("releaseLeadDays", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.releaseLeadDays) || undefined}
          />
        </FormField>
      </div>

      <FormField label="Group balance rules" htmlFor="grp-balance" error={errors.balanceRules} required>
        <Textarea
          id="grp-balance"
          rows={3}
          value={value.balanceRules}
          onChange={(e) => set("balanceRules", e.target.value)}
          aria-invalid={Boolean(errors.balanceRules) || undefined}
        />
      </FormField>

      <div className="flex items-start gap-3 rounded-2xl border border-line bg-white/[0.02] px-4 py-3.5 text-xs leading-relaxed text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
        <p>
          Before saving, the backend checks that every group-stage fixture can fit into the
          distribution days without any player exceeding the daily limit across all enabled games.
          If not, you&apos;ll see exactly which setting to change.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 6 — Knockout                                                         */
/* -------------------------------------------------------------------------- */

export function KnockoutStepForm({
  value,
  errors,
  onChange,
}: {
  value: KnockoutStepInput;
  errors: FieldErrors;
  onChange: (next: KnockoutStepInput) => void;
}) {
  const set = <K extends keyof KnockoutStepInput>(key: K, v: KnockoutStepInput[K]) =>
    onChange({ ...value, [key]: v });

  const rounds = [
    { key: "roundOf16", label: "Round of 16", hint: "Top 2 from each of 4 groups (16 players)" },
    { key: "quarterFinals", label: "Quarter-finals", hint: "8 players" },
    { key: "semiFinals", label: "Semi-finals", hint: "4 players" },
    { key: "thirdPlace", label: "Third-place playoff", hint: "Losers of the semi-finals" },
    { key: "final", label: "Final", hint: "The championship match" },
  ] as const;

  return (
    <div className="space-y-5">
      {errors.knockout && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {errors.knockout}
        </p>
      )}

      <FormField
        label="Qualification rule"
        htmlFor="ko-qual"
        error={errors.qualificationRule}
        hint="How many players advance per group. Must be consistent with each game's qualification setting."
      >
        <Select
          id="ko-qual"
          value={value.qualificationRule}
          onChange={(e) => set("qualificationRule", e.target.value as "auto" | "top2" | "top4")}
        >
          <option value="auto">Auto — compute from group count and game settings</option>
          <option value="top2">Top 2 per group (16-player bracket with 4 groups)</option>
          <option value="top4">Top 4 per group</option>
        </Select>
      </FormField>

      <div>
        <Label>Knockout rounds</Label>
        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
          {rounds.map((round) => (
            <div
              key={round.key}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/[0.02] px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium text-ink">{round.label}</p>
                <p className="text-xs text-muted">{round.hint}</p>
              </div>
              <Switch
                checked={Boolean(value[round.key])}
                onCheckedChange={(checked) => set(round.key, checked)}
                aria-label={`Enable ${round.label}`}
              />
            </div>
          ))}
        </div>
        {(errors.roundOf16 || errors.quarterFinals || errors.semiFinals || errors.final) && (
          <p role="alert" className="mt-2 text-xs text-danger">
            {errors.roundOf16 || errors.quarterFinals || errors.semiFinals || errors.final}
          </p>
        )}
      </div>

      <div className="flex items-start gap-4 rounded-2xl border border-brand/25 bg-brand/[0.07] p-4 sm:p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-brand/30 bg-brand/15 text-[color:var(--accent)]">
          <Dices className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Draw mode: random (locked)</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Brackets and group allocations are always produced by the backend&apos;s random draw and
            persisted server-side. The draw cannot be manually seeded or reshuffled from the UI — any
            official redraw is a separate, audited admin action.
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 7 — Results & disputes                                               */
/* -------------------------------------------------------------------------- */

export function ResultsStepForm({
  value,
  errors,
  onChange,
}: {
  value: ResultsStepInput;
  errors: FieldErrors;
  onChange: (next: ResultsStepInput) => void;
}) {
  const set = <K extends keyof ResultsStepInput>(key: K, v: ResultsStepInput[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <SwitchRow
          id="res-evidence"
          checked={value.evidenceRequired}
          onChange={(checked) => set("evidenceRequired", checked)}
          label="Compulsory screenshot evidence"
          description="CEL default: every result needs valid screenshot evidence before approval. Turning this off weakens dispute resolution."
        />
        <SwitchRow
          id="res-confirm"
          checked={value.opponentConfirmationRequired}
          onChange={(checked) => set("opponentConfirmationRequired", checked)}
          label="Opponent confirmation required"
          description="Opponents confirm or dispute submitted results before auto-approval."
        />
        <SwitchRow
          id="res-complaints"
          checked={value.complaintsEnabled}
          onChange={(checked) => set("complaintsEnabled", checked)}
          label="Complaints enabled"
          description="Players can file complaints against results, no-shows and rule violations."
        />
        <SwitchRow
          id="res-override"
          checked={value.adminOverrideAllowed}
          onChange={(checked) => set("adminOverrideAllowed", checked)}
          label="Allow audited admin overrides"
          description="Results Managers and Competition Managers can correct official results with a mandatory reason recorded in the audit log."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField
          label="Auto-approval time"
          htmlFor="res-auto"
          error={errors.autoApprovalTime}
          hint="Results approve at this time if no complaint."
          required
        >
          <Input
            id="res-auto"
            type="time"
            value={value.autoApprovalTime}
            onChange={(e) => set("autoApprovalTime", e.target.value)}
            aria-invalid={Boolean(errors.autoApprovalTime) || undefined}
          />
        </FormField>
        <FormField label="Walkover trigger" htmlFor="res-walkover" error={errors.walkoverTrigger}>
          <Select
            id="res-walkover"
            value={value.walkoverTrigger}
            onChange={(e) =>
              set("walkoverTrigger", e.target.value as "no_show_15min" | "no_show_30min" | "admin_only")
            }
          >
            <option value="admin_only">Admin decision only</option>
            <option value="no_show_15min">No-show after 15 minutes</option>
            <option value="no_show_30min">No-show after 30 minutes</option>
          </Select>
        </FormField>
        <FormField label="Walkover score" htmlFor="res-walkover-score" error={errors.walkoverScore} required>
          <Input
            id="res-walkover-score"
            value={value.walkoverScore}
            onChange={(e) => set("walkoverScore", e.target.value)}
            placeholder="3-0"
            aria-invalid={Boolean(errors.walkoverScore) || undefined}
          />
        </FormField>
        <FormField
          label="Administrative draw score"
          htmlFor="res-admin-draw"
          error={errors.administrativeDrawScore}
          hint="Applied when nobody submits — no points awarded."
          required
        >
          <Input
            id="res-admin-draw"
            value={value.administrativeDrawScore}
            onChange={(e) => set("administrativeDrawScore", e.target.value)}
            placeholder="0-0"
            aria-invalid={Boolean(errors.administrativeDrawScore) || undefined}
          />
        </FormField>
        <FormField
          label="Disconnection retries"
          htmlFor="res-retries"
          error={errors.disconnectionRetries}
          hint="Replay attempts per player per match."
        >
          <Input
            id="res-retries"
            type="number"
            min={0}
            max={5}
            value={Number.isFinite(value.disconnectionRetries) ? value.disconnectionRetries : ""}
            onChange={(e) => set("disconnectionRetries", toNumber(e.target.value))}
            aria-invalid={Boolean(errors.disconnectionRetries) || undefined}
          />
        </FormField>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 8 — Overall championship                                             */
/* -------------------------------------------------------------------------- */

export function ChampionshipStepForm({
  value,
  errors,
  onChange,
  gameCount,
}: {
  value: ChampionshipStepInput;
  errors: FieldErrors;
  onChange: (next: ChampionshipStepInput) => void;
  gameCount: number;
}) {
  const set = <K extends keyof ChampionshipStepInput>(key: K, v: ChampionshipStepInput[K]) =>
    onChange({ ...value, [key]: v });

  const updateBand = (index: number, patch: Partial<ChampionshipStepInput["pointsScale"][number]>) =>
    set(
      "pointsScale",
      value.pointsScale.map((band, i) => (i === index ? { ...band, ...patch } : band)),
    );

  const updateTieBreaker = (index: number, text: string) =>
    set(
      "tieBreakers",
      value.tieBreakers.map((tb, i) => (i === index ? text : tb)),
    );

  return (
    <div className="space-y-5">
      <FormField
        label="Minimum games for Overall Championship"
        htmlFor="champ-min"
        error={errors.minGamesForOverall}
        hint={`Players must enter at least this many games to qualify. ${gameCount} game${gameCount === 1 ? "" : "s"} currently enabled.`}
        required
      >
        <Input
          id="champ-min"
          type="number"
          min={1}
          max={4}
          value={Number.isFinite(value.minGamesForOverall) ? value.minGamesForOverall : ""}
          onChange={(e) => set("minGamesForOverall", toNumber(e.target.value))}
          aria-invalid={Boolean(errors.minGamesForOverall) || undefined}
        />
      </FormField>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <Label className="mb-0">Championship points scale</Label>
            <p className="text-xs text-muted">Placement bands and the championship points each band earns.</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              set("pointsScale", [...value.pointsScale, { position: "", points: 10 }].slice(0, 12))
            }
            disabled={value.pointsScale.length >= 12}
          >
            <Plus aria-hidden="true" /> Add band
          </Button>
        </div>
        {errors.pointsScale && <p className="mb-2 text-xs text-danger">{errors.pointsScale}</p>}
        <div className="space-y-2">
          {value.pointsScale.map((band, index) => (
            <div key={index} className="flex items-start gap-2">
              <GripVertical className="mt-3 size-4 shrink-0 text-faint" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Band ${index + 1} position label`}
                  value={band.position}
                  placeholder="e.g. 5th–8th"
                  onChange={(e) => updateBand(index, { position: e.target.value })}
                  aria-invalid={Boolean(errors[`pointsScale.${index}.position`]) || undefined}
                />
                {errors[`pointsScale.${index}.position`] && (
                  <p className="mt-1 text-xs text-danger">{errors[`pointsScale.${index}.position`]}</p>
                )}
              </div>
              <div className="w-24 shrink-0 sm:w-28">
                <Input
                  aria-label={`Band ${index + 1} points`}
                  type="number"
                  min={0}
                  max={1000}
                  value={Number.isFinite(band.points) ? band.points : ""}
                  onChange={(e) => updateBand(index, { points: toNumber(e.target.value) })}
                  aria-invalid={Boolean(errors[`pointsScale.${index}.points`]) || undefined}
                />
                {errors[`pointsScale.${index}.points`] && (
                  <p className="mt-1 text-xs text-danger">{errors[`pointsScale.${index}.points`]}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  set(
                    "pointsScale",
                    value.pointsScale.filter((_, i) => i !== index),
                  )
                }
                disabled={value.pointsScale.length <= 1}
                aria-label={`Remove band ${index + 1}`}
                className="mt-1.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-danger/10 hover:text-danger disabled:pointer-events-none disabled:opacity-30"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          <button
            type="button"
            onClick={() =>
              set("pointsScale", [
                { position: "1st", points: 100 },
                { position: "2nd", points: 90 },
                { position: "3rd", points: 80 },
                { position: "4th", points: 75 },
                { position: "5th–8th", points: 65 },
                { position: "9th–12th", points: 50 },
                { position: "13th–16th", points: 35 },
                { position: "17th–20th", points: 20 },
                { position: "21st–30th", points: 10 },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2.5 py-1.5 font-medium text-muted transition-colors hover:text-ink"
          >
            <RefreshCw className="size-3" aria-hidden="true" /> Restore CEL default scale
          </button>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <Label className="mb-0">Tie-breakers</Label>
            <p className="text-xs text-muted">Applied in order when Overall Scores are level.</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => set("tieBreakers", [...value.tieBreakers, ""].slice(0, 8))}
            disabled={value.tieBreakers.length >= 8}
          >
            <Plus aria-hidden="true" /> Add tie-breaker
          </Button>
        </div>
        {errors.tieBreakers && <p className="mb-2 text-xs text-danger">{errors.tieBreakers}</p>}
        <div className="space-y-2">
          {value.tieBreakers.map((tb, index) => (
            <div key={index} className="flex items-start gap-2">
              <span className="mt-3 w-5 shrink-0 text-right text-xs font-semibold text-faint tabular-nums">
                {index + 1}.
              </span>
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Tie-breaker ${index + 1}`}
                  value={tb}
                  placeholder="e.g. Most games entered"
                  onChange={(e) => updateTieBreaker(index, e.target.value)}
                  aria-invalid={Boolean(errors[`tieBreakers.${index}`]) || undefined}
                />
                {errors[`tieBreakers.${index}`] && (
                  <p className="mt-1 text-xs text-danger">{errors[`tieBreakers.${index}`]}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => set("tieBreakers", value.tieBreakers.filter((_, i) => i !== index))}
                disabled={value.tieBreakers.length <= 1}
                aria-label={`Remove tie-breaker ${index + 1}`}
                className="mt-1.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-danger/10 hover:text-danger disabled:pointer-events-none disabled:opacity-30"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <FormField
        label="Withdrawal treatment"
        htmlFor="champ-withdrawal"
        error={errors.withdrawalTreatment}
        hint="Explain what happens to points and the games-entered divisor when a player withdraws."
        required
      >
        <Textarea
          id="champ-withdrawal"
          rows={3}
          value={value.withdrawalTreatment}
          onChange={(e) => set("withdrawalTreatment", e.target.value)}
          aria-invalid={Boolean(errors.withdrawalTreatment) || undefined}
        />
      </FormField>

      <div className="rounded-2xl border border-line bg-white/[0.02] px-4 py-3.5 text-xs leading-relaxed text-muted">
        <span className="font-semibold text-ink">Overall Score</span> = sum of all game championship
        points ÷ number of games entered. Only players meeting the minimum game count qualify for the
        Overall Championship.
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 9 — Branding                                                         */
/* -------------------------------------------------------------------------- */

export function BrandingStepForm({
  value,
  errors,
  onChange,
  games,
}: {
  value: BrandingStepInput;
  errors: FieldErrors;
  onChange: (next: BrandingStepInput) => void;
  games: { gameKey: string; name: string; enabled: boolean }[];
}) {
  const set = <K extends keyof BrandingStepInput>(key: K, v: BrandingStepInput[K]) =>
    onChange({ ...value, [key]: v });
  const enabledGames = games.filter((g) => g.enabled);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
        <FormField
          label="Accent colour"
          htmlFor="brand-accent"
          error={errors.accentColor}
          hint="Drives buttons, highlights and gradients across the public site."
          required
        >
          <div className="flex gap-2">
            <input
              type="color"
              aria-label="Pick accent colour"
              value={/^#[0-9a-fA-F]{6}$/.test(value.accentColor) ? value.accentColor : "#3d7bff"}
              onChange={(e) => set("accentColor", e.target.value.toUpperCase())}
              className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-line-strong bg-night-900 p-1"
            />
            <Input
              id="brand-accent"
              value={value.accentColor}
              onChange={(e) => set("accentColor", e.target.value)}
              placeholder="#3D7BFF"
              className="font-mono"
              aria-invalid={Boolean(errors.accentColor) || undefined}
            />
          </div>
        </FormField>

        <FormField label="Featured game" htmlFor="brand-featured" error={errors.featuredGameKey} hint="Highlighted across season promotion.">
          <Select
            id="brand-featured"
            value={value.featuredGameKey}
            onChange={(e) => set("featuredGameKey", e.target.value)}
          >
            <option value="">No featured game</option>
            {enabledGames.map((game) => (
              <option key={game.gameKey} value={game.gameKey}>
                {game.name}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <FormField
        label="Announcement banner"
        htmlFor="brand-banner-text"
        error={errors.announcementBanner}
        hint={`${value.announcementBanner.length}/220 characters · shown on the home page and announcements.`}
      >
        <Input
          id="brand-banner-text"
          value={value.announcementBanner}
          maxLength={220}
          onChange={(e) => set("announcementBanner", e.target.value)}
          placeholder="Season 1 registration opens soon — 30 slots per game."
          aria-invalid={Boolean(errors.announcementBanner) || undefined}
        />
      </FormField>

      <SwitchRow
        id="brand-public"
        checked={value.isPublic}
        onChange={(checked) => set("isPublic", checked)}
        label="Visible on the public site"
        description="Public seasons appear on the home page, seasons archive and have a public hub page."
      />

      <fieldset className="rounded-2xl border border-line bg-white/[0.02] p-4 sm:p-5">
        <legend className="px-1 text-xs font-semibold tracking-[0.14em] text-faint uppercase">
          Public artwork (optional)
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <FormField label="Logo URL" htmlFor="brand-logo" error={errors.logoUrl}>
            <Input
              id="brand-logo"
              value={value.logoUrl}
              onChange={(e) => set("logoUrl", e.target.value)}
              placeholder="https://… or /brand/…"
              aria-invalid={Boolean(errors.logoUrl) || undefined}
            />
          </FormField>
          <FormField label="Banner URL" htmlFor="brand-banner" error={errors.bannerUrl}>
            <Input
              id="brand-banner"
              value={value.bannerUrl}
              onChange={(e) => set("bannerUrl", e.target.value)}
              placeholder="https://…"
              aria-invalid={Boolean(errors.bannerUrl) || undefined}
            />
          </FormField>
          <FormField label="Hero image URL" htmlFor="brand-hero" error={errors.heroImageUrl}>
            <Input
              id="brand-hero"
              value={value.heroImageUrl}
              onChange={(e) => set("heroImageUrl", e.target.value)}
              placeholder="https://…"
              aria-invalid={Boolean(errors.heroImageUrl) || undefined}
            />
          </FormField>
        </div>
      </fieldset>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Step 10 — Operations & team                                               */
/* -------------------------------------------------------------------------- */

const CHANNEL_OPTIONS: { key: "email" | "whatsapp" | "in_app"; label: string }[] = [
  { key: "email", label: "Email" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "in_app", label: "In-app" },
];

export function OperationsStepForm({
  value,
  errors,
  onChange,
  adminOptions,
}: {
  value: OperationsStepInput;
  errors: FieldErrors;
  onChange: (next: OperationsStepInput) => void;
  adminOptions: { id: string; name: string; email: string }[];
}) {
  const set = <K extends keyof OperationsStepInput>(key: K, v: OperationsStepInput[K]) =>
    onChange({ ...value, [key]: v });

  const updateManager = (index: number, patch: Partial<OperationsStepInput["managers"][number]>) =>
    set(
      "managers",
      value.managers.map((m, i) => (i === index ? { ...m, ...patch } : m)),
    );

  const toggleChannel = (key: "email" | "whatsapp" | "in_app") => {
    const has = value.notificationPreferences.includes(key);
    set(
      "notificationPreferences",
      has
        ? value.notificationPreferences.filter((c) => c !== key)
        : [...value.notificationPreferences, key],
    );
  };

  const roleName = (key: string) => SYSTEM_ROLES.find((r) => r.key === key)?.name ?? key;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Organising team" htmlFor="ops-organiser" error={errors.organiser} required>
          <Input
            id="ops-organiser"
            value={value.organiser}
            onChange={(e) => set("organiser", e.target.value)}
            aria-invalid={Boolean(errors.organiser) || undefined}
          />
        </FormField>
        <FormField label="Support email" htmlFor="ops-email" error={errors.supportEmail} required>
          <Input
            id="ops-email"
            type="email"
            value={value.supportEmail}
            onChange={(e) => set("supportEmail", e.target.value)}
            placeholder="support@campusel.gg"
            aria-invalid={Boolean(errors.supportEmail) || undefined}
          />
        </FormField>
        <FormField label="Support phone" htmlFor="ops-phone" error={errors.supportPhone} optional>
          <Input
            id="ops-phone"
            value={value.supportPhone}
            onChange={(e) => set("supportPhone", e.target.value)}
            placeholder="+234 800 000 0000"
            aria-invalid={Boolean(errors.supportPhone) || undefined}
          />
        </FormField>
        <FormField
          label="WhatsApp group link"
          htmlFor="ops-whatsapp"
          error={errors.whatsappGroupUrl}
          hint="Invite link shared with confirmed players."
          optional
        >
          <Input
            id="ops-whatsapp"
            value={value.whatsappGroupUrl}
            onChange={(e) => set("whatsappGroupUrl", e.target.value)}
            placeholder="https://chat.whatsapp.com/…"
            aria-invalid={Boolean(errors.whatsappGroupUrl) || undefined}
          />
        </FormField>
      </div>

      <div>
        <Label>Notification channels</Label>
        <div className="mt-2 flex flex-wrap gap-2">
          {CHANNEL_OPTIONS.map((option) => (
            <ToggleChip
              key={option.key}
              active={value.notificationPreferences.includes(option.key)}
              onClick={() => toggleChannel(option.key)}
            >
              {option.label}
            </ToggleChip>
          ))}
        </div>
        {errors.notificationPreferences && (
          <p className="mt-1.5 text-xs text-danger">{errors.notificationPreferences}</p>
        )}
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <Label className="mb-0">Season managers</Label>
            <p className="text-xs text-muted">
              Assign existing administrators to season roles. Emails must match an active admin account.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              set("managers", [...value.managers, { roleKey: "results_manager", adminEmail: "" }].slice(0, 20))
            }
            disabled={value.managers.length >= 20}
          >
            <Plus aria-hidden="true" /> Add manager
          </Button>
        </div>
        {errors.managers && <p className="mb-2 text-xs text-danger">{errors.managers}</p>}

        {value.managers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">
            No season managers assigned yet. The creator keeps access as Super Admin / Season Manager.
          </div>
        ) : (
          <div className="space-y-2.5">
            {value.managers.map((manager, index) => (
              <div
                key={index}
                className="grid gap-3 rounded-2xl border border-line bg-white/[0.02] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-start"
              >
                <div>
                  <Select
                    aria-label={`Manager ${index + 1} role`}
                    value={manager.roleKey}
                    onChange={(e) => updateManager(index, { roleKey: e.target.value })}
                  >
                    {ASSIGNABLE_ROLE_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {roleName(key)}
                      </option>
                    ))}
                  </Select>
                  {errors[`managers.${index}.roleKey`] && (
                    <p className="mt-1 text-xs text-danger">{errors[`managers.${index}.roleKey`]}</p>
                  )}
                </div>
                <div>
                  <Input
                    list="cel-admin-emails"
                    aria-label={`Manager ${index + 1} admin email`}
                    value={manager.adminEmail}
                    onChange={(e) => updateManager(index, { adminEmail: e.target.value })}
                    placeholder="admin@campusel.gg"
                    aria-invalid={Boolean(errors[`managers.${index}.adminEmail`]) || undefined}
                  />
                  {errors[`managers.${index}.adminEmail`] && (
                    <p className="mt-1 text-xs text-danger">{errors[`managers.${index}.adminEmail`]}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => set("managers", value.managers.filter((_, i) => i !== index))}
                  aria-label={`Remove manager ${index + 1}`}
                  className="flex size-11 items-center justify-center rounded-xl text-faint transition-colors hover:bg-danger/10 hover:text-danger"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
        <datalist id="cel-admin-emails">
          {adminOptions.map((admin) => (
            <option key={admin.id} value={admin.email}>
              {admin.name}
            </option>
          ))}
        </datalist>
        {adminOptions.length > 0 && (
          <p className="mt-2 text-xs text-faint">
            Active admins: {adminOptions.map((a) => a.email).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}

export type { GamesStepInput };
