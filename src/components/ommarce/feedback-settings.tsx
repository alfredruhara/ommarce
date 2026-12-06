import { useId, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { feedback, type FeedbackPreferences } from "@/lib/feedback";

export function FeedbackSettings() {
  const id = useId();
  const preferences = useSyncExternalStore(
    feedback.subscribe,
    feedback.getSnapshot,
    feedback.getServerSnapshot,
  );
  const controls: { key: keyof FeedbackPreferences; label: string }[] = [
    { key: "enabled", label: "Enable feedback" },
    { key: "haptics", label: "Haptics" },
    { key: "sounds", label: "Sounds" },
  ];
  const disabled = !preferences.enabled || (!preferences.haptics && !preferences.sounds);
  return (
    <section aria-labelledby={`${id}-heading`} className="lg:col-span-2">
      <h2 id={`${id}-heading`} className="text-sm font-bold text-foreground">
        Feedback
      </h2>
      <div className="mt-3 divide-y divide-border/50 border-y border-border/50" data-feedback="off">
        {controls.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between gap-4 py-4">
            <div className="min-w-0">
              <label htmlFor={`${id}-${key}`} className="text-sm font-medium">
                {label}
              </label>
            </div>
            <Switch
              id={`${id}-${key}`}
              checked={preferences[key]}
              disabled={key !== "enabled" && !preferences.enabled}
              onCheckedChange={(checked) => feedback.setPreferences({ [key]: checked })}
            />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2" data-feedback="off">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => feedback.play("interaction")}
        >
          Test tap
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => feedback.play("notification")}
        >
          Test sound
        </Button>
      </div>
    </section>
  );
}
