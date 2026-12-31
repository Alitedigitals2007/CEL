/**
 * Permission catalog and system roles.
 *
 * Permissions are enforced on the server (layouts, server actions and
 * services). The UI only uses these keys to hide controls for convenience.
 */

export interface PermissionDefinition {
  key: string;
  name: string;
  description: string;
  group: string;
}

export const PERMISSIONS: PermissionDefinition[] = [
  { key: "seasons.manage", name: "Manage seasons", description: "Create seasons and edit season setup.", group: "Seasons" },
  { key: "seasons.publish", name: "Publish seasons", description: "Mark a season ready and publish it publicly.", group: "Seasons" },
  { key: "seasons.archive", name: "Archive seasons", description: "Complete and archive seasons.", group: "Seasons" },
  { key: "games.manage", name: "Manage games", description: "Configure games, capacities and fees per season.", group: "Seasons" },

  { key: "participants.manage", name: "Manage participants", description: "View and manage participant records.", group: "Participants" },
  { key: "registrations.manage", name: "Manage registrations", description: "Review, approve and manage registrations.", group: "Participants" },

  { key: "payments.manage", name: "Manage payments", description: "Verify, reconcile and refund payments.", group: "Payments" },

  { key: "groups.manage", name: "Manage groups", description: "Generate groups and manage group membership.", group: "Competition" },
  { key: "fixtures.manage", name: "Manage fixtures", description: "Generate, release and reschedule fixtures.", group: "Competition" },
  { key: "results.review", name: "Review results", description: "Review, approve or reject submitted results.", group: "Competition" },
  { key: "results.override", name: "Override results", description: "Correct official results with an audited override.", group: "Competition" },
  { key: "complaints.manage", name: "Manage complaints", description: "Investigate and resolve complaints and disputes.", group: "Competition" },
  { key: "walkovers.manage", name: "Manage walkovers", description: "Record and override walkover decisions.", group: "Competition" },
  { key: "withdrawals.manage", name: "Manage withdrawals", description: "Approve and process participant withdrawals.", group: "Competition" },
  { key: "evidence.view", name: "View evidence", description: "Access private result and complaint evidence.", group: "Competition" },
  { key: "standings.manage", name: "Manage standings", description: "Recalculate and verify group standings.", group: "Competition" },
  { key: "champions.manage", name: "Manage champions", description: "Confirm individual champions and the overall leaderboard.", group: "Competition" },

  { key: "announcements.manage", name: "Manage announcements", description: "Create and publish season announcements.", group: "Content" },
  { key: "admins.manage", name: "Manage administrators", description: "Invite, deactivate and manage administrators.", group: "Administration" },
  { key: "roles.manage", name: "Manage roles", description: "Create roles and assign permissions.", group: "Administration" },
  { key: "audit.view", name: "View audit logs", description: "Read the immutable administrative audit log.", group: "Administration" },
  { key: "reports.view", name: "View reports", description: "View and export competition reports.", group: "Administration" },
  { key: "settings.manage", name: "Manage platform settings", description: "Change global platform settings.", group: "Administration" },
];

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);

export interface RoleDefinition {
  key: string;
  name: string;
  description: string;
  /** "*" grants every permission. */
  permissions: string[] | "*";
}

export const SYSTEM_ROLES: RoleDefinition[] = [
  {
    key: "super_admin",
    name: "Super Admin",
    description: "Complete platform access. Can manage administrators and permissions.",
    permissions: "*",
  },
  {
    key: "season_manager",
    name: "Season Manager",
    description: "Creates and manages seasons and their configuration.",
    permissions: ["seasons.manage", "seasons.publish", "seasons.archive", "games.manage", "announcements.manage", "reports.view"],
  },
  {
    key: "player_manager",
    name: "Player Manager",
    description: "Manages registrations, participants and player records.",
    permissions: ["participants.manage", "registrations.manage", "reports.view"],
  },
  {
    key: "payment_manager",
    name: "Payment Manager",
    description: "Manages and reconciles Paystack payments.",
    permissions: ["payments.manage", "registrations.manage", "reports.view"],
  },
  {
    key: "fixture_manager",
    name: "Fixture Manager",
    description: "Generates, releases and reschedules fixtures.",
    permissions: ["fixtures.manage", "groups.manage", "reports.view"],
  },
  {
    key: "results_manager",
    name: "Results Manager",
    description: "Reviews and approves submitted results.",
    permissions: ["results.review", "evidence.view", "standings.manage", "reports.view"],
  },
  {
    key: "complaint_manager",
    name: "Complaint Manager",
    description: "Manages disputes, complaints and walkovers.",
    permissions: ["complaints.manage", "evidence.view", "walkovers.manage", "reports.view"],
  },
  {
    key: "competition_manager",
    name: "Competition Manager",
    description: "Manages groups, draws, brackets, standings and champions.",
    permissions: ["groups.manage", "fixtures.manage", "results.review", "results.override", "complaints.manage", "standings.manage", "champions.manage", "reports.view"],
  },
  {
    key: "content_manager",
    name: "Content Manager",
    description: "Manages public content and announcements.",
    permissions: ["announcements.manage", "seasons.manage", "seasons.publish"],
  },
  {
    key: "auditor",
    name: "Auditor",
    description: "Read-only access to authorised records and audit history.",
    permissions: ["audit.view", "reports.view"],
  },
];

/** Roles that can be assigned to a season workspace (Step 10 of the wizard). */
export const ASSIGNABLE_ROLE_KEYS = SYSTEM_ROLES.filter((r) => r.key !== "super_admin" && r.key !== "auditor").map((r) => r.key);

export function hasPermission(
  admin: { isSuperAdmin: boolean; permissions: string[] },
  permission: string,
): boolean {
  if (admin.isSuperAdmin) return true;
  return admin.permissions.includes(permission);
}

export function hasAnyPermission(
  admin: { isSuperAdmin: boolean; permissions: string[] },
  required: string[],
): boolean {
  return admin.isSuperAdmin || required.some((p) => admin.permissions.includes(p));
}
