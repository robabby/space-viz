"use client";

import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

function NativeSelect({ className, disabled, ...props }: ComponentProps<"select">) {
  return (
    <div
      data-slot="native-select-wrapper"
      className={cn("relative w-fit max-w-full has-[select:disabled]:opacity-50", className)}
    >
      <select
        data-slot="native-select"
        className="h-10 w-full min-w-0 cursor-pointer appearance-none truncate rounded-lg border border-input bg-muted pr-8 pl-3 font-display text-sm text-muted-foreground transition-colors focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed aria-invalid:border-destructive"
        disabled={disabled}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  );
}

function NativeSelectOption({ className, ...props }: ComponentProps<"option">) {
  return <option data-slot="native-select-option" className={cn("bg-muted text-foreground", className)} {...props} />;
}

export { NativeSelect, NativeSelectOption };
