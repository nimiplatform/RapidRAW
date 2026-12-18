import { describe, expect, it } from 'vitest';
import {
  clampAdjustments,
  DEFAULT_ADJUSTMENTS,
  developImageData,
  evaluateToneCurve,
} from './develop';
import type { PixelBuffer } from './types';

function makeSolidBuffer(r: number, g: number, b: number, width = 8, height = 8): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const idx = i * 4;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
    data[idx + 3] = 255;
  }
  return { width, height, data };
}

describe('Real Non-Destructive Pixel-Pipeline Darkroom Engine', () => {
  it('returns identical pixels without mutating source for default adjustments', () => {
    const src = makeSolidBuffer(120, 85, 60);
    const developed = developImageData(src, DEFAULT_ADJUSTMENTS);
    expect(developed.data).not.toBe(src.data);
    expect(Array.from(developed.data.slice(0, 4))).toEqual([120, 85, 60, 255]);
  });

  it('applies EV exposure shifts cleanly (+1 EV brightens, -1 EV darkens)', () => {
    const src = makeSolidBuffer(90, 90, 90);
    const brighter = developImageData(src, { ...DEFAULT_ADJUSTMENTS, exposure: 1.0 });
    const darker = developImageData(src, { ...DEFAULT_ADJUSTMENTS, exposure: -1.0 });

    expect(brighter.data[0]!).toBeGreaterThan(165);
    expect(darker.data[0]!).toBeLessThan(50);
    // Source remains untouched (non-destructive)
    expect(src.data[0]).toBe(90);
  });

  it('expands tonal separation with positive contrast and compresses with negative contrast', () => {
    const data = new Uint8ClampedArray([
      64, 64, 64, 255, // dark gray
      192, 192, 192, 255, // light gray
    ]);
    const src: PixelBuffer = { width: 2, height: 1, data };

    const high = developImageData(src, { ...DEFAULT_ADJUSTMENTS, contrast: 60 });
    const low = developImageData(src, { ...DEFAULT_ADJUSTMENTS, contrast: -60 });

    const srcSpread = 192 - 64;
    const highSpread = high.data[4]! - high.data[0]!;
    const lowSpread = low.data[4]! - low.data[0]!;

    expect(highSpread).toBeGreaterThan(srcSpread);
    expect(lowSpread).toBeLessThan(srcSpread);
  });

  it('desaturates to exact neutral monochrome at saturation -100 and boosts chroma with vibrance', () => {
    const src = makeSolidBuffer(180, 110, 60);
    const mono = developImageData(src, { ...DEFAULT_ADJUSTMENTS, saturation: -100 });
    expect(mono.data[0]).toBe(mono.data[1]);
    expect(mono.data[1]).toBe(mono.data[2]);

    const muted = makeSolidBuffer(135, 115, 100);
    const vibrant = developImageData(muted, { ...DEFAULT_ADJUSTMENTS, vibrance: 75 });
    const srcChroma = Math.max(135, 115, 100) - Math.min(135, 115, 100);
    const vibChroma =
      Math.max(vibrant.data[0]!, vibrant.data[1]!, vibrant.data[2]!) -
      Math.min(vibrant.data[0]!, vibrant.data[1]!, vibrant.data[2]!);
    expect(vibChroma).toBeGreaterThan(srcChroma);
  });

  it('shifts white balance warmth (Kelvin) and green-magenta tint accurately', () => {
    const gray = makeSolidBuffer(128, 128, 128);
    const warm = developImageData(gray, { ...DEFAULT_ADJUSTMENTS, temperature: 8000 });
    const cool = developImageData(gray, { ...DEFAULT_ADJUSTMENTS, temperature: 3200 });
    const magenta = developImageData(gray, { ...DEFAULT_ADJUSTMENTS, tint: 60 });
    const green = developImageData(gray, { ...DEFAULT_ADJUSTMENTS, tint: -60 });

    expect(warm.data[0]!).toBeGreaterThan(warm.data[2]!);
    expect(cool.data[2]!).toBeGreaterThan(cool.data[0]!);
    expect(magenta.data[0]!).toBeGreaterThan(magenta.data[1]!);
    expect(green.data[1]!).toBeGreaterThan(green.data[0]!);
  });

  it('applies 3-point tone curve lift, radial vignette, deterministic film grain, and 3x3 clarity', () => {
    // 3-point matte black lift
    expect(evaluateToneCurve(0, { black: 25, mid: 0, white: 0 })).toBeGreaterThan(0.08);

    // Vignette darkens corners relative to center
    const flat = makeSolidBuffer(150, 150, 150, 16, 16);
    const vig = developImageData(flat, { ...DEFAULT_ADJUSTMENTS, vignette: -80 });
    const cornerIdx = 0;
    const centerIdx = (8 * 16 + 8) * 4;
    expect(vig.data[cornerIdx]!).toBeLessThan(vig.data[centerIdx]!);

    // Grain is deterministic across identical runs and introduces micro-variation
    const grainA = developImageData(flat, { ...DEFAULT_ADJUSTMENTS, grain: 50 });
    const grainB = developImageData(flat, { ...DEFAULT_ADJUSTMENTS, grain: 50 });
    expect(Array.from(grainA.data)).toEqual(Array.from(grainB.data));
    const uniqueLuma = new Set<number>();
    for (let i = 0; i < grainA.data.length; i += 4) uniqueLuma.add(grainA.data[i]!);
    expect(uniqueLuma.size).toBeGreaterThan(5);

    // Clarity increases local edge contrast between bright center pixel and dark surround
    const edgeBuf = makeSolidBuffer(80, 80, 80, 5, 5);
    const cIdx = (2 * 5 + 2) * 4;
    edgeBuf.data[cIdx] = 170;
    edgeBuf.data[cIdx + 1] = 170;
    edgeBuf.data[cIdx + 2] = 170;
    const sharp = developImageData(edgeBuf, { ...DEFAULT_ADJUSTMENTS, clarity: 80 });
    expect(sharp.data[cIdx]!).toBeGreaterThan(170);
  });

  it('strictly clamps extreme and invalid adjustment values', () => {
    const clamped = clampAdjustments({
      exposure: 12.4,
      contrast: -999,
      highlights: Number.NaN,
      shadows: 250,
      temperature: 1200,
      tint: 500,
      vibrance: -150,
      saturation: 180,
      clarity: 140,
      grain: -35,
      vignette: -180,
      toneCurve: { black: 99, mid: -80, white: 70 },
    });

    expect(clamped).toEqual({
      exposure: 3,
      contrast: -100,
      highlights: 0,
      shadows: 100,
      temperature: 2500,
      tint: 100,
      vibrance: -100,
      saturation: 100,
      clarity: 100,
      grain: 0,
      vignette: -100,
      toneCurve: { black: 50, mid: -50, white: 50 },
    });
  });
});
