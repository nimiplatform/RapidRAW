# RapidRAW — Non-Destructive Darkroom Workstation

RapidRAW is a fast, local-first non-destructive photo darkroom workstation adapted from the open-source RapidRAW project. Develop your own PNG, JPEG, or WebP photographs—or explore four built-in high-dynamic-range studio and landscape sample scenes—using a live per-pixel canvas develop pipeline, a real-time 64-bin RGB and luminance histogram, interactive Before/After split-wipe comparison, curated film presets, virtual copies, history stacks, `.xmp`/JSON preset interchange, and an optional **AI Darkroom Colorist** powered on demand by Nimi Runtime.

## First Steps

1. **Start developing immediately without signing in** — RapidRAW opens directly into the darkroom workstation with four richly rendered high-dynamic-range sample photographs (*Alpine Golden Hour*, *Tokyo Rain Neon*, *Nordic Fjord Fog*, and *Warm Ceramic Portrait*) on the bottom filmstrip. No account, remote server, or Nimi sign-in is required for any photo development, histogram inspection, preset, or export workflow.
2. **Drag develop sliders and watch the live canvas and RGB histogram respond** — Adjust Exposure (`-3.0` to `+3.0 EV`), Contrast, Highlights, Shadows, Temperature (`2500K`–`10000K`), Tint, Vibrance, Saturation, Clarity/Sharpen, Film Grain, Vignette, and the 3-Point Tone Curve (Blacks, Midtones, Whites). Double-click any slider label to reset that control individually.
3. **Drop your own photos and compare Before vs. After** — Drop a local PNG, JPEG, or WebP file onto the darkroom canvas (or click **Open Photo**) to develop it locally in your browser. Toggle **Split Compare** to drag a live Before/After wipe divider across the frame, create **Virtual Copies** to test alternate grades side-by-side, and click **Export** to save a developed PNG or JPEG.
4. **Apply curated film presets or import/export `.xmp` and JSON** — Switch between *Portra 400 Warm*, *Velvia Vivid*, *Ilford HP5 B&W*, *CineStill 800T*, and *Matte Editorial*, save custom looks as presets, or exchange Lightroom/Camera Raw-compatible `.xmp` and JSON preset files.

## On-Demand AI Darkroom Colorist (Nimi Runtime)

Click **AI Colorist** in the top toolbar whenever you want an AI colorist to translate a visual mood or film-stock brief into concrete darkroom parameters using your connected Nimi Runtime:

- **Describe Any Mood or Film Look** — Type a look brief (or load the built-in sample brief) and generate a structured grading recipe covering Exposure, Contrast, Highlights, Shadows, Temperature, Tint, Vibrance, Saturation, Clarity, Vignette, Grain, Tone Curve, and colorist notes.
- **One-Click Apply & Save Preset** — Click **Apply Look & Save Preset** to immediately re-develop the live canvas and RGB histogram, record the step in your History stack, and save the look to your Presets library.
- **Model Selection Inside the Drawer** — Choose or switch models for the `darkroom_colorist` slot directly inside the AI Colorist drawer via the embedded Nimi model selector. If Nimi is disconnected or unconfigured, clicking **Generate Look** opens Nimi Center for setup while keeping all your local photos, slider edits, and custom presets intact.

## Cross-App Presets Integration

When connected to Nimi Runtime, RapidRAW passively provides the local integration `io.github.nimiplatform.rapidraw.presets.v1` with two operations:

- `presets.list` — Lists built-in and custom darkroom presets (with optional category and search query filters).
- `presets.create` — Creates and persists a new clamped darkroom look preset directly into your RapidRAW presets library.

## Data Storage & Privacy

- All image pixel processing, histogram calculations, and PNG/JPEG exports happen 100% locally in your browser. Uploaded images are never transmitted over the network.
- Custom presets, per-photo non-destructive adjustment states, virtual copies, ratings, and history stacks are stored locally in browser `localStorage` or exported on demand as `.xmp`, `.json`, `.png`, or `.jpg` files.
- RapidRAW makes zero direct external network requests and collects zero telemetry.
- When you explicitly invoke the optional **AI Darkroom Colorist**, only your text mood brief, active photo EXIF summary, and aggregate histogram statistics (not raw image pixels) are sent to your configured Nimi Runtime model slot (`darkroom_colorist`).

## Limitations

- This standalone local-first web and managed-web edition operates on standard browser-decodable image formats (PNG, JPEG, WebP) and synthetic HDR samples rather than decoding native camera RAW sensor containers (`.CR3`, `.NEF`, `.ARW`, `.DNG`) via native LibRaw/WGPU desktop drivers.
- Clearing browser site storage removes custom presets and unsaved edit states unless you have exported your presets as `.xmp` or `.json`. Very large user-dropped photos may exceed browser `localStorage` quotas and remain in-memory for the current session while adjustments and presets stay persisted.

## Help & Upstream Project

- [Nimi fork](https://github.com/nimiplatform/RapidRAW) · [Report an issue](https://github.com/nimiplatform/nimi/issues)
- Upstream RapidRAW project (AGPL-3.0 License): https://github.com/CyberTimon/RapidRAW
- Upstream RapidRAW homepage: https://www.getrapidraw.com
