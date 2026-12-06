import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  Heart,
  House,
  LogIn,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Plane,
  Percent,
  Plus,
  Search,
  Send,
  ShoppingCart,
  Store,
  Utensils,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth-context";
import { useOmmarceChat } from "@/lib/ommarce-chat-context";
import {
  MarketplaceNavigation,
  MarketplaceMenuIcon,
} from "./marketplace-navigation";
import { useLanguage } from "@/lib/language-context";
import {
  filterMarketplaceProducts,
  marketplaceProducts,
  marketplaceCopy,
  type MarketplaceCategory,
  type MarketplaceProduct,
  type MarketplaceSort,
} from "@/lib/marketplace-data";
import { cn } from "@/lib/utils";
import { MarketplaceComposerFooter } from "./marketplace-composer-footer";
import type { MarketplaceFeedTab } from "./marketplace-tabs";
import { MarketplaceStatusCarousel } from "./marketplace-status-carousel";
import { focusSurface } from "@/lib/input-focus";

const browseTags = [
  { id: "all", label: "For you", icon: null, filter: "all" },
  {
    id: "restaurants",
    label: "Restaurants",
    icon: Utensils,
    filter: "food",
  },
  { id: "shops", label: "Shops", icon: Store, filter: "all" },
  { id: "houses", label: "Houses", icon: House, filter: "home" },
  { id: "traveling", label: "Traveling", icon: Plane, filter: "all" },
  {
    id: "jobs",
    label: "Jobs",
    icon: BriefcaseBusiness,
    filter: "all",
  },
  {
    id: "businesses",
    label: "Businesses",
    icon: Building2,
    filter: "all",
  },
] as const;

const mono = { fontFamily: '"IBM Plex Mono", monospace' };
const blackButton =
  "h-11 justify-between rounded-full bg-black px-5 text-white hover:bg-black/85 dark:bg-foreground dark:text-background dark:hover:bg-foreground/90";
const priceFormatter = new Intl.NumberFormat("en-RW", {
  maximumFractionDigits: 0,
});
const formatPrice = (price: number) => `${priceFormatter.format(price)} RWF`;
const marketplaceStatuses = [
  {
    id: "status",
    name: "Status",
    kind: "collage",
    category: "all",
    imageAlt: "A mix of products from Marketplace",
    images: [
      "/marketplace/sneakers.jpg",
      "/marketplace/headphones.jpg",
      "/marketplace/coffee.jpg",
      "/marketplace/perfume.jpg",
    ],
  },
  {
    id: "fashion",
    name: "Fashion",
    kind: "image",
    category: "fashion",
    image: "/marketplace/bag.jpg",
    imageAlt: "A fashion bag",
  },
  {
    id: "electronics",
    name: "Electronics",
    kind: "image",
    category: "electronics",
    image: "/marketplace/headphones.jpg",
    imageAlt: "Wireless headphones",
  },
  {
    id: "food",
    name: "Food",
    kind: "image",
    category: "food",
    image: "/marketplace/coffee.jpg",
    imageAlt: "Roasted coffee",
  },
  {
    id: "home",
    name: "Home & living",
    kind: "image",
    category: "home",
    image: "/marketplace/chair.jpg",
    imageAlt: "An accent chair",
  },
  {
    id: "beauty",
    name: "Beauty",
    kind: "image",
    category: "beauty",
    image: "/marketplace/perfume.jpg",
    imageAlt: "A perfume bottle",
  },
  {
    id: "footwear",
    name: "Footwear",
    kind: "image",
    category: "fashion",
    image: "/marketplace/sneakers.jpg",
    imageAlt: "Red sneakers",
  },
  {
    id: "accessories",
    name: "Accessories",
    kind: "image",
    category: "fashion",
    image: "/marketplace/sunglasses.jpg",
    imageAlt: "Round sunglasses",
  },
  {
    id: "bags",
    name: "Bags",
    kind: "image",
    category: "fashion",
    image: "/marketplace/bag.jpg",
    imageAlt: "A shoulder bag",
  },
  {
    id: "watches",
    name: "Watches",
    kind: "image",
    category: "electronics",
    image: "/marketplace/watch.jpg",
    imageAlt: "A minimal watch",
  },
] as const;

function MarketplaceFeedCard({
  products,
  viewLabel,
  formatPrice,
  onOpen,
  statusCount,
  onOpenStatus,
  following,
  onFollow,
  followLabel,
  collectionDescription,
}: {
  products: MarketplaceProduct[];
  viewLabel: string;
  formatPrice: (price: number) => string;
  onOpen: (product: MarketplaceProduct) => void;
  statusCount: number;
  onOpenStatus: () => void;
  following: boolean;
  onFollow: () => void;
  followLabel: string;
  collectionDescription?: string;
}) {
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const productRailRef = useRef<HTMLDivElement>(null);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [activeProduct, setActiveProduct] = useState(0);
  const [postLoved, setPostLoved] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const loveCount = postLoved ? 1 : 0;
  const commentCount = 0;
  const multiple = products.length > 1;
  const isCollection = Boolean(collectionDescription) && multiple;
  const headerProgress = multiple && !isCollection ? Math.min(scrollOffset / 72, 1) : 0;
  const shop = products[0];
  const initials = shop.store
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const shareProduct = async (product: MarketplaceProduct) => {
    const shareData = {
      title: product.name,
      text: product.name + " · " + formatPrice(product.price),
      url: window.location.href,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else await navigator.clipboard?.writeText(shareData.url);
    } catch {
      // Sharing can be dismissed by the visitor or unavailable in the browser.
    }
  };

  return (
    <article className="py-3">
      <div className="flex gap-4 px-4">
        <button
          type="button"
          aria-label={statusCount ? `View ${shop.store} statuses` : `${shop.store}: no statuses`}
          disabled={!statusCount}
          onClick={onOpenStatus}
          className="relative z-10 size-10 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ transform: `translateY(${4 - 12 * headerProgress}px) scale(${1 - 0.2 * headerProgress})`, transformOrigin: "top left" }}
        >
          {statusCount > 0 && (
            <svg aria-hidden="true" viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90 text-primary">
              <circle cx="20" cy="20" r="18.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={`${(2 * Math.PI * 18.5) / statusCount - 3} 3`} />
            </svg>
          )}
          <img
            src={shop.publisherAvatar}
            alt=""
            className={cn("size-full rounded-full object-contain", statusCount > 0 && "p-[7px]")}
          />
          <span className="sr-only">{initials}</span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1 leading-tight">
            <div
              className="flex min-w-0 items-center gap-1"
              style={{ transform: `translate(${-6 * headerProgress}px, ${-8 * headerProgress}px)` }}
            >
              <span
                className="truncate text-foreground"
                style={{
                  fontFamily: "Nunito, sans-serif",
                  fontSize: "15px",
                  fontWeight: 800,
                  letterSpacing: "-0.01em",
                }}
              >
                {shop.store}
              </span>
              {shop.publisherVerified && (
                <BadgeCheck
                  aria-label="Verified seller"
                  className="size-3.5 shrink-0 text-sky-600"
                  strokeWidth={2.5}
                />
              )}
              {multiple && !following && (
                <button type="button" onClick={onFollow} className="ml-1 shrink-0 whitespace-nowrap border-l border-border/60 pl-2 text-[12px] font-normal leading-4 text-sky-600 transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {followLabel}
                </button>
              )}
            </div>
            <div className="ml-auto flex shrink-0 items-center" style={{ transform: `translateY(${-8 * headerProgress}px)` }}>
              {!multiple && !following && (
                <button type="button" onClick={onFollow} className="shrink-0 whitespace-nowrap rounded-[6px] border border-border/60 px-[4px] py-[2px] text-[12px] font-normal leading-4 text-sky-600 transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{followLabel}</button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={"More options for " + shop.store}
                    className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <MoreHorizontal aria-hidden="true" className="size-[18px]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-36">
                  <DropdownMenuItem onSelect={() => onOpen(shop)}>
                    View product
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void shareProduct(shop)}>
                    Share product
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>

      {isCollection && <p className="-mt-3 mb-3 w-full pl-[72px] pr-4 font-[Nunito] text-[15.5px] leading-[1.4] text-foreground">{collectionDescription}</p>}
      <div
        ref={productRailRef}
        className={cn(isCollection ? "mt-0" : "-mt-3", "flex gap-[18px] pl-[72px] pr-4 pb-0", multiple && "ommarce-hide-scrollbar snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-pl-[72px]")}
        role={multiple ? "region" : undefined}
        aria-roledescription={multiple ? "carousel" : undefined}
        aria-label={multiple ? shop.store + " products" : undefined}
        tabIndex={multiple ? 0 : undefined}
        onScroll={(event) => {
          const rail = event.currentTarget;
          setScrollOffset(rail.scrollLeft);
          const slides = Array.from(rail.querySelectorAll<HTMLElement>("[data-product-slide]"));
          const target = rail.getBoundingClientRect().left + 72;
          let closest = 0;
          let distance = Infinity;
          slides.forEach((slide, index) => {
            const next = Math.abs(slide.getBoundingClientRect().left - target);
            if (next < distance) { distance = next; closest = index; }
          });
          setActiveProduct(closest);
        }}
        onPointerDownCapture={(event) => {
          pointerStart.current = { x: event.clientX, y: event.clientY };
          dragged.current = false;
        }}
        onPointerMoveCapture={(event) => {
          if (
            pointerStart.current &&
            Math.hypot(
              event.clientX - pointerStart.current.x,
              event.clientY - pointerStart.current.y,
            ) > 8
          ) {
            dragged.current = true;
          }
        }}
        onPointerCancelCapture={() => {
          dragged.current = true;
          pointerStart.current = null;
        }}
        onPointerUpCapture={() => {
          pointerStart.current = null;
        }}
      >
        {products.map((product, index) => {
          const active = !multiple || index === activeProduct;
          const image = product.images?.[0] ?? {
            src: product.image,
            alt: product.imageAlt,
          };

          return (
            <article
              key={product.id}
              data-product-slide
              aria-label={product.name}
              aria-roledescription={multiple ? "slide" : undefined}
              className={cn("shrink-0", multiple ? "w-[calc(100%-68px)] max-w-[492px] snap-start" : "w-full")}
            >
              {!isCollection && <p
                className="mb-2 break-words text-foreground"
                style={{
                  fontFamily: "Nunito, sans-serif",
                  fontSize: "15.5px",
                  fontWeight: 500,
                  lineHeight: 1.4,
                  opacity: active ? 1 : 0.55,
                  transition: "opacity 180ms ease",
                }}
              >
                {product.name}
              </p>}
              <button
                type="button"
                onClick={(event) => {
                  const wasDragged = dragged.current;
                  dragged.current = false;
                  if (event.detail === 0 || !wasDragged) onOpen(product);
                }}
                aria-label={viewLabel + " " + product.name}
                className="relative block w-full overflow-hidden rounded-[24px] bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden="true" className="block" style={{ paddingTop: multiple ? "calc(75% + 50px)" : "75%" }} />
                <img
                  src={image.src}
                  alt={image.alt}
                  width={900}
                  height={675}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="absolute inset-0 size-full select-none object-cover transition-opacity duration-200"
                  style={{ opacity: active ? 1 : 0.6 }}
                />
                {isCollection && (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-4 pb-4 pt-12 text-left font-[Nunito] text-[15px] font-semibold text-white">
                    {product.name}
                  </span>
                )}
              </button>
              <div
                className="mt-1.5 flex w-full items-center justify-between text-muted-foreground"
                style={{ fontFamily: "Nunito, sans-serif" }}
              >
                <span className={cn("px-1 text-[14.5px] transition-colors", active ? "font-bold text-foreground" : "font-normal text-muted-foreground/60")}>
                  {formatPrice(product.price)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpen(product)}
                    className="flex min-h-10 items-center justify-center px-2 text-[13px] font-semibold text-foreground transition-opacity hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={(multiple ? "Buy " : "Make offer on ") + product.name}
                  >
                    {multiple ? "Buy" : "Make offer"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        {multiple && <div aria-hidden="true" className="w-[calc(100%-72px)] shrink-0" />}
      </div>
      {isCollection && <div className="flex items-center justify-between px-4 text-muted-foreground">
        <div className="flex items-center gap-1">
          <button type="button" aria-label={`Love ${shop.store}'s post${loveCount ? `, ${loveCount} love` : ""}`} aria-pressed={postLoved} onClick={() => setPostLoved((value) => !value)} className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-full px-2 text-[12px] hover:text-foreground" style={{ color: postLoved ? "var(--primary)" : undefined }}>
            <Heart className="size-[18px]" strokeWidth={1.75} fill={postLoved ? "currentColor" : "none"} />
            {loveCount > 0 && <span>{loveCount}</span>}
          </button>
          <button type="button" aria-label={`Comments on ${shop.store}'s post${commentCount ? `, ${commentCount} comments` : ""}`} onClick={() => setCommentsOpen(true)} className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-full px-2 text-[12px] hover:text-foreground">
            <MessageCircle className="size-[18px]" strokeWidth={1.75} />
            {commentCount > 0 && <span>{commentCount}</span>}
          </button>
        </div>
        <button type="button" aria-label={`Share ${shop.store}'s post`} onClick={() => void shareProduct(products[activeProduct] ?? shop)} className="flex size-10 items-center justify-center rounded-full hover:text-foreground">
          <Send className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>}
      {isCollection && <Sheet open={commentsOpen} onOpenChange={setCommentsOpen}>
        <SheetContent side="bottom" className="mx-auto w-full max-w-lg rounded-t-[28px] bg-card p-6">
          <SheetHeader className="text-left">
            <SheetTitle>Comments</SheetTitle>
            <SheetDescription>Comments are coming soon.</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>}
    </article>
  );
}

function CarouselPagination({ count, active, railRef, selector, inset, compact = false, alignStart = false }: { count: number; active: number; railRef: React.RefObject<HTMLDivElement | null>; selector: string; inset: number; compact?: boolean; alignStart?: boolean }) {
  if (count < 2) return null;
  return <div className={cn("flex items-center", alignStart ? "justify-start gap-2" : "justify-center", compact && "gap-1")} aria-label="Carousel pages">{Array.from({ length: count }, (_, index) => <button key={index} type="button" aria-label={`Go to item ${index + 1} of ${count}`} aria-current={index === active ? "true" : undefined} onClick={() => { const rail = railRef.current; const slide = rail?.querySelectorAll<HTMLElement>(selector)[index]; if (rail && slide) rail.scrollTo({ left: rail.scrollLeft + slide.getBoundingClientRect().left - rail.getBoundingClientRect().left - inset, behavior: "smooth" }); }} className={cn("relative flex items-center justify-center rounded-full after:absolute after:-inset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", alignStart ? "h-1.5" : "h-7", compact ? "w-2" : alignStart ? "min-w-1.5" : "min-w-7")}><span className={cn("rounded-full transition-all", compact ? "size-1" : "h-1.5", index === active ? compact ? "bg-foreground" : "w-4 bg-foreground" : compact ? "bg-border" : "w-1.5 bg-border")} /></button>)}</div>;
}

function StandaloneProductCarousel({ products, onOpen, collection = false }: { products: MarketplaceProduct[]; onOpen: (product: MarketplaceProduct) => void; collection?: boolean }) {
  const railRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [loved, setLoved] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  return (
    <article className="relative py-3 font-[Nunito]">
      {collection && <div className="px-4 pb-3"><h2 className="text-[15.5px] font-bold">Everyday essentials</h2><p className="mt-1 text-[14px] leading-5 text-muted-foreground">A collection of useful pieces for everyday life.</p></div>}
      {!collection && <div aria-label="Seller profile" role="img" className="pointer-events-none absolute left-4 top-3 z-10 size-10 overflow-hidden rounded-full" style={{ opacity: 1 - Math.min(scrollOffset / 72, 1), transform: `scale(${1 - 0.2 * Math.min(scrollOffset / 72, 1)})`, transformOrigin: "top left" }}>
        <img src={products[0].publisherAvatar} alt="" className="size-full object-contain" />
      </div>}
      <div ref={railRef} role="region" aria-label="Products" aria-roledescription="carousel" tabIndex={0}
        className={cn("ommarce-hide-scrollbar flex snap-x snap-mandatory gap-[18px] overflow-x-auto overscroll-x-contain pr-4", collection ? "pl-4" : "pl-[72px]")}
        style={{ scrollPaddingLeft: collection ? 16 : 72 }}
        onScroll={(event) => {
          const rail = event.currentTarget;
          setScrollOffset(rail.scrollLeft);
          const left = rail.getBoundingClientRect().left + (collection ? 16 : 72);
          const slides = Array.from(rail.querySelectorAll<HTMLElement>("[data-standalone-slide]"));
          let closest = 0;
          slides.forEach((slide, index) => {
            if (Math.abs(slide.getBoundingClientRect().left - left) < Math.abs(slides[closest].getBoundingClientRect().left - left)) closest = index;
          });
          setActiveIndex(closest);
        }}>
        {products.map((product, index) => (
          <div key={product.id} data-standalone-slide className="w-[calc(100%-68px)] max-w-[492px] shrink-0 snap-start">
            {!collection && <div className="flex items-center justify-between gap-2">
              <h2 className={cn("min-w-0 truncate text-[15.5px] font-semibold", index !== activeIndex && "font-normal text-muted-foreground/60")}>{product.name}</h2>
              <DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label={`More options for ${product.name}`} className="flex size-8 shrink-0 items-center justify-center text-muted-foreground"><MoreHorizontal className="size-[18px]" /></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => onOpen(product)}>View product</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
            </div>}
            {!collection && product.description && <p className={cn("mb-3 line-clamp-2 h-10 text-[14px] leading-5 text-muted-foreground", index !== activeIndex && "opacity-60")}>{product.description}</p>}
            <button type="button" onClick={() => onOpen(product)} aria-label={`View ${product.name}`} className="relative block aspect-[4/3] w-full overflow-hidden rounded-[24px]"><img src={product.image} alt={product.imageAlt} loading="lazy" draggable={false} className={cn("size-full select-none object-cover transition-opacity", index !== activeIndex && "opacity-60")} />{collection && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-4 pb-4 pt-12 text-left text-[15px] font-semibold text-white">{product.name}</span>}</button>
            <div className="mt-1.5 flex items-center justify-between"><span className={cn("flex flex-wrap items-center gap-2 text-[14.5px]", index === activeIndex ? "font-bold" : "text-muted-foreground/60")}>{formatPrice(product.price)} {product.originalPrice && product.originalPrice > product.price && <><span className="text-[12px] font-normal text-muted-foreground line-through">{formatPrice(product.originalPrice)}</span><span className="text-[12px] font-medium text-primary">{Math.round((1 - product.price / product.originalPrice) * 100)}% off</span></>}</span><button type="button" onClick={() => onOpen(product)} className="min-h-10 shrink-0 px-2 text-[13px] font-semibold">Make offer</button></div>
          </div>
        ))}
        <div aria-hidden="true" className="w-[calc(100%-72px)] shrink-0" />
      </div>
      {collection && <CarouselPagination count={products.length} active={activeIndex} railRef={railRef} selector="[data-standalone-slide]" inset={16} />}
      {collection && <><div className="flex items-center justify-between px-4 text-muted-foreground"><div className="flex items-center gap-1"><button type="button" aria-label="Love collection" aria-pressed={loved} onClick={() => setLoved((value) => !value)} className="flex h-10 min-w-10 items-center justify-center gap-1 text-[12px]" style={{ color: loved ? "var(--primary)" : undefined }}><Heart className="size-[18px]" strokeWidth={1.75} fill={loved ? "currentColor" : "none"} />{loved && <span>1</span>}</button><button type="button" aria-label="Collection comments" onClick={() => setCommentsOpen(true)} className="flex size-10 items-center justify-center"><MessageCircle className="size-[18px]" strokeWidth={1.75} /></button></div><button type="button" aria-label="Share collection" onClick={() => { const data = { title: "Everyday essentials", url: window.location.href }; if (navigator.share) void navigator.share(data).catch(() => {}); else void navigator.clipboard?.writeText(data.url); }} className="flex size-10 items-center justify-center"><Send className="size-[18px]" strokeWidth={1.75} /></button></div><Sheet open={commentsOpen} onOpenChange={setCommentsOpen}><SheetContent side="bottom" className="mx-auto w-full max-w-lg rounded-t-[28px] bg-card p-6"><SheetHeader className="text-left"><SheetTitle>Comments</SheetTitle><SheetDescription>Comments are coming soon.</SheetDescription></SheetHeader></SheetContent></Sheet></>}
    </article>
  );
}

function StandaloneProductPost({ product, onOpen }: { product: MarketplaceProduct; onOpen: (product: MarketplaceProduct) => void }) {
  const [activeImage, setActiveImage] = useState(0);
  const railRef = useRef<HTMLDivElement>(null);
  const images = product.images?.length ? product.images : [{ src: product.image, alt: product.imageAlt }];
  const discount = product.originalPrice && product.originalPrice > product.price
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : 0;
  return (
    <article className="px-4 py-3 font-[Nunito]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-[15.5px] font-bold text-foreground">{product.name}</h2>
        {images.length === 1 && !product.transparentImage && <span className="ml-auto shrink-0 text-[12px] text-muted-foreground">ADS</span>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><button type="button" aria-label={`More options for ${product.name}`} className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MoreHorizontal className="size-[18px]" /></button></DropdownMenuTrigger>
          <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => onOpen(product)}>View product</DropdownMenuItem></DropdownMenuContent>
        </DropdownMenu>
      </div>
      {product.description && <p className="mt-1 line-clamp-2 text-[14px] leading-5 text-muted-foreground">{product.description}</p>}
      <div ref={railRef} className={cn("mt-3 flex", !product.transparentImage && "-mx-4", images.length > 1 && "ommarce-hide-scrollbar snap-x snap-mandatory gap-[18px] overflow-x-auto overscroll-x-contain scroll-pl-4 pl-4 pr-4")} role={images.length > 1 ? "region" : undefined} aria-label={images.length > 1 ? `${product.name} images` : undefined} tabIndex={images.length > 1 ? 0 : undefined}
        onScroll={(event) => {
          const rail = event.currentTarget;
          const slides = Array.from(rail.querySelectorAll<HTMLElement>("[data-product-image]"));
          const left = rail.getBoundingClientRect().left + (images.length > 1 ? 16 : 0);
          let closest = 0;
          slides.forEach((slide, index) => {
            if (Math.abs(slide.getBoundingClientRect().left - left) < Math.abs(slides[closest].getBoundingClientRect().left - left)) closest = index;
          });
          setActiveImage(closest);
        }}>
        {images.map((image, index) => (
          <button key={`${image.src}-${index}`} data-product-image type="button" onClick={() => onOpen(product)} aria-label={`View ${product.name}, image ${index + 1} of ${images.length}`} className={cn("relative block aspect-[4/3] shrink-0 snap-start overflow-hidden bg-white after:pointer-events-none after:absolute after:inset-0 after:border after:border-border/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", images.length > 1 ? "w-[calc(100%-52px)] max-w-[492px] rounded-[24px] after:rounded-[24px]" : product.transparentImage ? "w-full rounded-[24px] after:rounded-[24px]" : "w-full")}>
            <img src={image.src} alt={image.alt} loading="lazy" draggable={false} className={cn("block size-full select-none transition-opacity duration-200", product.transparentImage ? "object-contain p-6" : "object-cover", images.length > 1 && index !== activeImage && "opacity-60")} />
          </button>
        ))}
        {images.length > 1 && <span aria-hidden="true" className="w-[calc(100%-16px)] shrink-0" />}
      </div>
      <CarouselPagination count={images.length} active={activeImage} railRef={railRef} selector="[data-product-image]" inset={16} />
      <div className="mt-1.5 flex items-center justify-between">
        <span className="flex flex-wrap items-center gap-2 text-[14.5px] font-bold">{formatPrice(product.price)} {discount > 0 && product.originalPrice && <><span className="text-[12px] font-normal text-muted-foreground line-through">{formatPrice(product.originalPrice)}</span><span className="text-[12px] font-medium text-primary">{discount}% off</span></>}</span>
        <button type="button" onClick={() => onOpen(product)} className="min-h-10 px-2 text-[13px] font-semibold">Make offer</button>
      </div>

    </article>
  );
}

type DiscoverySection = "places" | "deals" | "electronics" | "neighbourhood" | "services" | "interest";

function MarketplaceDiscoveryExamples({ onOpenProduct, section }: { onOpenProduct: (product: MarketplaceProduct) => void; section: DiscoverySection }) {
  const [savedHome, setSavedHome] = useState(false);
  const [interest, setInterest] = useState<string | null>(null);
  const [details, setDetails] = useState<string | null>(null);
  const [activePlace, setActivePlace] = useState(0);
  const [activeLocal, setActiveLocal] = useState(0);
  const [activeElectronics, setActiveElectronics] = useState(0);
  const placesRef = useRef<HTMLDivElement>(null);
  const localRef = useRef<HTMLDivElement>(null);
  const electronicsRef = useRef<HTMLDivElement>(null);
  const electronics = marketplaceProducts.filter((product) => ["smartphone", "wireless-headphones", "minimal-watch"].includes(product.id));
  const deals = marketplaceProducts.filter((product) => product.originalPrice && product.originalPrice > product.price);
  const services = [
    { id: "repair", title: "Phone repair", label: "Electronics", image: "/marketplace/discovery-repair.png" },
    { id: "guide", title: "Local tour guide", label: "Tours & experiences", image: "/marketplace/discovery-guide.png" },
  ];
  const localPlaces = [
    { id: "market", title: "Fresh fruit market", label: "Groceries", image: "/marketplace/discovery-market.png", action: "Explore" },
    { id: "cafe", title: "A neighbourhood café", label: "Restaurant", image: "/marketplace/discovery-cafe.png", action: "Explore" },
    { id: "fuel", title: "Local fuel station", label: "Fuel & services", image: "/marketplace/discovery-fuel.png", action: "Contact" },
  ];
  const places = [
    { id: "home", title: "A quiet hillside home", image: "/marketplace/discovery-home.png", alt: "A hillside home with a terrace", label: "Homes", action: "Rent", Icon: House },
    { id: "travel", title: "A lakeside escape", image: "/marketplace/discovery-travel.png", alt: "A lakeside holiday retreat", label: "Travel", action: "Book", Icon: Plane },
  ];
  const sectionMenu = (title: string) => (
    <DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label={`More options for ${title}`} className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MoreHorizontal className="size-[18px]" /></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => { const data = { title, url: window.location.href }; if (navigator.share) void navigator.share(data).catch(() => {}); else void navigator.clipboard?.writeText(data.url); }}>Share</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  );

  return (
    <section aria-label="Explore Marketplace" className="font-[Nunito]">
      {section === "places" && <article className="border-b border-border/50 py-5">
        <div className="flex items-end justify-between gap-3 px-4"><h2 className="text-[15.5px] font-bold">Places to discover</h2>{sectionMenu("Places to discover")}</div>
        <div className="mt-1 px-4"><CarouselPagination count={places.length} active={activePlace} railRef={placesRef} selector="[data-place-slide]" inset={16} alignStart /></div>
        <div ref={placesRef} role="region" aria-label="Places to discover" aria-roledescription="carousel" tabIndex={0} className="ommarce-hide-scrollbar mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4" style={{ scrollPaddingLeft: 16 }}
          onScroll={(event) => {
            const rail = event.currentTarget;
            const slides = Array.from(rail.querySelectorAll<HTMLElement>("[data-place-slide]"));
            const left = rail.getBoundingClientRect().left + 16;
            let closest = 0;
            slides.forEach((slide, index) => { if (Math.abs(slide.getBoundingClientRect().left - left) < Math.abs(slides[closest].getBoundingClientRect().left - left)) closest = index; });
            setActivePlace(closest);
          }}>
          {places.map(({ id, title, image, alt, label, action, Icon }) => (
            <div key={id} data-place-slide className="w-[calc(100%-56px)] max-w-[492px] shrink-0 snap-start">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-muted">
                <img src={image} alt={alt} loading="lazy" className="size-full object-cover" />
                <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-background/95 px-2.5 py-1 text-[11px] text-foreground"><Icon className="size-3.5" />{label}</span>
                {id === "home" && <button type="button" aria-label="Save home" aria-pressed={savedHome} onClick={() => setSavedHome((value) => !value)} className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-background/95 text-foreground"><Heart className="size-4" fill={savedHome ? "currentColor" : "none"} /></button>}
                {id === "home" && <button type="button" onClick={() => setDetails("3d")} aria-label="Open 3D home view" className="absolute bottom-3 right-3 rounded-[6px] border border-border/60 bg-background/95 px-2 py-1 text-[11px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">3D</button>}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2"><h3 className="min-w-0 truncate text-[15.5px] font-semibold">{title}</h3><button type="button" onClick={() => setDetails(id)} className="shrink-0 rounded-[6px] border border-border/60 px-3 py-1.5 text-[12px] font-medium text-sky-600">{action}</button></div>
            </div>
          ))}
          <span aria-hidden="true" className="w-[calc(100%-32px)] shrink-0" />
        </div>
      </article>}
      {section === "deals" && deals.length > 0 && <article className="border-b border-border/50 py-5">
        <h2 className="px-4 text-[15.5px] font-bold">Deals for you</h2>
        <div role="region" aria-label="Deals" tabIndex={0} className="ommarce-hide-scrollbar mt-3 flex gap-3 overflow-x-auto overscroll-x-contain px-4">
          {deals.map((product) => <div key={product.id} className="w-[190px] shrink-0"><button type="button" onClick={() => onOpenProduct(product)} aria-label={`View deal for ${product.name}`} className="relative block aspect-square w-full overflow-hidden rounded-2xl bg-white after:pointer-events-none after:absolute after:inset-0 after:rounded-2xl after:border after:border-border/50"><img src={product.image} alt={product.imageAlt} loading="lazy" className="size-full object-cover" /><span className="absolute left-2 top-2 rounded-[6px] bg-background/95 px-2 py-1 text-[11px] font-semibold text-primary">{Math.round((1 - product.price / product.originalPrice!) * 100)}% off</span></button><p className="mt-2 truncate text-[13px] font-semibold">{product.name}</p><div className="mt-1 flex items-center gap-2"><span className="text-[12px] font-bold">{formatPrice(product.price)}</span><span className="text-[11px] text-muted-foreground line-through">{formatPrice(product.originalPrice!)}</span></div><button type="button" onClick={() => onOpenProduct(product)} className="mt-2 rounded-[6px] border border-border/60 px-2 py-1 text-[12px] text-sky-600">View deal</button></div>)}
        </div>
      </article>}
      {section === "electronics" && <article className="border-b border-border/50 py-5">
        <div className="flex items-end justify-between gap-3 px-4"><h2 className="text-[15.5px] font-bold">Electronics & accessories</h2>{sectionMenu("Electronics & accessories")}</div>
        <div className="mt-1 px-4"><CarouselPagination count={electronics.length} active={activeElectronics} railRef={electronicsRef} selector="[data-electronics-slide]" inset={16} alignStart /></div>
        <div ref={electronicsRef} role="region" aria-label="Electronics and accessories" tabIndex={0} className="ommarce-hide-scrollbar mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4" style={{ scrollPaddingLeft: 16 }} onScroll={(event) => { const rail = event.currentTarget; const slides = Array.from(rail.querySelectorAll<HTMLElement>("[data-electronics-slide]")); const left = rail.getBoundingClientRect().left + 16; let closest = 0; slides.forEach((slide, index) => { if (Math.abs(slide.getBoundingClientRect().left - left) < Math.abs(slides[closest].getBoundingClientRect().left - left)) closest = index; }); setActiveElectronics(closest); }}>
          {electronics.map((product) => <button type="button" key={product.id} data-electronics-slide onClick={() => onOpenProduct(product)} className="w-[150px] shrink-0 snap-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><img src={product.image} alt={product.imageAlt} loading="lazy" className="aspect-square w-full rounded-2xl bg-white object-cover ring-1 ring-inset ring-border/50" /><span className="mt-2 block truncate text-[13px] font-medium">{product.name}</span><span className="mt-1 block text-[12px] font-bold">{formatPrice(product.price)}</span></button>)}
          <span aria-hidden="true" className="w-[max(0px,calc(100%-166px))] shrink-0" />
        </div>
      </article>}
      {section === "neighbourhood" && <article className="border-b border-border/50 py-5">
        <div className="flex items-end justify-between gap-3 px-4"><h2 className="text-[15.5px] font-bold">Around your neighbourhood</h2>{sectionMenu("Around your neighbourhood")}</div>
        <div className="mt-1 px-4"><CarouselPagination count={localPlaces.length} active={activeLocal} railRef={localRef} selector="[data-local-slide]" inset={16} alignStart /></div>
        <div ref={localRef} role="region" aria-label="Local businesses" tabIndex={0} className="ommarce-hide-scrollbar mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4" style={{ scrollPaddingLeft: 16 }} onScroll={(event) => { const rail = event.currentTarget; const slides = Array.from(rail.querySelectorAll<HTMLElement>("[data-local-slide]")); const left = rail.getBoundingClientRect().left + 16; let closest = 0; slides.forEach((slide, index) => { if (Math.abs(slide.getBoundingClientRect().left - left) < Math.abs(slides[closest].getBoundingClientRect().left - left)) closest = index; }); setActiveLocal(closest); }}>
          {localPlaces.map((place) => <div key={place.id} data-local-slide className="w-[220px] shrink-0 snap-start"><div className="aspect-[4/3] overflow-hidden rounded-2xl bg-muted"><img src={place.image} alt={place.title} loading="lazy" className="size-full object-cover" /></div><div className="mt-2 flex items-center justify-between gap-2"><div className="min-w-0"><p className="text-[11px] text-muted-foreground">{place.label}</p><h3 className="truncate text-[13px] font-semibold">{place.title}</h3></div><button type="button" onClick={() => setDetails(place.id)} className="shrink-0 rounded-[6px] border border-border/60 px-2 py-1 text-[12px] text-sky-600">{place.action}</button></div></div>)}
          <span aria-hidden="true" className="w-[max(0px,calc(100%-236px))] shrink-0" />
        </div>
      </article>}
      {section === "services" && <article className="border-b border-border/50 py-5">
        <h2 className="px-4 text-[15.5px] font-bold">Services & experiences</h2>
        <div role="region" aria-label="Services and experiences" tabIndex={0} className="ommarce-hide-scrollbar mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4" style={{ scrollPaddingLeft: 16 }}>
          {services.map((service) => <div key={service.id} className="w-[220px] shrink-0 snap-start"><div className="aspect-[4/3] overflow-hidden rounded-2xl bg-muted"><img src={service.image} alt={service.title} loading="lazy" className="size-full object-cover" /></div><div className="mt-2 flex items-center justify-between gap-2"><div className="min-w-0"><p className="text-[11px] text-muted-foreground">{service.label}</p><h3 className="truncate text-[13px] font-semibold">{service.title}</h3></div><button type="button" onClick={() => setDetails(service.id)} className="shrink-0 rounded-[6px] border border-border/60 px-2 py-1 text-[12px] text-sky-600">Book</button></div></div>)}
        </div>
      </article>}
      {section === "interest" && <article className="border-b border-border/50 bg-muted/35 px-4 py-6">
        <div className="flex items-center gap-1"><DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label="Discovery options" className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MoreHorizontal className="size-[18px]" /></button></DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuItem onSelect={() => setInterest(null)}>Clear selection</DropdownMenuItem></DropdownMenuContent></DropdownMenu><h2 className="text-[15.5px] font-bold leading-tight">What would you like to discover?</h2></div>
        <div className="mt-4 flex flex-wrap gap-[20px]">{[{ label: "Homes", Icon: House }, { label: "Travel", Icon: Plane }, { label: "Shops", Icon: Store }, { label: "Family", Icon: Heart }].map(({ label, Icon }) => <button type="button" key={label} aria-pressed={interest === label} onClick={() => setInterest((current) => current === label ? null : label)} className={cn("flex shrink-0 items-center text-[12px] font-normal transition-colors", interest === label ? "h-9 gap-2 rounded-full border-[0.7px] border-border bg-background p-[3px] text-foreground" : "h-8 gap-1.5 text-muted-foreground")}><span className={cn("flex shrink-0 items-center justify-center", interest === label && "size-[26px] rounded-full bg-primary text-primary-foreground")}><Icon className="size-3.5" /></span><span className={interest === label ? "pr-2 font-medium" : undefined}>{label}</span></button>)}</div>
      </article>}
      <Sheet open={details !== null} onOpenChange={(open) => { if (!open) setDetails(null); }}>
        <SheetContent side="bottom" className="mx-auto w-full max-w-lg rounded-t-[28px] bg-card p-6">
          <SheetHeader className="text-left"><SheetTitle>{details === "3d" ? "3D view" : details === "home" ? "A quiet hillside home" : details === "travel" ? "A lakeside escape" : services.find((service) => service.id === details)?.title ?? localPlaces.find((place) => place.id === details)?.title}</SheetTitle><SheetDescription>{details === "3d" ? "The 3D view is coming soon." : details === "home" ? "Rental enquiries are coming soon." : details === "travel" || services.some((service) => service.id === details) ? "Bookings are coming soon." : "Business details and contact are coming soon."}</SheetDescription></SheetHeader>
        </SheetContent>
      </Sheet>
    </section>
  );
}

function MarketplaceCartDrawer({
  open,
  onClose,
  gestureProgress,
  gestureDragging,
}: {
  open: boolean;
  onClose: () => void;
  gestureProgress: number | null;
  gestureDragging: boolean;
}) {
  const drawerRef = useRef<HTMLElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const visible = open || gestureProgress !== null;
  const visualProgress = gestureProgress ?? (open ? 1 : 0);

  useLayoutEffect(() => {
    if (!visible) return;

    const previousOverflow = document.body.style.overflow;
    const active = document.activeElement;
    restoreFocusRef.current =
      active instanceof HTMLElement && active.matches("button, a[href]")
        ? active
        : null;
    if (active instanceof HTMLElement) active.blur();
    document.body.style.overflow = "hidden";
    document.body.dataset.marketplaceCartOpen = "true";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(
        drawerRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href]',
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
      delete document.body.dataset.marketplaceCartOpen;
      window.removeEventListener("keydown", handleKeyDown);
      if (restoreFocusRef.current?.isConnected) {
        restoreFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [visible]);

  useLayoutEffect(() => {
    if (open) focusSurface(drawerRef.current);
  }, [open]);

  const drawer = (
    <>
      <aside
        id="marketplace-cart-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal={open || undefined}
        aria-label="Marketplace cart"
        aria-hidden={!visible}
        tabIndex={open ? -1 : undefined}
        className="fixed inset-y-0 right-0 z-10 flex flex-col bg-background text-foreground outline-none"
        style={{
          width: "calc(75vw + 48px)",
          backgroundColor: "oklch(0.987 0.0033 88.8)",
          pointerEvents: visible ? "auto" : "none",
          visibility: visible ? "visible" : "hidden",
          transform: visible
            ? `translate3d(calc(100% - ${visualProgress * 100}%), 0, 0)`
            : "translate3d(12%, 0, 0)",
          transition: gestureDragging
            ? "none"
            : open
              ? "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s"
              : "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 320ms",
        }}
      >
        <header
          className="relative z-10 shrink-0"
          style={{
            background:
              "linear-gradient(180deg, color-mix(in srgb, oklch(0.66 0.12 103.7) 25%, oklch(0.987 0.0033 88.8)) 0%, oklch(0.987 0.0033 88.8) 100%)",
          }}
        >
          <div
            className="ml-auto flex w-[75vw] items-center justify-between px-5 pb-2"
            style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}
          >
            <h2
              className="text-[22px] font-extrabold leading-none"
              style={{ fontFamily: "Nunito, sans-serif" }}
            >
              Cart
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Close cart"
              tabIndex={open ? 0 : -1}
            >
              <X className="size-4" />
            </button>
          </div>
        </header>
        <div className="ml-auto flex w-[75vw] flex-1 flex-col items-center justify-center overflow-y-auto px-5 text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-full border border-border/70 bg-card">
            <ShoppingCart
              aria-hidden="true"
              className="size-6 text-muted-foreground"
            />
          </span>
          <h3 className="text-[15px] font-medium">Your cart is empty</h3>
          <p className="mt-2 max-w-[280px] text-[13px] leading-5 text-muted-foreground">
            Items you add will appear here.
          </p>
        </div>
        <div
          className="ml-auto flex w-[75vw] shrink-0 px-5 pt-3"
          style={{
            paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
          }}
        >
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            tabIndex={open ? 0 : -1}
            className="h-11 w-full rounded-full"
          >
            Continue shopping
          </Button>
        </div>
      </aside>
      {visible && (
        <button
          type="button"
          aria-label="Close cart drawer"
          tabIndex={-1}
          onClick={onClose}
          className="fixed inset-y-0 left-0 z-[70] w-1/4 bg-transparent"
        />
      )}
    </>
  );

  return typeof document === "undefined" ? null : createPortal(drawer, document.body);
}

export function MarketplacePage() {
  const navigate = useNavigate();
  const { threads } = useOmmarceChat();
  const { user } = useAuth();
  const { language } = useLanguage();
  const copy = marketplaceCopy(language);
  const feedTarget = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<MarketplaceCategory>("all");
  const [activeBrowseTag, setActiveBrowseTag] = useState<
    (typeof browseTags)[number]["id"]
  >("all");
  const [feedTab, setFeedTab] = useState<MarketplaceFeedTab>("for-you");
  const [sort, setSort] = useState<MarketplaceSort>("featured");
  const [savedIds] = useState<Set<string>>(() => new Set());
  const [savedOnly, setSavedOnly] = useState(false);
  const [followedBusinessIds, setFollowedBusinessIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [selectedProduct, setSelectedProduct] =
    useState<MarketplaceProduct | null>(null);
  const [statusStore, setStatusStore] = useState<string | null>(null);
  const [statusCategory, setStatusCategory] = useState<MarketplaceCategory | null>(null);
  const [statusIndex, setStatusIndex] = useState(0);
  const sampleStatuses = useMemo(() => {
    const stores = new Map<string, MarketplaceProduct[]>();
    for (const product of marketplaceProducts) {
      if (product.store !== "Everyday Finds" && product.store !== "The Edit") continue;
      const items = stores.get(product.store) ?? [];
      items.push(product);
      stores.set(product.store, items);
    }
    return stores;
  }, []);
  const currentStatuses = statusStore
    ? statusCategory !== null
      ? marketplaceProducts.filter((product) => statusCategory === "all" || product.category === statusCategory)
      : sampleStatuses.get(statusStore) ?? []
    : [];
  const [cartOpen, setCartOpen] = useState(false);
  const products = useMemo(
    () =>
      filterMarketplaceProducts({ query, category, sort, savedIds, savedOnly }),
    [query, category, sort, savedIds, savedOnly],
  );
  const showDiscovery = feedTab === "for-you" && category === "all" && !query.trim() && !savedOnly && sort === "featured";
  const productsByShop = useMemo(() => {
    const groups = new Map<string, MarketplaceProduct[]>();
    for (const product of products) {
      const groupKey = product.standalone ? product.productCollection ? `collection:${product.productCollection}` : product.productCarousel ? `carousel:${product.productCarousel}` : `product:${product.id}` : product.store;
      const group = groups.get(groupKey);
      if (group) group.push(product);
      else groups.set(groupKey, [product]);
    }
    return Array.from(groups.values());
  }, [products]);
  const businesses = useMemo(
    () =>
      Array.from(
        new Map(
          marketplaceProducts.filter((product) => !product.standalone).map((product) => [product.store, product]),
        ).values(),
      ).slice(0, 3),
    [],
  );

  const chooseFeedTab = (tab: MarketplaceFeedTab) => {
    setFeedTab(tab);
    setCategory("all");
    setActiveBrowseTag("all");
    setQuery("");
    setSavedOnly(false);
    setSort("featured");
  };

  const clearFilters = () => {
    setQuery("");
    setCategory("all");
    setActiveBrowseTag("all");
    setSavedOnly(false);
    setFeedTab("for-you");
  };

  const searchFromComposer = (text: string) => {
    const search = text.trim();
    if (!search) return;

    setQuery(search);
    setCategory("all");
    setActiveBrowseTag("all");
    setSavedOnly(false);
    setFeedTab("for-you");
    requestAnimationFrame(() => {
      feedTarget.current?.focus({ preventScroll: true });
      feedTarget.current?.scrollIntoView({ block: "start" });
    });
  };

  const showDeals = () => {
    setQuery("");
    setCategory("all");
    setActiveBrowseTag("all");
    setSavedOnly(false);
    setFeedTab("for-you");
    setSort("price-asc");
    requestAnimationFrame(() => {
      feedTarget.current?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      });
    });
  };

  const showSaved = () => {
    setQuery("");
    setCategory("all");
    setActiveBrowseTag("all");
    setSavedOnly(true);
    setFeedTab("for-you");
    requestAnimationFrame(() => {
      feedTarget.current?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      });
    });
  };

  return (
    <MarketplaceNavigation
      activeTab={feedTab}
      onTabChange={chooseFeedTab}
      onSaved={showSaved}
      onDeals={showDeals}
      signedIn={Boolean(user)}
      rightDrawerOpen={cartOpen}
      onRightDrawerOpen={() => setCartOpen(true)}
      onRightDrawerClose={() => setCartOpen(false)}
    >
      {(openMenu, drawerVisible, rightDrawerProgress, rightDrawerDragging) => (
        <main
          className={cn(
            "ommarce-marketplace flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground",
          )}
        >
          <header className="ommarce-marketplace-header mx-auto flex w-full max-w-[1120px] items-center justify-start gap-3 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                aria-haspopup="dialog"
                aria-controls="home-navigation-drawer"
                aria-expanded={drawerVisible}
                onClick={openMenu}
                className="relative flex h-11 w-7 shrink-0 items-center justify-start rounded-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MarketplaceMenuIcon />
              </button>
              <Link
                to="/"
                search={{ action: undefined }}
                aria-label={`Ommarce — ${copy.home}`}
                className="shrink-0 rounded-sm font-[Poppins] text-[20px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-[26px]">O</span>MMARCE
              </Link>
            </div>
            <div className="ml-auto flex items-center gap-4">
              <nav
                aria-label={copy.marketplace}
                className="hidden items-center gap-5 lg:flex"
              >
                <Link
                  to="/"
                  search={{ action: undefined }}
                  className="text-[14px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  {copy.home}
                </Link>
                <span aria-hidden="true" className="h-5 w-px bg-border/80" />
                <Button
                  asChild
                  className={cn(blackButton, "h-10 min-w-[144px]")}
                >
                  <Link to={user ? "/app" : "/login"}>
                    {user ? copy.workspace : copy.login}
                    <LogIn aria-hidden="true" className="size-4" />
                  </Link>
                </Button>
              </nav>
              <button
                type="button"
                aria-label="Open cart"
                aria-haspopup="dialog"
                aria-controls="marketplace-cart-drawer"
                aria-expanded={cartOpen}
                onClick={() => setCartOpen(true)}
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ShoppingCart aria-hidden="true" className="size-5" />
              </button>
            </div>
          </header>

          <section
            aria-label="Marketplace statuses"
            className="overflow-x-clip bg-transparent px-6 pt-[8px] pb-0"
          >
            <MarketplaceStatusCarousel
              actions={[
                {
                  key: "saved",
                  label: "Saved",
                  icon: Heart,
                  onClick: showSaved,
                  pressed: savedOnly,
                },
                {
                  key: "deals",
                  label: "Deals",
                  icon: Percent,
                  onClick: showDeals,
                },
                {
                  key: "sell",
                  label: "Sell",
                  icon: Plus,
                  onClick: () => {
                    void navigate({ to: "/business-setup" });
                  },
                },
              ]}
              statuses={marketplaceStatuses}
              getStatusCount={(category) => marketplaceProducts.filter((product) => category === "all" || product.category === category).length}
              onStatusClick={(status) => { setStatusIndex(0); setStatusCategory(status.category); setStatusStore(status.name); }}
            />
          </section>

          <div className="mx-auto mt-0 w-full max-w-[720px] px-4 pb-[calc(11rem+env(safe-area-inset-bottom))] sm:px-8">
            {feedTab !== "inbox" && (
              <div
                role="group"
                aria-label={copy.categoriesLabel}
                className="ommarce-hide-scrollbar -mx-4 mb-4 flex gap-[20px] overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:justify-start md:px-0"
              >
                {browseTags.map(({ id, label, icon: Icon, filter }) => {
                  const active = activeBrowseTag === id;

                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setActiveBrowseTag(id);
                        setCategory(filter);
                        setFeedTab(id === "all" ? "for-you" : "categories");
                        setQuery("");
                        setSavedOnly(false);
                        setSort("featured");
                      }}
                      className={cn(
                        "shrink-0 text-[12px] font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "flex h-9 items-center gap-2 rounded-full border-[0.7px] border-border bg-background p-[3px] text-foreground"
                          : "flex h-8 items-center gap-1.5 border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {active ? (
                        <>
                          <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-primary">
                            {Icon ? (
                              <Icon
                                aria-hidden="true"
                                className="size-3.5 text-primary-foreground"
                              />
                            ) : (
                              <img
                                src="/icons/marketplace-home.svg"
                                alt=""
                                className="size-3.5"
                                style={{ filter: "brightness(0) invert(1)" }}
                              />
                            )}
                          </span>
                          <span className="pr-2 font-medium">{label}</span>
                        </>
                      ) : (
                        <>
                          {Icon ? (
                            <Icon
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-muted-foreground"
                            />
                          ) : (
                            <img
                              src="/icons/marketplace-home.svg"
                              alt=""
                              className="size-3.5 shrink-0 opacity-55"
                            />
                          )}
                          <span>{label}</span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            <section aria-label={copy.marketplace} className="pb-10">
              {feedTab === "inbox" ? (
                <section aria-label="Inbox" className="py-4">
                  <h2 style={mono} className="text-[17px] font-medium">
                    Inbox
                  </h2>
                  {!user ? (
                    <div className="py-8 text-center">
                      <p className="mb-4 text-[14px] text-muted-foreground">
                        Sign in to see your conversations.
                      </p>
                      <Button asChild>
                        <Link to="/login">Login</Link>
                      </Button>
                    </div>
                  ) : threads.length ? (
                    <div className="divide-y divide-border/50">
                      {threads.map((thread) => (
                        <Link
                          key={thread.id}
                          to="/chat/$threadId"
                          params={{ threadId: thread.id }}
                          className="flex items-center gap-3 py-4"
                        >
                          <MessageCircle className="size-5 text-muted-foreground" />
                          <span className="min-w-0 truncate">
                            {thread.title}
                          </span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-[14px] text-muted-foreground">
                      Your conversations will appear here.
                    </p>
                  )}
                </section>
              ) : (
                <>
                  {products.length > 0 ? (
                    <div
                      ref={feedTarget}
                      id="marketplace-products"
                      tabIndex={-1}
                      className="-mx-4 mt-4 scroll-mt-4 focus:outline-none"
                    >
                      {productsByShop.map((shopProducts, index) => (
                        <Fragment key={shopProducts[0].standalone ? shopProducts[0].productCollection ?? shopProducts[0].productCarousel ?? shopProducts[0].id : shopProducts[0].store}>
                          {shopProducts[0].standalone ? shopProducts[0].productCollection ? <StandaloneProductCarousel products={shopProducts} collection onOpen={setSelectedProduct} /> : shopProducts.length > 1 ? <StandaloneProductCarousel products={shopProducts} onOpen={setSelectedProduct} /> : <StandaloneProductPost product={shopProducts[0]} onOpen={setSelectedProduct} /> : <MarketplaceFeedCard
                            key={shopProducts.map((product) => product.id).join(":")}
                            products={shopProducts}
                            collectionDescription={shopProducts[0].store === "The Edit" ? "A few of our favourite pieces for everyday adventures. Explore the collection." : undefined}
                            statusCount={sampleStatuses.get(shopProducts[0].store)?.length ?? 0}
                            onOpenStatus={() => { setStatusIndex(0); setStatusCategory(null); setStatusStore(shopProducts[0].store); }}
                            following={followedBusinessIds.has(shopProducts[0].store)}
                            onFollow={() => setFollowedBusinessIds((previous) => new Set(previous).add(shopProducts[0].store))}
                            followLabel={copy.follow}
                            viewLabel={copy.view}
                            formatPrice={formatPrice}
                            onOpen={setSelectedProduct}
                          />}
                          {showDiscovery && ([null, "places", null, "deals", "electronics", "neighbourhood", "services", "interest"] as const)[index] && (
                            <>
                              <div role="separator" className="h-[0.5px] w-full bg-border/50" />
                              <MarketplaceDiscoveryExamples section={([null, "places", null, "deals", "electronics", "neighbourhood", "services", "interest"] as const)[index]!} onOpenProduct={setSelectedProduct} />
                            </>
                          )}
                          {index < productsByShop.length - 1 && (
                            <div
                              role="separator"
                              aria-orientation="horizontal"
                              className="h-[0.5px] w-full bg-border/50"
                            />
                          )}
                          {index === 9 && businesses.length > 0 && (
                            <section
                              aria-label={copy.discoverBusinesses}
                              className="relative left-1/2 w-screen -translate-x-1/2 border-t border-border/50 px-4 py-5"
                            >
                              <h3 className="mb-3 font-[Poppins] text-[15px] font-semibold">
                                {copy.discoverBusinesses}
                              </h3>
                              <div className="ommarce-hide-scrollbar -mx-4 flex w-screen gap-3 overflow-x-auto pb-1 pl-4 pr-0">
                                {businesses.map((business) => {
                                  const isFollowing = followedBusinessIds.has(
                                    business.store,
                                  );
                                  return (
                                    <div
                                      key={business.store}
                                      className="flex w-[150px] shrink-0 flex-col items-center rounded-2xl border border-border/60 px-3 py-4 text-center"
                                    >
                                      <img src={business.publisherAvatar} alt="" className="mb-2 size-12 rounded-full object-contain" />
                                      <p className="flex max-w-full items-center gap-1 truncate text-[12px] font-medium">
                                        <span className="truncate">
                                          {business.store}
                                        </span>
                                        {business.publisherVerified && (
                                          <BadgeCheck
                                            aria-label="Verified seller"
                                            className="size-3.5 shrink-0 text-sky-600"
                                            strokeWidth={2.5}
                                          />
                                        )}
                                      </p>
                                      <p className="mt-1 text-[11px] text-muted-foreground">{copy.categories[business.category]}</p>
                                      <button
                                        type="button"
                                        aria-pressed={isFollowing}
                                        onClick={() =>
                                          setFollowedBusinessIds((previous) => {
                                            const next = new Set(previous);
                                            if (isFollowing)
                                              next.delete(business.store);
                                            else next.add(business.store);
                                            return next;
                                          })
                                        }
                                        className="mt-2 rounded-[6px] border border-border/60 px-[6px] py-[2px] text-[12px] font-normal leading-4 text-sky-600 transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                      >
                                        {isFollowing
                                          ? copy.following
                                          : copy.follow}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          )}
                          {index === 9 && businesses.length > 0 && (
                            <div
                              role="separator"
                              aria-orientation="horizontal"
                              className="h-px w-full bg-border/50"
                            />
                          )}
                        </Fragment>
                      ))}
                    </div>
                  ) : (
                    <div
                      ref={feedTarget}
                      id="marketplace-products"
                      tabIndex={-1}
                      className="flex min-h-[290px] flex-col items-center justify-center px-4 py-10 text-center focus:outline-none"
                    >
                      {savedOnly ? (
                        <Heart
                          aria-hidden="true"
                          className="mb-4 size-8 text-muted-foreground/60"
                        />
                      ) : (
                        <Search
                          aria-hidden="true"
                          className="mb-4 size-8 text-muted-foreground/60"
                        />
                      )}
                      <h3 style={mono} className="text-lg font-medium">
                        {savedOnly && savedIds.size === 0
                          ? copy.emptySavedTitle
                          : copy.emptyTitle}
                      </h3>
                      <p className="mt-2 max-w-[360px] text-[13px] leading-6 text-muted-foreground">
                        {savedOnly && savedIds.size === 0
                          ? copy.emptySavedDescription
                          : copy.emptyDescription}
                      </p>
                      <Button
                        variant="outline"
                        onClick={clearFilters}
                        className="mt-5 h-10 rounded-full px-5 text-[13px] shadow-none"
                      >
                        {copy.reset}
                        <ArrowRight aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>

          <MarketplaceComposerFooter
            hidden={drawerVisible}
            onSubmit={searchFromComposer}
            onOpenMenu={openMenu}
            drawerVisible={drawerVisible}
            rightDrawerOpen={cartOpen}
            rightDrawerProgress={rightDrawerProgress}
            rightDrawerDragging={rightDrawerDragging}
            onInbox={() => chooseFeedTab("inbox")}
          />

          <MarketplaceCartDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            gestureProgress={rightDrawerProgress}
            gestureDragging={rightDrawerDragging}
          />

          <Sheet open={statusStore !== null} onOpenChange={(open) => { if (!open) setStatusStore(null); }}>
            <SheetContent side="bottom" className="mx-auto w-full max-w-lg rounded-t-[28px] bg-card p-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
              <SheetHeader className="pr-8 text-left">
                <SheetTitle>{statusStore}</SheetTitle>
                <SheetDescription>Status · {statusIndex + 1} of {currentStatuses.length}</SheetDescription>
              </SheetHeader>
              {currentStatuses[statusIndex] && (
                <div className="mt-4">
                  <div className="mb-3 flex gap-1" aria-hidden="true">
                    {currentStatuses.map((item, index) => <span key={item.id} className={cn("h-1 flex-1 rounded-full", index <= statusIndex ? "bg-primary" : "bg-muted")} />)}
                  </div>
                  <img src={currentStatuses[statusIndex].image} alt={currentStatuses[statusIndex].imageAlt} className="max-h-[50dvh] w-full rounded-2xl object-cover" />
                  <p className="mt-3 text-[15px] font-semibold">{currentStatuses[statusIndex].name}</p>
                  <div className="mt-4 flex justify-between gap-3">
                    <Button variant="outline" onClick={() => setStatusIndex((index) => index - 1)} disabled={statusIndex === 0}>Previous</Button>
                    <Button variant="outline" onClick={() => setStatusIndex((index) => index + 1)} disabled={statusIndex >= currentStatuses.length - 1}>Next</Button>
                  </div>
                </div>
              )}
            </SheetContent>
          </Sheet>

          <Sheet
            open={selectedProduct !== null}
            onOpenChange={(open) => {
              if (!open) setSelectedProduct(null);
            }}
          >
            <SheetContent
              side="bottom"
              className="mx-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border-border bg-card p-6"
              closeButtonClassName="top-[22px] z-10 grid size-8 place-items-center rounded-full bg-muted text-foreground opacity-100 hover:bg-border"
              style={{
                paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))",
              }}
            >
              {selectedProduct && (
                <>
                  <SheetHeader className="pr-9 text-left sm:text-left">
                    <SheetTitle style={mono} className="text-xl">
                      {selectedProduct.name}
                    </SheetTitle>
                    <SheetDescription>
                      {copy.categories[selectedProduct.category]}
                    </SheetDescription>
                  </SheetHeader>
                  <img
                    src={selectedProduct.image}
                    alt={selectedProduct.imageAlt}
                    width={720}
                    height={720}
                    className={cn("mt-5 w-full rounded-2xl", selectedProduct.standalone ? "h-auto max-h-[50dvh] object-contain" : "aspect-[4/3] object-cover")}
                  />
                  <p className="mt-5 text-xl font-semibold">
                    {formatPrice(selectedProduct.price)}
                  </p>
                  <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
                    {selectedProduct.description}
                  </p>
                  <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-border/60 py-4 text-[13px]">
                    {!selectedProduct.standalone && <div>
                      <dt className="mb-1 text-muted-foreground">
                        {copy.seller}
                      </dt>
                      <dd className="flex items-center gap-1.5">
                        <Store aria-hidden="true" className="size-3.5" />
                        {selectedProduct.store}
                      </dd>
                    </div>}
                    <div>
                      <dt className="mb-1 text-muted-foreground">
                        {copy.location}
                      </dt>
                      <dd className="flex items-center gap-1.5">
                        <MapPin aria-hidden="true" className="size-3.5" />
                        Kigali, Rwanda
                      </dd>
                    </div>
                  </dl>
                  <p
                    className="mt-4 rounded-xl bg-muted/50 px-3 py-3 text-[12px] leading-5 text-muted-foreground"
                    style={{ fontSize: "12px" }}
                  >
                    {copy.sampleDetail}
                  </p>
                  <Button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className={cn(blackButton, "mt-5 w-full text-[13px]")}
                  >
                    {copy.browseMore}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Button>
                </>
              )}
            </SheetContent>
          </Sheet>
        </main>
      )}
    </MarketplaceNavigation>
  );
}
