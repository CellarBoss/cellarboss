import { View, ScrollView, StyleSheet } from "react-native";
import { Text } from "react-native-paper";
import { useCommonStyles } from "@/styles/common";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { VintageDetailsCard } from "@/components/vintage/VintageDetailsCard";
import { BottleListItem } from "@/components/bottle/BottleListItem";
import { useApiQuery } from "@/hooks/use-api-query";
import { api } from "@/lib/api/client";
import { queryGate } from "@/lib/functions/query-gate";
import { formatDrinkingStatus } from "@/lib/functions/format";
import { shadows } from "@/lib/theme";
import { useAppTheme } from "@/hooks/use-app-theme";
import { VintageTastingNotesList } from "@/components/tasting-notes/TastingNotesList";
import { ImageGallery } from "@/components/images/ImageGallery";
import { ImageUpload } from "@/components/images/ImageUpload";
import { getStorageAncestry } from "@cellarboss/common/storages";
import { isActiveBottle } from "@cellarboss/common/bottles";
import type { Bottle } from "@cellarboss/types";
import type { WineType } from "@cellarboss/validators/constants";

export default function ViewVintageScreen() {
  const commonStyles = useCommonStyles();
  const theme = useAppTheme();
  const styles = StyleSheet.create({
    heading: {
      color: theme.colors.onSurface,
      marginBottom: 8,
      paddingHorizontal: 4,
    },
    section: {
      marginTop: 16,
    },
    bottlesCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      overflow: "hidden" as const,
      ...shadows.card,
    },
    imagesCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      padding: 8,
      ...shadows.card,
    },
    empty: {
      padding: 16,
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
    },
  });
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const vintageQuery = useApiQuery({
    queryKey: ["vintages", Number(id)],
    queryFn: () => api.vintages.getById(Number(id)),
  });
  const bottlesQuery = useApiQuery({
    queryKey: ["bottles"],
    queryFn: () => api.bottles.getAll(),
  });
  const winesQuery = useApiQuery({
    queryKey: ["wines"],
    queryFn: () => api.wines.getAll(),
  });
  const winemakersQuery = useApiQuery({
    queryKey: ["winemakers"],
    queryFn: () => api.winemakers.getAll(),
  });
  const storagesQuery = useApiQuery({
    queryKey: ["storages"],
    queryFn: () => api.storages.getAll(),
  });

  const result = queryGate([
    vintageQuery,
    bottlesQuery,
    winesQuery,
    winemakersQuery,
    storagesQuery,
  ]);
  if (!result.ready) return result.gate;

  const [vintage, bottles, wines, winemakers, storages] = result.data;

  const wine = wines.find((w) => w.id === vintage.wineId);
  const wineName = wine?.name ?? "Unknown Wine";
  const yearLabel = vintage.year != null ? String(vintage.year) : "NV";

  const storageMap = new Map(storages.map((s) => [s.id, s]));
  const winemakerMap = new Map(winemakers.map((m) => [m.id, m]));

  const currentYear = new Date().getFullYear();
  const drinkingStatus = formatDrinkingStatus(
    vintage.drinkFrom,
    vintage.drinkUntil,
    currentYear,
  );

  function getStorageHierarchy(storageId: number | null): string[] {
    return getStorageAncestry(storageId, storageMap).map((s) => s.name);
  }

  const vintageBottles = bottles
    .filter((b) => b.vintageId === vintage.id)
    .sort((a, b) => {
      if (a.status === "stored" && b.status !== "stored") return -1;
      if (a.status !== "stored" && b.status === "stored") return 1;
      return a.status.localeCompare(b.status);
    });

  const activeBottles = vintageBottles.filter(isActiveBottle);
  const pastBottles = vintageBottles.filter((b) => !isActiveBottle(b));

  const maker = wine ? winemakerMap.get(wine.wineMakerId) : undefined;

  function renderBottle(bottle: Bottle) {
    return (
      <BottleListItem
        key={bottle.id}
        bottle={bottle}
        wineName={wineName}
        wineYear={yearLabel}
        winemakerName={maker?.name ?? ""}
        storageHierarchy={getStorageHierarchy(bottle.storageId)}
        wineType={wine?.type as WineType | undefined}
        drinkingStatus={drinkingStatus}
        onPress={() => router.push(`/bottles/${bottle.id}`)}
        swipeable
      />
    );
  }

  return (
    <SafeAreaView style={commonStyles.screenContainer} edges={["top"]}>
      <ScreenHeader
        title={`${wineName} ${yearLabel}`}
        showBack
        actions={[
          {
            icon: "pencil-outline",
            onPress: () => router.push(`/vintages/${id}/edit`),
          },
        ]}
      />
      <ScrollView contentContainerStyle={commonStyles.detailScrollContent}>
        <VintageDetailsCard
          vintageId={vintage.id}
          onPress={wine ? () => router.push(`/wines/${wine.id}`) : undefined}
        />

        <View style={styles.section}>
          <Text variant="titleSmall" style={styles.heading}>
            Bottles ({activeBottles.length})
          </Text>
          <View style={styles.bottlesCard}>
            {activeBottles.length === 0 ? (
              <Text style={styles.empty}>
                {pastBottles.length > 0
                  ? "No bottles left"
                  : "No bottles for this vintage"}
              </Text>
            ) : (
              activeBottles.map(renderBottle)
            )}
          </View>
        </View>

        {pastBottles.length > 0 && (
          <View style={styles.section}>
            <Text variant="titleSmall" style={styles.heading}>
              Past bottles ({pastBottles.length})
            </Text>
            <View style={styles.bottlesCard}>
              {pastBottles.map(renderBottle)}
            </View>
          </View>
        )}

        <VintageTastingNotesList vintage={vintage} />

        <View style={styles.section}>
          <Text variant="titleSmall" style={styles.heading}>
            Images
          </Text>
          <View style={styles.imagesCard}>
            <ImageGallery vintageId={vintage.id} />
          </View>
          <ImageUpload vintageId={vintage.id} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
