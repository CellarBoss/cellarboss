import { Button } from "@/components/ui/button";
import { Undo2 } from "lucide-react";

type ResetButtonProps = {
  isProcessing: boolean;
  form: { reset: () => void };
};
export function ResetButton({ isProcessing, form }: ResetButtonProps) {
  return (
    <Button
      type="button"
      size="lg"
      variant="outline"
      disabled={isProcessing}
      onClick={() => form.reset()}
      className="cursor-pointer"
    >
      <Undo2 />
      Reset
    </Button>
  );
}
