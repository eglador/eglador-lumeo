import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Crop } from "lucide-react";
import { DownloadButton } from "./DownloadButton";
import type { CropRegion, LumeoImage } from "../../types";

export interface CropBadgeProps {
  image: LumeoImage;
  crop: CropRegion;
  /** Full className for the visible label pill — lets GridView/DetailView keep their own look. */
  labelClassName: string;
  iconSize?: number;
  /** Title/aria-label for the preview's download button — `messages.downloadCrop(crop.name)`. */
  downloadLabel: string;
}

const PREVIEW_MAX_WIDTH = 200;
const PREVIEW_MAX_HEIGHT = 220;
/** Keeps the toolbar readable under a very narrow (portrait) crop preview. */
const MIN_POPUP_WIDTH = 132;
/** Height of the toolbar row, used only to decide whether the popup fits above the badge. */
const TOOLBAR_HEIGHT = 30;
const ANCHOR_GAP = 6;
const VIEWPORT_MARGIN = 8;
/** Grace period that lets the pointer travel from the badge onto the preview. */
const CLOSE_DELAY_MS = 140;

/**
 * A crop-name badge that shows the actual cropped region on hover, reusing the same
 * CSS background-position/size technique as `TypeCropSelector` — no extra image load.
 *
 * The preview itself is hoverable and carries a download button for that one crop, so it has to
 * live in a portal: the badge sits *inside* the gallery item's `<button>`, where a nested button
 * would be invalid HTML. React still bubbles portal events through the component tree, hence the
 * `stopPropagation` — without it, clicking inside the preview would also open the image popup.
 */
export function CropBadge({ image, crop, labelClassName, iconSize = 9, downloadLabel }: CropBadgeProps) {
  // The crop's coordinates were measured against `originalWidth`/`originalHeight` (falling back
  // to the image's own dimensions) — the same basis `downloadCroppedImage` uses, so the preview
  // and the downloaded file always show the same region.
  const sourceWidth = crop.originalWidth ?? image.width ?? 0;
  const sourceHeight = crop.originalHeight ?? image.height ?? 0;
  const canPreview = sourceWidth > 0 && sourceHeight > 0 && crop.width > 0 && crop.height > 0;
  const [isOpen, setIsOpen] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const open = useCallback(() => {
    cancelClose();
    setIsOpen(true);
  }, [cancelClose]);

  const close = useCallback(() => {
    cancelClose();
    closeTimer.current = setTimeout(() => setIsOpen(false), CLOSE_DELAY_MS);
  }, [cancelClose]);

  useEffect(() => cancelClose, [cancelClose]);

  // Measured on open and kept in step while the page moves — `capture` also catches scrolling
  // inside the gallery's own scroll containers, not just the window. A plain effect (not
  // `useLayoutEffect`, which warns during SSR) is enough: nothing is rendered until `anchor` is
  // set, so the popup never appears at a wrong position first.
  useEffect(() => {
    if (!isOpen) {
      setAnchor(null);
      return;
    }
    const measure = () => {
      if (wrapperRef.current) setAnchor(wrapperRef.current.getBoundingClientRect());
    };
    measure();
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [isOpen]);

  const scale = canPreview ? Math.min(PREVIEW_MAX_WIDTH / crop.width, PREVIEW_MAX_HEIGHT / crop.height) : 0;
  const previewWidth = Math.round(crop.width * scale);
  const previewHeight = Math.round(crop.height * scale);
  const popupWidth = Math.max(previewWidth, MIN_POPUP_WIDTH);

  let popupStyle: { left: number; top: number; width: number } | null = null;
  if (anchor) {
    const above = anchor.top - (previewHeight + TOOLBAR_HEIGHT) - ANCHOR_GAP;
    popupStyle = {
      width: popupWidth,
      left: Math.min(
        Math.max(anchor.left, VIEWPORT_MARGIN),
        Math.max(VIEWPORT_MARGIN, window.innerWidth - popupWidth - VIEWPORT_MARGIN),
      ),
      top: above >= VIEWPORT_MARGIN ? above : anchor.bottom + ANCHOR_GAP,
    };
  }

  return (
    <span
      ref={wrapperRef}
      className="lumeo:relative lumeo:inline-flex"
      onMouseEnter={canPreview ? open : undefined}
      onMouseLeave={canPreview ? close : undefined}
    >
      <span
        className={labelClassName}
        // Toggling on click (instead of letting the click reach the gallery item underneath) is
        // what makes the preview — and its download button — reachable on touch screens, which
        // never hover.
        onClick={
          canPreview
            ? (event) => {
                event.preventDefault();
                event.stopPropagation();
                cancelClose();
                setIsOpen((wasOpen) => !wasOpen);
              }
            : undefined
        }
      >
        <Crop size={iconSize} /> {crop.name}
      </span>

      {isOpen &&
        popupStyle &&
        createPortal(
          <span
            className="lumeo-root lumeo:fixed lumeo:z-[70] lumeo:block lumeo:overflow-hidden lumeo:rounded-sm lumeo:border lumeo:border-zinc-200 lumeo:bg-white lumeo:font-sans lumeo:shadow-lg lumeo:animate-fade-in"
            style={popupStyle}
            onMouseEnter={open}
            onMouseLeave={close}
            onClick={(event) => event.stopPropagation()}
          >
            <span
              className="lumeo:mx-auto lumeo:block"
              style={{
                width: previewWidth,
                height: previewHeight,
                backgroundImage: `url(${image.url})`,
                backgroundSize: `${sourceWidth * scale}px ${sourceHeight * scale}px`,
                backgroundPosition: `-${crop.x * scale}px -${crop.y * scale}px`,
              }}
            />
            <span className="lumeo:flex lumeo:items-center lumeo:justify-between lumeo:gap-2 lumeo:border-t lumeo:border-zinc-100 lumeo:px-1.5 lumeo:py-1">
              <span className="lumeo:truncate lumeo:text-[10px] lumeo:text-zinc-500">
                {Math.round(crop.width)}×{Math.round(crop.height)}
              </span>
              <DownloadButton image={image} crop={crop} label={downloadLabel} size="sm" />
            </span>
          </span>,
          document.body,
        )}
    </span>
  );
}
