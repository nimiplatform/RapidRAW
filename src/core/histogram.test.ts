import { describe, expect, it } from 'vitest';
import {
  buildHistogramAreaPath,
  buildHistogramStrokePath,
  computeHistogram,
  HISTOGRAM_BINS,
} from './histogram';
import { renderSyntheticSample } from './samples';

describe('Live 64-Bin RGB + Luminance Histogram Engine', () => {
  it('bins pure channel pixels into exact R/G/B and Rec.709 luminance buckets', () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255, // pure red (luma ~54)
      0, 255, 0, 255, // pure green (luma ~182)
      0, 0, 255, 255, // pure blue (luma ~18)
      128, 128, 128, 255, // mid-gray (bin 32)
    ]);

    const hist = computeHistogram(pixels, HISTOGRAM_BINS);
    expect(hist.bins).toBe(64);
    expect(hist.r).toHaveLength(64);
    expect(hist.g).toHaveLength(64);
    expect(hist.b).toHaveLength(64);
    expect(hist.luma).toHaveLength(64);

    // Top bin (63) should hold 1 pixel each for R, G, and B
    expect(hist.rawR[63]).toBe(1);
    expect(hist.rawG[63]).toBe(1);
    expect(hist.rawB[63]).toBe(1);
    // Mid-gray (128 * 64 / 256 = bin 32)
    expect(hist.rawLuma[32]).toBe(1);
    // Zero shadow/highlight clipping on these 4 pixels
    expect(hist.clippedShadowsPct).toBe(0);
    expect(hist.clippedHighlightsPct).toBe(0);
  });

  it('tracks shadow and highlight clipping percentages accurately', () => {
    const pixels = new Uint8ClampedArray([
      0, 0, 0, 255, // clipped black
      255, 255, 255, 255, // clipped white
      120, 120, 120, 255,
      130, 130, 130, 255,
    ]);

    const hist = computeHistogram(pixels);
    expect(hist.clippedShadowsPct).toBe(25);
    expect(hist.clippedHighlightsPct).toBe(25);
    expect(hist.meanLumaPct).toBeGreaterThan(45);
    expect(hist.meanLumaPct).toBeLessThan(55);
  });

  it('produces valid SVG area/stroke paths and multi-tonal distributions across all 4 HDR samples', () => {
    const kinds = [
      'synthetic-alpine',
      'synthetic-tokyo',
      'synthetic-fjord',
      'synthetic-ceramic',
    ] as const;

    for (const kind of kinds) {
      const buf = renderSyntheticSample(kind, 96, 64);
      const hist = computeHistogram(buf.data);
      const populatedBins = hist.rawLuma.filter((count) => count > 0).length;
      expect(populatedBins).toBeGreaterThan(15);

      const area = buildHistogramAreaPath(hist.r, 256, 86);
      const stroke = buildHistogramStrokePath(hist.luma, 256, 86);
      expect(area.startsWith('M 0 86.0')).toBe(true);
      expect(area.endsWith('Z')).toBe(true);
      expect(stroke.startsWith('M 0.0')).toBe(true);
    }
  });
});
