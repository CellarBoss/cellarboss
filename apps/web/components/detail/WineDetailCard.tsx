"use client";

import Link from "next/link";
import { Wine as WineIcon, User, Earth, Droplet, Grape } from "lucide-react";
import type { Wine, Vintage } from "@cellarboss/types";
import { getWinemakers } from "@/lib/api/winemakers";
import { getRegions } from "@/lib/api/regions";
import { getCountries } from "@/lib/api/countries";
import { getGrapes } from "@/lib/api/grapes";
import { getWineGrapes } from "@/lib/api/winegrapes";
import { useApiQuery } from "@/hooks/use-api-query";
import { queryGate } from "@/lib/functions/query-gate";
import { formatWineType } from "@/lib/functions/format";
import { WINE_TYPE_COLORS } from "@/lib/constants/wine-colouring";
import { Badge } from "@/components/ui/badge";
import { DetailCard } from "./DetailCard";
import { DetailRow } from "./DetailRow";
import { DrinkingWindowDisplay } from "@/components/vintage/DrinkingWindowDisplay";
import { LoadingText } from "@/components/page/LoadingText";

type Props = {
  wine: Wine | undefined;
  /** When given, adds the year and drinking window, and links to the wine */
  vintage?: Vintage;
  heading?: string;
};

export function WineDetailCard({ wine, vintage, heading = "Wine" }: Props) {
  const winemakersQuery = useApiQuery({
    queryKey: ["winemakers"],
    queryFn: getWinemakers,
  });

  const regionsQuery = useApiQuery({
    queryKey: ["regions"],
    queryFn: getRegions,
  });

  const countriesQuery = useApiQuery({
    queryKey: ["countries"],
    queryFn: getCountries,
  });

  const grapesQuery = useApiQuery({
    queryKey: ["grapes"],
    queryFn: getGrapes,
  });

  const wineGrapesQuery = useApiQuery({
    queryKey: ["winegrapes"],
    queryFn: getWineGrapes,
  });

  const result = queryGate(
    [
      winemakersQuery,
      regionsQuery,
      countriesQuery,
      grapesQuery,
      wineGrapesQuery,
    ],
    {
      loadingComponent: (
        <DetailCard heading={heading} icon={WineIcon}>
          <LoadingText />
        </DetailCard>
      ),
    },
  );
  if (!result.ready) return result.gate;

  const [allWinemakers, allRegions, allCountries, allGrapes, allWineGrapes] =
    result.data;

  const winemaker = allWinemakers.find((wm) => wm.id === wine?.wineMakerId);
  const region = allRegions.find((r) => r.id === wine?.regionId);
  const country = allCountries.find((c) => c.id === region?.countryId);

  const grapeIds = allWineGrapes
    .filter((wg) => wg.wineId === wine?.id)
    .map((wg) => wg.grapeId);
  const grapes = allGrapes.filter((g) => grapeIds.includes(g.id));

  return (
    <DetailCard heading={heading} icon={WineIcon}>
      <h3 className="text-lg font-semibold">
        {wine && vintage ? (
          <Link href={`/wines/${wine.id}`} className="hover:underline">
            {wine.name}
          </Link>
        ) : (
          (wine?.name ?? "Unknown wine")
        )}
        {vintage && (
          <Link
            href={`/vintages/${vintage.id}`}
            className="text-muted-foreground ml-2 hover:underline"
          >
            {vintage.year ?? "NV"}
          </Link>
        )}
      </h3>
      {wine && (
        <DetailRow icon={User}>
          {winemaker ? (
            <Link
              href={`/winemakers/${winemaker.id}`}
              className="hover:underline text-primary"
            >
              {winemaker.name}
            </Link>
          ) : (
            "Unknown winemaker"
          )}
        </DetailRow>
      )}
      {region && (
        <DetailRow icon={Earth}>
          <Link
            href={`/regions/${region.id}`}
            className="hover:underline text-primary"
          >
            {region.name}
          </Link>
          {country && (
            <>
              {", "}
              <Link
                href={`/countries/${country.id}`}
                className="hover:underline text-primary"
              >
                {country.name}
              </Link>
            </>
          )}
        </DetailRow>
      )}
      {grapes.length > 0 && (
        <DetailRow icon={Grape}>
          <span className="flex flex-wrap gap-1">
            {grapes.map((grape) => (
              <Link key={grape.id} href={`/grapes/${grape.id}`}>
                <Badge variant="secondary">{grape.name}</Badge>
              </Link>
            ))}
          </span>
        </DetailRow>
      )}
      {wine && (
        <DetailRow icon={Droplet}>
          <Badge
            className={`${WINE_TYPE_COLORS[wine.type]} text-white border-0`}
          >
            {formatWineType(wine.type)}
          </Badge>
        </DetailRow>
      )}
      {vintage && (
        <div className="text-sm text-muted-foreground">
          <DrinkingWindowDisplay
            drinkFrom={vintage.drinkFrom}
            drinkUntil={vintage.drinkUntil}
          />
        </div>
      )}
    </DetailCard>
  );
}
