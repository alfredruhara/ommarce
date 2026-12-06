import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Egg, Grid2X2, Heart, Percent, Plus, UserRound } from "lucide-react";
import { Link } from "@tanstack/react-router";
import useNavigationDrawerSwipe from "@/hooks/use-marketplace-drawer-swipe";
import type { MarketplaceFeedTab } from "./marketplace-tabs";
import { focusSurface } from "@/lib/input-focus";

// HomeNavigationDrawer and Index drawer-stage ported from Golden Hour Mobile.
export function MarketplaceNavigation({
  children,
  activeTab,
  onTabChange,
  onSaved,
  onDeals,
  signedIn,
  rightDrawerOpen,
  onRightDrawerOpen,
  onRightDrawerClose,
}: {
  children: (
    openMenu: () => void,
    visible: boolean,
    rightDrawerProgress: number | null,
    rightDrawerDragging: boolean,
  ) => ReactNode;
  activeTab: MarketplaceFeedTab;
  onTabChange: (tab: MarketplaceFeedTab) => void;
  onSaved: () => void;
  onDeals: () => void;
  signedIn: boolean;
  rightDrawerOpen: boolean;
  onRightDrawerOpen: () => void;
  onRightDrawerClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const { progress, dragging } = useNavigationDrawerSwipe({
    open,
    onOpen: () => setOpen(true),
    onClose: () => setOpen(false),
    enabled: !rightDrawerOpen,
  });
  const {
    progress: rightDrawerProgress,
    dragging: rightDrawerDragging,
  } = useNavigationDrawerSwipe({
    open: rightDrawerOpen,
    onOpen: onRightDrawerOpen,
    onClose: onRightDrawerClose,
    enabled: !open,
    side: "right",
  });
  const visualProgress = progress ?? (open ? 1 : 0);
  const visible = open || progress !== null;
  const visualRightProgress = rightDrawerProgress ?? (rightDrawerOpen ? 1 : 0);
  const rightVisible = rightDrawerOpen || rightDrawerProgress !== null;
  const stageVisible = visible || rightVisible;
  useLayoutEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    document.body.style.overflow = "hidden";
    document.body.dataset.homeNavigationOpen = "true";
    focusSurface(drawerRef.current);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(
        drawerRef.current?.querySelectorAll<HTMLElement>(
          "button:not([disabled]), a[href]",
        ) ?? [],
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first) {
        event.preventDefault();
        return;
      }
      if (
        !drawerRef.current?.contains(document.activeElement) ||
        document.activeElement === drawerRef.current
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      delete document.body.dataset.homeNavigationOpen;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);
  useEffect(() => {
    const theme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (!theme) return;
    const previous = theme.content;
    theme.content = getComputedStyle(
      drawerRef.current ?? document.body,
    ).backgroundColor;
    return () => {
      theme.content = previous;
    };
  }, []);
  const select = (action: () => void) => {
    action();
    setOpen(false);
  };
  return (
    <div className="ommarce-marketplace relative min-h-dvh overflow-x-clip bg-background">
      <aside
        id="home-navigation-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal={open ? true : undefined}
        aria-label="Marketplace navigation"
        aria-hidden={!visible}
        tabIndex={-1}
        className="fixed inset-y-0 left-0 z-10 flex flex-col bg-background outline-none"
        style={{
          width: "calc(75vw + 48px)",
          pointerEvents: visible ? "auto" : "none",
          visibility: visible ? "visible" : "hidden",
          transform: visible
            ? `translate3d(calc(-100% + ${visualProgress * 100}%), 0, 0)`
            : "translate3d(-12%, 0, 0)",
          transition: dragging
            ? "none"
            : "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s",
        }}
      >
        <header
          className="relative z-10 shrink-0"
          style={{
            background:
              "linear-gradient(180deg, color-mix(in srgb, var(--primary) 25%, var(--background)) 0%, var(--background) 100%)",
          }}
        >
          <div
            className="flex w-[75vw] items-center justify-between px-5 pb-2"
            style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}
          >
            <h2
              style={{
                fontFamily: "Nunito, sans-serif",
                fontSize: 22,
                fontWeight: 800,
                lineHeight: 1,
              }}
            >
              Ommarce
            </h2>
          </div>
        </header>
        <nav
          className="w-[75vw] flex-1 overflow-y-auto px-5 py-4"
          aria-label="Marketplace destinations"
        >
          {(
            [
              {
                id: "for-you",
                label: "For you",
                Icon: null,
                action: () => onTabChange("for-you"),
              },
              {
                id: "inbox",
                label: "Inbox",
                Icon: Egg,
                action: () => onTabChange("inbox"),
              },
              {
                id: "categories",
                label: "Categories",
                Icon: Grid2X2,
                action: () => onTabChange("categories"),
              },
              { id: "saved", label: "Saved", Icon: Heart, action: onSaved },
              { id: "deals", label: "Deals", Icon: Percent, action: onDeals },
            ] as const
          ).map(({ id, label, Icon, action }) => (
            <button
              key={id}
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => select(action)}
              aria-current={id === activeTab ? "page" : undefined}
              className="flex w-full min-w-0 items-center gap-3 py-2.5 text-left"
            >
              {Icon ? (
                <Icon
                  className={`size-[19px] shrink-0 ${id === activeTab ? "text-foreground" : "text-muted-foreground"}`}
                  strokeWidth={1.8}
                />
              ) : (
                <img
                  src="/icons/marketplace-home.svg"
                  alt=""
                  className="size-[19px] shrink-0"
                />
              )}
              <span
                className={
                  id === activeTab ? "text-foreground" : "text-muted-foreground"
                }
                style={{
                  fontFamily: "Nunito, sans-serif",
                  fontSize: 18,
                  fontWeight: id === activeTab ? 800 : 500,
                }}
              >
                {label}
              </span>
            </button>
          ))}
          <Link
            to="/business-setup"
            tabIndex={open ? 0 : -1}
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 py-2.5 text-muted-foreground"
            style={{
              fontFamily: "Nunito, sans-serif",
              fontSize: 18,
              fontWeight: 500,
            }}
          >
            <Plus className="size-[19px]" />
            Sell
          </Link>
        </nav>
        <div
          className="flex w-[75vw] shrink-0 items-center gap-2 px-5 pt-3"
          style={{
            paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
          }}
        >
          <Link
            to={signedIn ? "/app" : "/login"}
            tabIndex={open ? 0 : -1}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 py-1"
          >
            <span className="flex size-8 items-center justify-center rounded-full border border-border/70 bg-card">
              <UserRound className="size-4 text-muted-foreground" />
            </span>
            <span
              style={{
                fontFamily: "Nunito, sans-serif",
                fontSize: 14,
                fontWeight: 800,
              }}
            >
              {signedIn ? "My workspace" : "Login"}
            </span>
          </Link>
        </div>
      </aside>
      <div
        inert={stageVisible}
        aria-hidden={stageVisible || undefined}
        className="relative z-20 min-h-dvh bg-background"
        style={{
          transform: `translate3d(${(visualProgress - visualRightProgress) * 75}vw, 0, 0)`,
          transition: dragging || rightDrawerDragging
            ? "none"
            : "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: "transform",
          borderTopLeftRadius: 40 * visualProgress,
          borderBottomLeftRadius: 40 * visualProgress,
          borderTopRightRadius: 40 * visualRightProgress,
          borderBottomRightRadius: 40 * visualRightProgress,
          height: stageVisible ? "100dvh" : undefined,
          maxHeight: stageVisible ? "100dvh" : undefined,
          overflow: stageVisible ? "hidden" : undefined,
          pointerEvents: stageVisible ? "none" : "auto",
          boxShadow:
            visualProgress > 0
              ? `-${18 * visualProgress}px 0 ${40 * visualProgress}px rgb(0 0 0 / ${0.14 * visualProgress}), -${4 * visualProgress}px 0 ${12 * visualProgress}px rgb(0 0 0 / ${0.075 * visualProgress})`
              : visualRightProgress > 0
                ? `${18 * visualRightProgress}px 0 ${40 * visualRightProgress}px rgb(0 0 0 / ${0.14 * visualRightProgress}), ${4 * visualRightProgress}px 0 ${12 * visualRightProgress}px rgb(0 0 0 / ${0.075 * visualRightProgress})`
                : "none",
        }}
      >
        {children(() => setOpen(true), visible, rightDrawerProgress, rightDrawerDragging)}
      </div>
      {visible && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
          className="fixed inset-y-0 right-0 z-[70] w-1/4 bg-transparent"
        />
      )}
    </div>
  );
}

export function MarketplaceMenuIcon() {
  return (
    <span className="flex w-[17px] flex-col gap-[4px]" aria-hidden="true">
      <span className="h-[2px] w-[17px] rounded-full bg-foreground" />
      <span className="h-[2px] w-[9px] rounded-full bg-foreground" />
    </span>
  );
}
