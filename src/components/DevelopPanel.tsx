import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import {
  ADJUSTMENT_BOUNDS,
  DEFAULT_ADJUSTMENTS,
  evaluateToneCurve,
} from '@/core/develop';
import type { Strings } from '@/core/i18n';
import type {
  DevelopAdjustments,
  HistogramData,
  ToneCurvePoints,
} from '@/core/types';
import { HistogramPanel } from './HistogramPanel';

interface DevelopPanelProps {
  readonly adjustments: DevelopAdjustments;
  readonly histogram: HistogramData;
  readonly strings: Strings;
  readonly onChange: (next: DevelopAdjustments) => void;
  readonly onCommit: (label: string, next: DevelopAdjustments) => void;
}

interface SliderRowProps {
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultValue: number;
  readonly displayValue: string;
  readonly trackClass?: string;
  readonly onChange: (val: number) => void;
  readonly onCommit: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  defaultValue,
  displayValue,
  trackClass = '',
  onChange,
  onCommit,
}) => {
  const modified = value !== defaultValue;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <button
          type="button"
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit(defaultValue);
          }}
          title="Double-click to reset"
          className="cursor-pointer text-left font-medium transition-colors hover:opacity-100"
          style={{
            color: modified ? 'var(--rr-text-primary)' : 'var(--rr-text-secondary)',
          }}
        >
          {label}
        </button>
        <span
          className="font-mono text-[11px] tabular-nums"
          style={{
            color: modified ? 'var(--rr-accent)' : 'var(--rr-text-muted)',
          }}
        >
          {displayValue}
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onMouseUp={(e) => onCommit(Number((e.target as HTMLInputElement).value))}
        onTouchEnd={(e) => onCommit(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => onCommit(Number((e.target as HTMLInputElement).value))}
        className={`rr-slider ${trackClass}`}
      />
    </div>
  );
};

interface ToneCurveGraphProps {
  readonly curve: ToneCurvePoints;
}

const ToneCurveGraph: React.FC<ToneCurveGraphProps> = ({ curve }) => {
  const pathD = useMemo(() => {
    const pts: string[] = [];
    const steps = 32;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const y = evaluateToneCurve(t, curve);
      const px = t * 180;
      const py = 80 - y * 80;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [curve]);

  const p0Y = 80 - evaluateToneCurve(0, curve) * 80;
  const p1Y = 80 - evaluateToneCurve(0.5, curve) * 80;
  const p2Y = 80 - evaluateToneCurve(1, curve) * 80;

  return (
    <div
      className="mb-2.5 overflow-hidden rounded-md border"
      style={{ backgroundColor: '#0e1014', borderColor: 'var(--rr-border)' }}
    >
      <svg viewBox="0 0 180 80" className="block h-[72px] w-full" aria-hidden="true">
        {[0.25, 0.5, 0.75].map((f) => (
          <g key={f}>
            <line
              x1={180 * f}
              y1={0}
              x2={180 * f}
              y2={80}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            <line
              x1={0}
              y1={80 * f}
              x2={180}
              y2={80 * f}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
          </g>
        ))}
        {/* Identity reference line */}
        <line
          x1={0}
          y1={80}
          x2={180}
          y2={0}
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <path d={pathD} fill="none" stroke="#f59e0b" strokeWidth="1.8" />
        <circle cx={4} cy={Math.max(4, Math.min(76, p0Y))} r="3" fill="#f8fafc" stroke="#141518" strokeWidth="1" />
        <circle cx={90} cy={Math.max(4, Math.min(76, p1Y))} r="3.2" fill="#f59e0b" stroke="#141518" strokeWidth="1" />
        <circle cx={176} cy={Math.max(4, Math.min(76, p2Y))} r="3" fill="#f8fafc" stroke="#141518" strokeWidth="1" />
      </svg>
    </div>
  );
};

function fmtSigned(n: number, decimals = 0, suffix = ''): string {
  const num = decimals > 0 ? n.toFixed(decimals) : String(Math.round(n));
  return `${n > 0 ? '+' : ''}${num}${suffix}`;
}

export const DevelopPanel: React.FC<DevelopPanelProps> = ({
  adjustments,
  histogram,
  strings,
  onChange,
  onCommit,
}) => {
  const [openSections, setOpenSections] = useState({
    light: true,
    color: true,
    curve: true,
    detail: true,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateField = <K extends keyof Omit<DevelopAdjustments, 'toneCurve'>>(
    key: K,
    value: DevelopAdjustments[K],
  ): DevelopAdjustments => ({
    ...adjustments,
    [key]: value,
  });

  const updateCurve = (
    key: keyof ToneCurvePoints,
    value: number,
  ): DevelopAdjustments => ({
    ...adjustments,
    toneCurve: {
      ...adjustments.toneCurve,
      [key]: value,
    },
  });

  const resetSection = (section: 'light' | 'color' | 'curve' | 'detail') => {
    let next: DevelopAdjustments = adjustments;
    if (section === 'light') {
      next = {
        ...adjustments,
        exposure: DEFAULT_ADJUSTMENTS.exposure,
        contrast: DEFAULT_ADJUSTMENTS.contrast,
        highlights: DEFAULT_ADJUSTMENTS.highlights,
        shadows: DEFAULT_ADJUSTMENTS.shadows,
      };
    } else if (section === 'color') {
      next = {
        ...adjustments,
        temperature: DEFAULT_ADJUSTMENTS.temperature,
        tint: DEFAULT_ADJUSTMENTS.tint,
        vibrance: DEFAULT_ADJUSTMENTS.vibrance,
        saturation: DEFAULT_ADJUSTMENTS.saturation,
      };
    } else if (section === 'curve') {
      next = {
        ...adjustments,
        toneCurve: { ...DEFAULT_ADJUSTMENTS.toneCurve },
      };
    } else {
      next = {
        ...adjustments,
        clarity: DEFAULT_ADJUSTMENTS.clarity,
        grain: DEFAULT_ADJUSTMENTS.grain,
        vignette: DEFAULT_ADJUSTMENTS.vignette,
      };
    }
    onChange(next);
    onCommit(`Reset ${section}`, next);
  };

  return (
    <aside
      className="flex h-full w-[286px] shrink-0 flex-col border-l"
      style={{
        backgroundColor: 'var(--rr-bg-panel)',
        borderColor: 'var(--rr-border)',
      }}
    >
      <HistogramPanel histogram={histogram} strings={strings} />

      <div className="rr-scroll flex-1 overflow-y-auto px-3 py-2">
        {/* LIGHT SECTION */}
        <section className="border-b py-2" style={{ borderColor: 'var(--rr-border)' }}>
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => toggleSection('light')}
              className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--rr-text-primary)' }}
            >
              {openSections.light ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              {strings.sectionLight}
            </button>
            <button
              type="button"
              onClick={() => resetSection('light')}
              title={`Reset ${strings.sectionLight}`}
              className="cursor-pointer rounded p-0.5 opacity-60 hover:opacity-100"
              style={{ color: 'var(--rr-text-secondary)' }}
            >
              <RotateCcw size={11} />
            </button>
          </div>

          {openSections.light && (
            <div className="space-y-2.5 pb-1">
              <SliderRow
                label={strings.exposure}
                value={adjustments.exposure}
                min={ADJUSTMENT_BOUNDS.exposure.min}
                max={ADJUSTMENT_BOUNDS.exposure.max}
                step={ADJUSTMENT_BOUNDS.exposure.step}
                defaultValue={DEFAULT_ADJUSTMENTS.exposure}
                displayValue={`${fmtSigned(adjustments.exposure, 2)} EV`}
                onChange={(v) => onChange(updateField('exposure', v))}
                onCommit={(v) => onCommit(`Exposure ${fmtSigned(v, 2)} EV`, updateField('exposure', v))}
              />
              <SliderRow
                label={strings.contrast}
                value={adjustments.contrast}
                min={ADJUSTMENT_BOUNDS.contrast.min}
                max={ADJUSTMENT_BOUNDS.contrast.max}
                step={ADJUSTMENT_BOUNDS.contrast.step}
                defaultValue={DEFAULT_ADJUSTMENTS.contrast}
                displayValue={fmtSigned(adjustments.contrast)}
                onChange={(v) => onChange(updateField('contrast', v))}
                onCommit={(v) => onCommit(`Contrast ${fmtSigned(v)}`, updateField('contrast', v))}
              />
              <SliderRow
                label={strings.highlights}
                value={adjustments.highlights}
                min={ADJUSTMENT_BOUNDS.highlights.min}
                max={ADJUSTMENT_BOUNDS.highlights.max}
                step={ADJUSTMENT_BOUNDS.highlights.step}
                defaultValue={DEFAULT_ADJUSTMENTS.highlights}
                displayValue={fmtSigned(adjustments.highlights)}
                onChange={(v) => onChange(updateField('highlights', v))}
                onCommit={(v) => onCommit(`Highlights ${fmtSigned(v)}`, updateField('highlights', v))}
              />
              <SliderRow
                label={strings.shadows}
                value={adjustments.shadows}
                min={ADJUSTMENT_BOUNDS.shadows.min}
                max={ADJUSTMENT_BOUNDS.shadows.max}
                step={ADJUSTMENT_BOUNDS.shadows.step}
                defaultValue={DEFAULT_ADJUSTMENTS.shadows}
                displayValue={fmtSigned(adjustments.shadows)}
                onChange={(v) => onChange(updateField('shadows', v))}
                onCommit={(v) => onCommit(`Shadows ${fmtSigned(v)}`, updateField('shadows', v))}
              />
            </div>
          )}
        </section>

        {/* COLOR SECTION */}
        <section className="border-b py-2" style={{ borderColor: 'var(--rr-border)' }}>
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => toggleSection('color')}
              className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--rr-text-primary)' }}
            >
              {openSections.color ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              {strings.sectionColor}
            </button>
            <button
              type="button"
              onClick={() => resetSection('color')}
              title={`Reset ${strings.sectionColor}`}
              className="cursor-pointer rounded p-0.5 opacity-60 hover:opacity-100"
              style={{ color: 'var(--rr-text-secondary)' }}
            >
              <RotateCcw size={11} />
            </button>
          </div>

          {openSections.color && (
            <div className="space-y-2.5 pb-1">
              <SliderRow
                label={strings.temperature}
                value={adjustments.temperature}
                min={ADJUSTMENT_BOUNDS.temperature.min}
                max={ADJUSTMENT_BOUNDS.temperature.max}
                step={ADJUSTMENT_BOUNDS.temperature.step}
                defaultValue={DEFAULT_ADJUSTMENTS.temperature}
                displayValue={`${Math.round(adjustments.temperature)}K`}
                trackClass="rr-slider-temp"
                onChange={(v) => onChange(updateField('temperature', v))}
                onCommit={(v) => onCommit(`Temperature ${Math.round(v)}K`, updateField('temperature', v))}
              />
              <SliderRow
                label={strings.tint}
                value={adjustments.tint}
                min={ADJUSTMENT_BOUNDS.tint.min}
                max={ADJUSTMENT_BOUNDS.tint.max}
                step={ADJUSTMENT_BOUNDS.tint.step}
                defaultValue={DEFAULT_ADJUSTMENTS.tint}
                displayValue={fmtSigned(adjustments.tint)}
                trackClass="rr-slider-tint"
                onChange={(v) => onChange(updateField('tint', v))}
                onCommit={(v) => onCommit(`Tint ${fmtSigned(v)}`, updateField('tint', v))}
              />
              <SliderRow
                label={strings.vibrance}
                value={adjustments.vibrance}
                min={ADJUSTMENT_BOUNDS.vibrance.min}
                max={ADJUSTMENT_BOUNDS.vibrance.max}
                step={ADJUSTMENT_BOUNDS.vibrance.step}
                defaultValue={DEFAULT_ADJUSTMENTS.vibrance}
                displayValue={fmtSigned(adjustments.vibrance)}
                onChange={(v) => onChange(updateField('vibrance', v))}
                onCommit={(v) => onCommit(`Vibrance ${fmtSigned(v)}`, updateField('vibrance', v))}
              />
              <SliderRow
                label={strings.saturation}
                value={adjustments.saturation}
                min={ADJUSTMENT_BOUNDS.saturation.min}
                max={ADJUSTMENT_BOUNDS.saturation.max}
                step={ADJUSTMENT_BOUNDS.saturation.step}
                defaultValue={DEFAULT_ADJUSTMENTS.saturation}
                displayValue={fmtSigned(adjustments.saturation)}
                onChange={(v) => onChange(updateField('saturation', v))}
                onCommit={(v) => onCommit(`Saturation ${fmtSigned(v)}`, updateField('saturation', v))}
              />
            </div>
          )}
        </section>

        {/* 3-POINT TONE CURVE SECTION */}
        <section className="border-b py-2" style={{ borderColor: 'var(--rr-border)' }}>
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => toggleSection('curve')}
              className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--rr-text-primary)' }}
            >
              {openSections.curve ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              {strings.sectionToneCurve}
            </button>
            <button
              type="button"
              onClick={() => resetSection('curve')}
              title={`Reset ${strings.sectionToneCurve}`}
              className="cursor-pointer rounded p-0.5 opacity-60 hover:opacity-100"
              style={{ color: 'var(--rr-text-secondary)' }}
            >
              <RotateCcw size={11} />
            </button>
          </div>

          {openSections.curve && (
            <div className="space-y-2 pb-1">
              <ToneCurveGraph curve={adjustments.toneCurve} />
              <SliderRow
                label={strings.curveBlacks}
                value={adjustments.toneCurve.black}
                min={ADJUSTMENT_BOUNDS.toneCurve.min}
                max={ADJUSTMENT_BOUNDS.toneCurve.max}
                step={ADJUSTMENT_BOUNDS.toneCurve.step}
                defaultValue={0}
                displayValue={fmtSigned(adjustments.toneCurve.black)}
                onChange={(v) => onChange(updateCurve('black', v))}
                onCommit={(v) => onCommit(`Tone Curve Blacks ${fmtSigned(v)}`, updateCurve('black', v))}
              />
              <SliderRow
                label={strings.curveMidtones}
                value={adjustments.toneCurve.mid}
                min={ADJUSTMENT_BOUNDS.toneCurve.min}
                max={ADJUSTMENT_BOUNDS.toneCurve.max}
                step={ADJUSTMENT_BOUNDS.toneCurve.step}
                defaultValue={0}
                displayValue={fmtSigned(adjustments.toneCurve.mid)}
                onChange={(v) => onChange(updateCurve('mid', v))}
                onCommit={(v) => onCommit(`Tone Curve Midtones ${fmtSigned(v)}`, updateCurve('mid', v))}
              />
              <SliderRow
                label={strings.curveWhites}
                value={adjustments.toneCurve.white}
                min={ADJUSTMENT_BOUNDS.toneCurve.min}
                max={ADJUSTMENT_BOUNDS.toneCurve.max}
                step={ADJUSTMENT_BOUNDS.toneCurve.step}
                defaultValue={0}
                displayValue={fmtSigned(adjustments.toneCurve.white)}
                onChange={(v) => onChange(updateCurve('white', v))}
                onCommit={(v) => onCommit(`Tone Curve Whites ${fmtSigned(v)}`, updateCurve('white', v))}
              />
            </div>
          )}
        </section>

        {/* DETAIL & EFFECTS SECTION */}
        <section className="py-2">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => toggleSection('detail')}
              className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--rr-text-primary)' }}
            >
              {openSections.detail ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              {strings.sectionDetail}
            </button>
            <button
              type="button"
              onClick={() => resetSection('detail')}
              title={`Reset ${strings.sectionDetail}`}
              className="cursor-pointer rounded p-0.5 opacity-60 hover:opacity-100"
              style={{ color: 'var(--rr-text-secondary)' }}
            >
              <RotateCcw size={11} />
            </button>
          </div>

          {openSections.detail && (
            <div className="space-y-2.5 pb-2">
              <SliderRow
                label={strings.clarity}
                value={adjustments.clarity}
                min={ADJUSTMENT_BOUNDS.clarity.min}
                max={ADJUSTMENT_BOUNDS.clarity.max}
                step={ADJUSTMENT_BOUNDS.clarity.step}
                defaultValue={DEFAULT_ADJUSTMENTS.clarity}
                displayValue={fmtSigned(adjustments.clarity)}
                onChange={(v) => onChange(updateField('clarity', v))}
                onCommit={(v) => onCommit(`Clarity ${fmtSigned(v)}`, updateField('clarity', v))}
              />
              <SliderRow
                label={strings.grain}
                value={adjustments.grain}
                min={ADJUSTMENT_BOUNDS.grain.min}
                max={ADJUSTMENT_BOUNDS.grain.max}
                step={ADJUSTMENT_BOUNDS.grain.step}
                defaultValue={DEFAULT_ADJUSTMENTS.grain}
                displayValue={`${Math.round(adjustments.grain)}`}
                onChange={(v) => onChange(updateField('grain', v))}
                onCommit={(v) => onCommit(`Film Grain ${Math.round(v)}`, updateField('grain', v))}
              />
              <SliderRow
                label={strings.vignette}
                value={adjustments.vignette}
                min={ADJUSTMENT_BOUNDS.vignette.min}
                max={ADJUSTMENT_BOUNDS.vignette.max}
                step={ADJUSTMENT_BOUNDS.vignette.step}
                defaultValue={DEFAULT_ADJUSTMENTS.vignette}
                displayValue={fmtSigned(adjustments.vignette)}
                onChange={(v) => onChange(updateField('vignette', v))}
                onCommit={(v) => onCommit(`Vignette ${fmtSigned(v)}`, updateField('vignette', v))}
              />
            </div>
          )}
        </section>
      </div>
    </aside>
  );
};
