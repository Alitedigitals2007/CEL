import type { SeasonStatus } from "@/db/schema/season-config";

export type BadgeVariant =
  | "default"
  | "brand"
  | "volt"
  | "success"
  | "warning"
  | "danger"
  | "gold"
  | "outline"
  | "live";

export interface StatusMeta {
  label: string;
  short: string;
  variant: BadgeVariant;
  description: string;
}

export const SEASON_STATUS_META: Record<SeasonStatus, StatusMeta> = {
  draft: {
    label: "Draft",
    short: "Draft",
    variant: "default",
    description: "Created but setup has not started.",
  },
  setup: {
    label: "In setup",
    short: "Setup",
    variant: "default",
    description: "The Season Setup Wizard is in progress.",
  },
  ready: {
    label: "Ready",
    short: "Ready",
    variant: "brand",
    description: "Validated and ready to publish, but not yet public.",
  },
  upcoming: {
    label: "Upcoming",
    short: "Upcoming",
    variant: "warning",
    description: "Published and visible to the public. Registration has not opened yet.",
  },
  registration_open: {
    label: "Registration open",
    short: "Reg. open",
    variant: "volt",
    description: "Players can register and pay for their slots.",
  },
  registration_closed: {
    label: "Registration closed",
    short: "Reg. closed",
    variant: "default",
    description: "Registration has closed and participants are being confirmed.",
  },
  preparation: {
    label: "Preparation",
    short: "Prep",
    variant: "brand",
    description: "Groups, fixtures and brackets are being prepared.",
  },
  live: {
    label: "Live now",
    short: "Live",
    variant: "live",
    description: "The competition is underway.",
  },
  completed: {
    label: "Completed",
    short: "Completed",
    variant: "success",
    description: "The season has finished and champions are recorded.",
  },
  archived: {
    label: "Archived",
    short: "Archived",
    variant: "outline",
    description: "Preserved as part of CEL history. Read-only.",
  },
};

export function seasonStatusMeta(status: SeasonStatus | string): StatusMeta {
  return SEASON_STATUS_META[status as SeasonStatus] ?? SEASON_STATUS_META.draft;
}
