import { useEffect, useState, type ComponentType, type FormEvent, type InputHTMLAttributes, type ReactNode, type SVGProps } from "react";
import {
  Banknote,
  Check,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Headset,
  Languages,
  LayoutDashboard,
  LockKeyhole,
  LogIn,
  Mail,
  Plus,
  Store,
  UserPlus,
} from "lucide-react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth-context";
import { BUSINESS_CURRENCIES, type BusinessCurrency } from "@/lib/business-currencies";
import { useLanguage, type Language, type TranslationKey } from "@/lib/language-context";
import { BrandLogo } from "./brand-logo";
import { InstallApp } from "./install-app";
import { PlanAgents, PlanPicker, type PlanId } from "./plan-picker";

const TYPING_WORDS: Record<Language, readonly string[]> = {
  en: ["Business", "Shop", "Store", "Boutique", "Supermarket"],
  fr: ["entreprise", "boutique", "magasin", "supermarché"],
  rw: ["bucuruzi", "iduka", "butike", "supermarket"],
};
const FEATURE_TAGS: TranslationKey[] = [
  "aiPowered",
  "getWebsite",
  "inventory",
  "order",
  "pos",
  "customers",
  "socialMedia",
  "marketplace",
  "hireInfluencers",
  "cataloging",
  "tax",
  "tracking",
  "payment",
  "chats",
  "discounts",
];
const DESKTOP_HIDDEN_FEATURE_TAGS = new Set<TranslationKey>([
  "hireInfluencers",
  "cataloging",
  "tracking",
  "payment",
  "chats",
  "discounts",
]);
const DESKTOP_VISIBLE_FEATURE_TAGS = FEATURE_TAGS.filter((tag) => !DESKTOP_HIDDEN_FEATURE_TAGS.has(tag));
const DESKTOP_FEATURE_BREAK_INDEX = DESKTOP_VISIBLE_FEATURE_TAGS.indexOf("socialMedia");
const DESKTOP_FEATURE_TAG_ROWS = [
  DESKTOP_VISIBLE_FEATURE_TAGS.slice(0, DESKTOP_FEATURE_BREAK_INDEX),
  DESKTOP_VISIBLE_FEATURE_TAGS.slice(DESKTOP_FEATURE_BREAK_INDEX),
] as const;
const AVAILABLE_LANGUAGES = [
  { code: "en", name: "english", default: true },
  { code: "fr", name: "french", default: false },
  { code: "rw", name: "kinyarwanda", default: false },
] as const;

export function LanguageSelector() {
  const [open, setOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  const selectedLanguage =
    AVAILABLE_LANGUAGES.find((item) => item.code === language) ?? AVAILABLE_LANGUAGES[0];

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label={`${t("selectLanguage")}. ${t(selectedLanguage.name)}`}
        onClick={() => setOpen(true)}
        className="h-8 shrink-0 gap-1.5 rounded-[12px] border-border/60 bg-background px-2.5 text-xs font-normal text-foreground shadow-none hover:bg-muted"
        style={{ fontSize: "12px" }}
      >
        <Languages aria-hidden="true" className="size-4" />
        <span>{language.toUpperCase()}</span>
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[75dvh] w-full max-w-lg rounded-t-[28px] border-border bg-card p-6"
          closeButtonClassName="top-[22px] grid size-8 place-items-center rounded-full bg-black/[0.06] text-black/80 opacity-100 hover:bg-black/10 hover:text-black"
          style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle
              className="text-xl"
              style={{ fontFamily: '"IBM Plex Mono", monospace' }}
            >
              {t("selectLanguage")}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-5 space-y-2">
            {AVAILABLE_LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                aria-pressed={language === item.code}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
                className="flex min-h-12 w-full items-center justify-between rounded-xl border border-border/60 px-4 text-left text-sm text-foreground transition hover:bg-muted"
              >
                <span>
                  {t(item.name)}
                  {item.default && <span className="ml-2 text-xs text-muted-foreground">({t("default")})</span>}
                </span>
                {language === item.code && <Check aria-hidden="true" className="size-4" />}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function AccountField({
  icon: Icon,
  label,
  trailing,
  compact = false,
  short = false,
  centered = false,
  invalid = false,
  ...inputProps
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  trailing?: ReactNode;
  compact?: boolean;
  short?: boolean;
  centered?: boolean;
  invalid?: boolean;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <span className="relative block">
        <Icon
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground ${
            compact ? "left-3 size-4" : "left-4 size-[18px]"
          }`}
        />
        <input
          {...inputProps}
          aria-label={label}
          className={`${short ? "h-[46px]" : "h-14"} w-full rounded-2xl border bg-transparent text-foreground outline-none transition placeholder:text-muted-foreground focus:bg-transparent focus:ring-2 ${
            invalid
              ? "border-destructive focus:border-destructive focus:ring-destructive/15"
              : "border-border/70 focus:border-ring focus:ring-ring/15"
          } ${compact ? "pl-10 pr-10 text-xs" : "pl-12 pr-12 text-sm"} ${centered ? "text-center" : ""}`}
        />
        {trailing}
      </span>
    </label>
  );
}

function TypingWord({ words }: { words: readonly string[] }) {
  const [wordIndex, setWordIndex] = useState(0);
  const [letterCount, setLetterCount] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const word = words[wordIndex] ?? words[0] ?? "";

  useEffect(() => {
    const complete = letterCount === word.length;
    const delay = deleting ? (letterCount === 0 ? 220 : 70) : complete ? 6000 : 130;
    const timer = window.setTimeout(() => {
      if (!deleting && complete) {
        setDeleting(true);
      } else if (deleting && letterCount === 0) {
        setDeleting(false);
        setWordIndex((current) => (current + 1) % words.length);
      } else {
        setLetterCount((current) => current + (deleting ? -1 : 1));
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [deleting, letterCount, word, words]);

  return (
    <span className="inline-flex shrink-0 items-baseline whitespace-nowrap font-extrabold">
      <span>{word.slice(0, letterCount)}</span>
      <span
        aria-hidden="true"
        data-paused={!deleting && letterCount === word.length}
        className="ommarce-login-typing-cursor ml-0.5 inline-block h-[0.9em] w-px bg-current"
      />
    </span>
  );
}

export function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const loginRequested = useRouterState({
    select: (state) =>
      state.matches.some((match) => match.routeId === "/login") ||
      state.location.search["action"] === "login",
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [packageCurrency, setPackageCurrency] = useState<BusinessCurrency>("RWF");
  const [packageCurrencyOpen, setPackageCurrencyOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<PlanId | null>("starter");
  const [selectedCharacterPlan, setSelectedCharacterPlan] = useState<Exclude<PlanId, "enterprise">>("starter");

  const selectCharacterPlan = (plan: PlanId) => {
    if (plan === "enterprise") return;
    setSelectedCharacterPlan(plan);
    setSelectedPackage(plan);
  };

  const selectPackage = (plan: PlanId) => {
    setSelectedPackage(plan);
    if (plan !== "enterprise") setSelectedCharacterPlan(plan);
  };

  useEffect(() => {
    if (!loading && user) void navigate({ to: "/app", replace: true });
  }, [loading, navigate, user]);

  const handleSheetOpenChange = (open: boolean) => {
    if (open || signingIn) return;
    setLoginError(false);
    setPassword("");
    setShowPassword(false);
    void navigate({ to: "/", search: {}, replace: true });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (signingIn) return;
    setLoginError(false);
    setSigningIn(true);
    try {
      await signIn(email.trim(), password);
    } catch {
      setLoginError(true);
    } finally {
      setSigningIn(false);
    }
  };

  if (loading || user) {
    return <div className="min-h-screen bg-background" aria-busy="true" />;
  }

  return (
    <main className="flex min-h-screen flex-col bg-background px-5 py-6 lg:pt-5 lg:pb-5">
      <header className="ommarce-public-header mx-auto flex w-full items-center justify-between pb-0">
        <h1 className="font-[Poppins] text-[20px] font-semibold text-foreground">
          <span className="text-[26px] font-semibold">O</span>
          <span className="font-semibold">MMARCE</span>
        </h1>
        <div className="flex items-center gap-2 lg:ml-4 lg:mr-auto">
          <LanguageSelector />
          <InstallApp buttonLabel={t("install")} />
        </div>
        <div className="hidden items-center gap-4 lg:flex">
          <Link to="/marketplace" className="text-sm font-normal text-muted-foreground transition-colors hover:text-foreground">{t("marketplace")}</Link>
          <Link to="/app" className="text-sm font-normal text-muted-foreground transition-colors hover:text-foreground">
            {t("openWorkspace")}
          </Link>
          <span className="text-sm font-normal text-muted-foreground/70">{t("learnMore")}</span>
          <span aria-hidden="true" className="h-5 w-px bg-border/80" />
          <Button
            type="button"
            onClick={() => void navigate({ to: "/", search: { action: "login" } })}
            className="h-10 w-[144px] justify-between rounded-full bg-black px-5 text-sm text-white hover:bg-black/90"
          >
            <span className="flex-1 text-left">{t("login")}</span>
            <LogIn aria-hidden="true" className="size-5" />
          </Button>
        </div>
      </header>
      <section className="ommarce-login-hero relative left-1/2 isolate flex w-screen max-w-none -translate-x-1/2 flex-col items-center overflow-hidden border-0 bg-background px-5 pb-8 pt-0 sm:px-10 sm:pb-10 sm:pt-0 lg:pb-0">
        <div className="ommarce-login-illustration relative mt-5 flex h-[110px] w-[186px] items-center justify-center self-center lg:hidden">
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 z-0 -translate-y-1/2"
          >
            <img
              src="/characters/Dan.svg"
              alt=""
              className="ommarce-login-emoji-left inline-block h-[70px] w-[70px] object-contain"
            />
          </span>
          <span
            aria-hidden="true"
            className="absolute right-0 top-1/2 z-0 -translate-y-1/2"
          >
            <img
              src="/characters/Aja.svg"
              alt=""
              className="ommarce-login-emoji-right inline-block h-[70px] w-[70px] object-contain"
            />
          </span>
          <div className="ommarce-login-logo relative z-10 flex size-[110px] items-center justify-center rounded-full border border-[#C4C4C4]/15 bg-white/[0.45]">
            <div className="flex size-[98px] items-center justify-center">
              <div className="relative flex size-[98px] items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute h-[87px] w-[81px] rounded-full bg-white dark:hidden"
                />
                <BrandLogo className="relative z-10 h-[98px] w-[98px] scale-[1.34] object-contain" />
              </div>
            </div>
          </div>
        </div>
        <div className="ommarce-login-illustration mt-5 hidden self-center lg:block">
          <PlanAgents selectedPlan={selectedCharacterPlan} onSelectPlan={selectCharacterPlan} variant="hero" />
        </div>
        <div
          className="mt-[28px] w-full text-left text-foreground lg:mx-auto lg:mt-5 lg:max-w-[900px] lg:text-center"
          style={{ fontFamily: '"IBM Plex Mono", monospace' }}
        >
          <p className="text-[26px] leading-[1.1]">{t("attention")}</p>
          <p className="mt-2 flex w-screen flex-nowrap items-baseline justify-start gap-x-2 overflow-hidden whitespace-nowrap leading-tight lg:w-full lg:justify-center">
            <span className="shrink-0 whitespace-nowrap text-[22px]">{t("heroPrefixOne")}</span>
            {t("heroPrefixTwo") && <span className="shrink-0 whitespace-nowrap text-[18px]">{t("heroPrefixTwo")}</span>}
            <span className="shrink-0 whitespace-nowrap text-[18px]"><TypingWord key={language} words={TYPING_WORDS[language]} /></span>
            <span className="shrink-0 whitespace-nowrap text-[22px]">{t("heroSuffix")}</span>
          </p>
        </div>
        <ul
          aria-label={t("featuresLabel")}
          tabIndex={0}
          className="ommarce-hide-scrollbar mt-2.5 flex w-screen max-w-none shrink-0 flex-nowrap gap-[6px] overflow-x-auto overscroll-x-contain px-5 py-1 leading-4 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring sm:px-10 lg:hidden"
          style={{ fontSize: "12px" }}
        >
          {FEATURE_TAGS.map((tag) => (
            <li
              key={tag}
              className="shrink-0 whitespace-nowrap rounded-[6px] border border-border/60 px-[4px] py-[2px] font-normal text-foreground/70"
            >
              {t(tag)}
            </li>
          ))}
        </ul>
        <div className="mt-2.5 hidden w-full max-w-[900px] flex-col items-center gap-[6px] lg:mx-auto lg:flex">
          {DESKTOP_FEATURE_TAG_ROWS.map((row, rowIndex) => (
            <ul key={rowIndex} aria-label={t("featuresLabel")} className="flex w-full flex-wrap justify-center gap-[6px]" style={{ fontSize: "12px" }}>
              {row.map((tag) => (
                <li key={tag} className="shrink-0 whitespace-nowrap rounded-[6px] border border-border/60 px-[4px] py-[2px] font-normal text-foreground/70">
                  {t(tag)}
                </li>
              ))}
            </ul>
          ))}
        </div>
        <div className="mt-3 flex w-full items-center justify-between gap-3 text-[14px] font-normal text-foreground/70 lg:hidden">
          <span className="inline-flex items-center gap-2">
            <ExternalLink aria-hidden="true" className="size-4" />
            {t("learnMore")}
          </span>
          <Link to="/marketplace" className="inline-flex items-center gap-2 rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Store aria-hidden="true" className="size-4" />
            {t("marketplace")}
          </Link>
        </div>
        <p className="mt-2 flex w-full items-center gap-2 text-left text-[14px] font-normal text-muted-foreground lg:hidden">
          <Headset aria-hidden="true" className="size-4" />
          {t("support")}
        </p>
      </section>

      <div className="flex-1 lg:hidden" />

      <footer className="mx-auto flex w-full max-w-[420px] shrink-0 flex-col gap-3 lg:hidden">
        <Button
          type="button"
          onClick={() => void navigate({ to: "/", search: { action: "login" } })}
          className="h-[54px] w-full justify-between rounded-full bg-black pl-5 pr-[14px] text-sm text-white hover:bg-black/90"
        >
          <LogIn aria-hidden="true" className="size-5" />
          <span className="flex-1 text-left" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>{t("login")}</span>
          <ChevronRight aria-hidden="true" className="size-5" />
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-12 w-full max-w-[270px] self-center justify-between rounded-full border-border/60 pl-5 pr-[14px] text-sm shadow-none"
        >
          <Link to="/signup">
            <UserPlus aria-hidden="true" className="size-5" />
            <span className="flex-1 text-left font-normal opacity-70">{t("createAccount")}</span>
            <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
        </Button>
        <Button asChild variant="ghost" className="h-10 gap-2 self-center">
          <Link to="/app">
            <LayoutDashboard aria-hidden="true" />
            {t("openWorkspace")}
          </Link>
        </Button>
      </footer>

      <PlanPicker
        currency={packageCurrency}
        onChooseCurrency={() => setPackageCurrencyOpen(true)}
        selectedPlan={selectedPackage}
        onSelectPlan={selectPackage}
        publicDisplay
      />

      <Sheet open={packageCurrencyOpen} onOpenChange={setPackageCurrencyOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[75dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border-border bg-card p-6"
          closeButtonClassName="top-[22px] grid size-8 place-items-center rounded-full bg-black/[0.06] text-black/80 opacity-100 hover:bg-black/10 hover:text-black"
          style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle className="text-xl" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
              {t("chooseCurrency")}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-5 space-y-2">
            {BUSINESS_CURRENCIES.map((item) => (
              <button
                key={item.code}
                type="button"
                aria-pressed={packageCurrency === item.code}
                onClick={() => {
                  setPackageCurrency(item.code);
                  setPackageCurrencyOpen(false);
                }}
                className="mx-[-14px] flex h-12 w-[calc(100%+28px)] items-center justify-between rounded-xl px-[10px] text-left text-sm text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Banknote aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{t(item.label)} <span className="text-muted-foreground">({item.code})</span></span>
                </span>
                {packageCurrency === item.code ? (
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <Plus aria-hidden="true" className="size-4 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={loginRequested} onOpenChange={handleSheetOpenChange}>
        <SheetContent
          side="bottom"
          className="mx-auto flex max-h-[90dvh] w-full max-w-lg flex-col overflow-y-auto rounded-t-[28px] border-border bg-card p-6"
          closeButtonClassName="top-[22px] grid size-8 place-items-center rounded-full bg-black/[0.06] text-black/80 opacity-100 hover:bg-black/10 hover:text-black"
          style={{
            height: "60dvh",
            paddingBottom: "calc(20px + env(safe-area-inset-bottom))",
          }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle
              className="text-xl"
              style={{ fontFamily: '"IBM Plex Mono", monospace' }}
            >
              {t("loginTitle")}
            </SheetTitle>
          </SheetHeader>

          <form id="account-form" method="post" onSubmit={submit} className="mt-6 space-y-3.5">
            <AccountField
              icon={Mail}
              label={t("emailAddress")}
              compact
              type="email"
              autoComplete="email"
              placeholder={t("emailAddress")}
              required
              disabled={signingIn}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <AccountField
              icon={LockKeyhole}
              label={t("password")}
              compact
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder={t("password")}
              required
              disabled={signingIn}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              trailing={
                <button
                  type="button"
                  aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              }
            />

            <p
              className="-mt-1 text-right font-normal text-muted-foreground underline underline-offset-4"
              style={{ fontSize: "12px" }}
            >
              {t("forgotPassword")}
            </p>

            {loginError && (
              <p role="alert" className="rounded-2xl border border-border bg-secondary/70 px-4 py-3 text-sm leading-5 text-destructive">
                {t("loginError")}
              </p>
            )}
          </form>

          <SheetFooter className="mt-auto pt-4">
            <Button
              type="submit"
              form="account-form"
              loading={signingIn}
              loadingText={t("signingIn")}
              className="mx-auto flex h-12 w-[calc(100%_-_100px)] min-w-[160px] max-w-full justify-between rounded-full bg-black px-5 text-sm text-white hover:bg-black/90"
            >
              <span className="flex-1 text-left" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>{t("login")}</span>
              <LogIn aria-hidden="true" className="size-5" />
            </Button>
          </SheetFooter>

        </SheetContent>
      </Sheet>
    </main>
  );
}
