import { useState, type PointerEvent } from "react";
import { CalendarDays, Check, ChevronDown, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type DatePreset = "all" | "today" | "week" | "month" | "day" | "range";
export type DateFilterValue = { preset: DatePreset; day?: string; start?: string; end?: string };
export const allDates: DateFilterValue = { preset: "all" };

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parseDay = (value?: string) => {
  if (!value) return undefined;
  const [y, m, d] = value.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : undefined;
};

/** Records created in this session have no saved date yet; treat them as "now". */
export function recordDate(createdAt?: string) {
  const d = createdAt ? new Date(createdAt) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function isToday(createdAt?: string, now = new Date()) {
  const value = recordDate(createdAt);
  return (
    value.getFullYear() === now.getFullYear() &&
    value.getMonth() === now.getMonth() &&
    value.getDate() === now.getDate()
  );
}

export function formatRecordDate(createdAt?: string) {
  return recordDate(createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function matchesDateFilter(
  createdAt: string | undefined,
  filter: DateFilterValue,
  now = new Date(),
) {
  if (filter.preset === "all") return true;
  const d = recordDate(createdAt);
  const today = startOfDay(now);
  const day = 86_400_000;
  if (filter.preset === "today") return d >= today && d < new Date(today.getTime() + day);
  if (filter.preset === "week") return d >= new Date(today.getTime() - 6 * day) && d <= now;
  if (filter.preset === "month") return d >= new Date(today.getTime() - 29 * day) && d <= now;
  if (filter.preset === "day") {
    const target = parseDay(filter.day);
    return !target || (d >= target && d < new Date(target.getTime() + day));
  }
  const start = parseDay(filter.start);
  const end = parseDay(filter.end);
  if (start && d < start) return false;
  if (end && d >= new Date(end.getTime() + day)) return false;
  return true;
}

const presets: Array<[DatePreset, string]> = [
  ["all", "All time"],
  ["today", "Today"],
  ["week", "Past week"],
  ["month", "Past month"],
  ["day", "Specific date"],
  ["range", "Custom range"],
];

export function dateFilterLabel(filter: DateFilterValue) {
  if (filter.preset === "day" && filter.day) return formatRecordDate(`${filter.day}T12:00:00`);
  if (filter.preset === "range" && (filter.start || filter.end))
    return `${filter.start ? formatRecordDate(`${filter.start}T12:00:00`) : "…"} – ${filter.end ? formatRecordDate(`${filter.end}T12:00:00`) : "…"}`;
  return presets.find(([key]) => key === filter.preset)?.[1] ?? "All time";
}

export function DateFilter({
  value,
  onChange,
  className,
}: {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  className?: string;
}) {
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileDraft, setMobileDraft] = useState<DateFilterValue>(value);
  const open = desktopOpen || mobileOpen;
  const inputClass =
    "h-9 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:border-primary";
  const buildPreset = (key: DatePreset, current: DateFilterValue): DateFilterValue =>
    key === "day"
      ? { preset: "day", day: current.day ?? new Date().toISOString().slice(0, 10) }
      : key === "range"
        ? { preset: "range", start: current.start, end: current.end }
        : { preset: key };
  const selectMobilePreset = (key: DatePreset) => {
    const next = buildPreset(key, mobileDraft);
    setMobileDraft(next);
    if (key !== "day" && key !== "range") {
      onChange(next);
      setMobileOpen(false);
    }
  };
  const mobileDraftValid =
    mobileDraft.preset === "day"
      ? Boolean(mobileDraft.day)
      : mobileDraft.preset === "range"
        ? Boolean(
            mobileDraft.start &&
              mobileDraft.end &&
              mobileDraft.start <= mobileDraft.end,
          )
        : true;
  const applyMobileDraft = () => {
    if (!mobileDraftValid) return;
    onChange(mobileDraft);
    setMobileOpen(false);
  };
  const openDateFilter = (event: PointerEvent<HTMLButtonElement>) => {
    if (window.matchMedia("(max-width: 767px)").matches) {
      event.preventDefault();
      event.stopPropagation();
      setMobileDraft(value);
      setMobileOpen(true);
    }
  };
  return (
    <>
      <Popover
        open={desktopOpen}
        onOpenChange={(nextOpen) => {
          setDesktopOpen(nextOpen);
          if (nextOpen) setMobileDraft(value);
        }}
      >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Filter by date"
          aria-expanded={open}
          onPointerDown={openDateFilter}
          className={cn(
            "flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border/70 px-2.5 text-[11px] font-medium text-foreground hover:bg-muted/40",
            value.preset !== "all" && "border-primary/50 text-primary",
            className,
          )}
        >
          <CalendarDays className="size-3.5 shrink-0" />
          <span className="max-w-[150px] truncate">{dateFilterLabel(value)}</span>
          <ChevronDown className="size-3 shrink-0 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="hidden w-64 p-2 md:block">
        <div className="grid grid-cols-2 gap-1">
          {presets.map(([key, text]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                const next: DateFilterValue =
                  key === "day"
                    ? { preset: "day", day: value.day ?? new Date().toISOString().slice(0, 10) }
                    : key === "range"
                      ? { preset: "range", start: value.start, end: value.end }
                      : { preset: key };
                onChange(next);
                if (key !== "day" && key !== "range") setDesktopOpen(false);
              }}
              className={cn(
                "rounded-md px-2 py-1.5 text-left text-xs font-medium hover:bg-muted",
                value.preset === key && "bg-muted text-primary",
              )}
            >
              {text}
            </button>
          ))}
        </div>
        {value.preset === "day" && (
          <label className="mt-2 block text-[11px] font-semibold text-muted-foreground">
            Date
            <input
              type="date"
              aria-label="Specific date"
              value={value.day ?? ""}
              onChange={(e) => onChange({ preset: "day", day: e.target.value })}
              className={cn(inputClass, "mt-1")}
            />
          </label>
        )}
        {value.preset === "range" && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="block text-[11px] font-semibold text-muted-foreground">
              From
              <input
                type="date"
                aria-label="Start date"
                value={value.start ?? ""}
                max={value.end}
                onChange={(e) => onChange({ ...value, start: e.target.value || undefined })}
                className={cn(inputClass, "mt-1")}
              />
            </label>
            <label className="block text-[11px] font-semibold text-muted-foreground">
              To
              <input
                type="date"
                aria-label="End date"
                value={value.end ?? ""}
                min={value.start}
                onChange={(e) => onChange({ ...value, end: e.target.value || undefined })}
                className={cn(inputClass, "mt-1")}
              />
            </label>
          </div>
        )}
      </PopoverContent>
      </Popover>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[60] md:hidden"
          role="presentation"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Close date filter"
            className="absolute inset-0 bg-black/25"
            onClick={() => setMobileOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter by date"
            className="absolute inset-x-0 bottom-0 max-h-[min(82dvh,540px)] overflow-y-auto rounded-t-[28px] border-t border-border bg-card px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_36px_rgb(15_23_42_/_18%)]"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted-foreground/30" />
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Filter by date</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Choose a time period</p>
              </div>
              <button
                type="button"
                aria-label="Close date filter"
                onClick={() => setMobileOpen(false)}
                className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {presets.map(([key, text]) => {
                const selected = mobileDraft.preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectMobilePreset(key)}
                    className={cn(
                      "flex min-h-12 items-center justify-between rounded-xl border border-border/70 px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted",
                      selected && "border-primary/30 bg-primary/10 text-primary",
                    )}
                  >
                    <span>{text}</span>
                    {selected && <Check className="size-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {mobileDraft.preset === "day" && (
              <label className="mt-4 block text-xs font-semibold text-muted-foreground">
                Date
                <input
                  type="date"
                  aria-label="Specific date"
                  value={mobileDraft.day ?? ""}
                  onChange={(event) =>
                    setMobileDraft({ preset: "day", day: event.currentTarget.value || undefined })
                  }
                  className={cn(inputClass, "mt-1.5 h-11 text-sm")}
                />
              </label>
            )}
            {mobileDraft.preset === "range" && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <label className="block text-xs font-semibold text-muted-foreground">
                  From
                  <input
                    type="date"
                    aria-label="Start date"
                    value={mobileDraft.start ?? ""}
                    max={mobileDraft.end}
                    onInput={(event) => { const value = event.currentTarget.value; setMobileDraft(current => ({...current,start:value || undefined})); }}
                    className={cn(inputClass, "mt-1.5 h-11 text-sm")}
                  />
                </label>
                <label className="block text-xs font-semibold text-muted-foreground">
                  To
                  <input
                    type="date"
                    aria-label="End date"
                    value={mobileDraft.end ?? ""}
                    min={mobileDraft.start}
                    onInput={(event) => { const value = event.currentTarget.value; setMobileDraft(current => ({...current,end:value || undefined})); }}
                    className={cn(inputClass, "mt-1.5 h-11 text-sm")}
                  />
                </label>
              </div>
            )}
            <div className="mt-5 flex gap-2 border-t border-border/60 pt-4">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="h-11 flex-1 rounded-xl border border-border/70 px-4 text-sm font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!mobileDraftValid}
                onClick={applyMobileDraft}
                className="h-11 flex-1 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Apply filter
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
