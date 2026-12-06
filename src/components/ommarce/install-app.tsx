import { useEffect, useState } from "react";
import { Download, EllipsisVertical, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLanguage, type TranslationKey } from "@/lib/language-context";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type InstallDevice = "android" | "ios" | "other";
type InstallBrowser = "chrome" | "samsung" | "other";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function getInstallDevice(): InstallDevice {
  const userAgent = navigator.userAgent;
  const isAppleMobile =
    /iPad|iPhone|iPod/i.test(userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (isAppleMobile) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "other";
}

function getInstallBrowser(): InstallBrowser {
  const userAgent = navigator.userAgent;

  if (/SamsungBrowser|Samsung|SM-/i.test(userAgent)) return "samsung";
  if (/Chrome|CriOS/i.test(userAgent)) return "chrome";
  return "other";
}

function isRunningAsInstalledApp() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && Boolean(navigator.standalone))
  );
}

function InstallSteps({
  device,
  browser,
  t,
}: {
  device: InstallDevice;
  browser: InstallBrowser;
  t: (key: TranslationKey) => string;
}) {
  if (device === "ios") {
    return (
      <ol className="space-y-3 text-sm leading-6 text-foreground">
        <li className="flex items-start gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            1
          </span>
          <span>{t("openSafari")}</span>
        </li>
        <li className="flex items-start gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            2
          </span>
          <span className="flex items-center gap-1.5">
            {t("tapShare")} <Share2 aria-hidden="true" className="size-4 text-primary" />
          </span>
        </li>
        <li className="flex items-start gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            3
          </span>
          <span>
            {t("choose")} <span className="font-semibold">{t("addHomeScreen")}</span>, {t("thenTapAdd")}
          </span>
        </li>
      </ol>
    );
  }

  if (device === "android") {
    const browserName = browser === "samsung" ? "Samsung Internet" : "Google Chrome";

    return (
      <ol className="space-y-3 text-sm leading-6 text-foreground">
        <li className="flex items-start gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            1
          </span>
          <span>
            {t("openBrowser")} <span className="font-semibold">{browserName}</span>.
          </span>
        </li>
        <li className="flex items-start gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            2
          </span>
          <span className="flex items-center gap-1.5">
            {t("openMenu")}{" "}
            <EllipsisVertical aria-hidden="true" className="size-4 text-primary" />
          </span>
        </li>
        <li className="flex items-start gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            3
          </span>
          <span>
          {t("installOrAdd")}
          </span>
        </li>
      </ol>
    );
  }

  return (
    <p className="text-sm leading-6 text-foreground">
      {t("browserMenuInstall")}
    </p>
  );
}

export function InstallApp({ buttonLabel = "Install Ommarce" }: { buttonLabel?: string }) {
  const { t } = useLanguage();
  const [device, setDevice] = useState<InstallDevice>("other");
  const [browser, setBrowser] = useState<InstallBrowser>("other");
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    setDevice(getInstallDevice());
    setBrowser(getInstallBrowser());
    setInstalled(isRunningAsInstalledApp());

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalled(true);
      setSheetOpen(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (installing) return;
    setInstalling(true);
    if (device === "ios" || !deferredPrompt) {
      setSheetOpen(true);
      setInstalling(false);
      return;
    }

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") setInstalled(true);
    } catch {
      setSheetOpen(true);
    } finally {
      setDeferredPrompt(null);
      setInstalling(false);
    }
  };

  return (
    <div className="flex justify-center">
      {installed ? (
        <p className="text-sm text-muted-foreground">{t("installed")}</p>
      ) : (
        <Button
          type="button"
          variant="ghost"
          onClick={install}
          loading={installing}
          loadingText="Opening…"
          className="h-8 rounded-[12px] border border-transparent px-3 text-[14px] text-foreground shadow-none hover:brightness-95"
          style={{
            backgroundImage:
              "linear-gradient(var(--background), var(--background)), linear-gradient(110deg, #FF90EA 0%, #FFDEDA 50%, #8BB5FF 100%)",
            backgroundOrigin: "border-box",
            backgroundClip: "padding-box, border-box",
          }}
        >
          <Download aria-hidden="true" />
          {buttonLabel}
        </Button>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          showClose={false}
          className="mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-[28px] border-border bg-card p-6"
          style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle>{t("installTitle")}</SheetTitle>
            <SheetDescription>
              {device === "ios"
                ? t("installIosDescription")
                : t("installOtherDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6">
            <InstallSteps device={device} browser={browser} t={t} />
          </div>
          <SheetFooter className="mt-7 flex items-center justify-center sm:justify-center sm:space-x-0">
            <SheetClose asChild>
              <Button
                type="button"
                variant="outline"
                className="h-10 w-[170px] rounded-full border-foreground bg-foreground px-4 text-sm text-background hover:bg-foreground/90 hover:text-background"
              >
                {t("close")}
              </Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
