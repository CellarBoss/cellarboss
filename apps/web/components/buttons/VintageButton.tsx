import { Calendar } from "lucide-react";
import { IconButton } from "./IconButton";

type VintageButtonProps = {
  count: number;
  onClick: () => void;
};
export function VintageButton({ count, onClick }: VintageButtonProps) {
  return (
    <IconButton
      icon={Calendar}
      tooltip="Add vintage"
      count={count}
      onClick={onClick}
    />
  );
}
