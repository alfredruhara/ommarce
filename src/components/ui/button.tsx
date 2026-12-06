import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-[color,background-color,border-color,transform,box-shadow] duration-200 ease-out hover:-translate-y-px active:translate-y-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  loadingText?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      loadingText = "Processing…",
      disabled,
      onClick,
      children,
      ...props
    },
    ref,
  ) => {
    const [automaticLoading, setAutomaticLoading] = React.useState(false);
    const automaticLoadingRef = React.useRef(false);
    const isLoading = loading || automaticLoading;
    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled || isLoading || automaticLoadingRef.current) return;
      const result = onClick?.(event) as unknown;
      if (!result || typeof (result as PromiseLike<unknown>).then !== "function") return;

      automaticLoadingRef.current = true;
      setAutomaticLoading(true);
      void Promise.resolve(result).then(
        () => {
          automaticLoadingRef.current = false;
          setAutomaticLoading(false);
        },
        () => {
          automaticLoadingRef.current = false;
          setAutomaticLoading(false);
        },
      );
    };
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
        aria-busy={isLoading || undefined}
        aria-label={
          isLoading && size === "icon" && typeof loadingText === "string"
            ? loadingText
            : props["aria-label"]
        }
        disabled={disabled || isLoading}
        onClick={handleClick}
      >
        {isLoading ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" />
            {size !== "icon" && <span>{loadingText}</span>}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
