import { Loader2Icon } from "lucide-react";
import type React from "react";
import { cn } from "@/lib/utils";

/** Decorative: the control or status text beside it says what is loading. */
export function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof Loader2Icon>): React.ReactElement {
  return (
    <Loader2Icon
      aria-hidden="true"
      className={cn("animate-spin", className)}
      {...props}
    />
  );
}
