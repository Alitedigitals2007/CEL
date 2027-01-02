"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart,
  CalendarDays,
  ChevronLeft,
  ClipboardList,
  CreditCard,
  ExternalLink,
  Gamepad2,
  GitBranch,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  UserCog,
  UserMinus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { logoutAction } from "@/app/admin/actions";
import { CelLogo, CelMark } from "@/components/brand/cel-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Drawer } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, initials } from "@/lib/utils";

export interface ShellAdmin {
  id: string;
  name: string;
  email: string;
  isSuperAdmin: boolean;
  roles: { key: string; name: string }[];
  permissions: string[];
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/seasons", label: "Seasons", icon: Trophy },
  { href: "/admin/games", label: "Games", icon: Gamepad2, permission: "games.manage" },
  { href: "/admin/groups", label: "Groups", icon: Layers, permission: "groups.manage" },
  { href: "/admin/fixtures", label: "Fixtures", icon: CalendarDays, permission: "fixtures.manage" },
  { href: "/admin/results", label: "Results", icon: ListChecks, permission: "results.review" },
  { href: "/admin/complaints", label: "Complaints", icon: ShieldAlert, permission: "complaints.manage" },
  { href: "/admin/walkovers", label: "Walkovers", icon: ShieldCheck, permission: "walkovers.manage" },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: UserMinus, permission: "withdrawals.manage" },
  { href: "/admin/draws", label: "Knockout Draws", icon: GitBranch, permission: "fixtures.manage" },
  { href: "/admin/registrations", label: "Registrations", icon: ClipboardList, permission: "registrations.manage" },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, permission: "payments.manage" },
  { href: "/admin/players", label: "Players", icon: Users, permission: "participants.manage" },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone, permission: "announcements.manage" },
  { href: "/admin/admins", label: "Admin Users", icon: UserCog, permission: "admins.manage" },
  { href: "/admin/roles", label: "Roles", icon: KeyRound, permission: "roles.manage" },
  { href: "/admin/settings", label: "Platform Settings", icon: Settings, permission: "settings.manage" },
  { href: "/admin/reports", label: "Reports", icon: BarChart, permission: "reports.view" },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, permission: "audit.view" },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavList({
  admin,
  collapsed = false,
  onNavigate,
}: {
  admin: ShellAdmin;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter(
    (item) => !item.permission || admin.isSuperAdmin || admin.permissions.includes(item.permission),
  );

  return (
    <nav aria-label="Admin sections" className="space-y-1">
      {items.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={collapsed ? item.label : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              collapsed && "justify-center px-0",
              active
                ? "bg-volt/10 text-ink"
                : "text-muted hover:bg-white/[0.05] hover:text-ink",
            )}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-full bg-volt"
              />
            )}
            <Icon
              className={cn("size-[1.1rem] shrink-0", active ? "text-volt" : "text-faint group-hover:text-muted")}
            />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

const SIDEBAR_COOKIE = "cel_admin_sidebar";

export function AdminShell({
  admin,
  initialCollapsed = false,
  children,
}: {
  admin: ShellAdmin;
  initialCollapsed?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(initialCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [lastPathname, setLastPathname] = React.useState(pathname);

  // Close the mobile drawer whenever the route changes (render-time state sync).
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setMobileOpen(false);
  }

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("cel.admin.sidebar", next ? "collapsed" : "expanded");
        document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
      } catch {
        /* ignore storage errors */
      }
      return next;
    });
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logoutAction();
      toast.success("Signed out");
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setSigningOut(false);
      toast.error("Could not sign out. Please try again.");
    }
  };

  const primaryRole = admin.isSuperAdmin ? "Super Admin" : (admin.roles[0]?.name ?? "Administrator");

  return (
    <div className="min-h-dvh bg-night-950">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-night-900/70 backdrop-blur-xl transition-[width] duration-300 lg:flex",
          collapsed ? "w-[4.75rem]" : "w-[16.5rem]",
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-line px-4",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {collapsed ? (
            <Link href="/admin" aria-label="CEL admin dashboard" className="rounded-xl">
              <CelMark className="size-9" />
            </Link>
          ) : (
            <>
              <CelLogo href="/admin" compact className="scale-[0.92] origin-left" />
              <span className="rounded-full border border-volt/25 bg-volt/10 px-2 py-0.5 text-[0.58rem] font-bold tracking-[0.14em] text-volt uppercase">
                Admin
              </span>
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {!collapsed && (
            <p className="mb-2 px-3 text-[0.6rem] font-semibold tracking-[0.18em] text-faint uppercase">
              Operations
            </p>
          )}
          <NavList admin={admin} collapsed={collapsed} />

          <div className="mt-6 border-t border-line pt-4">
            {!collapsed && (
              <p className="mb-2 px-3 text-[0.6rem] font-semibold tracking-[0.18em] text-faint uppercase">
                Public site
              </p>
            )}
            <Link
              href="/"
              target="_blank"
              title={collapsed ? "View public site" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-white/[0.05] hover:text-ink",
                collapsed && "justify-center px-0",
              )}
            >
              <ExternalLink className="size-[1.1rem] shrink-0 text-faint group-hover:text-muted" />
              {!collapsed && <span>View public site</span>}
            </Link>
          </div>
        </div>

        <div className="border-t border-line p-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2 py-1">
              <span className="flex size-9 items-center justify-center rounded-full bg-brand/20 text-xs font-bold text-ink">
                {initials(admin.name)}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Sign out"
                className="flex size-8 items-center justify-center rounded-lg text-faint transition-colors hover:bg-white/[0.06] hover:text-danger"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-white/[0.03] p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/20 text-xs font-bold text-ink">
                {initials(admin.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{admin.name}</p>
                <p className="truncate text-[0.68rem] text-faint">{primaryRole}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Sign out"
                title="Sign out"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile drawer */}
      <Drawer
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        title={
          <span className="flex items-center gap-2">
            <CelMark className="size-7" /> CEL Admin
          </span>
        }
        description={`Signed in as ${admin.name}`}
        side="left"
        className="bg-night-900"
      >
        <NavList admin={admin} onNavigate={() => setMobileOpen(false)} />
        <div className="mt-6 border-t border-line pt-4">
          <Link
            href="/"
            target="_blank"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-white/[0.05] hover:text-ink"
          >
            <ExternalLink className="size-[1.1rem] text-faint" aria-hidden="true" /> View public site
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted transition-colors hover:bg-danger/10 hover:text-danger"
          >
            <LogOut className="size-[1.1rem] text-faint" aria-hidden="true" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </Drawer>

      {/* Main column */}
      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-300",
          collapsed ? "lg:pl-[4.75rem]" : "lg:pl-[16.5rem]",
        )}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-night-950/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="flex size-10 items-center justify-center rounded-xl border border-line bg-white/[0.03] text-ink transition-colors hover:bg-white/[0.07] lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden size-10 items-center justify-center rounded-xl border border-line bg-white/[0.03] text-muted transition-colors hover:bg-white/[0.07] hover:text-ink lg:flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4.5" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="size-4.5" aria-hidden="true" />
              )}
            </button>
            <span className="hidden items-center gap-2 text-sm text-muted sm:flex">
              <ShieldCheck className="size-4 text-volt" aria-hidden="true" />
              Operations console
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="hidden items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1.5 text-xs text-muted md:flex">
              <span className="size-1.5 rounded-full bg-volt" aria-hidden="true" />
              {admin.isSuperAdmin ? "Super Admin" : primaryRole}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full border border-line bg-white/[0.03] py-1 pr-2.5 pl-1 text-sm text-ink transition-colors outline-none hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt"
                  aria-label="Account menu"
                >
                  <span className="flex size-8 items-center justify-center rounded-full bg-brand/20 text-xs font-bold">
                    {initials(admin.name)}
                  </span>
                  <span className="hidden max-w-[9rem] truncate text-sm font-medium sm:block">
                    {admin.name}
                  </span>
                  <ChevronLeft className="hidden size-3.5 -rotate-90 text-faint sm:block" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
                <div className="px-3 pb-2">
                  <p className="truncate text-sm font-semibold text-ink">{admin.name}</p>
                  <p className="truncate text-xs text-faint">{admin.email}</p>
                </div>
                <DropdownMenuSeparator />
                <div className="px-3 py-1.5">
                  <p className="text-[0.62rem] font-semibold tracking-[0.14em] text-faint uppercase">
                    Roles
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {(admin.roles.length > 0 ? admin.roles : [{ key: "none", name: "No role assigned" }]).map(
                      (role) => (
                        <span
                          key={role.key}
                          className="rounded-md border border-line bg-white/[0.04] px-1.5 py-0.5 text-[0.66rem] text-muted"
                        >
                          {role.name}
                        </span>
                      ),
                    )}
                  </p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/admin/seasons">
                    <Trophy /> Seasons
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/" target="_blank">
                    <ExternalLink /> Public site
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    void handleSignOut();
                  }}
                  className="text-danger data-[highlighted]:bg-danger/10 data-[highlighted]:text-danger [&_svg]:text-danger"
                >
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

/** Small visual back-link used on admin sub-pages. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      {children}
    </Link>
  );
}
