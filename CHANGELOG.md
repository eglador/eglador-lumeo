# Changelog

All notable changes to `eglador-lumeo`. Versions follow [semantic versioning](https://semver.org);
while the package is pre-1.0, every release is published as a patch bump.

> Entries before 0.1.22 were reconstructed from git history after the fact — dates are the commit
> dates of each version bump, not necessarily the npm publish dates.

## 0.1.22 — 2026-12-17

### Added

- The crop preview that opens when hovering a crop badge in the gallery is now interactive: the
  pointer can move onto the preview itself without it closing, and it carries its own download
  button that saves **only** that cropped region as `<fileName>-<crop name>.<ext>`. The crop is
  cut client-side on a canvas at the original's own resolution (no resizing), scaled through
  `CropRegion.originalWidth`/`originalHeight`, keeping `LumeoImage.mimeType` when the browser can
  encode it (PNG/JPEG/WebP, otherwise JPEG). Needs CORS headers on the original, like the existing
  original-image download — but with no new-tab fallback, since a tab could only ever show the
  uncropped original.
- `messages.downloadCrop(name)` — label for that button, in both locales.

### Changed

- Clicking a crop badge now toggles its preview instead of opening the image popup, so the preview
  and its download button are reachable on touch screens, which never hover.
- The preview is rendered in a portal (it holds a button, which may not be nested inside the
  gallery item's own `<button>`), flips below the badge when there's no room above, stays inside
  the viewport, and no longer overflows for tall/portrait crops.

### Fixed

- The hover preview now maps crop coordinates through `CropRegion.originalWidth`/`originalHeight`
  — the same basis the crop download uses — so it shows the right region even when the API serves
  the original at a different size than the crop was measured against.

## 0.1.21 — 2026-11-06

- `LumeoImage.thumbUrl`: optional small preview used by the gallery grid/list and mini-viewer
  thumbnails instead of the full-size `url`.

## 0.1.20 — 2026-11-03

- Groundwork for `thumbUrl` across the gallery and viewer components.

## 0.1.19 — 2026-10-14

- `CropRegion.originalWidth`/`originalHeight`, filled in on save so the backend can scale a stored
  region to whatever size it serves the original at.

## 0.1.18 — 2026-08-24

- `CropBadge`: gallery items show a badge per saved crop region, with a hover preview of the
  cropped area, in both grid and detail views.

## 0.1.17 — 2026-08-21

- Inline-image popup behavior and its description clarified.

## 0.1.16 — 2026-08-20

- `config.inlineImageBadgeLabel`: a distinct gallery badge for images whose `imageType` is
  `"InlineImage"`.

## 0.1.15 — 2026-08-20

- Maintenance release.

## 0.1.14 — 2026-08-03

- `config.onActionResult`: every upload/save/delete reports success, HTTP status and a message
  parsed from the response, for the host app's own toasts.

## 0.1.13 — 2026-08-03

- Crop regions resolve their usage type through the enclosing group more reliably.

## 0.1.12 — 2026-08-03

- Crop handling refactored for clarity.

## 0.1.11 — 2026-08-03

- Crop regions coming back from the API are normalized with unique ids.

## 0.1.10 — 2026-08-03

- Crop regions missing a `color` get one backfilled; region matching improved.

## 0.1.9 — 2026-08-02

- `LumeoRequiredStatus` component for rendering required usage types, plus its localized strings.

## 0.1.8 — 2026-08-01

- Required usage types: `checkRequiredImageTypes()` / `useRequiredImageTypes()`, and an image-list
  subscription so status stays in step across components.

## 0.1.7 — 2026-08-01

- `config.headers`: static or lazily resolved headers (e.g. an `Authorization` token) sent on
  every request.

## 0.1.6 — 2026-08-01

- Maintenance release.

## 0.1.5 — 2026-07-31

- Unique key generation for usage types (`imageTypeKey`).

## 0.1.4 — 2026-07-31

- Upload files are sent under `files[]` rather than `files`, for PHP-style backends.

## 0.1.3 — 2026-07-31

- `typeId` on usage types and crop regions, as a backend-side identifier.

## 0.1.2 — 2026-07-31

- Maintenance release.

## 0.1.1 — 2026-07-03

- Crop studio functionality and UI reworked; repository links corrected.

## 0.1.0 — 2026-07-02

- First release: drag & drop upload, gallery with grid/detail views, usage-type tagging, crop
  studio and size presets, mini corner viewer, EN/TR localization.
