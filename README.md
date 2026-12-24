> **Independent Nimi adaptation** of [CyberTimon/RapidRAW](https://github.com/CyberTimon/RapidRAW)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# RapidRAW (Nimi App)

Local-first non-destructive photo darkroom workstation adapted from [CyberTimon/RapidRAW](https://github.com/CyberTimon/RapidRAW) (`AGPL-3.0`, upstream baseline commit `1443ffd`) for Nimi `managed-web` and `web` carriers.

## Architecture

- **Real Per-Pixel Canvas Pipeline (`src/core/develop.ts`)**: Exposure (EV), Contrast, Highlights, Shadows, Temperature (K), Tint, Vibrance, Saturation, Clarity/Sharpen (3×3 local micro-contrast), Film Grain, Radial Vignette, and 3-Point Tone Curve LUT running directly over `ImageData`.
- **Live 64-Bin RGB + Luminance Histogram (`src/core/histogram.ts`)**: Computed directly from the developed pixel buffer on every adjustment change with clipping telemetry.
- **Built-in HDR Samples & Local Photo Import (`src/core/samples.ts`)**: Four procedural high-dynamic-range scenes (*Alpine Golden Hour*, *Tokyo Rain Neon*, *Nordic Fjord Fog*, *Warm Ceramic Portrait*) plus drag-and-drop PNG/JPEG/WebP import and 1-click PNG/JPEG export.
- **Presets & Interchange (`src/core/presets.ts`)**: Five curated film & editorial presets plus Lightroom/Camera Raw-compatible `.xmp` and JSON export/import persisted in `localStorage`.
- **Non-Intrusive Nimi v2 Integration (`src/nimi/`)**:
  - Sibling `<nimi-shell app-id="io.github.nimiplatform.rapidraw"></nimi-shell>` in `index.html`.
  - On-demand `darkroom_colorist` (`text.generate`) drawer with embedded `<nimi-model-pill slot-id="darkroom_colorist">`.
  - Cross-app `io.github.nimiplatform.rapidraw.presets.v1` provider exposing `presets.list` and `presets.create`.

## Development Commands

```bash
pnpm install
pnpm exec nimi-app sync
pnpm run dev:renderer      # Vite dev server on http://127.0.0.1:4510
pnpm run typecheck         # TypeScript check
pnpm test                  # Vitest suite
pnpm run build             # managed-web carrier -> dist/renderer
pnpm run build:web         # web carrier -> dist-web
pnpm exec nimi-app check --json
pnpm exec nimi-app pack --target desktop-universal --json
```

## License

Preserved upstream **GNU Affero General Public License v3.0 (AGPL-3.0)** — see `LICENSE`.
