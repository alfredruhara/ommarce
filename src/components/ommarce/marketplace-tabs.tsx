import { useEffect, useRef, useState } from "react";
import { Egg, Tags } from "lucide-react";

export type MarketplaceFeedTab = "for-you" | "inbox" | "categories";

// Layout and sticky treatment ported from Golden Hour Mobile's HomeTabs.
export function MarketplaceTabs({
  activeTab,
  onTabChange,
  labels,
}: {
  activeTab: MarketplaceFeedTab;
  onTabChange: (tab: MarketplaceFeedTab) => void;
  labels: { forYou: string; inbox: string; categories: string };
}) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isPinned, setIsPinned] = useState(false);
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsPinned(!entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" style={{ height: 12 }} />
      <nav
        aria-label="Marketplace sections"
        className="relative flex w-full justify-center px-0"
        style={{
          position: "sticky",
          top: "calc(env(safe-area-inset-top, 0px) + 10px)",
          zIndex: 30,
          background: "transparent",
          isolation: "isolate",
        }}
      >
        {isPinned && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-0"
            style={{
              top: "calc((env(safe-area-inset-top, 0px) + 10px) * -1)",
              background:
                "linear-gradient(180deg, color-mix(in srgb, var(--primary) 25%, var(--background)) 0%, var(--background) 100%)",
            }}
          />
        )}
        <div className="relative z-[1] mx-auto flex w-max items-center justify-center gap-[27px]">
          {(
            [
              { id: "for-you", label: labels.forYou, Icon: null },
              { id: "inbox", label: labels.inbox, Icon: Egg },
              { id: "categories", label: labels.categories, Icon: Tags },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (!active) onTabChange(id);
                }}
                className="relative flex h-12 items-center justify-center gap-2 px-0 pb-3 transition-colors"
                style={{ fontFamily: "Nunito, sans-serif" }}
              >
                {Icon ? (
                  <Icon
                    aria-hidden="true"
                    className={`h-[19px] w-[19px] shrink-0 ${active ? "text-foreground" : "text-muted-foreground"}`}
                    strokeWidth={1.8}
                  />
                ) : (
                  <img
                    src="/icons/marketplace-home.svg"
                    alt=""
                    className="h-[19px] w-[19px] shrink-0"
                  />
                )}
                <span
                  className={`${active ? "text-foreground" : "text-muted-foreground"} truncate`}
                  style={{ fontSize: 14, fontWeight: active ? 800 : 400 }}
                >
                  {label}
                </span>
                {active && (
                  <span className="absolute bottom-0 left-1/2 h-[3px] w-7 -translate-x-1/2 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
