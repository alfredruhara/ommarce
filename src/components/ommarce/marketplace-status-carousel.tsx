import { useCallback, useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import type { MarketplaceCategory } from "@/lib/marketplace-data";

// Ported from Golden Hour Mobile's components/ora/OraAgentCarousel.tsx.
// Keep its geometry and centering; Marketplace opens items only on a click.
const carouselHeight = 150;
const carouselItemWidth = 108;
const carouselVisualSize = 116;

export type MarketplaceStatus = {
  id: string;
  name: string;
  category: MarketplaceCategory;
  imageAlt: string;
} & (
  | { kind: "image"; image: string }
  | { kind: "collage"; images: readonly string[] }
);

type CarouselAction = {
  key: string;
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  pressed?: boolean;
};

export function MarketplaceStatusCarousel({
  actions,
  statuses,
  onStatusClick,
  getStatusCount,
}: {
  actions: readonly CarouselAction[];
  statuses: readonly MarketplaceStatus[];
  onStatusClick: (status: MarketplaceStatus) => void;
  getStatusCount: (category: MarketplaceCategory) => number;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const userScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  const centerItem = useCallback(
    (index: number, behavior: ScrollBehavior = "smooth") => {
      const container = scrollRef.current;
      const node = itemRefs.current[index];
      if (!container || !node) return;

      const targetLeft = Math.max(
        0,
        node.offsetLeft - (container.clientWidth / 2 - node.clientWidth / 2),
      );
      container.scrollTo({ left: targetLeft, behavior });
    },
    [],
  );

  // The source carousel opens with its first avatar centered, after the actions.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      centerItem(statuses.length ? actions.length : 0);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [actions.length, centerItem, statuses.length]);

  useEffect(
    () => () => {
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
    },
    [],
  );

  const settleOnNearestItem = () => {
    if (!userScrollRef.current) return;
    userScrollRef.current = false;
    const container = scrollRef.current;
    if (!container) return;

    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIndex = -1;
    let closestDistance = Infinity;

    for (let index = 0; index < actions.length + statuses.length; index += 1) {
      const node = itemRefs.current[index];
      if (!node) continue;
      const nodeCenter = node.offsetLeft + node.clientWidth / 2;
      const distance = Math.abs(containerCenter - nodeCenter);
      if (distance < closestDistance) {
        closestIndex = index;
        closestDistance = distance;
      }
    }

    if (closestIndex >= 0) centerItem(closestIndex);
  };

  const handleActionClick = (index: number, action: CarouselAction) => {
    userScrollRef.current = false;
    centerItem(index);
    action.onClick();
  };

  return (
    <div className="-mx-6 overflow-x-hidden bg-transparent">
      <div
        ref={scrollRef}
        data-navigation-swipe-ignore
        role="region"
        aria-label="Marketplace status and category carousel"
        tabIndex={0}
        className="ommarce-hide-scrollbar relative overflow-x-auto overflow-y-hidden bg-transparent px-0"
        style={{
          height: carouselHeight,
          scrollSnapType: "x mandatory",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          overscrollBehaviorX: "contain",
        }}
        onPointerDown={() => {
          userScrollRef.current = true;
        }}
        onWheel={() => {
          userScrollRef.current = true;
        }}
        onKeyDown={(event) => {
          if (
            [
              "ArrowLeft",
              "ArrowRight",
              "Home",
              "End",
              "PageUp",
              "PageDown",
            ].includes(event.key)
          ) {
            userScrollRef.current = true;
          }
        }}
        onScroll={() => {
          if (!userScrollRef.current) return;
          if (scrollTimeoutRef.current !== null) {
            window.clearTimeout(scrollTimeoutRef.current);
          }
          scrollTimeoutRef.current = window.setTimeout(
            settleOnNearestItem,
            140,
          );
        }}
      >
        <div
          className="flex min-w-max items-start gap-4"
          style={{
            paddingLeft: `calc(50% - ${carouselItemWidth / 2}px)`,
            paddingRight: `calc(50% - ${carouselItemWidth / 2}px)`,
          }}
        >
          {actions.map((action, index) => {
            const Icon = action.icon;
            return (
              <button
                key={action.key}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                type="button"
                aria-label={action.label}
                aria-pressed={action.pressed}
                onClick={() => handleActionClick(index, action)}
                className="flex shrink-0 flex-col items-center text-center transition-[transform,opacity] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={{
                  marginRight:
                    index < actions.length - 1
                      ? -44
                      : statuses.length
                        ? -18
                        : undefined,
                  width: carouselItemWidth,
                  height: carouselHeight,
                  minHeight: carouselHeight,
                  scrollSnapAlign: "center",
                }}
              >
                <div
                  className="flex shrink-0 items-end justify-center"
                  style={{ width: carouselVisualSize, height: 85 }}
                >
                  <div
                    className="relative flex items-center justify-center rounded-full transition-all duration-200"
                    style={{
                      width: 54,
                      height: 54,
                      backgroundColor: "var(--background)",
                      border: "0.7px solid var(--border)",
                      boxShadow: "none",
                    }}
                  >
                    <div
                      className="flex items-center justify-center rounded-full bg-card"
                      style={{ width: 36, height: 36 }}
                    >
                      <Icon
                        className="text-foreground"
                        strokeWidth={2}
                        style={{ width: 13, height: 13 }}
                      />
                    </div>
                  </div>
                </div>
                <div className="min-w-0" style={{ marginTop: 10 }}>
                  <h3
                    className="truncate"
                    style={{
                      fontFamily: "Poppins, sans-serif",
                      fontSize: 10,
                      fontWeight: 400,
                      color: "#222",
                    }}
                  >
                    {action.label}
                  </h3>
                </div>
              </button>
            );
          })}
          {statuses.map((status, index) => (
            <button
              key={status.id}
              ref={(node) => {
                itemRefs.current[actions.length + index] = node;
              }}
              type="button"
              aria-label={`View ${status.name} statuses`}
              onClick={() => {
                userScrollRef.current = false;
                onStatusClick(status);
              }}
              className="flex shrink-0 flex-col items-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{
                width: carouselItemWidth,
                height: carouselHeight,
                scrollSnapAlign: "center",
              }}
            >
              <div
                className="flex shrink-0 items-center justify-center"
                style={{
                  width: carouselVisualSize,
                  height: carouselVisualSize,
                }}
              >
                <div
                  className="relative rounded-full p-[7px]"
                  style={{ background: "transparent", boxShadow: "none" }}
                >
                  {getStatusCount(status.category) > 0 && (
                    <svg aria-hidden="true" viewBox="0 0 104 104" className="absolute inset-0 size-full -rotate-90 text-primary">
                      <circle cx="52" cy="52" r="50" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={`${(2 * Math.PI * 50) / getStatusCount(status.category) - 4} 4`} />
                    </svg>
                  )}
                  {status.kind === "collage" ? (
                    <div className="grid h-[90px] w-[90px] grid-cols-2 grid-rows-2 gap-[2px] overflow-hidden rounded-full opacity-75">
                      {status.images.map((image, imageIndex) => (
                        <img
                          key={`${image}-${imageIndex}`}
                          src={image}
                          alt={imageIndex === 0 ? status.imageAlt : ""}
                          className="size-full object-cover"
                        />
                      ))}
                    </div>
                  ) : (
                    <img
                      src={status.image}
                      alt={status.imageAlt}
                      width={90}
                      height={90}
                      className="h-[90px] w-[90px] rounded-full object-cover opacity-75"
                    />
                  )}
                </div>
              </div>
              <div className="min-w-0 max-w-full" style={{ marginTop: -6 }}>
                <div
                  className="flex min-w-0 items-center justify-center gap-0.5 text-foreground"
                  style={{
                    fontFamily: "Poppins, sans-serif",
                    fontSize: 14,
                    fontWeight: 400,
                    lineHeight: 1.2,
                  }}
                >
                  <span className="min-w-0 truncate">{status.name}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
