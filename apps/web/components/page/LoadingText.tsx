import { cn } from "@/lib/utils";

/** Inline loading message, for use inside a card, section or form field */
export function LoadingText({ className }: { className?: string }) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)}>Loading...</p>
  );
}
