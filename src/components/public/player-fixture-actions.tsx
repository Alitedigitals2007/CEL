"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Flag, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  confirmResultAction,
  submitComplaintAction,
  submitResultAction,
} from "@/app/(public)/my-fixtures/actions";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";

export interface PlayerFixtureActionsProps {
  fixtureId: string;
  seasonId: string;
  gameName: string;
  myName: string;
  opponentName: string | null;
  home: boolean;
  status: string;
  mySubmission: {
    id: string;
    homeScore: number;
    awayScore: number;
    status: string;
  } | null;
  opponentSubmission: {
    id: string;
    homeScore: number;
    awayScore: number;
    status: string;
  } | null;
  officialResult: { homeScore: number; awayScore: number } | null;
  hasOpenComplaint: boolean;
  evidenceRequired: boolean;
  complaintsEnabled: boolean;
}

const CATEGORY_OPTIONS = [
  { value: "opponent_unresponsive", label: "Opponent unresponsive" },
  { value: "opponent_refused", label: "Opponent refused to play" },
  { value: "score_disagreement", label: "Score disagreement" },
  { value: "technical_disconnection", label: "Technical disconnection" },
  { value: "manipulated_evidence", label: "Suspected manipulated evidence" },
  { value: "other", label: "Other" },
];

export function PlayerFixtureActions(props: PlayerFixtureActionsProps) {
  const router = useRouter();
  const [panel, setPanel] = React.useState<"result" | "complaint" | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [evidenceCount, setEvidenceCount] = React.useState(0);

  const canSubmitResult =
    ["released", "awaiting_result", "disputed"].includes(props.status) &&
    !props.officialResult &&
    Boolean(props.opponentName) &&
    (!props.mySubmission || props.mySubmission.status === "rejected");

  const canConfirmOpponent =
    props.opponentSubmission?.status === "pending" &&
    !props.officialResult &&
    props.status !== "disputed" &&
    !props.hasOpenComplaint &&
    (!props.mySubmission || props.mySubmission.status === "rejected");

  const canComplain =
    props.complaintsEnabled &&
    !props.hasOpenComplaint &&
    Boolean(props.opponentName) &&
    ["released", "awaiting_result", "result_submitted", "disputed"].includes(props.status);

  const close = () => {
    setPanel(null);
    setError(null);
    setEvidenceCount(0);
  };

  const onConfirm = async () => {
    if (!props.opponentSubmission) return;
    setBusy(true);
    setError(null);
    try {
      const result = await confirmResultAction(props.opponentSubmission.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success("Result confirmed");
      close();
      router.refresh();
    } catch {
      setError("Could not confirm the result. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const onSubmitResult = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const result = await submitResultAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(
        result.data.status === "confirmed"
          ? "Result submitted and confirmed automatically"
          : "Result submitted. Waiting for opponent confirmation.",
      );
      close();
      router.refresh();
    } catch {
      setError("Could not submit the result. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const onSubmitComplaint = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const result = await submitComplaintAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success("Complaint filed. The organising team will review it.");
      close();
      router.refresh();
    } catch {
      setError("Could not file the complaint. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const homeName = props.home ? props.myName : props.opponentName ?? "Opponent";
  const awayName = props.home ? props.opponentName ?? "Opponent" : props.myName;

  return (
    <div className="mt-3 border-t border-line pt-3">
      {props.officialResult && (
        <p className="text-xs text-muted">
          Official result:{" "}
          <span className="font-display font-semibold text-ink tabular-nums">
            {props.officialResult.homeScore} – {props.officialResult.awayScore}
          </span>
        </p>
      )}

      {!props.officialResult && (
        <div className="space-y-1.5 text-xs text-muted">
          {props.mySubmission && (
            <p>
              Your submission:{" "}
              <span className="font-semibold text-ink tabular-nums">
                {props.mySubmission.homeScore} – {props.mySubmission.awayScore}
              </span>{" "}
              <span className="text-faint">({props.mySubmission.status.replaceAll("_", " ")})</span>
            </p>
          )}
          {props.opponentSubmission && (
            <p>
              Opponent submission:{" "}
              <span className="font-semibold text-ink tabular-nums">
                {props.opponentSubmission.homeScore} – {props.opponentSubmission.awayScore}
              </span>{" "}
              <span className="text-faint">
                ({props.opponentSubmission.status.replaceAll("_", " ")})
              </span>
            </p>
          )}
          {props.hasOpenComplaint && <p className="text-warning">A complaint is open for this fixture.</p>}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
        >
          {error}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {canSubmitResult && panel !== "result" && (
          <Button type="button" variant="primary" size="sm" onClick={() => setPanel("result")}>
            Submit result
          </Button>
        )}
        {canConfirmOpponent && (
          <Button type="button" variant="secondary" size="sm" loading={busy} onClick={onConfirm}>
            <Check aria-hidden="true" /> Confirm {props.opponentSubmission?.homeScore}–{props.opponentSubmission?.awayScore}
          </Button>
        )}
        {canComplain && panel !== "complaint" && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setPanel("complaint")}>
            <Flag aria-hidden="true" /> Raise complaint
          </Button>
        )}
        {panel && (
          <Button type="button" variant="ghost" size="sm" onClick={close}>
            Cancel
          </Button>
        )}
      </div>

      {panel === "result" && (
        <form
          onSubmit={onSubmitResult}
          encType="multipart/form-data"
          className="mt-4 space-y-3 rounded-2xl border border-line bg-night-950/40 p-4"
        >
          <input type="hidden" name="seasonId" value={props.seasonId} />
          <input type="hidden" name="fixtureId" value={props.fixtureId} />
          <p className="text-xs text-muted">
            Enter the score exactly as it finished ({homeName} is home, {awayName} is away).
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={`Home score — ${homeName}`} htmlFor={`home-${props.fixtureId}`}>
              <Input
                id={`home-${props.fixtureId}`}
                name="homeScore"
                type="number"
                min={0}
                step={1}
                required
                inputMode="numeric"
              />
            </FormField>
            <FormField label={`Away score — ${awayName}`} htmlFor={`away-${props.fixtureId}`}>
              <Input
                id={`away-${props.fixtureId}`}
                name="awayScore"
                type="number"
                min={0}
                step={1}
                required
                inputMode="numeric"
              />
            </FormField>
          </div>
          <FormField label="Notes (optional)" htmlFor={`notes-${props.fixtureId}`}>
            <Textarea id={`notes-${props.fixtureId}`} name="notes" rows={2} maxLength={500} />
          </FormField>
          <FormField
            label={props.evidenceRequired ? "Screenshot evidence (compulsory)" : "Screenshot evidence (optional)"}
            htmlFor={`evidence-${props.fixtureId}`}
            hint={`PNG, JPG, WEBP, GIF or PDF · up to 6 files${evidenceCount > 0 ? ` · ${evidenceCount} selected` : ""}`}
          >
            <Input
              id={`evidence-${props.fixtureId}`}
              name="evidence"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              multiple
              required={props.evidenceRequired}
              onChange={(event) => setEvidenceCount(event.target.files?.length ?? 0)}
            />
          </FormField>
          <Button type="submit" variant="primary" size="sm" loading={busy}>
            <Upload aria-hidden="true" /> Submit result
          </Button>
        </form>
      )}

      {panel === "complaint" && (
        <form
          onSubmit={onSubmitComplaint}
          encType="multipart/form-data"
          className="mt-4 space-y-3 rounded-2xl border border-line bg-night-950/40 p-4"
        >
          <input type="hidden" name="seasonId" value={props.seasonId} />
          <input type="hidden" name="fixtureId" value={props.fixtureId} />
          <FormField label="Category" htmlFor={`category-${props.fixtureId}`}>
            <Select id={`category-${props.fixtureId}`} name="category" required defaultValue="">
              <option value="" disabled>
                Select a category
              </option>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="What happened?" htmlFor={`explanation-${props.fixtureId}`}>
            <Textarea
              id={`explanation-${props.fixtureId}`}
              name="explanation"
              rows={3}
              minLength={10}
              maxLength={1500}
              required
            />
          </FormField>
          <FormField
            label="Supporting evidence (compulsory)"
            htmlFor={`complaint-evidence-${props.fixtureId}`}
            hint={`PNG, JPG, WEBP, GIF or PDF · up to 6 files${evidenceCount > 0 ? ` · ${evidenceCount} selected` : ""}`}
          >
            <Input
              id={`complaint-evidence-${props.fixtureId}`}
              name="evidence"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              multiple
              required
              onChange={(event) => setEvidenceCount(event.target.files?.length ?? 0)}
            />
          </FormField>
          <Button type="submit" variant="primary" size="sm" loading={busy}>
            <Send aria-hidden="true" /> File complaint
          </Button>
        </form>
      )}
    </div>
  );
}
