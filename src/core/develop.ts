import type { DevelopAdjustments, PixelBuffer, ToneCurvePoints } from './types';

export const DEFAULT_TONE_CURVE: ToneCurvePoints = Object.freeze({
  black: 0,
  mid: 0,
  white: 0,
});

export const DEFAULT_ADJUSTMENTS: DevelopAdjustments = Object.freeze({
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  temperature: 5500,
  tint: 0,
  vibrance: 0,
  saturation: 0,
  clarity: 0,
  grain: 0,
  vignette: 0,
  toneCurve: DEFAULT_TONE_CURVE,
});

export const ADJUSTMENT_BOUNDS = {
  exposure: { min: -3, max: 3, step: 0.05 },
  contrast: { min: -100, max: 100, step: 1 },
  highlights: { min: -100, max: 100, step: 1 },
  shadows: { min: -100, max: 100, step: 1 },
  temperature: { min: 2500, max: 10000, step: 50 },
  tint: { min: -100, max: 100, step: 1 },
  vibrance: { min: -100, max: 100, step: 1 },
  saturation: { min: -100, max: 100, step: 1 },
  clarity: { min: -100, max: 100, step: 1 },
  grain: { min: 0, max: 100, step: 1 },
  vignette: { min: -100, max: 100, step: 1 },
  toneCurve: { min: -50, max: 50, step: 1 },
} as const;

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clampToneCurve(
  input?: Partial<ToneCurvePoints> | null,
): ToneCurvePoints {
  const b = ADJUSTMENT_BOUNDS.toneCurve;
  return {
    black: Math.round(clampNum(input?.black, b.min, b.max, 0)),
    mid: Math.round(clampNum(input?.mid, b.min, b.max, 0)),
    white: Math.round(clampNum(input?.white, b.min, b.max, 0)),
  };
}

export function clampAdjustments(
  input?: Partial<
    Omit<DevelopAdjustments, 'toneCurve'> & {
      readonly toneCurve?: Partial<ToneCurvePoints> | null;
    }
  > | null,
): DevelopAdjustments {
  if (!input) {
    return {
      ...DEFAULT_ADJUSTMENTS,
      toneCurve: { ...DEFAULT_TONE_CURVE },
    };
  }

  return {
    exposure: roundTo(
      clampNum(
        input.exposure,
        ADJUSTMENT_BOUNDS.exposure.min,
        ADJUSTMENT_BOUNDS.exposure.max,
        DEFAULT_ADJUSTMENTS.exposure,
      ),
      2,
    ),
    contrast: Math.round(
      clampNum(
        input.contrast,
        ADJUSTMENT_BOUNDS.contrast.min,
        ADJUSTMENT_BOUNDS.contrast.max,
        DEFAULT_ADJUSTMENTS.contrast,
      ),
    ),
    highlights: Math.round(
      clampNum(
        input.highlights,
        ADJUSTMENT_BOUNDS.highlights.min,
        ADJUSTMENT_BOUNDS.highlights.max,
        DEFAULT_ADJUSTMENTS.highlights,
      ),
    ),
    shadows: Math.round(
      clampNum(
        input.shadows,
        ADJUSTMENT_BOUNDS.shadows.min,
        ADJUSTMENT_BOUNDS.shadows.max,
        DEFAULT_ADJUSTMENTS.shadows,
      ),
    ),
    temperature: Math.round(
      clampNum(
        input.temperature,
        ADJUSTMENT_BOUNDS.temperature.min,
        ADJUSTMENT_BOUNDS.temperature.max,
        DEFAULT_ADJUSTMENTS.temperature,
      ),
    ),
    tint: Math.round(
      clampNum(
        input.tint,
        ADJUSTMENT_BOUNDS.tint.min,
        ADJUSTMENT_BOUNDS.tint.max,
        DEFAULT_ADJUSTMENTS.tint,
      ),
    ),
    vibrance: Math.round(
      clampNum(
        input.vibrance,
        ADJUSTMENT_BOUNDS.vibrance.min,
        ADJUSTMENT_BOUNDS.vibrance.max,
        DEFAULT_ADJUSTMENTS.vibrance,
      ),
    ),
    saturation: Math.round(
      clampNum(
        input.saturation,
        ADJUSTMENT_BOUNDS.saturation.min,
        ADJUSTMENT_BOUNDS.saturation.max,
        DEFAULT_ADJUSTMENTS.saturation,
      ),
    ),
    clarity: Math.round(
      clampNum(
        input.clarity,
        ADJUSTMENT_BOUNDS.clarity.min,
        ADJUSTMENT_BOUNDS.clarity.max,
        DEFAULT_ADJUSTMENTS.clarity,
      ),
    ),
    grain: Math.round(
      clampNum(
        input.grain,
        ADJUSTMENT_BOUNDS.grain.min,
        ADJUSTMENT_BOUNDS.grain.max,
        DEFAULT_ADJUSTMENTS.grain,
      ),
    ),
    vignette: Math.round(
      clampNum(
        input.vignette,
        ADJUSTMENT_BOUNDS.vignette.min,
        ADJUSTMENT_BOUNDS.vignette.max,
        DEFAULT_ADJUSTMENTS.vignette,
      ),
    ),
    toneCurve: clampToneCurve(input.toneCurve),
  };
}

export function isDefaultAdjustments(adj: DevelopAdjustments): boolean {
  return (
    adj.exposure === 0 &&
    adj.contrast === 0 &&
    adj.highlights === 0 &&
    adj.shadows === 0 &&
    adj.temperature === 5500 &&
    adj.tint === 0 &&
    adj.vibrance === 0 &&
    adj.saturation === 0 &&
    adj.clarity === 0 &&
    adj.grain === 0 &&
    adj.vignette === 0 &&
    adj.toneCurve.black === 0 &&
    adj.toneCurve.mid === 0 &&
    adj.toneCurve.white === 0
  );
}

/**
 * Evaluates the 3-point parametric tone curve at normalized luminance x in [0, 1].
 * - black (-50..+50): lifts matte blacks or deepens toe
 * - mid (-50..+50): adjusts midtone bell around 0.5
 * - white (-50..+50): rolls off or pushes highlight shoulder
 */
export function evaluateToneCurve(x: number, curve: ToneCurvePoints): number {
  const t = Math.min(1, Math.max(0, x));
  const y0 = Math.min(0.32, Math.max(-0.18, (curve.black / 50) * 0.24));
  const y1 = 0.5 + (curve.mid / 50) * 0.22;
  const y2 = 1 + (curve.white / 50) * 0.22;

  // Quadratic Lagrange interpolation through (0, y0), (0.5, y1), (1, y2)
  const l0 = (t - 0.5) * (t - 1) * 2;
  const l1 = t * (t - 1) * -4;
  const l2 = t * (t - 0.5) * 2;
  const out = y0 * l0 + y1 * l1 + y2 * l2;
  return Math.min(1, Math.max(0, out));
}

export function buildToneCurveLut(curve: ToneCurvePoints): Float32Array {
  const lut = new Float32Array(256);
  const isIdentity = curve.black === 0 && curve.mid === 0 && curve.white === 0;
  for (let i = 0; i < 256; i += 1) {
    const x = i / 255;
    lut[i] = isIdentity ? x : evaluateToneCurve(x, curve);
  }
  return lut;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/**
 * Computes luminance-neutral white-balance RGB multipliers from Kelvin (2500..10000)
 * and Tint (-100..+100). 5500K / 0 tint yields exact (1, 1, 1).
 */
export function computeWhiteBalanceGains(
  temperature: number,
  tint: number,
): readonly [number, number, number] {
  // Normalized warmth in roughly [-0.67, +1.0]
  const tempNorm =
    temperature >= 5500
      ? (temperature - 5500) / 4500
      : (temperature - 5500) / 3000;
  const tintNorm = tint / 100;

  let rGain = 1 + tempNorm * 0.34 + tintNorm * 0.14;
  let gGain = 1 + tempNorm * 0.04 - tintNorm * 0.22;
  let bGain = 1 - tempNorm * 0.36 + tintNorm * 0.12;

  // Normalize gains so Rec.709 neutral gray preserves luminance
  const lum = 0.2126 * rGain + 0.7152 * gGain + 0.0722 * bGain;
  if (lum > 0.001) {
    rGain /= lum;
    gGain /= lum;
    bGain /= lum;
  }

  return [rGain, gGain, bGain];
}

/** Deterministic spatial film-grain hash in [-1, +1] so slider drags stay flicker-free. */
function filmGrainNoise(x: number, y: number): number {
  let n = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return (n / 2147483647.5) - 1;
}

/**
 * Real per-pixel non-destructive photo development pipeline.
 * Runs synchronously over any RGBA `PixelBuffer` (`ImageData` or plain `Uint8ClampedArray`)
 * and returns a newly developed buffer without mutating the source pixels.
 */
export function developImageData(
  source: PixelBuffer,
  rawAdjustments: DevelopAdjustments,
  reuseOutput?: Uint8ClampedArray,
): PixelBuffer {
  const adj = clampAdjustments(rawAdjustments);
  const { width, height, data: src } = source;
  const totalPixels = width * height;
  const out =
    reuseOutput && reuseOutput.length === src.length
      ? reuseOutput
      : new Uint8ClampedArray(src.length);

  if (isDefaultAdjustments(adj)) {
    out.set(src);
    return { width, height, data: out };
  }

  const exposureMul = 2 ** adj.exposure;
  const [wbR, wbG, wbB] = computeWhiteBalanceGains(adj.temperature, adj.tint);
  const contrastFactor =
    adj.contrast >= 0
      ? 1 + (adj.contrast / 100) * 0.85
      : 1 + (adj.contrast / 100) * 0.65;
  const highlightsAmt = (adj.highlights / 100) * 0.45;
  const shadowsAmt = (adj.shadows / 100) * 0.48;
  const vibranceAmt = adj.vibrance / 100;
  const satFactor = 1 + adj.saturation / 100;
  const hasToneCurve =
    adj.toneCurve.black !== 0 || adj.toneCurve.mid !== 0 || adj.toneCurve.white !== 0;
  const curveLut = hasToneCurve ? buildToneCurveLut(adj.toneCurve) : null;
  const vignetteAmt = adj.vignette / 100;
  const grainAmt = (adj.grain / 100) * 0.14;
  const invW = width > 1 ? 1 / (width - 1) : 0;
  const invH = height > 1 ? 1 / (height - 1) : 0;

  // Pass 1: Color, exposure, white balance, shadows/highlights, contrast, tone curve, chroma
  for (let y = 0; y < height; y += 1) {
    const ny = y * invH * 2 - 1;
    const ny2 = ny * ny;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      let r = src[idx]! / 255;
      let g = src[idx + 1]! / 255;
      let b = src[idx + 2]! / 255;

      // 1. Exposure (EV) with soft highlight shoulder when boosting
      if (adj.exposure !== 0) {
        r *= exposureMul;
        g *= exposureMul;
        b *= exposureMul;
        if (exposureMul > 1) {
          r = r > 0.85 ? 0.85 + (r - 0.85) / (1 + (r - 0.85) * 1.6) : r;
          g = g > 0.85 ? 0.85 + (g - 0.85) / (1 + (g - 0.85) * 1.6) : g;
          b = b > 0.85 ? 0.85 + (b - 0.85) / (1 + (b - 0.85) * 1.6) : b;
        }
      }

      // 2. White Balance (Kelvin temperature + green/magenta tint)
      if (adj.temperature !== 5500 || adj.tint !== 0) {
        r *= wbR;
        g *= wbG;
        b *= wbB;
      }

      r = clamp01(r);
      g = clamp01(g);
      b = clamp01(b);

      // 3. Shadows & Highlights tonal recovery
      if (adj.shadows !== 0 || adj.highlights !== 0) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const invLuma = 1 - luma;
        const shadowWeight = invLuma * invLuma;
        const highlightWeight = luma * luma;
        const delta = shadowsAmt * shadowWeight * (0.2 + luma * 0.8) + highlightsAmt * highlightWeight;
        r = clamp01(r + delta);
        g = clamp01(g + delta);
        b = clamp01(b + delta);
      }

      // 4. Contrast around 0.5 pivot
      if (adj.contrast !== 0) {
        r = clamp01((r - 0.5) * contrastFactor + 0.5);
        g = clamp01((g - 0.5) * contrastFactor + 0.5);
        b = clamp01((b - 0.5) * contrastFactor + 0.5);
      }

      // 5. 3-Point Tone Curve LUT
      if (curveLut) {
        r = curveLut[Math.round(r * 255)]!;
        g = curveLut[Math.round(g * 255)]!;
        b = curveLut[Math.round(b * 255)]!;
      }

      // 6. Vibrance (adaptive chroma) & Saturation (uniform chroma)
      if (adj.vibrance !== 0 || adj.saturation !== 0) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chroma = maxC - minC;

        let chromaScale = satFactor;
        if (adj.vibrance !== 0) {
          // Protect already-saturated hues and warm skin-tone reds slightly
          const skinDamp = r > g && g > b ? 0.8 : 1.0;
          const vibBoost = 1 + vibranceAmt * (1 - chroma) * skinDamp * 0.9;
          chromaScale *= Math.max(0, vibBoost);
        }

        r = clamp01(luma + (r - luma) * chromaScale);
        g = clamp01(luma + (g - luma) * chromaScale);
        b = clamp01(luma + (b - luma) * chromaScale);
      }

      // 7. Radial Vignette
      if (adj.vignette !== 0) {
        const nx = x * invW * 2 - 1;
        const dist2 = Math.min(2, nx * nx + ny2);
        const radial = Math.max(0, dist2 - 0.28) / 1.72;
        const vigMul = Math.max(0.08, 1 + vignetteAmt * radial * radial * 0.95);
        r = clamp01(r * vigMul);
        g = clamp01(g * vigMul);
        b = clamp01(b * vigMul);
      }

      // 8. Deterministic 35mm Film Grain weighted toward midtones
      if (adj.grain > 0) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const midWeight = 0.28 + 3.2 * luma * (1 - luma);
        const n = filmGrainNoise(x, y) * grainAmt * midWeight;
        r = clamp01(r + n);
        g = clamp01(g + n);
        b = clamp01(b + n);
      }

      out[idx] = Math.round(r * 255);
      out[idx + 1] = Math.round(g * 255);
      out[idx + 2] = Math.round(b * 255);
      out[idx + 3] = src[idx + 3]!;
    }
  }

  // Pass 2: Spatial 3x3 Unsharp Mask / Micro-Contrast Clarity when clarity !== 0
  if (adj.clarity !== 0 && width >= 3 && height >= 3) {
    const strength = (adj.clarity / 100) * 0.72;
    const lumaBuf = new Float32Array(totalPixels);
    for (let i = 0; i < totalPixels; i += 1) {
      const idx = i * 4;
      lumaBuf[i] =
        0.2126 * out[idx]! + 0.7152 * out[idx + 1]! + 0.0722 * out[idx + 2]!;
    }

    for (let y = 1; y < height - 1; y += 1) {
      const row = y * width;
      for (let x = 1; x < width - 1; x += 1) {
        const p = row + x;
        const center = lumaBuf[p]!;
        const blur =
          (lumaBuf[p - width - 1]! +
            lumaBuf[p - width]! * 2 +
            lumaBuf[p - width + 1]! +
            lumaBuf[p - 1]! * 2 +
            center * 4 +
            lumaBuf[p + 1]! * 2 +
            lumaBuf[p + width - 1]! +
            lumaBuf[p + width]! * 2 +
            lumaBuf[p + width + 1]!) /
          16;

        // Emphasize midtone micro-contrast while keeping highlights smooth
        const normLuma = center / 255;
        const midGate = 0.35 + 2.6 * normLuma * (1 - normLuma);
        const detail = (center - blur) * strength * midGate;

        const idx = p * 4;
        out[idx] = Math.max(0, Math.min(255, Math.round(out[idx]! + detail)));
        out[idx + 1] = Math.max(0, Math.min(255, Math.round(out[idx + 1]! + detail)));
        out[idx + 2] = Math.max(0, Math.min(255, Math.round(out[idx + 2]! + detail)));
      }
    }
  }

  return { width, height, data: out };
}
