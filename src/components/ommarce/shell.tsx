import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LayoutGrid,
  List,
  LogOut,
  MapPin,
  MessageCircle,
  RefreshCw,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Moon,
  Sun,
  Table2,
  UsersRound,
  WifiOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { OmmarceProvider } from "@/lib/ommarce-store";
import { OmmarceChatProvider } from "@/lib/ommarce-chat-store";
import { useOmmarceChat } from "@/lib/ommarce-chat-context";
import { ViewModeProvider } from "@/lib/view-mode-store";
import { BROWSE_MODE_ENABLED, useViewMode } from "@/lib/view-mode-context";
import {
  WorkspacePreferencesProvider,
  useWorkspacePreferences,
  type ProductView,
} from "@/lib/workspace-preferences-context";
import { useAuth } from "@/lib/auth-context";
import { AccessProvider, useAccess } from "@/lib/access-context";
import { AuthProvider } from "@/lib/auth-provider";
import { chatSections } from "./chat";
import { useOmmarce } from "@/lib/ommarce-context";
import { cn } from "@/lib/utils";
import { syncPhoneTheme } from "@/lib/browser-display";
import { readBrandedPreference } from "@/lib/branding-storage";
import { BrandLogo } from "./brand-logo";

const primaryLinks = [
  { to: "/app" as const, label: "Home", icon: LayoutDashboard },
  { to: "/inventory" as const, label: "Inventory", icon: Boxes },
  { to: "/sales" as const, label: "Sales", icon: ShoppingBag },
  { to: "/customers" as const, label: "Customers", icon: UsersRound },
  { to: "/distribution" as const, label: "Branches", icon: MapPin },
];

const accountLinks = [
  { to: "/settings" as const, label: "Settings", icon: Settings2 },
  { to: "/users" as const, label: "Users & Access", icon: UsersRound },
];

const links = [...primaryLinks, ...accountLinks];
const chatPaths = new Set(Object.values(chatSections).map((section) => section.path));
const publicRoutes = new Set(["/", "/login", "/signup", "/marketplace", "/business-setup"]);
const navItemClass = (active: boolean, compact = false) =>
  cn(
    "ommarce-nav-item flex min-w-0 items-center gap-3 rounded-md px-3 font-medium transition-colors",
    compact ? "h-9 text-xs" : "h-10 text-base",
    active
      ? "ommarce-nav-active font-semibold text-foreground"
      : "text-muted-foreground/60 hover:text-foreground",
  );

function ThemeButton({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  const Icon = dark ? Sun : Moon;
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      title={label}
      aria-label={label}
      aria-pressed={dark}
      onClick={onToggle}
      className="size-9 rounded-full border border-border/60 bg-transparent p-0 text-muted-foreground hover:bg-background hover:text-foreground"
    >
      <Icon className="size-4" />
    </Button>
  );
}

function MobileMenuIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M4 8h16" />
      <path d="M4 16h12" />
    </svg>
  );
}

function MobileViewSelector({
  value,
  onChange,
}: {
  value: ProductView;
  onChange: (value: ProductView) => void;
}) {
  const options: [ProductView, typeof LayoutGrid, string][] = [
    ["grid", LayoutGrid, "Grid"],
    ["list", List, "List"],
    ["table", Table2, "Table"],
  ];
  return (
    <div className="w-[var(--ommarce-mobile-push-width)] shrink-0 px-5 pb-[18px] pt-2 md:hidden">
      <span className="block text-[12px] font-normal leading-4 text-muted-foreground">
        Data view experience
      </span>
      <div className="mt-1 grid grid-cols-3" role="group" aria-label="Product view">
        {options.map(([next, Icon, label]) => (
          <button
            key={next}
            type="button"
            aria-label={`${label} view`}
            aria-pressed={value === next}
            onClick={() => onChange(next)}
            className={cn(
              "flex w-full items-center gap-1 rounded px-0 text-center text-[12px] font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              next === "grid"
                ? "justify-start"
                : next === "table"
                  ? "justify-end"
                  : "justify-center",
              value === next
                ? "font-semibold text-foreground"
                : "text-muted-foreground/60 hover:text-foreground",
            )}
          >
            <Icon className="size-3.5 shrink-0" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function DesktopBranchPicker({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="ommarce-desktop-branch-picker hidden md:block">
      <span className="flex h-9 items-center gap-2 rounded-lg border border-border/70 bg-background px-2.5">
        <MapPin className="size-3.5 shrink-0 text-primary" />
        <select
          aria-label="Select branch"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 appearance-none truncate bg-transparent text-xs font-medium text-foreground outline-none"
        >
          {options.map((location) => (
            <option key={location} value={location}>
              {location === "All locations" ? "All branches" : location}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      </span>
    </label>
  );
}

function DesktopViewSelector({
  value,
  onChange,
}: {
  value: ProductView;
  onChange: (value: ProductView) => void;
}) {
  const options: [ProductView, typeof LayoutGrid, string][] = [
    ["grid", LayoutGrid, "Grid"],
    ["list", List, "List"],
    ["table", Table2, "Table"],
  ];
  return (
    <div className="ommarce-desktop-view-selector hidden md:block">
      <div className="flex items-center justify-between gap-1" role="group" aria-label="Data view">
        {options.map(([next, Icon, label]) => (
          <button
            key={next}
            type="button"
            aria-label={`${label} view`}
            aria-pressed={value === next}
            onClick={() => onChange(next)}
            className={cn(
              "flex h-8 shrink-0 items-center justify-center rounded-md text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              value === next
                ? "font-semibold text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-md",
                value === next && "bg-muted px-2",
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              {label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MobileLocationPicker({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const getLocationLabel = (location: string) =>
    location === "All locations" ? "All branches" : location;

  return (
    <div className="ommarce-mobile-location-picker w-[var(--ommarce-mobile-push-width)] shrink-0 px-5 pb-3 md:hidden">
      <div className="overflow-hidden rounded-[12px] border border-border/70">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-location-options"
          onClick={() => setOpen((current) => !current)}
          className="flex h-10 w-full items-center gap-2 border-0 bg-transparent px-3 text-[14px] font-normal text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Store className="size-3.5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate text-left">{getLocationLabel(value)}</span>
          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
        {open && (
          <div id="mobile-location-options" className="border-t border-border/70 p-2">
            <div className="space-y-0.5" role="listbox" aria-label="Location options">
              {options.map((location) => (
                <button
                  key={location}
                  type="button"
                  role="option"
                  aria-selected={value === location}
                  onClick={() => {
                    onChange(location);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[12px] font-normal transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    value === location ? "font-semibold text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span className="truncate">{getLocationLabel(location)}</span>
                  {value === location && (
                    <span className="ml-2 text-[10px] text-primary">Current</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OfflineStatusCard({
  isOnline,
  pendingSync,
  syncing,
  dismissed,
  onDismiss,
}: {
  isOnline: boolean;
  pendingSync: number;
  syncing: boolean;
  dismissed: boolean;
  onDismiss: () => void;
}) {
  if (dismissed || (isOnline && !pendingSync && !syncing)) return null;
  const title = !isOnline ? "Offline mode" : syncing ? "Synchronizing…" : "Changes waiting to sync";
  const StatusIcon = syncing ? RefreshCw : WifiOff;
  return (
    <div className="mb-3 w-[var(--ommarce-mobile-push-width)] shrink-0 px-5 md:hidden">
      <div className="rounded-2xl border border-border/70 bg-card px-3 py-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
            <StatusIcon aria-hidden="true" className={cn("size-4", syncing && "animate-spin")} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-foreground">{title}</p>
            {pendingSync > 0 && (
              <p className="mt-1 text-[10px] font-semibold text-primary">
                {pendingSync} change{pendingSync === 1 ? "" : "s"} will sync when you are back
                online.
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss offline status"
            title="Dismiss offline status"
            onClick={onDismiss}
            className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function OfflineBanner({
  isOnline,
  pendingSync,
  syncing,
  hideMobileHeader,
  hideDesktopHeader,
}: {
  isOnline: boolean;
  pendingSync: number;
  syncing: boolean;
  hideMobileHeader: boolean;
  hideDesktopHeader: boolean;
}) {
  if (isOnline && !syncing) return null;
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 z-10 px-4 pt-2 sm:px-8 lg:px-[15%]",
        hideMobileHeader
          ? hideDesktopHeader
            ? "top-12 md:top-0"
            : "top-12 md:top-[66px]"
          : "top-[66px]",
      )}
    >
      <div className="flex items-center gap-2.5 rounded-2xl border border-border/70 bg-card px-3 py-2.5 text-xs text-muted-foreground">
        <WifiOff aria-hidden="true" className="size-4 shrink-0" />
        <p className="min-w-0 flex-1">
          <span className="font-semibold text-foreground">
            {syncing ? "Syncing changes" : "Offline mode"}
          </span>
          <span className="ml-1.5">Your experience can continue offline.</span>
        </p>
        {pendingSync > 0 && (
          <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[10px] font-semibold text-foreground">
            {pendingSync} queued
          </span>
        )}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AppShellRouter>{children}</AppShellRouter>
    </AuthProvider>
  );
}

function AppShellRouter({ children }: { children: ReactNode }) {
  // Use the rendered route so its providers stay mounted during navigation.
  const isPublicPage = useRouterState({
    select: (state) => publicRoutes.has(state.matches.at(-1)?.routeId ?? ""),
  });
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    if (!isPublicPage) return;

    document.documentElement.classList.remove("dark");
    document.documentElement.classList.add("light");
    syncPhoneTheme(null, false);
  }, [isPublicPage, pathname]);

  if (isPublicPage && pathname === "/marketplace") {
    return <WorkspaceDrawerProviders>{children}</WorkspaceDrawerProviders>;
  }
  return isPublicPage ? <>{children}</> : <WorkspaceApp>{children}</WorkspaceApp>;
}

function WorkspaceApp({ children }: { children: ReactNode }) {
  const { loading } = useAuth();
  if (loading) return <AuthLoading />;
  return <WorkspaceProviders>{children}</WorkspaceProviders>;
}

function WorkspaceProviders({ children }: { children: ReactNode }) {
  return (
    <AccessProvider>
      <WorkspaceDataProviders>
        <AppShellContent>{children}</AppShellContent>
      </WorkspaceDataProviders>
    </AccessProvider>
  );
}

export function WorkspaceDrawerProviders({ children }: { children: ReactNode }) {
  return (
    <AccessProvider>
      <WorkspaceDataProviders>{children}</WorkspaceDataProviders>
    </AccessProvider>
  );
}

function WorkspaceDataProviders({ children }: { children: ReactNode }) {
  const { role, loading } = useAccess();
  if (loading) return <AuthLoading />;
  return (
    <OmmarceProvider key={role ?? "preview"}>
      <OmmarceChatProvider>
        <ViewModeProvider>
          <WorkspacePreferencesProvider>
            {children}
          </WorkspacePreferencesProvider>
        </ViewModeProvider>
      </OmmarceChatProvider>
    </OmmarceProvider>
  );
}

function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <BrandLogo className="size-8 object-contain" />
        Loading Ommarce…
      </div>
    </div>
  );
}

export function WorkspaceDrawer({
  mobileOpen,
  setMobileOpen,
  publicMode = false,
}: {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  publicMode?: boolean;
}) {
  const [darkTheme, setDarkTheme] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [offlineCardDismissed, setOfflineCardDismissed] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const drawerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const phone = window.matchMedia("(max-width: 47.999rem)");
    const updateTheme = () => syncPhoneTheme(drawerRef.current, mobileOpen && phone.matches);
    updateTheme();
    phone.addEventListener("change", updateTheme);
    return () => {
      phone.removeEventListener("change", updateTheme);
      syncPhoneTheme(null, false);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const phone = window.matchMedia("(max-width: 47.999rem)");
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const updateScrollLock = () => {
      const shouldLock = mobileOpen && phone.matches;
      document.documentElement.style.overflow = shouldLock ? "hidden" : previousHtmlOverflow;
      document.body.style.overflow = shouldLock ? "hidden" : previousBodyOverflow;
    };
    updateScrollLock();
    phone.addEventListener("change", updateScrollLock);
    return () => {
      phone.removeEventListener("change", updateScrollLock);
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [mobileOpen]);

  const { products, branches, isOnline, pendingSync, syncing } = useOmmarce();
  const { threads } = useOmmarceChat();
  const { role, assignments, canOpen } = useAccess();
  const { mode, setMode } = useViewMode();
  const { selectedLocation, setSelectedLocation, productView, setProductView } =
    useWorkspacePreferences();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const preview = role === null;
  const activeThread = threads.find((thread) => pathname === `/chat/${thread.id}`);
  const accountRoute = pathname === "/settings" || pathname === "/users";
  const accessibleAccountLinks = accountLinks.filter((link) => canOpen(link.to));
  const locationOptions = [
    ...(role === "Manager" ? [] : ["All locations"]),
    ...new Set([
      ...branches
        .filter((branch) => role !== "Manager" || assignments.some((a) => a.branchId === branch.id))
        .map((branch) => branch.name),
      ...products.map((product) => product.location),
    ]),
  ];

  useEffect(() => {
    setOfflineCardDismissed(false);
  }, [mobileOpen]);

  useEffect(() => {
    try {
      setDarkTheme(readBrandedPreference(window.localStorage, "ommarce.workspace.theme") === "dark");
    } catch {
      setDarkTheme(false);
    }
    setThemeReady(true);
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    document.documentElement.classList.toggle("dark", darkTheme);
    document.documentElement.classList.toggle("light", !darkTheme);
    const phoneOpen = mobileOpen && window.matchMedia("(max-width: 47.999rem)").matches;
    syncPhoneTheme(phoneOpen ? drawerRef.current : null, phoneOpen);
    try {
      window.localStorage.setItem("ommarce.workspace.theme", darkTheme ? "dark" : "light");
    } catch {
      // Theme remains available for the current session when storage is restricted.
    }
  }, [darkTheme, mobileOpen, themeReady]);

  const handleLogout = async () => {
    await signOut();
    setMobileOpen(false);
    await navigate({ to: "/", search: {}, replace: true });
  };
  const toggleTheme = () => setDarkTheme((current) => !current);

  return (
    <>
      {publicMode && (
        <button
          type="button"
          aria-label="Close navigation"
          aria-hidden={!mobileOpen}
          tabIndex={mobileOpen ? 0 : -1}
          data-open={mobileOpen}
          className="ommarce-marketplace-workspace-dismiss"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        ref={drawerRef}
        data-open={mobileOpen}
        className={cn(
          "ommarce-navigation-panel fixed z-10 flex flex-col",
          publicMode && "ommarce-marketplace-workspace-drawer",
        )}
      >
      <div className="ommarce-navigation-brand shrink-0 px-5 pb-3 pt-5">
        <div className="flex min-w-0 items-center justify-between gap-2 md:hidden">
          <Link
            to="/app"
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 items-center gap-2.5"
            aria-label="Ommarce home"
          >
            <BrandLogo className="size-9 shrink-0 object-contain" />
            <span className="truncate text-lg font-normal text-foreground">Ommarce</span>
          </Link>
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="grid size-8 shrink-0 place-items-center rounded-full border border-border/60 bg-transparent text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
              aria-label="Refresh application"
              title="Refresh application"
            >
              <RefreshCw className="size-[17px]" />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background transition-colors hover:bg-foreground/90"
              aria-label="Close navigation"
              title="Close navigation"
            >
              <X className="size-[18px]" />
            </button>
          </div>
        </div>
      </div>
      <div className="ommarce-desktop-navigation-brand hidden items-center justify-between md:flex">
        <Link to="/app" aria-label="Ommarce home" className="flex min-w-0 items-center gap-2">
          <BrandLogo className="size-8 shrink-0 object-contain" />
          <span className="truncate font-[Nunito] text-lg font-semibold text-foreground">Ommarce</span>
        </Link>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="grid size-8 shrink-0 place-items-center rounded-full border border-border/60 bg-transparent text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
          aria-label="Refresh application"
          title="Refresh application"
        >
          <RefreshCw className="size-4" />
        </button>
      </div>
      <MobileLocationPicker
        value={selectedLocation}
        options={locationOptions}
        onChange={setSelectedLocation}
      />
      <DesktopBranchPicker
        value={selectedLocation}
        options={locationOptions}
        onChange={setSelectedLocation}
      />
      <div className="ommarce-navigation-menu-area">
        <nav
          className="ommarce-navigation-surface flex-1 space-y-2 overflow-y-auto px-4 pb-5 pt-5"
          aria-label="Main navigation"
        >
          {primaryLinks.filter((link) => canOpen(link.to)).map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              aria-label={label}
              onClick={() => setMobileOpen(false)}
              className={cn(
                navItemClass(
                  pathname === to ||
                    activeThread?.section === (to === "/app" ? "overview" : to.slice(1)),
                ),
                to === "/distribution" && "hidden md:flex",
              )}
            >
              <Icon className="size-[18px] shrink-0" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
            </Link>
          ))}
          {accessibleAccountLinks.length > 0 && (
            <div className={cn("pt-6", !preview && "ommarce-account-navigation hidden md:block")}>
              <button
                type="button"
                aria-label="Account"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen(!accountOpen)}
                className={cn(
                  navItemClass(accessibleAccountLinks.some((link) => link.to === pathname)),
                  "w-full",
                )}
              >
                <ShieldCheck className="size-[18px] shrink-0" />
                <span className="min-w-0 flex-1 text-left">Account</span>
                <ChevronDown
                  className={cn("size-4 shrink-0 transition-transform", accountOpen && "rotate-180")}
                />
              </button>
              {accountOpen && (
                <div className="mt-1 space-y-1">
                  {accessibleAccountLinks.map(({ to, label, icon: Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      title={label}
                      aria-label={label}
                      onClick={() => setMobileOpen(false)}
                      className={navItemClass(pathname === to, true)}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>
      </div>
      <OfflineStatusCard
        isOnline={isOnline}
        pendingSync={pendingSync}
        syncing={syncing}
        dismissed={offlineCardDismissed}
        onDismiss={() => setOfflineCardDismissed(true)}
      />
      <MobileViewSelector value={productView} onChange={setProductView} />
      <div className="ommarce-mobile-drawer-footer flex shrink-0 items-center justify-between gap-4 border-t border-border/70 px-5 pb-5 pt-4 md:hidden">
        <div className="flex items-center gap-2">
          {user && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Log out"
              aria-label="Log out"
              onClick={handleLogout}
              loadingText="Signing out…"
              className="size-9 rounded-full border border-border/60 bg-transparent p-0 text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <LogOut className="size-4 rotate-180" />
            </Button>
          )}
          <ThemeButton dark={darkTheme} onToggle={toggleTheme} />
          {role === "Super Admin" ? (
            <Link
              title="Settings"
              aria-label="Settings"
              to="/settings"
              onClick={() => setMobileOpen(false)}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border/60 bg-transparent p-0 text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <Settings2 className="size-4" />
            </Link>
          ) : role === "Admin" ? (
            <Link
              title="Users & Access"
              aria-label="Users & Access"
              to="/users"
              onClick={() => setMobileOpen(false)}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border/60 bg-transparent p-0 text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <UsersRound className="size-4" />
            </Link>
          ) : null}
        </div>
        {BROWSE_MODE_ENABLED && !accountRoute && (
          <button
            type="button"
            title={mode === "chat" ? "Switch to Browse" : "Switch to Chat"}
            aria-label={mode === "chat" ? "Switch to Browse" : "Switch to Chat"}
            onClick={() => setMode(mode === "chat" ? "app" : "chat")}
            className="inline-flex h-9 min-w-20 items-center justify-center gap-1.5 rounded-full border border-border/60 bg-transparent px-3 text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <span className="text-[11px] font-normal">{mode === "chat" ? "Browse" : "Chat"}</span>
            {mode === "chat" ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
          </button>
        )}
      </div>
      <div className="ommarce-desktop-sidebar-footer hidden md:flex">
        <DesktopViewSelector value={productView} onChange={setProductView} />
        <div className="ommarce-navigation-logout flex shrink-0 justify-center gap-2">
          {user && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Log out"
              aria-label="Log out"
              onClick={handleLogout}
              loadingText="Signing out…"
              className="h-9 w-9 rounded-full border border-border/60 bg-transparent p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              <LogOut className="size-4 rotate-180" />
            </Button>
          )}
          <ThemeButton dark={darkTheme} onToggle={toggleTheme} />
          {role === "Super Admin" ? (
            <Link
              title="Settings"
              aria-label="Settings"
              to="/settings"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-transparent p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              <Settings2 className="size-4" />
            </Link>
          ) : role === "Admin" ? (
            <Link
              title="Users & Access"
              aria-label="Users & Access"
              to="/users"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-transparent p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              <UsersRound className="size-4" />
            </Link>
          ) : null}
        </div>
      </div>
      </aside>
    </>
  );
}

function AppShellContent({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerTouchStart = useRef<number | null>(null);
  const { notice, dismissNotice, isOnline, pendingSync, syncing } = useOmmarce();
  const { threads } = useOmmarceChat();
  const { role, canOpen, error: accessError, refresh: refreshAccess } = useAccess();
  const { mode } = useViewMode();
  const { user } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const routeId = useRouterState({ select: (state) => state.matches.at(-1)?.routeId });
  const preview = role === null;
  const activeThread = threads.find((thread) => pathname === `/chat/${thread.id}`);
  const currentLabel = activeThread
    ? chatSections[activeThread.section].label
    : links.find((link) => link.to === pathname)?.label ||
      Object.values(chatSections).find((section) => section.path === pathname)?.label ||
      "Home";
  const accountRoute = pathname === "/settings" || pathname === "/users";
  const hideGlobalHeader = chatPaths.has(pathname) || pathname.startsWith("/chat/") || accountRoute;
  const hideDesktopHeader =
    chatPaths.has(pathname) || pathname.startsWith("/chat/") || pathname === "/settings";
  const displayIsOnline = isOnline;
  const displayPendingSync = pendingSync;
  const displaySyncing = syncing;
  const showOfflineBadge = !displayIsOnline || displayPendingSync > 0 || displaySyncing;
  const openMobileDrawer = () => setMobileOpen(true);
  const beginDrawerSwipe = (clientX: number) => {
    drawerTouchStart.current = clientX;
  };
  const finishDrawerSwipe = (clientX: number) => {
    if (drawerTouchStart.current !== null && drawerTouchStart.current - clientX > 44)
      setMobileOpen(false);
    drawerTouchStart.current = null;
  };

  return (
    <div
      data-mobile-nav-open={mobileOpen}
      data-view-mode={mode}
      className={cn(
        "ommarce-app-shell min-h-screen overflow-x-hidden bg-background text-foreground",
        mobileOpen && "h-[100dvh] overflow-y-hidden md:h-auto md:overflow-y-visible",
      )}
      style={{
        "--ommarce-sidebar-width": "180px",
        "--ommarce-preview-inset": preview ? "2.75rem" : "0px",
      } as CSSProperties}
    >
      <WorkspaceDrawer mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="ommarce-shell-content min-h-screen md:ml-[200px]">
        <button
          type="button"
          aria-label="Close navigation"
          tabIndex={mobileOpen ? 0 : -1}
          className="ommarce-mobile-drawer-dismiss md:hidden"
          onClick={() => setMobileOpen(false)}
          onTouchStart={(event) => beginDrawerSwipe(event.touches[0]?.clientX ?? 0)}
          onTouchEnd={(event) => finishDrawerSwipe(event.changedTouches[0]?.clientX ?? 0)}
        />
        {hideGlobalHeader && (
          <div className="ommarce-mobile-page-header sticky top-0 z-20 flex h-12 items-center gap-2 bg-background px-4 md:hidden">
            <button
              type="button"
              aria-label="Open menu"
              onClick={openMobileDrawer}
              className="relative inline-flex size-9 items-center justify-start border-0 bg-transparent p-0 text-foreground"
            >
              <MobileMenuIcon />
              {showOfflineBadge && (
                <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                  1
                </span>
              )}
            </button>
            {routeId === "/app" ? (
              <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 font-[Nunito] text-base font-semibold text-foreground">
                Ommarce
              </span>
            ) : (
              <span className="min-w-0 truncate text-base font-semibold text-foreground">
                {currentLabel}
              </span>
            )}
            <div id="mobile-page-actions" className="ml-auto flex shrink-0 items-center justify-end gap-1.5" />
          </div>
        )}
        <header
          className={cn(
            "sticky top-0 z-20 flex h-[66px] items-center justify-between gap-4 bg-background px-4 sm:px-8 lg:px-[15%]",
            hideDesktopHeader && "hidden",
            accountRoute && pathname !== "/settings" && "hidden md:flex",
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label="Open menu"
              onClick={openMobileDrawer}
              className="relative inline-flex size-9 items-center justify-start border-0 bg-transparent p-0 text-foreground md:hidden"
            >
              <MobileMenuIcon />
              {showOfflineBadge && (
                <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                  1
                </span>
              )}
            </button>
            <MessageCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate text-base font-bold">{currentLabel}</span>
          </div>
          <div id={hideDesktopHeader ? undefined : "page-actions"} className="flex items-center gap-2" />
        </header>
        <OfflineBanner
          isOnline={displayIsOnline}
          pendingSync={displayPendingSync}
          syncing={displaySyncing}
          hideMobileHeader={hideGlobalHeader}
          hideDesktopHeader={hideDesktopHeader}
        />
        <main
          className={cn(
            "w-full px-4 py-5 sm:px-8 sm:py-8 lg:px-[15%]",
            hideGlobalHeader && "pt-2 pb-5 sm:pt-2 sm:pb-10 md:pt-6",
            accountRoute && "py-6 sm:py-10 md:pt-6 md:pb-8",
          )}
        >
          {preview && (
            <div className="mb-2 flex h-9 items-center justify-between gap-3 rounded-md bg-muted px-3 text-xs">
              <p className="min-w-0 truncate text-muted-foreground">
                <strong className="font-semibold text-foreground">Workspace preview</strong>
                <span className="ml-2">
                  {user
                    ? accessError || "Ask your Super Admin for access."
                    : "Sample data and temporary edits"}
                </span>
              </p>
              {user ? (
                <button type="button" onClick={refreshAccess} className="shrink-0 font-semibold underline">
                  Check access
                </button>
              ) : (
                <Link to="/login" className="shrink-0 font-semibold underline">Sign in</Link>
              )}
            </div>
          )}
          {canOpen(routeId ?? pathname) ? (
            children
          ) : (
            <div className="py-12 text-center">
              <h1 className="text-lg font-semibold">Access restricted</h1>
              <p className="mt-2 text-sm text-muted-foreground">Your role cannot open this page.</p>
            </div>
          )}
        </main>
      </div>
      {notice && (
        <div className="pointer-events-none fixed inset-x-0 top-10 z-[200] flex justify-center px-4 md:bottom-[60px] md:left-[var(--ommarce-sidebar-width)] md:top-auto">
          <div
            role="status"
            aria-live="polite"
            data-feedback-announcement="handled"
            className="pointer-events-auto flex h-[46px] min-h-[46px] w-full max-w-md items-center gap-2 rounded-full border border-black bg-black px-4 text-xs text-white shadow-none md:h-9 md:min-h-9 md:border-border md:bg-card md:px-3 md:text-foreground"
          >
            <p className="min-w-0 flex-1 truncate leading-none">{notice}</p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Dismiss notification"
              title="Dismiss notification"
              onClick={dismissNotice}
              className="size-7 shrink-0 rounded-full text-white shadow-none hover:bg-white/20 hover:text-white md:text-muted-foreground md:hover:bg-muted md:hover:text-foreground"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
