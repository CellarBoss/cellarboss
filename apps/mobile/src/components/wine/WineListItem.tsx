import { View, Pressable, StyleSheet } from "react-native";
import { Text, Icon } from "react-native-paper";
import { useCommonStyles } from "@/styles/common";
import { useAppTheme } from "@/hooks/use-app-theme";
import { WINE_TYPE_COLORS } from "@/lib/constants/wines";
import { countActiveBottles } from "@cellarboss/common";
import type { WineDetail } from "@cellarboss/types";

type WineListItemProps = {
  wine: WineDetail;
  winemakerName: string;
  regionDisplay: string;
  onPress: () => void;
};

export function WineListItem({
  wine,
  winemakerName,
  regionDisplay,
  onPress,
}: WineListItemProps) {
  const commonStyles = useCommonStyles();
  const theme = useAppTheme();
  // Servers up to v0.10.4 don't send bottle counts with wines
  const bottleCount = wine.bottles ? countActiveBottles(wine.bottles) : null;

  const styles = StyleSheet.create({
    row: {
      gap: 12,
    },
    text: {
      flex: 1,
      gap: 2,
    },
    title: {
      flex: 1,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 2,
    },
    detailText: {
      flex: 1,
      color: theme.colors.onSurfaceVariant,
    },
    bottles: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    bottleCount: {
      color: theme.colors.onSurfaceVariant,
    },
  });

  return (
    <Pressable
      testID={`wine-item-${wine.id}`}
      style={commonStyles.listItem}
      onPress={onPress}
    >
      <View style={[commonStyles.listItemRow, styles.row]}>
        <View style={styles.text}>
          <Text
            style={[commonStyles.listItemTitle, styles.title]}
            numberOfLines={1}
          >
            {wine.name}
          </Text>
          {!!winemakerName && (
            <View style={styles.detailRow}>
              <Icon
                source="account-outline"
                size={16}
                color={theme.colors.onSurfaceVariant}
              />
              <Text variant="bodyMedium" style={styles.detailText}>
                {winemakerName}
              </Text>
            </View>
          )}
          {!!regionDisplay && (
            <View style={styles.detailRow}>
              <Icon
                source="earth"
                size={16}
                color={theme.colors.onSurfaceVariant}
              />
              <Text variant="bodyMedium" style={styles.detailText}>
                {regionDisplay}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.bottles}>
          {bottleCount !== null && (
            <Text
              testID={`wine-bottle-count-${wine.id}`}
              variant="titleMedium"
              style={styles.bottleCount}
              accessibilityLabel={`${bottleCount} active ${bottleCount === 1 ? "bottle" : "bottles"}`}
            >
              {bottleCount}
            </Text>
          )}
          <Icon
            source="bottle-wine"
            size={40}
            color={WINE_TYPE_COLORS[wine.type]}
          />
        </View>
      </View>
    </Pressable>
  );
}
