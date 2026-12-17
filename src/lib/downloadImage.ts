import type { CropRegion, LumeoImage } from "../types";

function clickLink(href: string, fileName: string, newTab = false) {
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  if (newTab) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * Downloads the full-resolution original (`image.url`, never `thumbUrl`) under its `fileName`.
 * Fetched as a blob first because browsers ignore the `download` attribute on cross-origin links
 * (e.g. a CDN) and would just navigate to the image instead. If that fetch fails — typically a
 * CDN without CORS headers — it falls back to opening the original in a new tab so the user can
 * still save it from there.
 */
export async function downloadOriginalImage(image: LumeoImage): Promise<void> {
  try {
    const response = await fetch(image.url);
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    const objectUrl = URL.createObjectURL(await response.blob());
    clickLink(objectUrl, image.fileName);
    // Revoked a moment later rather than immediately — some browsers start the download
    // asynchronously after the click and would otherwise find the URL already gone.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    clickLink(image.url, image.fileName, true);
  }
}

/** The only output types `canvas.toBlob` actually encodes; anything else is written as JPEG. */
const ENCODABLE_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
const FALLBACK_MIME_TYPE = "image/jpeg";
const JPEG_QUALITY = 0.92;

function loadImageElement(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const element = new Image();
    if (crossOrigin) element.crossOrigin = crossOrigin;
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error(`Image could not be loaded: ${src}`));
    element.src = src;
  });
}

interface SourceImage {
  element: HTMLImageElement;
  /** Frees the blob URL the element was loaded from, when there was one. */
  release: () => void;
}

/**
 * Loads the original into an `<img>` the canvas is allowed to export from. Fetching to a blob
 * first is the reliable path: a `blob:` URL counts as same-origin, so the canvas is never
 * tainted. The `crossOrigin` attempt is only a fallback for a host that blocks `fetch` but does
 * serve images with CORS headers; without either, cropping client-side is impossible and this
 * rejects.
 */
async function loadSourceImage(url: string): Promise<SourceImage> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    const objectUrl = URL.createObjectURL(await response.blob());
    try {
      return { element: await loadImageElement(objectUrl), release: () => URL.revokeObjectURL(objectUrl) };
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  } catch {
    return { element: await loadImageElement(url, "anonymous"), release: () => {} };
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Maps the crop's stored coordinates onto the pixels actually loaded. The region was measured
 * against `crop.originalWidth`/`originalHeight` (falling back to `LumeoImage.width`/`height`), so
 * a host serving the "original" at a different size still gets the right box.
 */
function sourceRect(crop: CropRegion, image: LumeoImage, element: HTMLImageElement) {
  const naturalWidth = element.naturalWidth;
  const naturalHeight = element.naturalHeight;
  const measuredWidth = crop.originalWidth ?? image.width ?? naturalWidth;
  const measuredHeight = crop.originalHeight ?? image.height ?? naturalHeight;
  const scaleX = measuredWidth > 0 ? naturalWidth / measuredWidth : 1;
  const scaleY = measuredHeight > 0 ? naturalHeight / measuredHeight : 1;

  const x = clamp(Math.round(crop.x * scaleX), 0, Math.max(0, naturalWidth - 1));
  const y = clamp(Math.round(crop.y * scaleY), 0, Math.max(0, naturalHeight - 1));
  return {
    x,
    y,
    width: clamp(Math.round(crop.width * scaleX), 1, naturalWidth - x),
    height: clamp(Math.round(crop.height * scaleY), 1, naturalHeight - y),
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Cropped image could not be encoded"))),
      mimeType,
      mimeType === "image/png" ? undefined : JPEG_QUALITY,
    );
  });
}

/** "Manşet 16:9" → "manset-16-9". Dotless ı has no decomposed form, so it's mapped by hand. */
function slugify(value: string): string {
  return value
    .replace(/ı/g, "i")
    .replace(/İ/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cropFileName(image: LumeoImage, crop: CropRegion, mimeType: string): string {
  const dot = image.fileName.lastIndexOf(".");
  const base = dot > 0 ? image.fileName.slice(0, dot) : image.fileName;
  return `${base}-${slugify(crop.name || "") || "crop"}.${ENCODABLE_EXTENSIONS[mimeType]}`;
}

/**
 * Downloads **only** the cropped region of the original — same idea as `downloadOriginalImage`,
 * but the pixels outside `crop` never make it into the file. The crop is cut client-side on a
 * canvas at the original's own resolution (no resizing), keeping `image.mimeType` when the
 * browser can encode it, and saved as `<fileName>-<crop name>.<ext>`.
 *
 * Rejects when the original can't be read into an exportable canvas (a CDN with no CORS headers)
 * — there is no "open in a new tab" fallback here, since a tab would only ever show the uncropped
 * original.
 */
export async function downloadCroppedImage(image: LumeoImage, crop: CropRegion): Promise<void> {
  const { element, release } = await loadSourceImage(image.url);
  try {
    const rect = sourceRect(crop, image, element);
    const canvas = document.createElement("canvas");
    canvas.width = rect.width;
    canvas.height = rect.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D context is unavailable");
    context.drawImage(element, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);

    const mimeType =
      image.mimeType && ENCODABLE_EXTENSIONS[image.mimeType] ? image.mimeType : FALLBACK_MIME_TYPE;
    const objectUrl = URL.createObjectURL(await canvasToBlob(canvas, mimeType));
    clickLink(objectUrl, cropFileName(image, crop, mimeType));
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } finally {
    release();
  }
}
