import { CalendarRange } from "lucide-react";
import { IconButton } from "./IconButton";

type VintageButtonProps = {
  count: number;
  onClick: () => void;
};
export function VintageButton({ count, onClick }: VintageButtonProps) {
  return (
    <IconButton
      icon={CalendarRange}
      tooltip="Add vintage"
      count={count}
      onClick={onClick}
    />
  );
}
