import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <>
      <img src="/ommarce-logo.svg" alt="" className={cn(className, "dark:hidden")} />
      <img
        src="/ommarce-logo-off-white.svg"
        alt=""
        className={cn(className, "hidden dark:block")}
      />
    </>
  );
}
