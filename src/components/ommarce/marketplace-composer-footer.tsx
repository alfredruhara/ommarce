import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp, Egg } from "lucide-react";

// HomeComposerFooter / OraComposer layout ported from Golden Hour Mobile.
export function MarketplaceComposerFooter({
  hidden = false,
  hideOnScroll = true,
  onSubmit,
  onOpenMenu,
  drawerVisible,
  rightDrawerOpen,
  rightDrawerProgress,
  rightDrawerDragging,
  onInbox,
}: {
  hidden?: boolean;
  hideOnScroll?: boolean;
  onSubmit: (text: string) => void;
  onOpenMenu: () => void;
  drawerVisible: boolean;
  rightDrawerOpen: boolean;
  rightDrawerProgress: number | null;
  rightDrawerDragging: boolean;
  onInbox: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [scrollVisible, setScrollVisible] = useState(true);
  const scrollVisibleRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const hideIntentRef = useRef(0);
  const showIntentRef = useRef(0);
  useEffect(() => setMounted(true), []);
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const idle = !focused && !input.trim();
  const visualRightProgress = rightDrawerProgress ?? (rightDrawerOpen ? 1 : 0);
  const rightDrawerVisible = rightDrawerOpen || rightDrawerProgress !== null;
  const visibilityLocked =
    focused ||
    Boolean(input.trim()) ||
    keyboardInset > 0;
  const footerVisible = visibilityLocked || scrollVisible;
  const setFooterVisibility = useCallback((nextVisible: boolean) => {
    scrollVisibleRef.current = nextVisible;
    setScrollVisible(nextVisible);
  }, []);
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(120, Math.max(idle ? 50 : 46, textarea.scrollHeight))}px`;
  }, [input, idle]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () =>
      setKeyboardInset(
        focused
          ? Math.max(
              0,
              window.innerHeight - viewport.height - viewport.offsetTop,
            )
          : 0,
      );
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, [focused]);
  useEffect(() => {
    lastScrollTopRef.current = window.scrollY;
    hideIntentRef.current = 0;
    showIntentRef.current = 0;

    if (hidden || !hideOnScroll) {
      setFooterVisibility(true);
      return;
    }

    const handleScroll = () => {
      const nextTop = window.scrollY;
      const delta = nextTop - lastScrollTopRef.current;

      if (visibilityLocked) {
        setFooterVisibility(true);
        hideIntentRef.current = 0;
        showIntentRef.current = 0;
        lastScrollTopRef.current = nextTop;
        return;
      }

      if (nextTop <= 8) {
        setFooterVisibility(true);
        hideIntentRef.current = 0;
        showIntentRef.current = 0;
      } else if (delta > 0) {
        showIntentRef.current = 0;
        if (scrollVisibleRef.current) {
          hideIntentRef.current += delta;
          if (hideIntentRef.current > 26) {
            setFooterVisibility(false);
            hideIntentRef.current = 0;
          }
        }
      } else if (delta < 0) {
        hideIntentRef.current = 0;
        if (!scrollVisibleRef.current) {
          showIntentRef.current += delta;
          if (showIntentRef.current < -26) {
            setFooterVisibility(true);
            showIntentRef.current = 0;
          }
        }
      }

      lastScrollTopRef.current = nextTop;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [hideOnScroll, hidden, setFooterVisibility, visibilityLocked]);
  useEffect(() => {
    if (!visibilityLocked) return;

    setFooterVisibility(true);
    hideIntentRef.current = 0;
    showIntentRef.current = 0;
    lastScrollTopRef.current = window.scrollY;
  }, [setFooterVisibility, visibilityLocked]);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest("[data-marketplace-composer]")
      )
        textareaRef.current?.blur();
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);
  const send = () => {
    if (!input.trim()) return;
    onSubmit(input.trim());
    setInput("");
    textareaRef.current?.blur();
  };
  const footer = (
    <footer
      className="ommarce-marketplace-composer-footer fixed inset-x-0 z-[48]"
      aria-hidden={hidden || !footerVisible || rightDrawerVisible}
      inert={hidden || !footerVisible || rightDrawerVisible}
      style={
        {
          bottom: 20 + keyboardInset,
          visibility: hidden ? "hidden" : "visible",
          pointerEvents: hidden || !footerVisible || rightDrawerVisible ? "none" : "auto",
          opacity: footerVisible ? 1 : 0,
          transform: `translate3d(${-visualRightProgress * 75}vw, ${footerVisible ? 0 : "calc(100% + 24px)"}, 0)`,
          transition: rightDrawerDragging
            ? "none"
            : "opacity 180ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          zIndex: rightDrawerVisible ? 21 : 48,
          borderTopRightRadius: 40 * visualRightProgress,
          borderBottomRightRadius: 40 * visualRightProgress,
          overflow: rightDrawerVisible ? "hidden" : "visible",
          boxShadow: visualRightProgress > 0
            ? `${18 * visualRightProgress}px 0 ${40 * visualRightProgress}px rgb(0 0 0 / ${0.14 * visualRightProgress}), ${4 * visualRightProgress}px 0 ${12 * visualRightProgress}px rgb(0 0 0 / ${0.075 * visualRightProgress})`
            : "none",
          "--background": "oklch(0.987 0.0033 88.8)",
          "--primary": "oklch(0.66 0.12 103.7)",
          "--primary-foreground": "oklch(1 0 0)",
        } as import("react").CSSProperties
      }
    >
      <div
        className="pointer-events-none absolute inset-x-0 bg-background"
        style={{ top: 0, bottom: -(20 + keyboardInset) }}
      />
      <div
        className="relative z-10 mx-auto w-full min-w-0 max-w-md bg-background px-4"
        style={{ fontFamily: "Nunito, sans-serif" }}
      >
        <div
          data-marketplace-composer
          className={`box-border flex w-full min-w-0 flex-col overflow-hidden rounded-[28px] bg-background transition-[border-color] duration-150 ${idle ? "border-0" : "border border-foreground"}`}
        >
          <div
            className={`box-border flex w-full min-w-0 gap-1 ${idle ? "items-center px-0 py-0" : "items-end px-2 py-[5px] pr-3"}`}
            style={{ minHeight: idle ? 50 : 46 }}
          >
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-haspopup="dialog"
              aria-controls="home-navigation-drawer"
              aria-expanded={drawerVisible}
              onClick={() => {
                textareaRef.current?.blur();
                onOpenMenu();
              }}
              className={`flex shrink-0 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${idle ? "h-[50px] w-8" : "h-[46px] w-7 self-end"}`}
            >
              <svg
                aria-hidden="true"
                className={idle ? "size-6" : "size-5"}
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <circle cx="7" cy="7" r="2.5" />
                <circle cx="17" cy="7" r="2.5" />
                <circle cx="7" cy="17" r="2.5" />
                <circle cx="17" cy="17" r="2.5" />
              </svg>
            </button>
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              placeholder={focused ? "What are you looking for?" : "Looking for?"}
              aria-label="What are you looking for?"
              onChange={(event) => setInput(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  send();
                }
              }}
              className="min-w-0 flex-1 resize-none bg-background px-1 text-foreground outline-none placeholder:text-muted-foreground"
              style={{
                fontFamily: "Nunito, sans-serif",
                fontSize: 14,
                lineHeight: "20px",
                maxHeight: 120,
                overflowY: "auto",
                overflowX: "hidden",
                paddingTop: idle ? 15 : 13,
                paddingBottom: idle ? 15 : 13,
              }}
            />
            <div className="flex shrink-0 items-center gap-[6px] self-center">
              {input.trim() ? (
                <button
                  type="button"
                  aria-label="Search Marketplace"
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={send}
                  className="flex size-8 items-center justify-center rounded-full bg-foreground text-background"
                >
                  <ArrowUp className="size-3.5" />
                </button>
              ) : rightDrawerVisible ? null : (
                <div
                  className={`relative flex w-[104px] shrink-0 items-center rounded-full border-[0.7px] border-border bg-background p-[3px] ${idle ? "h-[50px]" : "left-[5px] h-[46px]"}`}
                >
                  <button
                    type="button"
                    aria-label="Open Inbox"
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => {
                      textareaRef.current?.blur();
                      onInbox();
                    }}
                    className="flex h-full w-full shrink-0 items-center justify-center gap-2 rounded-full bg-card px-3 text-foreground transition-transform active:scale-[0.98]"
                  >
                    <Egg
                      aria-hidden="true"
                      className={idle ? "size-[18px]" : "size-4"}
                      strokeWidth={1.8}
                    />
                    <span
                      style={{
                        fontWeight: 500,
                        fontSize: idle ? 14 : 13,
                      }}
                    >
                      Inbox
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
  return (
    <>{mounted ? createPortal(footer, document.body) : null}</>
  );
}
