import { CircleCheck, Clock, CircleAlert } from "lucide-react";
import {
  formatDrinkingWindow,
  formatDrinkingStatus,
} from "@/lib/functions/format";

export function DrinkingWindowDisplay({
  drinkFrom,
  drinkUntil,
}: {
  drinkFrom: number | null;
  drinkUntil: number | null;
}) {
  const currentYear = new Date().getFullYear();

  return (
    <span className="flex items-center gap-2">
      {(() => {
        const status = formatDrinkingStatus(drinkFrom, drinkUntil, currentYear);
        switch (status) {
          case "drinkable":
            return (
              <CircleCheck className="inline-block h-3.5 w-3.5 text-green-500" />
            );
          case "wait":
            return (
              <Clock className="inline-block h-3.5 w-3.5 text-yellow-500" />
            );
          case "past":
            return (
              <CircleAlert className="inline-block h-3.5 w-3.5 text-red-500" />
            );
        }
      })()}{" "}
      {formatDrinkingWindow(drinkFrom, drinkUntil)}
    </span>
  );
}
