import { useRouter } from "next/navigation";
import { BottleWine } from "lucide-react";
import type { WineDetail } from "@cellarboss/types";
import { ACTIVE_BOTTLE_STATUSES } from "@cellarboss/validators/constants";
import { IconButton } from "./IconButton";

type BottleButtonProps = {
  onClick: () => void;
};
export function BottleButton({ onClick }: BottleButtonProps) {
  return (
    <IconButton icon={BottleWine} tooltip="Add bottle" onClick={onClick} />
  );
}

/** Active bottles across all vintages of a wine, linking to the filtered list. */
export function WineBottlesButton({ wine }: { wine: WineDetail }) {
  const router = useRouter();
  const count = ACTIVE_BOTTLE_STATUSES.reduce(
    (total, status) => total + wine.bottles[status],
    0,
  );

  return (
    <IconButton
      icon={BottleWine}
      tooltip="View Bottles"
      count={count}
      onClick={() =>
        router.push(
          `/bottles?wineId=${wine.id}&status=${ACTIVE_BOTTLE_STATUSES.join(",")}`,
        )
      }
    />
  );
}
