import { CELL } from "./image-cell-class";
import { LoadingText } from "@/components/page/LoadingText";

export function ImageLoadingCell() {
  return (
    <div className={CELL}>
      <LoadingText />
    </div>
  );
}
