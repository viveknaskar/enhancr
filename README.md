# Enhancr

![Visitors](https://visitor-badge.laobi.icu/badge?page_id=viveknaskar.enhancr) ![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg) [![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-pink?logo=github)](https://github.com/sponsors/viveknaskar)

![enhancr](public/og-image.svg)

A browser-based image editor with four dedicated modes: Edit, Convert, Reduce, and Split, all running locally in your browser with no uploads and no server.

**Live demo:** https://viveknaskar.github.io/enhancr/

---

## Screenshots

| | Desktop | Mobile |
|---|---|---|
| **Editing a photo** | ![Editing a photo on desktop](docs/screenshot-desktop.png) | ![Editing a photo on mobile](docs/screenshot-mobile.png) |
| **Hiding a face and a number plate** | ![Hiding areas of a photo on desktop](docs/screenshot-hide-desktop.png) | ![Hiding areas of a photo on mobile](docs/screenshot-hide-mobile.png) |
| **Reducing several at once** | ![Reducing several images on desktop](docs/screenshot-batch-desktop.png) | ![Reducing several images on mobile](docs/screenshot-batch-mobile.png) |

---

## Modes

| Mode | What it does |
|---|---|
| **Edit** | Full editing suite — color adjustments, detail filters, crop, resize, rotate, and flip |
| **Convert** | Convert an image to a different format (JPG, PNG, WebP, AVIF), with an estimate of the new file size |
| **Reduce** | Shrink file size by tuning format, quality, and dimensions together, with a before-and-after size comparison and a preview of the compressed result. Or set a file size to stay under, and Enhancr finds the quality |
| **Split** | Divide an image into equal pieces (columns, rows, or a grid), downloaded together as one ZIP file |

---

## Features

| Category | Controls |
|---|---|
| Color Adjustments | Brightness, Contrast, Saturation (0–200%), Highlights, Shadows, Temperature (−100 to +100), Sepia, Grayscale (0–100%) |
| Detail | Sharpen, Noise Reduction, Blur |
| Transform | Rotate 90° left/right, Flip horizontal/vertical, Straighten (±45°, zooming in so no corners are left empty) |
| Crop | Interactive crop box with 8 handles and rule-of-thirds grid, aspect ratios (Original, 1:1, 4:5, 2:3, 9:16, 3:2, 16:9), works on touch screens |
| Resize | Custom dimensions (px or %), 25/50/75/100% shortcuts, size presets (4K, 1080p, 720p, social posts, link preview, profile picture), Fit / Stretch / Fill modes, Keep Proportions lock, a warning when enlarging |
| Export | Format (Auto / JPG / PNG / WebP / AVIF), quality, custom filename, background color. AVIF uses the browser's encoder where there is one, and otherwise a bundled WebAssembly encoder that loads only when needed |

- **Real-time preview** — filters, transforms, and crop overlay update instantly
- **Visual crop tool** — drag the crop box to position, drag handles to resize; the area outside the selection is dimmed and a live pixel-dimension label updates as you adjust
- **Touch & mobile support** — all crop handles and drag interactions work on touchscreens using pointer events
- **Mobile layout** — on small screens the image stays pinned at the top, a Transform / Color / Detail / Export switch picks one panel at a time, and Undo, Redo, and Download sit in a bar at the bottom within reach of a thumb
- **Per-control reset** — a ↺ button appears next to any slider you change and resets just that control back to its default, without affecting anything else
- **Undo / Redo** — step back and forward through your edit history (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z)
- **Preview matches the download** — the preview and the export share one renderer; in browsers whose canvas ignores CSS filters, the same filters are applied in pixel code, off the main thread for full-size exports
- **Noise reduction off the main thread** — runs in a Web Worker so the UI never freezes
- **Smart export format** — PNG/WebP/GIF/AVIF inputs export as PNG (preserves transparency); JPEG inputs export as JPEG with adjustable quality
- **Drag, paste, or browse** — drop images in the upload zone, paste with Ctrl/Cmd+V, or click to browse
- **Hide an area** — cover, pixelate, or blur faces, number plates, and addresses. Boxes stay adjustable until you download, and are applied to the pixels before every other edit
- **iPhone photos** — opens HEIC in every browser, using the browser's own support where there is one and otherwise a decoder that loads only when needed
- **Several images at once** — open up to 50 and convert or reduce them all with the same settings, downloaded as one ZIP. If one can't be converted, the rest carry on and the list says why
- **Copy the result** — in Edit, copy the finished image as PNG with the Copy button or Ctrl/Cmd+C
- **Remembers your settings** — each mode's format and the Reduce size limit are kept in your browser for the next visit
- **Protects unsaved edits** — Enhancr asks before an edited image is replaced, and the browser asks before the tab closes
- **Private** — images never leave your device, and downloads leave out the original's location and camera details

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Usage

1. **Upload** — drag and drop or paste an image, or click the upload zone (JPEG, PNG, WebP, GIF, AVIF, HEIC; TIFF in Safari only)
2. **Pick a mode** — choose Edit, Convert, Reduce, or Split in the header
3. **Edit** — move the sliders to tune brightness, contrast, saturation, sharpness, noise reduction, and blur; use the ↺ button next to a changed slider to reset it
4. **Crop** — click **Crop…** in the Transform panel, drag the handles to select a region (touch supported), optionally pick an **Aspect Ratio**, then click **Apply**
5. **Transform** — rotate or flip the image using the buttons in the Transform panel
6. **Resize** — enable resize, set target dimensions (px or %), and choose Fit, Stretch, or Fill
7. **Convert** — switch to Convert mode, pick the target format, and download
8. **Reduce** — switch to Reduce mode, adjust quality and dimensions to hit a smaller file size, or choose **File Size** and type a limit such as 500 KB, then download; the preview shows the compressed result, and holding **Compare** shows full quality
9. **Split** — switch to Split mode, choose rows/columns, and download all pieces in one ZIP file
10. **Export** — choose format, set JPEG quality and background color if needed, enter a filename, then click **Download** in the header (for example **Download JPG**)

> On mobile, use the **Transform / Color / Detail / Export** switch below the image to change panels.

## Tech Stack

- [React 18](https://react.dev) + [TypeScript](https://www.typescriptlang.org)
- [Vite](https://vitejs.dev)
- [Tailwind CSS](https://tailwindcss.com)
- [Lucide React](https://lucide.dev) icons
- Canvas API for full-resolution, single-pass export (crop + resize + rotate + filter in one `drawImage` call)
- Web Workers API for off-thread noise reduction
- Pointer Events API for unified mouse and touch interaction

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on reporting bugs, requesting features, and submitting pull requests.

## License

MIT © 2026 Vivek Naskar

## Third-Party Software

HEIC photos are decoded with [libheif](https://github.com/strukturag/libheif), through [libheif-js](https://github.com/catdad-experiments/libheif-js) 1.23.7. It is licensed under the GNU Lesser General Public License, version 3. Enhancr serves it unmodified, in separate files that can be replaced. See the [licence](public/licenses/libheif.txt).
