import { Button } from "@/components/ui/button";
import { Link as LinkIcon } from "lucide-react";

type ImportButtonProps = {
  onClick: () => Promise<void>;
};
export function ImportButton({ onClick }: ImportButtonProps) {
  return (
    <Button
      size="lg"
      variant="outline"
      onClick={onClick}
      className="cursor-pointer"
    >
      <LinkIcon /> Import from link
    </Button>
  );
}
