import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn(
        "flex min-h-[112px] w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground shadow-[0_1px_1px_rgba(15,23,42,0.02)] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-savings disabled:cursor-not-allowed disabled:opacity-50 resize-y leading-relaxed",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

export { Textarea };
