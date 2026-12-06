import { useEffect, useRef, useState, type FormEvent, type SVGProps } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Clock3,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Plus,
  UserPlus,
  UserRound,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { AccountField } from "./login";

function WhatsAppMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" {...props}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.768.967-.94 1.164-.173.198-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.496.099-.198.05-.372-.025-.521-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.67-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.064 2.875 1.212 3.074c.149.198 2.095 3.2 5.077 4.487.709.306 1.262.489 1.693.626.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.999-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.437-9.884 9.893-9.884 2.644.001 5.128 1.031 6.995 2.9a9.825 9.825 0 0 1 2.895 6.99c-.003 5.45-4.44 9.886-9.9 9.886m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.893c-.001 2.096.547 4.143 1.588 5.946L.057 24l6.305-1.654a11.87 11.87 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.84 11.84 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

const COUNTRY_CODES = [
  { name: "Rwanda", code: "+250", digits: 9, flag: "🇷🇼" },
  { name: "Burundi", code: "+257", digits: 8, flag: "🇧🇮" },
  { name: "Kenya", code: "+254", digits: 9, flag: "🇰🇪" },
  { name: "Tanzania", code: "+255", digits: 9, flag: "🇹🇿" },
  { name: "Uganda", code: "+256", digits: 9, flag: "🇺🇬" },
  { name: "Ethiopia", code: "+251", digits: 9, flag: "🇪🇹" },
  { name: "Congo (DRC)", code: "+243", digits: 9, flag: "🇨🇩" },
] as const;

export function SignupPage() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState<(typeof COUNTRY_CODES)[number]["code"]>("+250");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [countryCodeSheetOpen, setCountryCodeSheetOpen] = useState(false);
  const [verificationSheetOpen, setVerificationSheetOpen] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(30);
  const verificationTimeoutRef = useRef<number | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const selectedCountry = COUNTRY_CODES.find((country) => country.code === countryCode) ?? COUNTRY_CODES[0];
  const isNameValid = name.trim().length >= 7;
  const showNameError = nameTouched && !isNameValid;
  const isPhoneValid = phone.length === selectedCountry.digits && !phone.startsWith("0");
  const showPhoneError = phoneTouched && !isPhoneValid;
  const isPasswordValid = password.length >= 8;
  const showPasswordError = passwordTouched && !isPasswordValid;

  useEffect(() => {
    if (!loading && user) void navigate({ to: "/app", replace: true });
  }, [loading, navigate, user]);

  useEffect(() => {
    if (!verificationSheetOpen || resendCountdown === 0) return;
    const timer = window.setTimeout(() => {
      setResendCountdown((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCountdown, verificationSheetOpen]);

  useEffect(() => () => {
    if (verificationTimeoutRef.current !== null) {
      window.clearTimeout(verificationTimeoutRef.current);
    }
  }, []);

  const handleVerificationSheetChange = (open: boolean) => {
    setVerificationSheetOpen(open);
    if (!open) {
      if (verificationTimeoutRef.current !== null) {
        window.clearTimeout(verificationTimeoutRef.current);
        verificationTimeoutRef.current = null;
      }
      setIsVerifying(false);
      setIsVerified(false);
    }
  };

  const verifyWhatsappNumber = () => {
    if (verificationCode.length !== 6 || isVerifying || isVerified) return;
    setIsVerifying(true);
    verificationTimeoutRef.current = window.setTimeout(() => {
      setIsVerifying(false);
      setIsVerified(true);
      verificationTimeoutRef.current = window.setTimeout(() => {
        void navigate({ to: "/business-setup" });
      }, 850);
    }, 900);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNameTouched(true);
    setPhoneTouched(true);
    setPasswordTouched(true);
    if (!isNameValid || !isPhoneValid || !isPasswordValid) return;
    setVerificationCode("");
    setResendCountdown(30);
    setIsVerifying(false);
    setIsVerified(false);
    setVerificationSheetOpen(true);
  };

  const renderSignupFields = (short: boolean, idPrefix: string) => {
    const fullNameErrorId = `${idPrefix}-full-name-error`;
    const phoneErrorId = `${idPrefix}-whatsapp-number-error`;
    const passwordErrorId = `${idPrefix}-password-error`;

    return (
      <>
        <div>
          <AccountField
            icon={UserRound}
            label={t("fullName")}
            compact
            short={short}
            type="text"
            autoComplete="name"
            placeholder={t("fullName")}
            required
            minLength={7}
            invalid={showNameError}
            aria-invalid={showNameError}
            aria-describedby={showNameError ? fullNameErrorId : undefined}
            value={name}
            onBlur={() => setNameTouched(true)}
            onInvalid={() => setNameTouched(true)}
            onChange={(event) => setName(event.target.value)}
          />
          {showNameError && (
            <p id={fullNameErrorId} className="mt-1.5 px-1 text-xs text-destructive" role="alert">
              {t("fullNameMinLength")}
            </p>
          )}
        </div>
        <label className="block">
          <span className="sr-only">{t("whatsappNumber")}</span>
          <span
            className={`flex ${short ? "h-[46px]" : "h-14"} w-full items-center rounded-2xl border bg-transparent transition focus-within:ring-2 ${
              showPhoneError
                ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/15"
                : phoneTouched && isPhoneValid
                  ? "border-amber-500 focus-within:border-amber-500 focus-within:ring-amber-500/15"
                  : "border-border/70 focus-within:border-ring focus-within:ring-ring/15"
            }`}
          >
            <input type="hidden" name="countryCode" value={countryCode} />
            <button
              type="button"
              aria-label={`${t("countryCode")}: ${countryCode}`}
              onClick={() => setCountryCodeSheetOpen(true)}
              className="flex h-full w-[106px] shrink-0 items-center justify-between border-r border-border/60 bg-transparent px-2 text-[14px] text-foreground outline-none"
            >
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="text-base leading-none">{selectedCountry.flag}</span>
                <span>{countryCode.replace(/^\+/, "")}</span>
              </span>
              <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
            </button>
            <WhatsAppMark aria-hidden="true" className="ml-3 size-4 shrink-0 text-muted-foreground" />
            <input
              name="phone"
              aria-label={t("whatsappNumber")}
              aria-invalid={showPhoneError}
              aria-describedby={showPhoneError ? phoneErrorId : undefined}
              type="tel"
              autoComplete="tel-national"
              inputMode="numeric"
              placeholder={t("whatsappNumber")}
              required
              maxLength={15}
              value={phone}
              onBlur={() => setPhoneTouched(true)}
              onInvalid={() => setPhoneTouched(true)}
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, ""))}
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground"
              style={{ fontSize: "14px" }}
            />
            {phoneTouched && isPhoneValid && (
              <Clock3 aria-hidden="true" className="mr-3 size-4 shrink-0 text-amber-600" />
            )}
          </span>
          {showPhoneError && (
            <p id={phoneErrorId} className="mt-1.5 px-1 text-xs text-destructive" role="alert">
              {t("invalidWhatsAppNumber")}
            </p>
          )}
        </label>
        <AccountField
          icon={Mail}
          label={t("emailAddress")}
          compact
          short={short}
          type="email"
          autoComplete="email"
          placeholder={t("emailAddress")}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <div>
          <AccountField
            icon={LockKeyhole}
            label={t("password")}
            compact
            short={short}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder={t("password")}
            minLength={8}
            required
            invalid={showPasswordError}
            aria-invalid={showPasswordError}
            aria-describedby={showPasswordError ? passwordErrorId : undefined}
            value={password}
            onBlur={() => setPasswordTouched(true)}
            onInvalid={() => setPasswordTouched(true)}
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
          {showPasswordError && (
            <p id={passwordErrorId} className="mt-1.5 px-1 text-xs text-destructive" role="alert">
              {t("passwordMinLength")}
            </p>
          )}
        </div>
      </>
    );
  };

  const legalAgreement = (
    <p
      className="mb-4 w-full text-center font-normal leading-5 text-muted-foreground"
      style={{ fontSize: "10px", fontWeight: 400 }}
    >
      {t("agreePrefix")} {" "}
      <span className="underline underline-offset-2">{t("terms")}</span> {t("agreeAnd")} {" "}
      <span className="underline underline-offset-2">{t("privacy")}</span>{t("legalPeriod")}
    </p>
  );

  if (loading || user) {
    return <div className="min-h-screen bg-background" aria-busy="true" />;
  }

  return (
    <main className="flex min-h-[100dvh] flex-col bg-background px-5 py-6 md:py-10 lg:pb-[10px]">
      <header className="mx-auto flex w-full max-w-lg items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          className="h-auto rounded-none p-0 text-foreground hover:bg-transparent hover:text-foreground"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else void navigate({ to: "/", search: { action: undefined }, replace: true });
          }}
        >
          <ChevronLeft aria-hidden="true" />
          {t("back")}
        </Button>
      </header>

      <section className="mx-auto mt-8 w-full max-w-lg flex-1">
        <div className="ommarce-login-hero ommarce-business-setup-hero relative left-1/2 isolate -mt-10 hidden min-h-[230px] w-screen -translate-x-1/2 flex-col items-center justify-start gap-0 overflow-hidden lg:flex">
          <div className="relative mt-2 flex h-[100px] w-[190px] items-center justify-center self-center">
            <img
              src="/characters/Ommarce.svg"
              alt=""
              aria-hidden="true"
              className="relative z-10 size-[100px] shrink-0 object-contain"
            />
          </div>
          <div className="relative z-10 mt-[14px] flex w-full flex-col items-center">
            <h1
              className="text-center text-[20px] font-semibold text-foreground"
              style={{ fontFamily: '"IBM Plex Mono", monospace' }}
            >
              {t("getStarted")}
            </h1>
            <p className="mt-2 w-full px-5 text-center text-[10px] leading-4 text-muted-foreground">
              {t("signupHeroDescription")}
            </p>
          </div>
        </div>
        <h1
          className="w-full text-center text-2xl font-semibold text-foreground lg:hidden"
          style={{ fontFamily: '"IBM Plex Mono", monospace' }}
        >
          {t("getStarted")}
        </h1>
        <form id="signup-form-mobile" onSubmit={submit} className="mt-6 space-y-3.5 lg:hidden">
          {renderSignupFields(false, "mobile")}
        </form>
      </section>

      <Sheet open={countryCodeSheetOpen} onOpenChange={setCountryCodeSheetOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[75dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border-border bg-card p-6"
          closeButtonClassName="top-[22px] grid size-8 place-items-center rounded-full bg-black/[0.06] text-black/80 opacity-100 hover:bg-black/10 hover:text-black"
          style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle className="text-xl" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
              {t("selectCountry")}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-5 space-y-2">
            {COUNTRY_CODES.map(({ name, code, flag }) => (
              <button
                key={code}
                type="button"
                aria-pressed={countryCode === code}
                onClick={() => {
                  setCountryCode(code);
                  setPhoneTouched(false);
                  setCountryCodeSheetOpen(false);
                }}
                className="flex h-12 w-full cursor-pointer items-center justify-between rounded-xl px-0 text-sm text-foreground transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span aria-hidden="true" className="text-lg leading-none">{flag}</span>
                  <span>{name}</span>
                </span>
                {countryCode === code ? (
                  <span className="grid size-6 place-items-center rounded-full bg-emerald-500/10">
                    <Check aria-hidden="true" className="size-3.5 text-emerald-600" />
                  </span>
                ) : (
                  <span className="mr-[10px] grid size-[10px] place-items-center rounded-full border border-muted-foreground/80 bg-muted/50 text-muted-foreground/90">
                    <Plus aria-hidden="true" className="size-[6px] opacity-70" />
                  </span>
                )}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <footer className="mx-auto mt-8 flex w-full max-w-lg flex-col items-center lg:sticky lg:bottom-0 lg:z-20 lg:mt-auto lg:bg-background/95 lg:pt-4 lg:pb-[calc(1rem+env(safe-area-inset-bottom))] lg:backdrop-blur">
        <div className="flex w-full flex-col items-center lg:hidden">
          {legalAgreement}
          <Button
            type="submit"
            form="signup-form-mobile"
            className="h-12 w-full max-w-[270px] self-center justify-between rounded-full bg-black px-5 text-sm text-white hover:bg-black/90"
          >
            <span className="flex-1 text-left">{t("createAccount")}</span>
            <UserPlus aria-hidden="true" className="size-5" />
          </Button>
        </div>
        <div className="hidden w-full lg:block">
          <form id="signup-form-desktop" onSubmit={submit} className="space-y-3.5">
            {renderSignupFields(true, "desktop")}
            {legalAgreement}
            <Button
              type="submit"
              className="mx-auto flex h-12 w-full max-w-[270px] items-center justify-between rounded-full bg-black px-5 text-sm text-white hover:bg-black/90"
            >
              <span className="flex-1 text-left">{t("createAccount")}</span>
              <UserPlus aria-hidden="true" className="size-5" />
            </Button>
          </form>
        </div>
      </footer>

      <Sheet open={verificationSheetOpen} onOpenChange={handleVerificationSheetChange}>
        <SheetContent
          side="bottom"
          className="mx-auto flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border-border bg-card p-6"
          closeButtonClassName="top-[22px] grid size-8 place-items-center rounded-full bg-black/[0.06] text-black/80 opacity-100 hover:bg-black/10 hover:text-black"
          style={{
            height: "60dvh",
            paddingBottom: "calc(20px + env(safe-area-inset-bottom))",
          }}
        >
          <SheetHeader className="pr-8 text-center sm:text-center">
            <SheetTitle className="text-center text-xl" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
              {t("verifyWhatsappTitle")}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-5 space-y-4">
            <div className="flex w-full items-center justify-between gap-3 text-sm text-foreground">
              <span>{countryCode} {phone}</span>
              <button
                type="button"
                disabled={resendCountdown > 0}
                onClick={() => {
                  setVerificationCode("");
                  setResendCountdown(30);
                }}
                className="shrink-0 text-sm font-normal text-muted-foreground disabled:cursor-default"
              >
                {resendCountdown > 0 ? `${t("resendIn")} ${resendCountdown}s` : t("resend")}
              </button>
            </div>
            <AccountField
              icon={LockKeyhole}
              label={t("verificationCode")}
              compact
              centered
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder={t("verificationCode")}
              value={verificationCode}
              onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, ""))}
            />
          </div>
          <SheetFooter className="mt-auto flex items-center justify-center pt-5 sm:justify-center sm:space-x-0">
            <Button
              type="button"
              disabled={verificationCode.length !== 6 || isVerifying || isVerified}
              onClick={verifyWhatsappNumber}
              className={`mx-auto flex h-12 w-[calc(100%_-_150px)] min-w-[180px] max-w-full items-center rounded-full text-sm text-white ${
                isVerified
                  ? "justify-between bg-emerald-600 px-5 hover:bg-emerald-600"
                  : isVerifying
                    ? "justify-between bg-black px-5 hover:bg-black"
                    : "justify-center bg-black hover:bg-black/90"
              }`}
            >
              <span>{isVerifying ? t("verifying") : isVerified ? t("verified") : t("verifyWhatsapp")}</span>
              {isVerifying && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
              {isVerified && <Check aria-hidden="true" className="size-5" />}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </main>
  );
}
