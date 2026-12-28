import { useMemo } from "react";
import Link from "next/link";
import { Hourglass } from "lucide-react";
import { getDrinkSoonSuggestions } from "@cellarboss/common/drink-soon";
import type { Bottle, Vintage, Wine, WineMaker } from "@cellarboss/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface DrinkingSuggestionsProps {
  bottles: Bottle[];
  vintages: Vintage[];
  wines: Wine[];
  winemakers: WineMaker[];
}

export function DrinkingSuggestions({
  bottles,
  vintages,
  wines,
  winemakers,
}: DrinkingSuggestionsProps) {
  const suggestions = useMemo(() => {
    const wineMap = new Map(wines.map((w) => [w.id, w]));
    const winemakerMap = new Map(winemakers.map((wm) => [wm.id, wm]));

    return getDrinkSoonSuggestions(
      bottles,
      vintages,
      new Date().getFullYear(),
    ).map(({ vintage, drinkUntil, bottleCount }) => {
      const wine = wineMap.get(vintage.wineId);
      const winemaker = wine ? winemakerMap.get(wine.wineMakerId) : undefined;
      return {
        vintageId: vintage.id,
        wineId: vintage.wineId,
        wineName: wine?.name ?? "Unknown Wine",
        year: vintage.year,
        wineMakerId: winemaker?.id,
        winemakerName: winemaker?.name || "Unknown",
        drinkUntil,
        bottleCount,
      };
    });
  }, [bottles, vintages, wines, winemakers]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Hourglass
            className="h-5 w-5"
            style={{ color: "oklch(0.75 0.15 55)" }}
          />
          <div>
            <CardTitle>Drink Soon</CardTitle>
            <CardDescription>
              Bottles nearing end of drinking window
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {suggestions.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            No bottles urgently need drinking — your cellar is well-timed!
          </p>
        ) : (
          <div className="space-y-4">
            {suggestions.map((item) => (
              <div key={item.vintageId} className="flex items-center gap-3">
                <Link
                  href={`/bottles?wineId=${item.wineId}${item.year !== null ? `&yearMin=${item.year}&yearMax=${item.year}` : ""}&status=stored`}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold shrink-0 hover:opacity-80 transition-opacity"
                  style={{
                    backgroundColor:
                      "color-mix(in oklch, oklch(0.75 0.15 55) 15%, transparent)",
                    color: "oklch(0.75 0.15 55)",
                  }}
                >
                  {item.bottleCount}
                </Link>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">
                    <Link
                      href={`/wines/${item.wineId}`}
                      className="hover:underline"
                    >
                      {item.wineName}
                    </Link>
                    {item.year !== null && (
                      <Link
                        href={`/vintages/${item.vintageId}`}
                        className="text-muted-foreground ml-1 hover:underline"
                      >
                        {item.year}
                      </Link>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {item.wineMakerId !== undefined ? (
                      <Link
                        href={`/winemakers/${item.wineMakerId}`}
                        className="hover:underline"
                      >
                        {item.winemakerName}
                      </Link>
                    ) : (
                      item.winemakerName
                    )}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="shrink-0"
                  style={{
                    borderColor: "oklch(0.75 0.15 55)",
                    color: "oklch(0.75 0.15 55)",
                  }}
                >
                  By {item.drinkUntil}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
