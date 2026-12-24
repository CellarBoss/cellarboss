import { useRouter } from "next/navigation";
import { Calendar } from "lucide-react";
import { IconButton } from "./IconButton";

/** Number of vintages of a wine, linking to the wine page that lists them. */
export function WineVintagesButton({
  wineId,
  count,
}: {
  wineId: number;
  count: number;
}) {
  const router = useRouter();

  return (
    <IconButton
      icon={Calendar}
      tooltip="View Vintages"
      count={count}
      onClick={() => router.push(`/wines/${wineId}`)}
    />
  );
}
