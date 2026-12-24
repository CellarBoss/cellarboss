import { useRouter } from "next/navigation";
import { BottleWine, Plus } from "lucide-react";
import type { WineDetail } from "@cellarboss/types";
import { countActiveBottles } from "@cellarboss/common/bottles";
import { ACTIVE_BOTTLE_STATUSES } from "@cellarboss/validators/constants";
import { IconButton } from "./IconButton";

type BottleButtonProps = {
  onClick: () => void;
};
export function BottleButton({ onClick }: BottleButtonProps) {
  return <IconButton icon={Plus} tooltip="Add bottle" onClick={onClick} />;
}

/** Active bottles across all vintages of a wine, linking to the filtered list. */
export function WineBottlesButton({ wine }: { wine: WineDetail }) {
  const router = useRouter();

  return (
    <IconButton
      icon={BottleWine}
      tooltip="View Bottles"
      count={countActiveBottles(wine.bottles)}
      onClick={() =>
        router.push(
          `/bottles?wineId=${wine.id}&status=${ACTIVE_BOTTLE_STATUSES.join(",")}`,
        )
      }
    />
  );
}
