import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronRight, Plus, UserPlus, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useLanguage } from "@/lib/language-context";
import type { BusinessCurrency } from "@/lib/business-currencies";
import { fetchUsdExchangeRates, formatPlanMoney } from "@/lib/exchange-rates";

type PaidPlanId = "starter" | "pro" | "pocket";
export type PlanId = PaidPlanId | "enterprise";

export const PLAN_AGENTS: {
  plan: PaidPlanId;
  name: string;
  image: string;
}[] = [
  { plan: "pocket", name: "Dan", image: "/characters/Dan.svg" },
  { plan: "starter", name: "Ommarce", image: "/characters/Ommarce.svg" },
  { plan: "pro", name: "Aja", image: "/characters/Aja.svg" },
];

export function PlanAgents({
  selectedPlan,
  onSelectPlan,
  variant = "setup",
}: {
  selectedPlan: PlanId | null;
  onSelectPlan: (plan: PlanId) => void;
  variant?: "setup" | "hero";
}) {
  const { t } = useLanguage();
  if (selectedPlan === "enterprise") return null;
  const activePlan = selectedPlan ?? "starter";
  if (variant === "hero") {
    return <HeroPlanAgents selectedPlan={activePlan} onSelectPlan={onSelectPlan} />;
  }
  const sideAgents = PLAN_AGENTS.filter((agent) => agent.plan !== activePlan);

  return (
    <div className="relative flex h-[100px] w-[190px] items-center justify-center" role="group" aria-label={t("planAgentsLabel")}>
      {PLAN_AGENTS.map((agent) => {
        const active = agent.plan === activePlan;
        const sideIndex = sideAgents.findIndex((sideAgent) => sideAgent.plan === agent.plan);
        const size = active ? 100 : 44;
        const left = active ? "calc(50% - 50px)" : sideIndex === 0 ? "0px" : "calc(100% - 44px)";

        return (
          <button
            key={agent.plan}
            type="button"
            aria-label={t("planAgentLabel").replace("{name}", agent.name).replace("{plan}", agent.plan)}
            aria-pressed={selectedPlan === agent.plan}
            title={`${agent.name} · ${agent.plan}`}
            onClick={() => onSelectPlan(agent.plan)}
            className={`absolute top-1/2 flex cursor-pointer items-center justify-center rounded-full bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 motion-safe:transition-[left,width,height,opacity] motion-safe:duration-300 motion-safe:ease-out motion-reduce:transition-none ${active ? "z-10" : "z-0"}`}
            style={{
              left,
              width: size,
              height: size,
              opacity: active ? 1 : 0.65,
              transform: "translateY(-50%)",
            }}
          >
            <img src={agent.image} alt="" aria-hidden="true" className="size-full object-contain" />
          </button>
        );
      })}
    </div>
  );
}

function HeroPlanAgents({ selectedPlan, onSelectPlan }: {
  selectedPlan: PaidPlanId;
  onSelectPlan: (plan: PlanId) => void;
}) {
  const { t } = useLanguage();
  const reduceMotion = useReducedMotion();
  const activeButtonRef = useRef<HTMLButtonElement>(null);
  const activeSize = 110 * 1.6;
  const inactiveSize = 70 * 1.6;
  const activeAgent = PLAN_AGENTS.find((agent) => agent.plan === selectedPlan)!;
  const sideAgents = PLAN_AGENTS.filter((agent) => agent.plan !== selectedPlan);
  const slots = [
    { id: "left", agent: sideAgents[0]!, active: false },
    { id: "center", agent: activeAgent, active: true },
    { id: "right", agent: sideAgents[1]!, active: false },
  ];

  return (
    <div
      className="relative grid items-center gap-[20px]"
      style={{
        gridTemplateColumns: `${inactiveSize}px ${activeSize}px ${inactiveSize}px`,
        height: activeSize,
        width: activeSize + inactiveSize * 2 + 40,
      }}
      role="group"
      aria-label={t("planAgentsLabel")}
    >
      {slots.map(({ id, agent, active }) => (
        <button
          key={id}
          ref={active ? activeButtonRef : undefined}
          type="button"
          aria-label={t("planAgentLabel").replace("{name}", agent.name).replace("{plan}", agent.plan)}
          aria-pressed={active}
          title={`${agent.name} · ${agent.plan}`}
          onClick={() => {
            onSelectPlan(agent.plan);
            if (!active) activeButtonRef.current?.focus({ preventScroll: true });
          }}
          className={`relative flex cursor-pointer items-center justify-center overflow-hidden rounded-full p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${active ? "border border-[#C4C4C4]/15 bg-white/[0.45]" : "bg-transparent"}`}
          style={{
            width: active ? activeSize : inactiveSize,
            height: active ? activeSize : inactiveSize,
            opacity: active ? 1 : 0.65,
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.img
              key={agent.plan}
              src={agent.image}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="size-full object-contain"
              initial={{ opacity: 0, y: reduceMotion ? 0 : active ? 14 : 7, scale: reduceMotion ? 1 : active ? 0.88 : 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -5, scale: reduceMotion ? 1 : 0.96, transition: { duration: reduceMotion ? 0 : 0.12 } }}
              transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 360, damping: 26, opacity: { duration: 0.2 } }}
            />
          </AnimatePresence>
        </button>
      ))}
    </div>
  );
}

const PLANS: {
  id: PaidPlanId;
  name: string;
  initialUsd: number;
  initialMonths: number;
  renewalUsd: number;
  renewalMonths: number;
}[] = [
  {
    id: "starter",
    name: "Starter",
    initialUsd: 33.99,
    initialMonths: 1,
    renewalUsd: 14.99,
    renewalMonths: 3,
  },
  {
    id: "pro",
    name: "Pro",
    initialUsd: 99,
    initialMonths: 1,
    renewalUsd: 24.99,
    renewalMonths: 2,
  },
  {
    id: "pocket",
    name: "Pocket POS",
    initialUsd: 14.99,
    initialMonths: 4,
    renewalUsd: 14.99,
    renewalMonths: 4,
  },
];

const PUBLIC_PACKAGE_ORDER: readonly PaidPlanId[] = ["pocket", "starter", "pro"];

const COMING_SOON_PLANS = [
  { id: "pos-max", name: "POS Max", description: "For large businesses, with hardware included." },
] as const;

const ENTERPRISE_PLAN = {
  id: "enterprise" as const,
  name: "Entreprise",
  description: "Looking to customize Ommarce or develop more on top of it? Tell us about your business.",
};

type PlanFeature = { label: string; availability?: "soon" | "later" };
type FeatureGroupTitle = "ai" | "channels" | "features" | "everythingStarter" | "pocketSoftware";
type PlanFeatureGroup = { title: FeatureGroupTitle; features: PlanFeature[] };

const PLAN_FEATURES: Record<PaidPlanId, PlanFeatureGroup[]> = {
  starter: [
    {
      title: "ai",
      features: [
        { label: "Ommarce Smart Assistant" },
        { label: "Basic AI Agent for Your Storefronts" },
      ],
    },
    {
      title: "channels",
      features: [
        { label: "Get a Website" },
        { label: "Get listed on Ommarce Marketplace" },
        { label: "A dashboard for your business" },
        { label: "Facebook", availability: "soon" },
        { label: "Messenger", availability: "soon" },
      ],
    },
    {
      title: "features",
      features: [
        { label: "WhatsApp Orders" },
        { label: "Status (or Stories)" },
        { label: "Post to Facebook" },
        { label: "Manual payments" },
        { label: "160 Products" },
        { label: "Basic Inventory" },
        { label: "Inbox (DM, Orders, Contacts)" },
        { label: "1 month Statistics" },
        { label: "Link your own domain", availability: "later" },
        { label: "No commissions" },
      ],
    },
  ],
  pro: [
    {
      title: "everythingStarter",
      features: [],
    },
    {
      title: "ai",
      features: [
        { label: "AI Agent for Your Business", availability: "later" },
        { label: "AI Generated Post & Status", availability: "later" },
        { label: "2100 AI Credits" },
      ],
    },
    {
      title: "channels",
      features: [
        { label: "Instagram", availability: "later" },
        { label: "Live Chat plugin on your website", availability: "later" },
      ],
    },
    {
      title: "features",
      features: [
        { label: "12 managers" },
        { label: "Internal Thread", availability: "later" },
        { label: "Assign Chat" },
        { label: "650 Products" },
        { label: "Advanced Inventory" },
        { label: "Online payment", availability: "later" },
        { label: "Advanced Product & Order management" },
        { label: "Access to Desktop Version" },
      ],
    },
  ],
  pocket: [
    {
      title: "pocketSoftware",
      features: [
        { label: "120 Products" },
        { label: "Sales Analytics & Insights" },
        { label: "Real-Time Inventory Tracking" },
        { label: "Sales Management" },
        { label: "Contacts" },
        { label: "Offline Mode Operations" },
        { label: "Barcode Scanner", availability: "later" },
      ],
    },
  ],
};

const FEATURE_GROUP_TRANSLATION_KEYS = {
  ai: "planDetailsAi",
  channels: "planDetailsChannels",
  features: "planDetailsFeatures",
  everythingStarter: "planDetailsEverythingStarter",
  pocketSoftware: "planDetailsPocketSoftware",
} as const satisfies Record<FeatureGroupTitle, string>;

export function PlanPicker({ currency, onChooseCurrency, selectedPlan, onSelectPlan, publicDisplay = false }: {
  currency: BusinessCurrency;
  onChooseCurrency: () => void;
  selectedPlan: PlanId | null;
  onSelectPlan: (plan: PlanId) => void;
  publicDisplay?: boolean;
}) {
  const { t, language } = useLanguage();
  const [detailsPlan, setDetailsPlan] = useState<PaidPlanId | null>(null);
  const [publicPlanView, setPublicPlanView] = useState<"standard" | "pos-enterprise">("standard");
  const reducePlanMotion = useReducedMotion();
  const planRowRef = useRef<HTMLDivElement>(null);
  const channelRowRef = useRef<HTMLUListElement>(null);
  const [hasMorePlans, setHasMorePlans] = useState(false);
  const ratesQuery = useQuery({
    queryKey: ["public-usd-exchange-rates"],
    queryFn: ({ signal }) => fetchUsdExchangeRates(signal),
    enabled: currency !== "USD",
    staleTime: 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const rate = currency === "USD" ? 1 : ratesQuery.data?.rates[currency];
  const conversionFailed = currency !== "USD" && !rate && ratesQuery.isError;
  const showUsdSecondary = currency !== "USD" && !conversionFailed;
  const usdPrice = (amount: number) => formatPlanMoney(amount, "USD", language);
  const primaryPrice = (amount: number) => {
    if (currency === "USD" || conversionFailed) return usdPrice(amount);
    return rate ? `≈ ${formatPlanMoney(amount * rate, currency, language)}` : `— ${currency}`;
  };
  const sheetPrice = (amount: number) => {
    if (currency === "USD") return usdPrice(amount);
    return rate ? `≈ ${formatPlanMoney(amount * rate, currency, language)}` : `— ${currency}`;
  };
  const everyMonths = (months: number) => t("planEveryMonths").replace("{months}", String(months));
  const visiblePlans = publicDisplay
    ? PUBLIC_PACKAGE_ORDER
        .map((id) => PLANS.find((plan) => plan.id === id))
        .filter((plan): plan is (typeof PLANS)[number] => plan !== undefined)
    : PLANS;
  const getPlanName = (plan: (typeof PLANS)[number]) =>
    publicDisplay && plan.id === "pocket" ? "Pocket" : plan.name;
  const togglePublicPlanView = () => {
    setPublicPlanView((currentView) => currentView === "standard" ? "pos-enterprise" : "standard");
  };

  useEffect(() => {
    const row = planRowRef.current;
    if (!row) return;

    const updateMorePlans = () => {
      setHasMorePlans(row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
    };
    updateMorePlans();
    row.addEventListener("scroll", updateMorePlans, { passive: true });
    const resizeObserver = new ResizeObserver(updateMorePlans);
    resizeObserver.observe(row);

    return () => {
      row.removeEventListener("scroll", updateMorePlans);
      resizeObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!selectedPlan) return;
    const row = planRowRef.current;
    const card = row?.querySelector<HTMLElement>(`[data-plan-id="${selectedPlan}"]`);
    if (!row || !card) return;

    const rowBounds = row.getBoundingClientRect();
    const cardBounds = card.getBoundingClientRect();
    if (cardBounds.left < rowBounds.left) {
      row.scrollBy({ left: cardBounds.left - rowBounds.left, behavior: "smooth" });
    } else if (cardBounds.right > rowBounds.right) {
      row.scrollBy({ left: cardBounds.right - rowBounds.right, behavior: "smooth" });
    }
  }, [selectedPlan]);

  return (
    <div className={`relative left-1/2 mt-auto w-screen -translate-x-1/2 overflow-x-hidden pt-6 pb-[calc(1.875rem+env(safe-area-inset-bottom))] ${publicDisplay ? "hidden lg:left-auto lg:mx-auto lg:block lg:w-[min(calc(100vw-2.5rem),820px)] lg:translate-x-0 lg:pb-0" : ""}`}>
      <div className={`mb-3 flex min-h-7 flex-wrap items-center justify-between gap-2 px-5 ${publicDisplay ? "lg:px-0" : ""}`}>
        <button
          type="button"
          onClick={onChooseCurrency}
          aria-haspopup="dialog"
          title={ratesQuery.data ? `${t("planRateDate")} ${ratesQuery.data.date}` : undefined}
          className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          {t("planPricesIn")} <span className="font-medium text-foreground">{currency}</span>
          <ChevronDown aria-hidden="true" className="size-3" />
        </button>
        {publicDisplay ? (
          <button
            type="button"
            aria-controls="public-plan-list"
            aria-expanded={publicPlanView === "pos-enterprise"}
            onClick={togglePublicPlanView}
            className="hidden cursor-pointer items-center gap-1 text-xs text-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 lg:inline-flex"
          >
            <span className="underline underline-offset-4">
              {publicPlanView === "standard" ? t("planPosEnterprisePlans") : t("planStandardPlans")}
            </span>
            <ChevronRight
              aria-hidden="true"
              className={`size-4 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${publicPlanView === "pos-enterprise" ? "rotate-180" : ""}`}
            />
          </button>
        ) : (
          <button
            type="button"
            aria-label={t("planNext")}
            title={t("planSwipeLeft")}
            disabled={!hasMorePlans}
            onClick={() => planRowRef.current?.scrollBy({ left: 280, behavior: "smooth" })}
            className="flex size-7 cursor-pointer items-center justify-end text-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-default disabled:opacity-25"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
      {currency !== "USD" && (
        <div className={conversionFailed ? "mb-3 px-10 text-[10px] text-muted-foreground" : "sr-only"} aria-live="polite">
          {rate ? t("planLocalEstimate") : conversionFailed ? (
            <>
              {t("planConversionUnavailable")}{" "}
              <button type="button" onClick={() => void ratesQuery.refetch()} className="cursor-pointer underline">
                {t("planRetryRates")}
              </button>
            </>
          ) : t("planConverting")}
        </div>
      )}
      <div
        ref={planRowRef}
        id={publicDisplay ? "public-plan-list" : undefined}
        role="region"
        aria-label={t("planCarouselLabel")}
        className={`flex w-full gap-5 overflow-x-auto overscroll-x-contain pl-[42px] pr-10 touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${publicDisplay ? "lg:gap-0 lg:overflow-hidden lg:overscroll-x-none lg:pl-0 lg:pr-0" : ""}`}
      >
        {publicDisplay && (
          <div className="w-full overflow-hidden">
            <motion.div
              className="flex w-[200%]"
              animate={{ x: publicPlanView === "standard" ? "0%" : "-50%" }}
              transition={reducePlanMotion ? { duration: 0 } : { duration: 0.55, ease: "easeInOut" }}
            >
              <div
                aria-hidden={publicPlanView !== "standard"}
                inert={publicPlanView !== "standard"}
                className="flex w-1/2 shrink-0 justify-center gap-5"
              >
                {visiblePlans.map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  const hasIntroductoryPrice = plan.initialMonths === 1;
                  const label = getPlanName(plan);

                  return (
                    <article
                      key={plan.id}
                      data-plan-id={plan.id}
                      className={`flex min-h-[230px] w-[260px] shrink-0 flex-col rounded-[20px] border bg-card p-4 transition-[border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none ${
                        isSelected ? "border-foreground/80 ring-1 ring-foreground/15" : "border-border/80"
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={`${label} plan`}
                        onClick={() => onSelectPlan(plan.id)}
                        className="w-full cursor-pointer rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span
                            className={`text-[21px] ${isSelected ? "font-semibold" : "font-normal"} text-foreground`}
                            style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                          >
                            {label}
                          </span>
                          {plan.id !== "pocket" && (
                            <span className="text-right text-[11px] text-muted-foreground">
                              {hasIntroductoryPrice ? t("planFirstMonth") : everyMonths(plan.initialMonths)}
                            </span>
                          )}
                        </span>
                        <strong className="mt-3 block text-[22px] leading-7 font-semibold text-foreground">
                          {primaryPrice(plan.initialUsd)}
                        </strong>
                        {showUsdSecondary && (
                          <span className="block text-[11px] leading-4 text-muted-foreground">
                            {usdPrice(plan.initialUsd)}
                          </span>
                        )}
                        <span className="mt-3 block text-xs leading-5 text-foreground">
                          {hasIntroductoryPrice
                            ? `${t("planThen")} ${primaryPrice(plan.renewalUsd)}`
                            : plan.id === "pocket"
                              ? everyMonths(plan.renewalMonths)
                              : t("planSameRenewal")}
                        </span>
                        {plan.id !== "pocket" && (
                          <span className="block text-[11px] leading-4 text-muted-foreground">
                            {hasIntroductoryPrice && showUsdSecondary ? `${usdPrice(plan.renewalUsd)} · ` : ""}
                            {everyMonths(plan.renewalMonths)}
                          </span>
                        )}
                      </button>

                      <div className="mt-auto pt-3">
                        {isSelected ? (
                          <Button
                            type="button"
                            onClick={() => setDetailsPlan(plan.id)}
                            className="h-9 w-full justify-between rounded-xl bg-[#333] px-4 text-white hover:bg-[#333]"
                          >
                            <span className="flex w-full items-center justify-between">
                              <span className="flex-1 text-left">{t("signUp")}</span>
                              <UserPlus aria-hidden="true" className="size-4" />
                            </span>
                          </Button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectPlan(plan.id)}
                            aria-label={`${t("planTapToSelect")}: ${label}`}
                            className="flex h-9 w-full cursor-pointer items-center justify-center rounded-xl font-normal text-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                            style={{ fontSize: "12px", lineHeight: "18px" }}
                          >
                            {t("planTapToSelect")}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div
                aria-hidden={publicPlanView !== "pos-enterprise"}
                inert={publicPlanView !== "pos-enterprise"}
                className="flex w-1/2 shrink-0 justify-center gap-5"
              >
                {COMING_SOON_PLANS.map((plan) => (
                  <article
                    key={plan.id}
                    className="flex min-h-[230px] w-[260px] shrink-0 flex-col rounded-[20px] border border-border/80 bg-card p-4"
                  >
                    <span className="text-[21px] font-semibold text-foreground" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                      {plan.name}
                    </span>
                    <p className="mt-3 text-xs leading-4 text-muted-foreground">{plan.description}</p>
                    <div className="mt-auto pt-3">
                      <div className="flex h-9 w-full items-center justify-center rounded-xl text-xs text-foreground/70">
                        {t("planComingSoon")}
                      </div>
                    </div>
                  </article>
                ))}
                <article
                  data-plan-id={ENTERPRISE_PLAN.id}
                  className={`flex min-h-[230px] w-[260px] shrink-0 flex-col rounded-[20px] border bg-card p-4 transition-[border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none ${
                    selectedPlan === ENTERPRISE_PLAN.id ? "border-foreground/80 ring-1 ring-foreground/15" : "border-border/80"
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selectedPlan === ENTERPRISE_PLAN.id}
                    aria-label={`${t("planEnterpriseName")} plan`}
                    onClick={() => onSelectPlan(ENTERPRISE_PLAN.id)}
                    className="w-full cursor-pointer rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <span className="text-[21px] font-semibold text-foreground" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                      {t("planEnterpriseName")}
                    </span>
                    <span className="mt-3 block text-xs leading-4 text-muted-foreground">
                      {ENTERPRISE_PLAN.description}
                    </span>
                  </button>
                  <div className="mt-auto pt-3">
                    {selectedPlan === ENTERPRISE_PLAN.id ? (
                      <Button type="button" className="h-9 w-full rounded-xl bg-[#333] text-white hover:bg-[#333]">
                        {t("planGetInTouch")}
                      </Button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectPlan(ENTERPRISE_PLAN.id)}
                        aria-label={`${t("planTapToSelect")}: ${t("planEnterpriseName")}`}
                        className="flex h-9 w-full cursor-pointer items-center justify-center rounded-xl font-normal text-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                        style={{ fontSize: "12px", lineHeight: "18px" }}
                      >
                        {t("planTapToSelect")}
                      </button>
                    )}
                  </div>
                </article>
              </div>
            </motion.div>
          </div>
        )}
        {!publicDisplay && visiblePlans.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          const hasIntroductoryPrice = plan.initialMonths === 1;
          const label = getPlanName(plan);

          return (
            <article
              key={plan.id}
              data-plan-id={plan.id}
              className={`flex min-h-[230px] w-[260px] shrink-0 flex-col rounded-[20px] border bg-card p-4 transition-[border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none ${
                isSelected
                  ? "border-foreground/80 ring-1 ring-foreground/15"
                  : "border-border/80"
              }`}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                aria-label={`${label} plan`}
                onClick={() => onSelectPlan(plan.id)}
                className="w-full cursor-pointer rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <span className="flex items-center justify-between gap-3">
                  <span
                    className={`text-[21px] ${isSelected || !publicDisplay ? "font-semibold" : "font-normal"} text-foreground`}
                    style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                  >
                    {label}
                  </span>
                      {plan.id !== "pocket" && (
                        <span className="text-right text-[11px] text-muted-foreground">
                          {hasIntroductoryPrice ? t("planFirstMonth") : everyMonths(plan.initialMonths)}
                        </span>
                      )}
                </span>
                <strong className="mt-3 block text-[22px] leading-7 font-semibold text-foreground">
                  {primaryPrice(plan.initialUsd)}
                </strong>
                {showUsdSecondary && (
                  <span className="block text-[11px] leading-4 text-muted-foreground">
                    {usdPrice(plan.initialUsd)}
                  </span>
                )}
                <span className="mt-3 block text-xs leading-5 text-foreground">
                  {hasIntroductoryPrice
                    ? `${t("planThen")} ${primaryPrice(plan.renewalUsd)}`
                    : plan.id === "pocket"
                      ? everyMonths(plan.renewalMonths)
                      : t("planSameRenewal")}
                </span>
                {plan.id !== "pocket" && (
                  <span className="block text-[11px] leading-4 text-muted-foreground">
                    {hasIntroductoryPrice && showUsdSecondary ? `${usdPrice(plan.renewalUsd)} · ` : ""}
                    {everyMonths(plan.renewalMonths)}
                  </span>
                )}
              </button>

              <div className="mt-auto pt-3">
                {isSelected ? (
                  publicDisplay ? (
                    <Button
                      type="button"
                      onClick={() => setDetailsPlan(plan.id)}
                      className="h-9 w-full justify-between rounded-xl bg-[#333] px-4 text-white hover:bg-[#333]"
                    >
                      <span className="flex w-full items-center justify-between">
                        <span className="flex-1 text-left">{t("signUp")}</span>
                        <UserPlus aria-hidden="true" className="size-4" />
                      </span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => setDetailsPlan(plan.id)}
                      className="h-9 w-full rounded-xl bg-[#333] text-white hover:bg-[#333] disabled:cursor-default disabled:opacity-100"
                    >
                      {t("selectPlanAction")}
                    </Button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    aria-label={`${t("planTapToSelect")}: ${label}`}
                    className="flex h-9 w-full cursor-pointer items-center justify-center rounded-xl font-normal text-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                    style={{ fontSize: "12px", lineHeight: "18px" }}
                  >
                    {t("planTapToSelect")}
                  </button>
                )}
              </div>
            </article>
          );
        })}
        {!publicDisplay && COMING_SOON_PLANS.map((plan) => (
          <article
            key={plan.id}
            className="flex min-h-[230px] w-[260px] shrink-0 flex-col rounded-[20px] border border-border/80 bg-card p-4"
          >
            <div className="flex flex-col items-start gap-1">
              <span
                className="text-[21px] font-semibold text-foreground"
                style={{ fontFamily: '"IBM Plex Mono", monospace' }}
              >
                {plan.name}
              </span>
            </div>
            <p className="mt-3 text-xs leading-4 text-muted-foreground">{plan.description}</p>
            <div className="mt-auto pt-3">
              <div className="flex h-9 w-full items-center justify-center rounded-xl text-xs text-foreground/70">
                {t("planComingSoon")}
              </div>
            </div>
          </article>
        ))}
        {!publicDisplay && <article
          data-plan-id={ENTERPRISE_PLAN.id}
          className={`flex min-h-[230px] w-[260px] shrink-0 flex-col rounded-[20px] border bg-card p-4 transition-[border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none ${
            selectedPlan === ENTERPRISE_PLAN.id
              ? "border-foreground/80 ring-1 ring-foreground/15"
              : "border-border/80"
          }`}
        >
          <button
            type="button"
            aria-pressed={selectedPlan === ENTERPRISE_PLAN.id}
            aria-label={`${ENTERPRISE_PLAN.name} plan`}
            onClick={() => onSelectPlan(ENTERPRISE_PLAN.id)}
            className="w-full cursor-pointer rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <span
              className="text-[21px] font-semibold text-foreground"
              style={{ fontFamily: '"IBM Plex Mono", monospace' }}
            >
              {ENTERPRISE_PLAN.name}
            </span>
            <span className="mt-3 block text-xs leading-4 text-muted-foreground">
              {ENTERPRISE_PLAN.description}
            </span>
          </button>
          <div className="mt-auto pt-3">
            {selectedPlan === ENTERPRISE_PLAN.id ? (
              <Button
                type="button"
                className="h-9 w-full rounded-xl bg-[#333] text-white hover:bg-[#333]"
              >
                {t("planGetInTouch")}
              </Button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectPlan(ENTERPRISE_PLAN.id)}
                aria-label={`${t("planTapToSelect")}: ${ENTERPRISE_PLAN.name}`}
                className="flex h-9 w-full cursor-pointer items-center justify-center rounded-xl font-normal text-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                style={{ fontSize: "12px", lineHeight: "18px" }}
              >
                {t("planTapToSelect")}
              </button>
            )}
          </div>
        </article>}
      </div>

      <Sheet open={detailsPlan !== null} onOpenChange={(open) => !open && setDetailsPlan(null)}>
        <SheetContent
          side="bottom"
          className="mx-auto flex max-h-[88dvh] w-full max-w-lg flex-col gap-0 overflow-hidden rounded-t-[28px] border-border bg-card p-0 pb-[env(safe-area-inset-bottom)]"
          showClose={false}
        >
          {detailsPlan && (() => {
            const plan = PLANS.find((item) => item.id === detailsPlan)!;
            const agent = PLAN_AGENTS.find((item) => item.plan === plan.id)!;
            const groups = PLAN_FEATURES[detailsPlan];
            const introPrice = hasIntroMonths(plan) ? t("planFirstMonth") : everyMonths(plan.initialMonths);
            return (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 pt-6">
                  <div className="relative">
                    <SheetClose asChild>
                      <button
                        type="button"
                        aria-label="Close"
                        className="absolute -right-2 top-0 grid size-8 place-items-center rounded-full bg-black/[0.06] text-black/80 opacity-100 transition hover:bg-black/10 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    </SheetClose>
                    <SheetHeader className="pb-4 pr-8 text-left md:items-center md:pr-0 md:text-center">
                      <div className="flex items-center gap-2 md:justify-center">
                        <img src={agent.image} alt="" aria-hidden="true" className="size-9 shrink-0 object-contain" />
                        <SheetTitle className="text-xl" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                          {getPlanName(plan)}
                        </SheetTitle>
                      </div>
                      <SheetDescription className="text-left md:text-center">
                        <span className="font-semibold text-foreground">{sheetPrice(plan.initialUsd)}</span>
                        <span> / {introPrice}</span>
                        <span className="block pt-1">
                          {hasIntroMonths(plan) ? `${t("planThen")} ` : ""}
                          {hasIntroMonths(plan) ? sheetPrice(plan.renewalUsd) : t("planSameRenewal")}
                          {` / ${everyMonths(plan.renewalMonths)}`}
                        </span>
                      </SheetDescription>
                      {plan.id === "pocket" && (
                        <p className="text-sm text-muted-foreground">{t("planDetailsPocketSoftware")}</p>
                      )}
                    </SheetHeader>
                  </div>

                  <div className="mt-5 space-y-5">
                    {groups.map((group, groupIndex) => (
                      <section key={`${group.title}-${groupIndex}`}>
                        {group.title === "everythingStarter" ? (
                          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                            <Plus aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
                            {t("planDetailsEverythingStarter")}
                          </div>
                        ) : (
                          <>
                            {group.title === "channels" ? (
                              <div className="mb-2 flex items-center justify-between">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  {t(FEATURE_GROUP_TRANSLATION_KEYS[group.title])}
                                </h3>
                                <button
                                  type="button"
                                  aria-label={t("planMoreChannels")}
                                  title={t("planMoreChannels")}
                                  onClick={() => {
                                    const row = channelRowRef.current;
                                    if (row) row.scrollBy({ left: Math.max(160, row.clientWidth * 0.75), behavior: "smooth" });
                                  }}
                                  className="-mr-2 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <ChevronRight aria-hidden="true" className="size-4" />
                                </button>
                              </div>
                            ) : group.title !== "ai" && (
                              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                {t(FEATURE_GROUP_TRANSLATION_KEYS[group.title])}
                              </h3>
                            )}
                            <div className={group.title === "channels" ? "-mx-5" : undefined}>
                              <ul className={group.title === "channels"
                                ? "flex w-full gap-2 overflow-x-auto overscroll-x-contain px-5 touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                                : "space-y-2"}
                                ref={group.title === "channels" ? channelRowRef : undefined}
                              >
                                {group.features.map((feature) => (
                                  <li
                                    key={feature.label}
                                    className={group.title === "channels"
                                      ? "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border/80 px-2.5 py-1 text-xs leading-4 text-foreground"
                                      : group.title === "ai"
                                        ? "flex items-start gap-2 text-xs leading-4 text-foreground"
                                        : "flex items-start gap-2 text-sm leading-5 text-foreground"}
                                  >
                                    <Check
                                      aria-hidden="true"
                                      className={group.title === "channels"
                                        ? "size-3 shrink-0 text-emerald-600"
                                        : "mt-0.5 size-4 shrink-0 text-emerald-600"}
                                    />
                                    <span className="min-w-0">{feature.label}</span>
                                    {feature.availability && (
                                      <span className={`shrink-0 text-muted-foreground ${group.title === "channels" ? "text-[10px]" : "text-xs"}`}>
                                        {t(feature.availability === "soon" ? "planComingSoon" : "planComingLater")}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </>
                        )}
                      </section>
                    ))}
                  </div>
                </div>

                <div className="shrink-0 bg-card px-6 pb-4 pt-3">
                  <div className="flex justify-center">
                    {publicDisplay ? (
                      <Button
                        asChild
                        className="h-11 w-[calc(100%-100px)] rounded-full bg-[#333] text-white hover:bg-[#333]"
                      >
                        <Link to="/signup" className="flex items-center justify-center gap-2">
                          {t("signUp")}
                          <UserPlus aria-hidden="true" className="size-4" />
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        onClick={() => setDetailsPlan(null)}
                        className="h-11 w-[calc(100%-100px)] rounded-full bg-[#333] text-white hover:bg-[#333]"
                      >
                        {t("planSubscribeDone")}
                      </Button>
                    )}
                  </div>
                  <p className="mt-3 text-center text-[9px] leading-4 font-normal text-muted-foreground">
                    {t("planAgreementPrefix")} {" "}
                    <span className="underline underline-offset-2">{t("planSubscriptionTerms")}</span>.
                  </p>
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function hasIntroMonths(plan: (typeof PLANS)[number]) {
  return plan.initialMonths === 1;
}

