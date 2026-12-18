import React, { useMemo } from 'react';
import {
  buildHistogramAreaPath,
  buildHistogramStrokePath,
} from '@/core/histogram';
import type { Strings } from '@/core/i18n';
import type { HistogramData } from '@/core/types';

interface HistogramPanelProps {
  readonly histogram: HistogramData;
  readonly strings: Strings;
}

const SVG_WIDTH = 256;
const SVG_HEIGHT = 86;

export const HistogramPanel: React.FC<HistogramPanelProps> = ({
  histogram,
  strings,
}) => {
  const paths = useMemo(
    () => ({
      rFill: buildHistogramAreaPath(histogram.r, SVG_WIDTH, SVG_HEIGHT),
      gFill: buildHistogramAreaPath(histogram.g, SVG_WIDTH, SVG_HEIGHT),
      bFill: buildHistogramAreaPath(histogram.b, SVG_WIDTH, SVG_HEIGHT),
      lumaFill: buildHistogramAreaPath(histogram.luma, SVG_WIDTH, SVG_HEIGHT),
      rStroke: buildHistogramStrokePath(histogram.r, SVG_WIDTH, SVG_HEIGHT),
      gStroke: buildHistogramStrokePath(histogram.g, SVG_WIDTH, SVG_HEIGHT),
      bStroke: buildHistogramStrokePath(histogram.b, SVG_WIDTH, SVG_HEIGHT),
      lumaStroke: buildHistogramStrokePath(histogram.luma, SVG_WIDTH, SVG_HEIGHT),
    }),
    [histogram],
  );

  const shadowWarn = histogram.clippedShadowsPct >= 1.5;
  const highlightWarn = histogram.clippedHighlightsPct >= 1.5;

  return (
    <div
      className="border-b px-3 py-2.5"
      style={{ borderColor: 'var(--rr-border)' }}
    >
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span
          className="font-semibold tracking-wider uppercase"
          style={{ color: 'var(--rr-text-secondary)' }}
        >
          {strings.histogramTitle}
        </span>
        <div className="flex items-center gap-2 font-mono text-[10px]">
          <span
            className="flex items-center gap-1"
            title={`${strings.shadowsClip}: ${histogram.clippedShadowsPct}%`}
            style={{ color: shadowWarn ? '#60a5fa' : 'var(--rr-text-muted)' }}
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: shadowWarn ? '#3b82f6' : 'var(--rr-border-strong)' }}
            />
            {histogram.clippedShadowsPct.toFixed(1)}%
          </span>
          <span style={{ color: 'var(--rr-text-muted)' }}>
            {strings.meanLuma} {Math.round(histogram.meanLumaPct)}%
          </span>
          <span
            className="flex items-center gap-1"
            title={`${strings.highlightsClip}: ${histogram.clippedHighlightsPct}%`}
            style={{ color: highlightWarn ? '#f87171' : 'var(--rr-text-muted)' }}
          >
            {histogram.clippedHighlightsPct.toFixed(1)}%
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: highlightWarn ? '#ef4444' : 'var(--rr-border-strong)' }}
            />
          </span>
        </div>
      </div>

      <div
        className="relative overflow-hidden rounded-md border"
        style={{
          backgroundColor: '#0e1014',
          borderColor: 'var(--rr-border)',
        }}
      >
        <svg
          data-testid="raw-histogram-svg"
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          className="block h-[88px] w-full"
          role="img"
          aria-label={strings.histogramTitle}
        >
          {/* Exposure zone guide lines (20% / 40% / 60% / 80%) */}
          {[0.2, 0.4, 0.6, 0.8].map((frac) => (
            <line
              key={frac}
              x1={SVG_WIDTH * frac}
              y1={0}
              x2={SVG_WIDTH * frac}
              y2={SVG_HEIGHT}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
          ))}
          <line
            x1={0}
            y1={SVG_HEIGHT * 0.5}
            x2={SVG_WIDTH}
            y2={SVG_HEIGHT * 0.5}
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="1"
            strokeDasharray="2 3"
          />

          {/* Luminance filled body */}
          <path d={paths.lumaFill} fill="rgba(229,231,235,0.14)" />

          {/* R / G / B translucent additive fills */}
          <path d={paths.rFill} fill="rgba(239,68,68,0.28)" />
          <path d={paths.gFill} fill="rgba(34,197,94,0.26)" />
          <path d={paths.bFill} fill="rgba(59,130,246,0.30)" />

          {/* Crisp channel contour strokes */}
          <path d={paths.rStroke} fill="none" stroke="rgba(248,113,113,0.85)" strokeWidth="1" />
          <path d={paths.gStroke} fill="none" stroke="rgba(74,222,128,0.82)" strokeWidth="1" />
          <path d={paths.bStroke} fill="none" stroke="rgba(96,165,250,0.88)" strokeWidth="1" />
          <path d={paths.lumaStroke} fill="none" stroke="rgba(241,245,249,0.55)" strokeWidth="0.9" />
        </svg>
      </div>
    </div>
  );
};
