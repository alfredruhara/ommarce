import { ArrowUp } from "lucide-react";
import type { ReactNode, Ref } from "react";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { cn } from "@/lib/utils";

export function ChatComposer({
  placeholder,
  onSubmit,
  inputRef,
  children,
  trailingActions,
  replying = false,
  sendLabel = "Send",
  textOnly = false,
  compactIdle = false,
  className,
}: {
  placeholder: string;
  onSubmit: (text: string) => void;
  inputRef?: Ref<HTMLTextAreaElement>;
  children?: ReactNode;
  trailingActions?: ReactNode;
  replying?: boolean;
  sendLabel?: string;
  textOnly?: boolean;
  compactIdle?: boolean;
  className?: string;
}) {
  return (
    <PromptInput
      className={cn(
        "overflow-hidden rounded-[22px] border border-border/80 bg-card shadow-none transition-colors focus-within:border-primary/50",
        compactIdle && "ommarce-composer-marketplace",
        className,
      )}
      maxFiles={textOnly ? 0 : undefined}
      onSubmit={({ text }) => onSubmit(text)}
    >
      <PromptInputTextarea
        ref={inputRef}
        aria-label={placeholder}
        placeholder={placeholder}
        className="min-h-[48px] resize-none px-4 pb-1 pt-3 text-sm leading-6 placeholder:text-muted-foreground/70"
      />
      <PromptInputFooter className="flex items-center justify-end gap-2 px-3 pb-2 pt-0 md:justify-between">
        {compactIdle ? (
          <div className="ommarce-composer-compact-leading">{children}</div>
        ) : (
          children
        )}
        <div className="flex shrink-0 items-center gap-1">
          {compactIdle ? (
            <div className="ommarce-composer-compact-trailing">{trailingActions}</div>
          ) : (
            trailingActions
          )}
          <PromptInputSubmit
            status={replying ? "submitted" : "ready"}
            disabled={replying}
            aria-label={sendLabel}
            title={sendLabel}
            className={cn(
              "size-8 rounded-full",
              compactIdle && "bg-black text-white hover:bg-black/85",
            )}
          >
            <ArrowUp aria-hidden="true" className="size-4" />
          </PromptInputSubmit>
        </div>
      </PromptInputFooter>
    </PromptInput>
  );
}
