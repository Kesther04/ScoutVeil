import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { Link, NavLink, Outlet, useLocation, useMatches } from "react-router-dom";
import {
  CreditCard,
  LayoutGrid,
  Settings,
  Users,
  Radar,
  Fingerprint,
  Sparkles,
  Bell,
  Search,
  Plus,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import Logo from "../shared/components/Logo";
import Modal from "../shared/components/Modal";
import CompetitorForm from "../modules/competitors/components/CompetitorForm";
import { CompetitorsProvider } from "../modules/competitors";
import type { ShellContext } from "../modules/competitors/hooks/useAddCompetitor";
import { useCompetitors } from "../modules/competitors/hooks/useCompetitors";
import { AlertsProvider, RealTimeAlertToast } from "../modules/ai-interpretation";
import { useRealTimeAlerts } from "../modules/ai-interpretation/hooks/useRealTimeAlerts";
import { useAuth } from "../modules/auth";
import { GlobalSearch } from "../modules/search";
import type { User } from "../modules/auth/types";

/* ------------------------------------------------------------------ */
/*  DashboardShell                                                      */
/*  Shared chrome for every authenticated ScoutVeil screen: top bar    */
/*  plus left sidebar. Rendered once at the /app route level, pages    */
/*  render into it through an Outlet, so Dashboard, Competitors,       */
/*  Signal Monitor, OSINT, Digest and Alerts never rebuild the frame.  */
/*                                                                      */
/*  Page title and subtitle come from each route's handle rather than  */
/*  props, so the shell has no knowledge of which page is active,      */
/*  it just reads whatever the matched route declares.                 */
/*                                                                      */
/*  Same dark, amber accent language as the marketing site: void bg,   */
/*  signal amber, paper text, ghost secondary text. No grid texture    */
/*  here, this is a working surface, not the hero.                     */
/* ------------------------------------------------------------------ */

type NavItem = {
  label: string;
  to: string;
  icon: typeof LayoutGrid;
};

const primaryNav: NavItem[] = [
  { label: "Dashboard", to: "/app", icon: LayoutGrid },
  { label: "Competitors", to: "/app/competitors", icon: Users },
  { label: "Signal Monitor", to: "/app/signals", icon: Radar },
  { label: "OSINT", to: "/app/osint", icon: Fingerprint },
  { label: "AI Digest", to: "/app/digest", icon: Sparkles },
  { label: "Alerts", to: "/app/alerts", icon: Bell },
];

const accountNav: NavItem[] = [
  { label: "Settings", to: "/app/settings", icon: Settings },
  { label: "Billing", to: "/app/billing", icon: CreditCard },
];

/* Fallback titles keyed by pathname, used when a route has no handle.
   Add an entry here whenever a new top level page is wired up without
   a route handle yet. */
const fallbackTitles: Record<string, { title: string; subtitle?: string }> = {
  "/app": {
    title: "Dashboard",
    subtitle: "Overview across all tracked competitors",
  },
  "/app/competitors": {
    title: "Competitors",
    subtitle: "Every domain you are currently tracking",
  },
  "/app/signals": {
    title: "Signal Monitor",
    subtitle: "Website, hiring and public activity, in one feed",
  },
  "/app/osint": {
    title: "OSINT",
    subtitle: "Subdomains, DNS and infrastructure history",
  },
  "/app/digest": {
    title: "AI Digest",
    subtitle: "This week's changes, explained in plain language",
  },
  "/app/alerts": {
    title: "Alerts",
    subtitle: "Real time notifications and delivery preferences",
  },
};

/* A route can opt into a custom heading with:
   { path: "...", handle: { title: "...", subtitle: "..." } } */
type RouteHandle = { title?: string; subtitle?: string };

function usePageHeading() {
  const location = useLocation();
  const matches = useMatches();

  const withHandle = [...matches]
    .reverse()
    .find((m) => (m.handle as RouteHandle | undefined)?.title);

  if (withHandle) {
    const handle = withHandle.handle as RouteHandle;
    return { title: handle.title ?? "", subtitle: handle.subtitle };
  }

  return (
    fallbackTitles[location.pathname] ?? {
      title: "ScoutVeil",
      subtitle: undefined,
    }
  );
}

/* ------------------------------- Sidebar ------------------------------- */
/* Rendered twice: once pinned for lg+ screens, once as a slide-in drawer  */
/* for small screens. SidebarContent holds the shared markup so both stay  */
/* in sync; `variant` differences are handled by the wrappers below.       */

function SidebarContent({
  setModalOpen,
  onNavigate,
  onClose,
}: {
  setModalOpen: (open: boolean) => void;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  return (
    <>
      <div className="h-18 flex items-center justify-between px-6 border-b border-white/5">
        <Logo />
        {onClose && (
          <button
            aria-label="Close menu"
            onClick={onClose}
            className="lg:hidden w-8 h-8 rounded-lg border border-white/10 bg-white/2 hover:bg-white/5 transition-colors flex items-center justify-center"
          >
            <X className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.75} />
          </button>
        )}
      </div>

      <div className="px-4 pt-5">
        <button
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#E8A64A] hover:bg-[#F0B96B] transition-colors text-[#0B0D14] text-sm font-medium px-4 py-2.5"
          onClick={() => setModalOpen(true)}
        >
          <Plus className="w-4 h-4" />
          Add competitor
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 min-h-0 overflow-y-auto px-3 pt-6 space-y-1">
        {primaryNav.map((item) => (
          <SidebarLink key={item.to} item={item} onNavigate={onNavigate} />
        ))}
      </nav>

      <nav aria-label="Account" className="px-3 pb-4 pt-4 space-y-1">
        {accountNav.map((item) => (
          <SidebarLink key={item.to} item={item} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className="px-4 pb-5 pt-4 border-t border-white/5">
        <div className="rounded-xl border border-white/10 bg-white/2 px-4 py-3">
          <p className="text-xs font-medium text-[#E4E2ED] mb-1">Public sources only</p>
          <p className="text-[11px] text-[#94A3B8] leading-relaxed">
            Passive recon, no active scanning.
          </p>
        </div>
      </div>
    </>
  );
}

function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === "/app"}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
          isActive
            ? "bg-[#E8A64A]/10 text-[#F0B96B]"
            : "text-[#94A3B8] hover:text-[#E4E2ED] hover:bg-white/4"
        }`
      }
    >
      <Icon className="w-4 h-4" strokeWidth={1.75} />
      {item.label}
    </NavLink>
  );
}

function Sidebar({
  setModalOpen,
  mobileOpen,
  setMobileOpen,
}: {
  setModalOpen: (open: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}) {
  // Close on Esc while the mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, setMobileOpen]);

  // Lock body scroll while the drawer is open
  useEffect(() => {
    if (mobileOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [mobileOpen]);

  return (
    <>
      {/* Desktop: pinned sidebar, lg and up */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-white/5 bg-[#0B0D14] h-screen sticky top-0">
        <SidebarContent setModalOpen={setModalOpen} />
      </aside>

      {/* Mobile: backdrop */}
      <div
        className={`lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-200 ${
          mobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      {/* Mobile: slide-in drawer from the left, below lg */}
      <aside
        className={`lg:hidden fixed inset-y-0 left-0 z-50 w-72 max-w-[80vw] flex flex-col bg-[#0B0D14] border-r border-white/5 transform transition-transform duration-200 ease-out ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Sidebar navigation"
      >
        <SidebarContent
          setModalOpen={setModalOpen}
          onNavigate={() => setMobileOpen(false)}
          onClose={() => setMobileOpen(false)}
        />
      </aside>
    </>
  );
}

/* -------------------------------- Topbar -------------------------------- */
function Topbar({
  user,
  logout,
  onMenuClick,
}: {
  user: User | null;
  logout: () => Promise<void>;
  onMenuClick: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { title, subtitle } = usePageHeading();
  const { unread } = useRealTimeAlerts();

  return (
    <header className="sticky top-0 z-30 h-18 flex md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)_minmax(0,1fr)] items-center gap-4 lg:gap-6 border-b border-white/5 bg-[#0B0D14]/90 backdrop-blur-md px-4 lg:px-6">
      <div className="min-w-0">
        <h1 className="text-lg font-medium text-[#E4E2ED] truncate">{title}</h1>
        {subtitle && <p className="text-xs text-[#94A3B8] truncate">{subtitle}</p>}
      </div>

      <div className="hidden md:block">
        <GlobalSearch hasShortcut />
      </div>

      {/* Phones: the search takes over the bar while it's open */}
      {searchOpen && (
        <div className="md:hidden absolute inset-0 z-10 flex items-center gap-2 bg-[#0B0D14] px-4">
          <GlobalSearch autoFocus onDone={() => setSearchOpen(false)} />
          <button
            aria-label="Close search"
            onClick={() => setSearchOpen(false)}
            className="w-9 h-9 shrink-0 rounded-lg hover:bg-white/5 transition-colors flex items-center justify-center"
          >
            <X className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.75} />
          </button>
        </div>
      )}

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <button
          aria-label="Search"
          onClick={() => setSearchOpen(true)}
          className="md:hidden w-9 h-9 shrink-0 rounded-lg border border-white/10 bg-white/2 hover:bg-white/5 transition-colors flex items-center justify-center"
        >
          <Search className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.75} />
        </button>
        <Link
          to="/app/alerts"
          aria-label={unread > 0 ? `Alerts, ${unread} unread` : "Alerts"}
          className="relative w-9 h-9 rounded-lg border border-white/10 bg-white/2 hover:bg-white/5 transition-colors flex items-center justify-center"
        >
          <Bell className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.75} />
          {unread > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 px-1 rounded-full bg-[#E8A64A] text-[#0B0D14] text-[10px] font-medium tabular-nums flex items-center justify-center">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>

        {/* Hamburger: comes right after the notification icon, mobile only */}
        <button
          aria-label="Open menu"
          onClick={onMenuClick}
          className="lg:hidden w-9 h-9 shrink-0 rounded-lg border border-white/10 bg-white/2 hover:bg-white/5 transition-colors flex items-center justify-center"
        >
          <Menu className="w-4 h-4 text-[#E4E2ED]" strokeWidth={1.75} />
        </button>

        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/2 hover:bg-white/5 transition-colors pl-1 pr-2 py-1"
          >
            <div className="w-7 h-7 rounded-full bg-[#E8A64A]/15 flex items-center justify-center text-xs font-medium text-[#F0B96B]">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="w-full h-full rounded-full" />
              ) : (
                user?.fullName.charAt(0).toUpperCase()
              )}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-lg border border-white/10 bg-[#12141D] shadow-xl py-1">
              <Link
                to="/app/settings"
                onClick={() => setMenuOpen(false)}
                className="block px-3 py-2 text-sm text-[#E4E2ED] hover:bg-white/5"
              >
                Settings
              </Link>
              <Link
                to="/app/billing"
                onClick={() => setMenuOpen(false)}
                className="block px-3 py-2 text-sm text-[#E4E2ED] hover:bg-white/5"
              >
                Billing
              </Link>
              <div className="my-1 border-t border-white/5" />
              <button
                onClick={async () => {
                  await logout();
                }}
                className="block px-3 py-2 text-sm text-[#E85A4A] hover:bg-white/5 w-full text-left"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* -------------------------------- Shell -------------------------------- */
export default function DashboardShell(): ReactElement {
  return (
    <CompetitorsProvider>
      <AlertsProvider>
        <Shell />
      </AlertsProvider>
    </CompetitorsProvider>
  );
}

function Shell(): ReactElement {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { addCompetitor } = useCompetitors();
  const { user, logout } = useAuth();

  // Close the mobile drawer automatically if the viewport grows past lg
  useEffect(() => {
    const mql = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileSidebarOpen(false);
    };
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0D14] flex">
      <Sidebar
        setModalOpen={setIsModalOpen}
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar user={user} logout={logout} onMenuClick={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-6 py-8">
          <Outlet
            context={{ openAddCompetitor: () => setIsModalOpen(true) } satisfies ShellContext}
          />
          <RealTimeAlertToast />
          <Modal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            title="Add a competitor"
            subtitle="The first check starts right away."
          >
            <CompetitorForm
              onSubmit={async (payload) => {
                await addCompetitor(payload);
                setIsModalOpen(false);
              }}
              onCancel={() => setIsModalOpen(false)}
            />
          </Modal>
        </main>
      </div>
    </div>
  );
}
