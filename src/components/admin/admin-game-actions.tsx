"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateSeasonGameAction } from "@/app/admin/admin-actions";
import { Button } from "@/components/ui/button";
import { Checkbox, FormField, Input } from "@/components/ui/input";
import { nairaToKobo } from "@/lib/utils";

export function SeasonGameRowActions({
  gameId,
  initialEnabled,
  initialCapacity,
  initialFeeKobo,
}: {
  gameId: string;
  initialEnabled: boolean;
  initialCapacity: number;
  initialFeeKobo: number;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = React.useState(initialEnabled);
  const [capacity, setCapacity] = React.useState(String(initialCapacity));
  const [feeNaira, setFeeNaira] = React.useState(String(initialFeeKobo / 100));
  const [busy, setBusy] = React.useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const capacityValue = Number(capacity);
      const feeNairaValue = Number(feeNaira);
      if (!Number.isFinite(capacityValue) || capacityValue < 2) {
        toast.error("Capacity must be at least 2.");
        return;
      }
      if (!Number.isFinite(feeNairaValue) || feeNairaValue < 0) {
        toast.error("Entry fee cannot be negative.");
        return;
      }
      const result = await updateSeasonGameAction(gameId, {
        enabled,
        capacity: capacityValue,
        feeKobo: nairaToKobo(feeNairaValue),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Game updated");
      router.refresh();
    } catch {
      toast.error("Could not update the game.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <Checkbox
        id={`game-enabled-${gameId}`}
        label="Enabled"
        checked={enabled}
        onChange={(event) => setEnabled(event.target.checked)}
      />
      <FormField label="Capacity" htmlFor={`game-capacity-${gameId}`}>
        <Input
          id={`game-capacity-${gameId}`}
          type="number"
          value={capacity}
          onChange={(event) => setCapacity(event.target.value)}
          min={2}
        />
      </FormField>
      <FormField label="Entry fee" htmlFor={`game-fee-${gameId}`}>
        <Input
          id={`game-fee-${gameId}`}
          type="number"
          value={feeNaira}
          onChange={(event) => setFeeNaira(event.target.value)}
          min={0}
          step="any"
        />
      </FormField>
      <Button type="button" variant="secondary" size="sm" loading={busy} onClick={save}>
        Save game
      </Button>
    </div>
  );
}
