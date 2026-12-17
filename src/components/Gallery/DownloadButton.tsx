import { useState } from "react";
import { Download } from "lucide-react";
import { downloadCroppedImage, downloadOriginalImage } from "../../lib/downloadImage";
import type { CropRegion, LumeoImage } from "../../types";

export interface DownloadButtonProps {
  image: LumeoImage;
  label: string;
  className?: string;
  /**
   * When set, only this region of the original is downloaded (cut client-side on a canvas) —
   * instead of the whole image. Used by `CropBadge`'s hover preview.
   */
  crop?: CropRegion;
  /** "sm" is the compact variant that fits inside the crop preview's toolbar. */
  size?: "md" | "sm";
}

/** Kept as whole classes (never interpolated) so Tailwind's source scan still sees them. */
const BOX_CLASS: Record<"md" | "sm", string> = {
  md: "lumeo:h-8 lumeo:w-8",
  sm: "lumeo:h-6 lumeo:w-6",
};
const ICON_SIZE: Record<"md" | "sm", number> = { md: 15, sm: 12 };

/**
 * Downloads the image's full-size original (`url`, not the gallery's `thumbUrl`), or just one
 * crop region of it when `crop` is passed. Rendered as a sibling of the gallery item's own
 * `<button>` (never nested inside it — invalid HTML), so its click never opens the image popup.
 */
export function DownloadButton({ image, label, className = "", crop, size = "md" }: DownloadButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <button
      type="button"
      title={label}
      aria-label={`${label}: ${image.fileName}`}
      disabled={isDownloading}
      onClick={() => {
        setHasFailed(false);
        setIsDownloading(true);
        const task = crop ? downloadCroppedImage(image, crop) : downloadOriginalImage(image);
        // Only the cropped path can actually reject (a canvas it may not export from); the
        // red icon is the single hint the user gets, since the package owns no error UI.
        task.catch(() => setHasFailed(true)).finally(() => setIsDownloading(false));
      }}
      className={`lumeo:inline-flex ${BOX_CLASS[size]} lumeo:items-center lumeo:justify-center lumeo:rounded-sm lumeo:border lumeo:border-zinc-200 lumeo:bg-white/90 lumeo:text-zinc-600 lumeo:shadow-xs lumeo:transition lumeo:hover:bg-white lumeo:hover:text-zinc-900 lumeo:focus-visible:outline-none lumeo:focus-visible:ring-2 lumeo:focus-visible:ring-zinc-900/20 lumeo:disabled:cursor-wait lumeo:disabled:opacity-60 ${className}`}
    >
      <Download
        size={ICON_SIZE[size]}
        className={`${isDownloading ? "lumeo:animate-pulse" : ""} ${hasFailed ? "lumeo:text-red-600" : ""}`}
      />
    </button>
  );
}
