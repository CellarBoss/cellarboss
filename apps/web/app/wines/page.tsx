"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { WineDetail } from "@cellarboss/types";
import { getCountries } from "@/lib/api/countries";
import { getWines, deleteWine, updateWine } from "@/lib/api/wines";
import { getWinemakers } from "@/lib/api/winemakers";
import { getRegions } from "@/lib/api/regions";
import {
  DataTable,
  type BulkEditField,
  type FilterDef,
  FilterType,
} from "@/components/datatable/components/DataTable";
import type {
  AppColumnDef,
  AppRow,
} from "@/components/datatable/tableFeatures";
import { EditButton } from "@/components/buttons/EditButton";
import { DeleteButton } from "@/components/buttons/DeleteButton";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/page/PageHeader";
import { AddButton } from "@/components/buttons/AddButton";
import { ImportButton } from "@/components/buttons/ImportButton";
import { useApiQuery } from "@/hooks/use-api-query";
import { queryGate } from "@/lib/functions/query-gate";
import WineDetailRow from "@/components/datatable/components/detail/WineDetailRow";
import {
  WINE_TYPE_COLORS,
  WINE_TYPE_LABELS,
} from "@/lib/constants/wine-colouring";
import {
  VintageButton,
  WineVintagesButton,
} from "@/components/buttons/VintageButton";
import { WINE_TYPES } from "@cellarboss/validators/constants";
import { WineBottlesButton } from "@/components/buttons/BottleButton";
import { WineTastingNotesButton } from "@/components/buttons/TastingNotesButton";
import { formatWineType } from "@/lib/functions/format";

export default function WinesPage() {
  const queryClient = useQueryClient();
  const router = useRouter();

  async function handleEdit(row: WineDetail): Promise<void> {
    router.push(`/wines/${row.id}/edit`);
  }

  async function handleDelete(row: WineDetail): Promise<boolean> {
    const delResult = await deleteWine(row.id);
    if (!delResult.ok)
      throw new Error("Error deleting wine: " + delResult.error.message);
    queryClient.invalidateQueries({ queryKey: ["wines"] });
    return true;
  }

  async function handleBulkDelete(rows: WineDetail[]): Promise<void> {
    const errors: string[] = [];
    try {
      for (const row of rows) {
        const result = await deleteWine(row.id);
        if (!result.ok) errors.push(result.error.message);
      }
    } finally {
      queryClient.invalidateQueries({ queryKey: ["wines"] });
    }
    if (errors.length)
      throw new Error("Error deleting wine: " + errors.join(", "));
  }

  async function handleBulkEdit(
    rows: WineDetail[],
    partial: Record<string, string | number>,
  ): Promise<void> {
    const type = WINE_TYPES.find((t) => t === partial.type);
    for (const row of rows) {
      const result = await updateWine({
        ...row,
        ...(type ? { type } : {}),
        ...(partial.wineMakerId
          ? { wineMakerId: Number(partial.wineMakerId) }
          : {}),
        ...(partial.regionId ? { regionId: Number(partial.regionId) } : {}),
      });
      if (!result.ok)
        throw new Error("Error updating wine: " + result.error.message);
    }
    queryClient.invalidateQueries({ queryKey: ["wines"] });
  }

  const wineQuery = useApiQuery({ queryKey: ["wines"], queryFn: getWines });
  const winemakerQuery = useApiQuery({
    queryKey: ["winemakers"],
    queryFn: getWinemakers,
  });
  const regionQuery = useApiQuery({
    queryKey: ["regions"],
    queryFn: getRegions,
  });
  const countryQuery = useApiQuery({
    queryKey: ["countries"],
    queryFn: getCountries,
  });

  const result = queryGate([
    wineQuery,
    winemakerQuery,
    regionQuery,
    countryQuery,
  ]);
  if (!result.ready) return result.gate;

  const [winesList, winemakerList, regionList, countryList] = result.data;

  const bulkEditFields: BulkEditField<WineDetail>[] = [
    {
      key: "type",
      label: "Type",
      type: "select",
      options: WINE_TYPES.map((t) => ({ value: t, label: formatWineType(t) })),
    },
    {
      key: "wineMakerId",
      label: "Winemaker",
      type: "select",
      options: winemakerList.map((w) => ({
        value: String(w.id),
        label: w.name,
      })),
    },
    {
      key: "regionId",
      label: "Region",
      type: "select",
      options: regionList.map((r) => {
        const country = countryList.find((c) => c.id === r.countryId);
        return {
          value: String(r.id),
          label: country ? `${r.name}, ${country.name}` : r.name,
        };
      }),
    },
  ];

  const wineFilters: FilterDef[] = [
    {
      type: FilterType.MultiSelect,
      columnId: "type",
      label: "Type",
      urlParamName: "type",
      options: WINE_TYPES.map((t) => ({ value: t, label: formatWineType(t) })),
    },
    {
      type: FilterType.MultiSelect,
      columnId: "winemaker",
      label: "Winemaker",
      urlParamName: "winemaker",
      options: winemakerList.map((w) => ({
        value: String(w.id),
        label: w.name,
      })),
    },
    {
      type: FilterType.MultiSelect,
      columnId: "country",
      label: "Country",
      urlParamName: "country",
      options: countryList.map((c) => ({ value: String(c.id), label: c.name })),
    },
  ];

  const columns: AppColumnDef<WineDetail>[] = [
    {
      accessorKey: "name",
      header: "Wine Name",
      enableColumnFilter: true,
      enableSorting: true,
      meta: { isHideable: false },
      cell: ({ row }) => (
        <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
          <a href={"/wines/" + row.original.id}>{row.original.name}</a>
          <span
            className={`inline-block w-3 h-3 rounded-full shrink-0 ${WINE_TYPE_COLORS[row.original.type]}`}
            title={WINE_TYPE_LABELS[row.original.type]}
          />
        </div>
      ),
    },
    {
      id: "type",
      accessorFn: (row) => row.type,
      header: "Type",
      enableColumnFilter: false,
      enableSorting: false,
      meta: { isSuppressed: true },
    },
    {
      id: "winemaker",
      accessorFn: (row) => String(row.wineMakerId),
      header: "Winemaker",
      enableColumnFilter: false,
      enableSorting: true,
      sortFn: (rowA: AppRow<WineDetail>, rowB: AppRow<WineDetail>) => {
        const winemakerA = winemakerList.find(
          (w) => w.id === rowA.original.wineMakerId,
        );
        const winemakerB = winemakerList.find(
          (w) => w.id === rowB.original.wineMakerId,
        );
        const nameA = winemakerA?.name ?? "";
        const nameB = winemakerB?.name ?? "";
        return nameA.localeCompare(nameB);
      },
      cell: ({ row }) => {
        const winemaker = winemakerList.find(
          (w) => w.id === row.original.wineMakerId,
        );
        if (!winemaker) return <span>-</span>;
        return (
          <span>
            <a href={"/winemakers/" + winemaker.id}>{winemaker.name}</a>
          </span>
        );
      },
    },
    {
      accessorKey: "region",
      header: "Region",
      enableColumnFilter: false,
      enableSorting: true,
      sortFn: (rowA: AppRow<WineDetail>, rowB: AppRow<WineDetail>) => {
        const regionA = regionList.find((r) => r.id === rowA.original.regionId);
        const regionB = regionList.find((r) => r.id === rowB.original.regionId);
        const nameA = regionA?.name ?? "";
        const nameB = regionB?.name ?? "";
        return nameA.localeCompare(nameB);
      },
      cell: ({ row }) => {
        if (!row.original.regionId) return <span>-</span>;
        const region = regionList.find((r) => r.id === row.original.regionId);
        const country = region
          ? countryList.find((c) => c.id === region!.countryId)
          : undefined;
        return (
          <span>
            {region ? (
              <a href={"/regions/" + region.id}>{region.name}</a>
            ) : (
              <span>-</span>
            )}
            {country ? (
              <span>
                ,&nbsp;<a href={"/countries/" + country.id}>{country.name}</a>
              </span>
            ) : null}
          </span>
        );
      },
    },
    {
      id: "country",
      accessorFn: (row) => {
        const region = regionList.find((r) => r.id === row.regionId);
        return region ? String(region.countryId) : null;
      },
      header: "Country",
      enableColumnFilter: false,
      enableSorting: false,
      meta: { isSuppressed: true },
    },
    {
      accessorKey: "options",
      id: "options",
      header: "",
      size: 100,
      enableSorting: false,
      meta: { isHideable: false },
      cell: ({ row }) => {
        return (
          <div className="flex gap-1 justify-center mx-5">
            <VintageButton
              onClick={() =>
                router.push(`/vintages/new?wineId=${row.original.id}`)
              }
            />
            <WineVintagesButton
              wineId={row.original.id}
              count={row.original.vintagesCount}
            />
            <WineBottlesButton wine={row.original} />
            <WineTastingNotesButton
              wineId={row.original.id}
              count={row.original.tastingNotesCount}
            />
            <EditButton onEdit={() => handleEdit(row.original)} />
            <DeleteButton
              itemDescription={row.original.name}
              onDelete={() => handleDelete(row.original)}
            />
          </div>
        );
      },
    },
  ];

  return (
    <section>
      <PageHeader title="Wines" />
      <DataTable<WineDetail>
        data={winesList}
        columns={columns}
        filterColumnName="name"
        defaultSortColumn="name"
        filters={wineFilters}
        onBulkDelete={handleBulkDelete}
        bulkEditFields={bulkEditFields}
        onBulkEdit={handleBulkEdit}
        renderDetail={(wine) => <WineDetailRow wine={wine} />}
        buttons={[
          <AddButton
            onClick={async () => router.push(`/wines/new`)}
            subject="Wine"
            key="add"
          />,
          <ImportButton
            onClick={async () => router.push(`/wines/import`)}
            key="import"
          />,
        ]}
      />
    </section>
  );
}
