import type { HistogramData } from './types';

export const HISTOGRAM_BINS = 64;

/**
 * Computes true 64-bin R, G, B, and Rec.709 Luminance histograms directly
 * from an RGBA `Uint8ClampedArray` pixel buffer, plus shadow/highlight clipping telemetry.
 */
export function computeHistogram(
  pixels: Uint8ClampedArray,
  bins: number = HISTOGRAM_BINS,
): HistogramData {
  const safeBins = Math.max(8, Math.min(256, Math.floor(bins)));
  const rawR = new Array<number>(safeBins).fill(0);
  const rawG = new Array<number>(safeBins).fill(0);
  const rawB = new Array<number>(safeBins).fill(0);
  const rawLuma = new Array<number>(safeBins).fill(0);

  const pixelCount = Math.floor(pixels.length / 4);
  if (pixelCount === 0) {
    const empty = new Array<number>(safeBins).fill(0);
    return {
      bins: safeBins,
      r: empty,
      g: empty,
      b: empty,
      luma: empty,
      rawR,
      rawG,
      rawB,
      rawLuma,
      clippedShadowsPct: 0,
      clippedHighlightsPct: 0,
      meanLumaPct: 0,
    };
  }

  const scale = safeBins / 256;
  let clippedShadows = 0;
  let clippedHighlights = 0;
  let lumaSum = 0;

  for (let i = 0; i < pixelCount; i += 1) {
    const idx = i * 4;
    const r = pixels[idx]!;
    const g = pixels[idx + 1]!;
    const b = pixels[idx + 2]!;
    const luma = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);

    const br = Math.min(safeBins - 1, Math.floor(r * scale));
    const bg = Math.min(safeBins - 1, Math.floor(g * scale));
    const bb = Math.min(safeBins - 1, Math.floor(b * scale));
    const bl = Math.min(safeBins - 1, Math.floor(luma * scale));

    rawR[br] = rawR[br]! + 1;
    rawG[bg] = rawG[bg]! + 1;
    rawB[bb] = rawB[bb]! + 1;
    rawLuma[bl] = rawLuma[bl]! + 1;

    if (luma <= 2) clippedShadows += 1;
    if (luma >= 253) clippedHighlights += 1;
    lumaSum += luma;
  }

  // Normalize against robust 98th percentile peak across channels so interior curves
  // remain legible even when a single border bin spikes.
  const allBins: number[] = [];
  for (let i = 1; i < safeBins - 1; i += 1) {
    allBins.push(rawR[i]!, rawG[i]!, rawB[i]!, rawLuma[i]!);
  }
  allBins.sort((a, b) => a - b);
  const p98 = allBins[Math.floor(allBins.length * 0.98)] ?? 0;
  const absoluteMax = Math.max(
    ...rawR,
    ...rawG,
    ...rawB,
    ...rawLuma,
    1,
  );
  const normBase = Math.max(p98 * 1.12, absoluteMax * 0.35, 1);

  const normalize = (arr: readonly number[]): number[] =>
    arr.map((v) => Math.min(1, v / normBase));

  return {
    bins: safeBins,
    r: normalize(rawR),
    g: normalize(rawG),
    b: normalize(rawB),
    luma: normalize(rawLuma),
    rawR,
    rawG,
    rawB,
    rawLuma,
    clippedShadowsPct: Math.round((clippedShadows / pixelCount) * 1000) / 10,
    clippedHighlightsPct: Math.round((clippedHighlights / pixelCount) * 1000) / 10,
    meanLumaPct: Math.round((lumaSum / (pixelCount * 255)) * 1000) / 10,
  };
}

/**
 * Generates an SVG filled area path for a normalized histogram series.
 */
export function buildHistogramAreaPath(
  series: readonly number[],
  width: number,
  height: number,
): string {
  if (series.length === 0) return '';
  const stepX = series.length > 1 ? width / (series.length - 1) : width;
  const points: string[] = [`M 0 ${height.toFixed(1)}`];

  for (let i = 0; i < series.length; i += 1) {
    const x = i * stepX;
    const y = height - Math.min(1, Math.max(0, series[i]!)) * (height - 4);
    points.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  points.push(`L ${width.toFixed(1)} ${height.toFixed(1)} Z`);
  return points.join(' ');
}

export function buildHistogramStrokePath(
  series: readonly number[],
  width: number,
  height: number,
): string {
  if (series.length === 0) return '';
  const stepX = series.length > 1 ? width / (series.length - 1) : width;
  return series
    .map((v, i) => {
      const x = i * stepX;
      const y = height - Math.min(1, Math.max(0, v)) * (height - 4);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}
