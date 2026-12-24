"use client";

import { useParams, useRouter } from "next/navigation";
import { BottleWine } from "lucide-react";
import { getWineById, deleteWine } from "@/lib/api/wines";
import { getVintagesByWineId } from "@/lib/api/vintages";
import { getBottles } from "@/lib/api/bottles";
import { PageHeader } from "@/components/page/PageHeader";
import { WineDetailCard } from "@/components/detail/WineDetailCard";
import { RelatedResourceSection } from "@/components/detail/RelatedResourceSection";
import { RelatedResourceItem } from "@/components/detail/RelatedResourceItem";
import { EditButton } from "@/components/buttons/EditButton";
import { DeleteButton } from "@/components/buttons/DeleteButton";
import { Badge } from "@/components/ui/badge";
import { TastingNotesSection } from "@/components/tasting-notes/TastingNotesSection";
import { WineImageGallery } from "@/components/images/WineImageGallery";
import { DrinkingWindowDisplay } from "@/components/vintage/DrinkingWindowDisplay";
import { useApiQuery } from "@/hooks/use-api-query";
import { queryGate } from "@/lib/functions/query-gate";

export default function ViewWinePage() {
  const params = useParams();
  const router = useRouter();
  const wineId = Number(params.id);

  const wineQuery = useApiQuery({
    queryKey: ["wine", wineId],
    queryFn: () => getWineById(wineId),
    enabled: !!wineId,
  });

  const vintagesQuery = useApiQuery({
    queryKey: ["vintages", wineId],
    queryFn: () => getVintagesByWineId(wineId),
    enabled: !!wineId,
  });

  const bottlesQuery = useApiQuery({
    queryKey: ["bottles"],
    queryFn: getBottles,
  });

  const result = queryGate([wineQuery, vintagesQuery, bottlesQuery]);
  if (!result.ready) return result.gate;

  const [wine, vintages, allBottles] = result.data;

  const sortedVintages = [...vintages].sort(
    (a, b) => (b.year ?? 0) - (a.year ?? 0),
  );

  const vintageIds = new Set(vintages.map((v) => v.id));
  const bottleCountByVintage = new Map<number, number>();
  for (const bottle of allBottles) {
    if (vintageIds.has(bottle.vintageId) && bottle.status === "stored") {
      bottleCountByVintage.set(
        bottle.vintageId,
        (bottleCountByVintage.get(bottle.vintageId) ?? 0) + 1,
      );
    }
  }

  return (
    <section>
      <PageHeader
        title="Wine Details"
        actions={
          <>
            <EditButton
              onEdit={async () => {
                router.push(`/wines/${wineId}/edit`);
              }}
            />
            <DeleteButton
              onDelete={async () => {
                const result = await deleteWine(wineId);
                if (result.ok) router.push("/wines");
                return result.ok;
              }}
              itemDescription={wine.name}
            />
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex flex-col gap-6">
          <WineDetailCard wine={wine} heading="Details" />

          <RelatedResourceSection
            className=""
            heading="Vintages"
            count={sortedVintages.length}
            addHref={`/vintages/new?wineId=${wineId}`}
            addLabel="Add vintage"
            emptyMessage="No vintages yet"
          >
            {sortedVintages.map((vintage) => (
              <RelatedResourceItem
                key={vintage.id}
                href={`/vintages/${vintage.id}`}
                badge={
                  <span className="flex items-center gap-3">
                    <DrinkingWindowDisplay
                      drinkFrom={vintage.drinkFrom}
                      drinkUntil={vintage.drinkUntil}
                    />
                    <Badge variant="secondary">
                      <BottleWine className="h-3 w-3 mr-1" />
                      {bottleCountByVintage.get(vintage.id) ?? 0}
                    </Badge>
                  </span>
                }
              >
                <span className="font-medium">
                  {vintage.year !== null ? vintage.year : "NV"}
                </span>
              </RelatedResourceItem>
            ))}
          </RelatedResourceSection>
        </div>

        <div className="flex flex-col gap-6">
          <WineImageGallery
            vintageIds={vintages.map((v) => v.id)}
            className=""
          />
          <TastingNotesSection
            className=""
            wineId={wineId}
            vintages={vintages}
          />
        </div>
      </div>
    </section>
  );
}
