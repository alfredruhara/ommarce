import { useEffect, useState, type FormEvent } from "react";
import {
  Banknote,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Factory,
  Globe,
  LoaderCircle,
  MapPin,
  MoreHorizontal,
  Plus,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tag,
  Truck,
  Utensils,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLanguage, type TranslationKey } from "@/lib/language-context";
import { BUSINESS_CURRENCIES as PRIMARY_CURRENCIES } from "@/lib/business-currencies";
import { AccountField, LanguageSelector } from "./login";
import { PlanAgents, PlanPicker, type PlanId } from "./plan-picker";

const OPERATING_COUNTRIES = [
  { code: "RW", name: "Rwanda", currency: "RWF", flag: "🇷🇼" },
  { code: "BI", name: "Burundi", currency: "BIF", flag: "🇧🇮" },
  { code: "KE", name: "Kenya", currency: "KES", flag: "🇰🇪" },
  { code: "TZ", name: "Tanzania", currency: "TZS", flag: "🇹🇿" },
  { code: "UG", name: "Uganda", currency: "UGX", flag: "🇺🇬" },
  { code: "ET", name: "Ethiopia", currency: "ETB", flag: "🇪🇹" },
  { code: "CD", name: "Congo (DRC)", currency: "CDF", flag: "🇨🇩" },
] as const;

const BUSINESS_TYPES = [
  { value: "shop", label: "shop", icon: Store },
  { value: "store", label: "store", icon: ShoppingBag },
  { value: "boutique", label: "boutique", icon: Shirt },
  { value: "supermarket", label: "supermarket", icon: ShoppingCart },
  { value: "serviceProvider", label: "serviceProvider", icon: Wrench },
  { value: "restaurantFoodOutlet", label: "restaurantFoodOutlet", icon: Utensils },
  { value: "wholesaleDistribution", label: "wholesaleDistribution", icon: Truck },
  { value: "onlineBusiness", label: "onlineBusiness", icon: Globe },
  { value: "manufacturerProducer", label: "manufacturerProducer", icon: Factory },
  { value: "otherBusinessType", label: "otherBusinessType", icon: MoreHorizontal },
] as const satisfies readonly { value: string; label: TranslationKey; icon: LucideIcon }[];

type BusinessType = (typeof BUSINESS_TYPES)[number]["value"];
type CategoryOption = { value: string; label: TranslationKey };

function AnimatedDots() {
  return (
    <span aria-hidden="true" className="ml-1 inline-flex items-baseline gap-[2px]">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="motion-safe:animate-bounce"
          style={{ animationDelay: `${dot * 120}ms` }}
        >
          .
        </span>
      ))}
    </span>
  );
}

const BUSINESS_CATEGORIES: Record<BusinessType, CategoryOption[]> = {
  shop: [
    { value: "groceries", label: "categoryGroceries" },
    { value: "clothing", label: "categoryClothing" },
    { value: "electronics", label: "categoryElectronics" },
    { value: "beauty", label: "categoryBeauty" },
    { value: "home", label: "categoryHome" },
    { value: "stationery", label: "categoryStationery" },
  ],
  store: [
    { value: "groceries", label: "categoryGroceries" },
    { value: "beverages", label: "categoryBeverages" },
    { value: "household", label: "categoryHousehold" },
    { value: "hardware", label: "categoryHardware" },
    { value: "electronics", label: "categoryElectronics" },
    { value: "stationery", label: "categoryStationery" },
  ],
  boutique: [
    { value: "clothing", label: "categoryClothing" },
    { value: "shoes", label: "categoryShoes" },
    { value: "bags", label: "categoryBags" },
    { value: "jewelry", label: "categoryJewelry" },
    { value: "beauty", label: "categoryBeauty" },
    { value: "kidswear", label: "categoryKidswear" },
  ],
  supermarket: [],
  serviceProvider: [
    { value: "beautySalon", label: "categoryBeautySalon" },
    { value: "repairs", label: "categoryRepairs" },
    { value: "consulting", label: "categoryConsulting" },
    { value: "education", label: "categoryEducation" },
    { value: "transport", label: "categoryTransport" },
    { value: "health", label: "categoryHealth" },
  ],
  restaurantFoodOutlet: [
    { value: "groceries", label: "categoryGroceries" },
    { value: "produce", label: "categoryProduce" },
    { value: "beverages", label: "categoryBeverages" },
    { value: "bakery", label: "categoryBakery" },
    { value: "catering", label: "categoryCatering" },
    { value: "restaurantSupplies", label: "categoryRestaurantSupplies" },
  ],
  wholesaleDistribution: [
    { value: "groceries", label: "categoryGroceries" },
    { value: "beverages", label: "categoryBeverages" },
    { value: "household", label: "categoryHousehold" },
    { value: "hardware", label: "categoryHardware" },
    { value: "electronics", label: "categoryElectronics" },
    { value: "stationery", label: "categoryStationery" },
  ],
  onlineBusiness: [
    { value: "clothing", label: "categoryClothing" },
    { value: "electronics", label: "categoryElectronics" },
    { value: "beauty", label: "categoryBeauty" },
    { value: "home", label: "categoryHome" },
    { value: "stationery", label: "categoryStationery" },
    { value: "jewelry", label: "categoryJewelry" },
  ],
  manufacturerProducer: [
    { value: "foodBeverage", label: "categoryFoodBeverage" },
    { value: "clothing", label: "categoryClothing" },
    { value: "electronics", label: "categoryElectronics" },
    { value: "furniture", label: "categoryFurniture" },
    { value: "beauty", label: "categoryBeauty" },
    { value: "crafts", label: "categoryCrafts" },
  ],
  otherBusinessType: [
    { value: "generalGoods", label: "categoryGeneral" },
    { value: "groceries", label: "categoryGroceries" },
    { value: "consulting", label: "categoryConsulting" },
    { value: "otherServices", label: "categoryOtherServices" },
  ],
};

export function BusinessSetupPage() {
  const navigate = useNavigate({ from: "/business-setup" });
  const routeSearch = useSearch({ from: "/business-setup" });
  const { t } = useLanguage();
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType | "">("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [countryCode, setCountryCode] = useState<(typeof OPERATING_COUNTRIES)[number]["code"] | "">("");
  const [primaryCurrency, setPrimaryCurrency] = useState<(typeof PRIMARY_CURRENCIES)[number]["code"] | "">(routeSearch.currency ?? "");
  const [planCurrencyOverride, setPlanCurrencyOverride] = useState<(typeof PRIMARY_CURRENCIES)[number]["code"] | "">(
    routeSearch.step === "plan" ? routeSearch.currency ?? "" : "",
  );
  const [currencyManuallySelected, setCurrencyManuallySelected] = useState(false);
  const [typedCurrencyMessage, setTypedCurrencyMessage] = useState("");
  const [selectionSheet, setSelectionSheet] = useState<"businessType" | "category" | "country" | "currency" | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [setupStage, setSetupStage] = useState<"idle" | "creating" | "choosePlan">(() =>
    routeSearch.action === "create-business" && routeSearch.step === "plan" ? "choosePlan" : "idle",
  );
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null);
  const country = OPERATING_COUNTRIES.find((item) => item.code === countryCode);
  const selectedCurrency = PRIMARY_CURRENCIES.find((item) => item.code === primaryCurrency);
  const planCurrency = planCurrencyOverride || country?.currency || primaryCurrency || "USD";
  const activeCurrency = setupStage === "choosePlan" ? planCurrency : primaryCurrency;
  const currencyPrefix = country && selectedCurrency ? `${t("businessCurrencyLead")} ` : "";
  const currencyCodeText = selectedCurrency?.code ?? "";
  const currencySuffix = country && selectedCurrency ? ` ${t("businessCurrencyTail")}` : "";
  const currencyMessage = currencyPrefix && selectedCurrency
    ? `${currencyPrefix}${selectedCurrency.code}${currencySuffix}`
    : "";
  const typedCurrencyPrefix = typedCurrencyMessage.slice(0, currencyPrefix.length);
  const typedCurrencyCode = typedCurrencyMessage.slice(
    currencyPrefix.length,
    currencyPrefix.length + currencyCodeText.length,
  );
  const typedCurrencySuffix = typedCurrencyMessage.slice(currencyPrefix.length + currencyCodeText.length);
  const selectedBusinessType = BUSINESS_TYPES.find((item) => item.value === businessType);
  const localizedBusinessType = selectedBusinessType ? t(selectedBusinessType.label) : "business";
  const creatingBusinessMessage = t("creatingBusiness").replace("{businessType}", localizedBusinessType);
  const setupTitle = setupStage === "creating"
    ? t("businessSetupInProgress")
    : setupStage === "choosePlan"
      ? t("choosePlan")
      : t("setupBusiness");
  const categoryOptions = businessType ? BUSINESS_CATEGORIES[businessType] : [];
  const hasCategoryOptions = categoryOptions.length > 0;
  const showBusinessNameError = submitAttempted && businessName.length < 3;
  const showBusinessTypeError = submitAttempted && !businessType;
  const showCategoryError = submitAttempted && hasCategoryOptions && selectedCategories.length === 0;
  const showCountryError = submitAttempted && !countryCode;

  useEffect(() => {
    if (!currencyMessage) {
      setTypedCurrencyMessage("");
      return;
    }

    setTypedCurrencyMessage("");
    let typedLength = 0;
    const typingTimer = window.setInterval(() => {
      typedLength += 1;
      setTypedCurrencyMessage(currencyMessage.slice(0, typedLength));
      if (typedLength >= currencyMessage.length) window.clearInterval(typingTimer);
    }, 24);

    return () => window.clearInterval(typingTimer);
  }, [currencyMessage]);

  useEffect(() => {
    if (setupStage !== "creating") return;

    const planTimer = window.setTimeout(() => setSetupStage("choosePlan"), 2100);
    return () => window.clearTimeout(planTimer);
  }, [setupStage]);

  useEffect(() => {
    if (
      setupStage !== "choosePlan" ||
      (routeSearch.action === "create-business" && routeSearch.step === "plan" && routeSearch.currency === planCurrency)
    ) return;

    void navigate({
      search: (current) => ({ ...current, action: "create-business", step: "plan", currency: planCurrency }),
      replace: true,
    });
  }, [navigate, planCurrency, routeSearch.action, routeSearch.currency, routeSearch.step, setupStage]);
  const categoryLabel = (value: string) => {
    const option = categoryOptions.find((item) => item.value === value);
    return option ? t(option.label) : value;
  };
  const categorySummary = selectedCategories
    .slice(0, 2)
    .map(categoryLabel)
    .join(", ");
  const categoryButtonLabel = selectedCategories.length > 2
    ? `${categorySummary} +${selectedCategories.length - 2}`
    : categorySummary;

  const toggleCategory = (value: string) => {
    setSelectedCategories((current) => {
      if (current.includes(value)) return current.filter((item) => item !== value);
      if (current.length >= 5) return current;
      return [...current, value];
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    if (
      setupStage !== "idle" ||
      businessName.length < 3 ||
      businessName.length > 50 ||
      !businessType ||
      (hasCategoryOptions && selectedCategories.length === 0) ||
      !countryCode
    ) return;
    setSetupStage("creating");
  };

  return (
    <main className="flex min-h-[100dvh] flex-col bg-background px-5 py-6 md:py-10">
      <header className="flex w-full items-center justify-end">
        <LanguageSelector />
      </header>

      <section className="relative top-[30px] mx-auto flex w-full max-w-lg flex-1 flex-col">
        <div className="ommarce-login-hero ommarce-business-setup-hero relative left-1/2 isolate -mt-10 flex min-h-[230px] w-screen -translate-x-1/2 flex-col items-center justify-start gap-0 overflow-hidden">
          <div className="relative mt-2 flex h-[100px] w-[190px] items-center justify-center self-center">
            {setupStage === "choosePlan" ? (
              <PlanAgents selectedPlan={selectedPlan} onSelectPlan={setSelectedPlan} />
            ) : (
              <img
                src="/characters/Ommarce.svg"
                alt=""
                aria-hidden="true"
                className={`relative z-10 size-[100px] shrink-0 object-contain ${
                  setupStage === "creating" ? "ommarce-business-avatar-working" : ""
                }`}
              />
            )}
          </div>
          <div className="relative z-10 mt-[14px] flex w-full flex-col items-center">
            <h1
              aria-live="polite"
              aria-atomic="true"
              className="text-center text-[20px] font-semibold text-foreground"
              style={{ fontFamily: '"IBM Plex Mono", monospace' }}
            >
              <span>{setupTitle}</span>
              {setupStage === "creating" && <AnimatedDots />}
            </h1>
            <div className="mt-2 w-full px-5 text-center">
              {setupStage === "choosePlan" ? (
                <p className="mx-auto max-w-sm text-[10px] leading-4 text-foreground opacity-70">
                  {t("choosePlanDescription")}
                </p>
              ) : setupStage === "creating" ? (
                <p className="text-[10px] leading-4 text-muted-foreground" aria-live="polite">
                  {creatingBusinessMessage}
                </p>
              ) : currencyMessage ? (
                <p className="text-[10px] leading-4 text-muted-foreground">
                  <span>{typedCurrencyPrefix}</span>
                  {typedCurrencyCode && <strong className="font-semibold text-foreground">{typedCurrencyCode}</strong>}
                  <span>{typedCurrencySuffix}</span>
                  {typedCurrencyMessage.length === currencyMessage.length && (
                    <>
                      {" "}
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-expanded={selectionSheet === "currency"}
                        onClick={() => setSelectionSheet("currency")}
                        className="cursor-pointer underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      >
                        {t("changeCurrency")}
                      </button>
                    </>
                  )}
                </p>
              ) : (
                <p className="text-[10px] leading-4 text-muted-foreground">
                  {t("businessDetailsLater")}
                </p>
              )}
            </div>
          </div>
        </div>

        {setupStage === "choosePlan" ? (
          <PlanPicker
            currency={planCurrency}
            onChooseCurrency={() => setSelectionSheet("currency")}
            selectedPlan={selectedPlan}
            onSelectPlan={setSelectedPlan}
          />
        ) : (
        <footer className="sticky bottom-0 z-20 mt-auto bg-background/95 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur">
          <form id="business-setup-form" onSubmit={submit} className="space-y-3.5">
            <AccountField
              icon={Store}
              label={t("businessName")}
              compact
              short
              type="text"
              autoComplete="organization"
              placeholder={t("businessName")}
              required
              minLength={3}
              maxLength={50}
              invalid={showBusinessNameError}
              aria-invalid={showBusinessNameError}
              onInvalid={() => setSubmitAttempted(true)}
              disabled={setupStage !== "idle"}
              value={businessName}
              onChange={(event) => {
                setBusinessName(event.target.value);
              }}
            />
            {showBusinessNameError && (
              <p className="-mt-2 px-1 text-xs text-destructive" role="alert">
                {t("businessNameMinLength")}
              </p>
            )}

            <div className={hasCategoryOptions ? "grid grid-cols-2 gap-3" : ""}>
              <div className="min-w-0">
                <button
                  type="button"
                  aria-label={`${t("businessType")}: ${businessType ? t(selectedBusinessType?.label ?? "businessType") : t("chooseBusinessType")}`}
                  aria-haspopup="dialog"
                  aria-expanded={selectionSheet === "businessType"}
                  aria-invalid={showBusinessTypeError}
                  disabled={setupStage !== "idle"}
                  onClick={() => setSelectionSheet("businessType")}
                  className={`flex h-[46px] w-full items-center gap-3 rounded-2xl border bg-transparent px-3 text-left text-xs font-normal text-foreground outline-none transition hover:bg-muted/30 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-70 ${
                    showBusinessTypeError
                      ? "border-destructive focus-visible:ring-destructive/15"
                      : "border-border/70 focus-visible:ring-ring/15"
                  }`}
                >
                  <BriefcaseBusiness aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  <span className={businessType ? "min-w-0 flex-1 truncate" : "min-w-0 flex-1 truncate text-muted-foreground"}>
                    {businessType ? t(selectedBusinessType?.label ?? "businessType") : t("chooseBusinessType")}
                  </span>
                  <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </button>
                {showBusinessTypeError && (
                  <p className="mt-1.5 px-1 text-xs text-destructive" role="alert">
                    {t("chooseBusinessType")}
                  </p>
                )}
              </div>

              {hasCategoryOptions && (
                <div className="min-w-0">
                  <button
                    type="button"
                    aria-label={`${t("category")}: ${categoryButtonLabel || t("chooseCategory")}`}
                    aria-haspopup="dialog"
                    aria-expanded={selectionSheet === "category"}
                    aria-invalid={showCategoryError}
                    disabled={setupStage !== "idle"}
                    onClick={() => setSelectionSheet("category")}
                    className={`flex h-[46px] w-full items-center gap-3 rounded-2xl border bg-transparent px-3 text-left text-xs font-normal text-foreground outline-none transition hover:bg-muted/30 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-70 ${
                      showCategoryError
                        ? "border-destructive focus-visible:ring-destructive/15"
                        : "border-border/70 focus-visible:ring-ring/15"
                    }`}
                  >
                    <Tag aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className={categoryButtonLabel ? "min-w-0 flex-1 truncate" : "min-w-0 flex-1 truncate text-muted-foreground"}>
                      {categoryButtonLabel || t("chooseCategory")}
                    </span>
                    <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                  {showCategoryError && (
                    <p className="mt-1.5 px-1 text-xs text-destructive" role="alert">
                      {t("chooseCategory")}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                aria-label={`${t("country")}: ${country?.name ?? t("sellingFrom")}${selectedCurrency ? `, ${selectedCurrency.code}` : ""}`}
                aria-haspopup="dialog"
                aria-expanded={selectionSheet === "country"}
                aria-invalid={showCountryError}
                disabled={setupStage !== "idle"}
                onClick={() => setSelectionSheet("country")}
                className={`flex h-[46px] w-full items-center gap-3 rounded-2xl border bg-transparent px-3 text-left text-xs font-normal text-foreground outline-none transition hover:bg-muted/30 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-70 ${
                  showCountryError
                    ? "border-destructive focus-visible:ring-destructive/15"
                    : "border-border/70 focus-visible:ring-ring/15"
                }`}
              >
                <MapPin aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <span className={`min-w-0 flex-1 truncate ${country ? "" : "text-muted-foreground"}`}>
                  {country?.name ?? t("sellingFrom")}
                </span>
                {selectedCurrency && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-border/60 px-[4px] py-[2px] text-[11px] font-normal text-foreground/70">
                    <Banknote aria-hidden="true" className="size-3.5" />
                    <span>{selectedCurrency.code}</span>
                  </span>
                )}
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </button>
              {showCountryError && (
                <p className="mt-1.5 px-1 text-xs text-destructive" role="alert">
                  {t("sellingFrom")}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={setupStage !== "idle"}
              className="mx-auto mt-2 flex h-12 w-full max-w-[210px] items-center justify-between rounded-full bg-black px-5 text-sm text-white hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-80"
            >
              <span className="flex-1 text-left">
                {setupStage === "idle" ? t("done") : t("settingUp")}
                {setupStage === "creating" && <AnimatedDots />}
              </span>
              {setupStage === "creating" ? (
                <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
              ) : (
                <Check aria-hidden="true" className="size-5" />
              )}
            </Button>
          </form>
        </footer>
        )}
      </section>

      <Sheet
        open={selectionSheet !== null}
        onOpenChange={(open) => {
          if (!open) setSelectionSheet(null);
        }}
      >
        <SheetContent
          side="bottom"
          className={`mx-auto ${selectionSheet === "country" ? "max-h-[90dvh]" : "max-h-[75dvh]"} w-full max-w-lg overflow-y-auto rounded-t-[28px] border-border bg-card p-6`}
          closeButtonClassName="top-[22px] grid size-8 place-items-center rounded-full bg-black/[0.06] text-black/80 opacity-100 hover:bg-black/10 hover:text-black"
          style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle className="text-xl" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
              {selectionSheet === "businessType"
                ? t("chooseBusinessType")
                : selectionSheet === "category"
                  ? t("chooseCategory")
                  : selectionSheet === "country"
                    ? t("sellingFrom")
                    : t("chooseCurrency")}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-5 space-y-2">
            {selectionSheet === "businessType" ? (
              BUSINESS_TYPES.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={businessType === item.value}
                    onClick={() => {
                      if (businessType !== item.value) {
                        setSelectedCategories([]);
                      }
                      setBusinessType(item.value);
                      setSelectionSheet(null);
                    }}
                    className="mx-[-14px] flex h-12 w-[calc(100%+28px)] items-center justify-between rounded-xl px-[10px] text-left text-sm text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{t(item.label)}</span>
                    </span>
                    {businessType === item.value ? (
                      <Check aria-hidden="true" className="size-4 shrink-0" />
                    ) : (
                      <Plus aria-hidden="true" className="size-4 shrink-0" />
                    )}
                  </button>
                );
              })
            ) : selectionSheet === "category" ? (
              <>
                <p className="pb-1 text-xs text-muted-foreground">
                  {t("chooseUpToFiveCategories")} ({selectedCategories.length}/5)
                </p>
                {categoryOptions.map((item) => {
                  const selected = selectedCategories.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={selected}
                      disabled={!selected && selectedCategories.length >= 5}
                      onClick={() => toggleCategory(item.value)}
                      className="mx-[-14px] flex h-12 w-[calc(100%+28px)] items-center justify-between rounded-xl px-[10px] text-left text-sm text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Tag aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{t(item.label)}</span>
                      </span>
                      {selected ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}
                    </button>
                  );
                })}
                <SheetFooter className="mt-3 sm:justify-center">
                  <Button
                    type="button"
                    onClick={() => setSelectionSheet(null)}
                    className="mx-auto flex h-12 w-[calc(100%_-_150px)] min-w-[180px] max-w-full items-center justify-center rounded-full bg-black text-sm text-white hover:bg-black/90"
                  >
                    {t("done")}
                  </Button>
                </SheetFooter>
              </>
            ) : selectionSheet === "country" ? (
              OPERATING_COUNTRIES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    aria-pressed={countryCode === item.code}
                    onClick={() => {
                      setTypedCurrencyMessage("");
                      setCountryCode(item.code);
                      if (!currencyManuallySelected) setPrimaryCurrency(item.currency);
                      setSelectionSheet(null);
                    }}
                    className="mx-[-14px] flex h-12 w-[calc(100%+28px)] items-center justify-between rounded-xl px-[10px] text-left text-sm text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span aria-hidden="true" className="text-base leading-none">{item.flag}</span>
                      <span className="truncate">{item.name}</span>
                    </span>
                    {countryCode === item.code ? (
                      <Check aria-hidden="true" className="size-4 shrink-0" />
                    ) : (
                      <Plus aria-hidden="true" className="size-4 shrink-0" />
                    )}
                  </button>
                ))
            ) : (
              PRIMARY_CURRENCIES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  aria-pressed={activeCurrency === item.code}
                  onClick={() => {
                    if (setupStage === "choosePlan") {
                      setPlanCurrencyOverride(item.code);
                    } else {
                      setTypedCurrencyMessage("");
                      setPrimaryCurrency(item.code);
                      setCurrencyManuallySelected(true);
                    }
                    setSelectionSheet(null);
                  }}
                  className="mx-[-14px] flex h-12 w-[calc(100%+28px)] items-center justify-between rounded-xl px-[10px] text-left text-sm text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Banknote aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{t(item.label)} <span className="text-muted-foreground">({item.code})</span></span>
                  </span>
                  {activeCurrency === item.code ? (
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                  ) : (
                    <Plus aria-hidden="true" className="size-4 shrink-0" />
                  )}
                </button>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>

    </main>
  );
}
