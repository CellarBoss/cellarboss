import { Badge } from "@/components/ui/badge";

export function BottleCountBadge({ count }: { count: number }) {
  return (
    <Badge variant="secondary">
      {count} {count === 1 ? "bottle" : "bottles"}
    </Badge>
  );
}
