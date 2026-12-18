import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import type { Strings } from '@/core/i18n';
import type { HistogramData, Locale, PhotoItem } from '@/core/types';
import {
  DARKROOM_COLORIST_SLOT_ID,
  generateDarkroomLook,
  SAMPLE_COLORIST_BRIEF,
  type AiDarkroomLook,
} from '@/nimi/colorist';
import type { RequireRuntimeFn } from '@/nimi/runtime';

interface AiColoristDrawerProps {
  readonly photo: PhotoItem;
  readonly histogram: HistogramData;
  readonly locale: Locale;
  readonly strings: Strings;
  readonly requireRuntimeFn?: RequireRuntimeFn;
  readonly onApplyLookAndSavePreset: (look: AiDarkroomLook) => void;
  readonly onClose: () => void;
}

const QUICK_MOOD_BRIEFS: readonly { readonly label: string; readonly brief: string }[] = [
  {
    label: 'Warm Golden Film',
    brief: 'Warm sunlit Kodak Portra editorial grade with golden highlights, soft lifted shadows, and delicate 35mm grain',
  },
  {
    label: 'Cyberpunk Neon',
    brief: 'Crisp high-contrast nocturnal tungsten look with deep shadows, electric cyan-magenta accents, and rich micro-contrast',
  },
  {
    label: 'Silver Monochrome',
    brief: 'Dramatic black and white silver-gelatin print with punchy midtone clarity, deep blacks, and coarse Tri-X film grain',
  },
];

export const AiColoristDrawer: React.FC<AiColoristDrawerProps> = ({
  photo,
  histogram,
  locale,
  strings,
  requireRuntimeFn,
  onApplyLookAndSavePreset,
  onClose,
}) => {
  const [brief, setBrief] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [resultLook, setResultLook] = useState<AiDarkroomLook | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [appliedNotice, setAppliedNotice] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleLoadSample = () => {
    setBrief(SAMPLE_COLORIST_BRIEF);
    setErrorText(null);
    setAppliedNotice(false);
  };

  const handleGenerate = async () => {
    const trimmed = brief.trim();
    if (!trimmed) {
      setErrorText(strings.aiEmptyBriefError);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setErrorText(null);
    setAppliedNotice(false);
    setStreamPreview('');

    const outcome = await generateDarkroomLook({
      context: {
        brief: trimmed,
        photo: {
          title: photo.title,
          subtitle: photo.subtitle,
          exif: photo.exif,
          adjustments: photo.adjustments,
        },
        histogram: {
          meanLumaPct: histogram.meanLumaPct,
          clippedShadowsPct: histogram.clippedShadowsPct,
          clippedHighlightsPct: histogram.clippedHighlightsPct,
        },
        locale,
      },
      signal: controller.signal,
      onDelta: (_delta, accumulated) => setStreamPreview(accumulated),
      ...(requireRuntimeFn ? { requireRuntimeFn } : {}),
    });

    if (abortRef.current === controller) {
      abortRef.current = null;
    }
    setIsGenerating(false);

    if (outcome.status === 'completed') {
      setResultLook(outcome.look);
    } else if (outcome.status === 'failed') {
      setErrorText(outcome.message);
    }
    // For 'connection-required', <nimi-shell> slides out contextual Nimi Center cleanly.
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  };

  const handleApply = () => {
    if (!resultLook) return;
    onApplyLookAndSavePreset(resultLook);
    setAppliedNotice(true);
  };

  return (
    <div
      data-testid="raw-ai-drawer"
      role="dialog"
      aria-label={strings.aiDrawerTitle}
      className="fixed top-0 right-0 bottom-0 z-40 flex w-[410px] max-w-full flex-col border-l shadow-2xl"
      style={{
        backgroundColor: 'var(--rr-bg-panel)',
        borderColor: 'var(--rr-border-strong)',
      }}
    >
      {/* Drawer Header */}
      <div
        className="flex items-start justify-between gap-2 border-b px-4 py-3"
        style={{ borderColor: 'var(--rr-border)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles size={15} style={{ color: 'var(--rr-accent)' }} />
            <h2
              className="text-sm font-semibold"
              style={{ color: 'var(--rr-text-primary)' }}
            >
              {strings.aiDrawerTitle}
            </h2>
          </div>
          <p
            className="mt-0.5 text-[11px] leading-snug"
            style={{ color: 'var(--rr-text-secondary)' }}
          >
            {strings.aiDrawerSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Colorist"
          className="cursor-pointer rounded p-1 opacity-70 hover:opacity-100"
          style={{ color: 'var(--rr-text-secondary)' }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Model Slot Picker — mounted ONLY inside this on-demand drawer */}
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-2"
        style={{
          backgroundColor: 'var(--rr-bg-elevated)',
          borderColor: 'var(--rr-border)',
        }}
      >
        <span
          className="text-[11px] font-medium"
          style={{ color: 'var(--rr-text-secondary)' }}
        >
          {photo.title} · {photo.exif.camera}
        </span>
        <nimi-model-pill slot-id={DARKROOM_COLORIST_SLOT_ID}></nimi-model-pill>
      </div>

      {/* Body */}
      <div className="rr-scroll flex-1 space-y-3 overflow-y-auto p-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="raw-ai-brief-input"
              className="text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--rr-text-secondary)' }}
            >
              {strings.aiBriefLabel}
            </label>
            <button
              type="button"
              data-testid="raw-ai-sample-btn"
              onClick={handleLoadSample}
              className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium transition-colors"
              style={{
                backgroundColor: 'var(--rr-accent-soft)',
                color: 'var(--rr-accent)',
              }}
            >
              {strings.aiSampleBtn}
            </button>
          </div>

          <textarea
            id="raw-ai-brief-input"
            data-testid="raw-ai-input"
            rows={4}
            value={brief}
            onChange={(e) => {
              setBrief(e.target.value);
              if (errorText) setErrorText(null);
            }}
            placeholder={strings.aiBriefPlaceholder}
            className="w-full resize-none rounded-md border p-2.5 text-xs leading-relaxed outline-none focus:border-amber-500"
            style={{
              backgroundColor: 'var(--rr-bg-input)',
              borderColor: 'var(--rr-border)',
              color: 'var(--rr-text-primary)',
            }}
          />

          {/* Quick mood chips */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK_MOOD_BRIEFS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setBrief(chip.brief);
                  setErrorText(null);
                  setAppliedNotice(false);
                }}
                className="cursor-pointer rounded-full border px-2 py-0.5 text-[10px] transition-colors hover:border-amber-500/70"
                style={{
                  backgroundColor: 'var(--rr-bg-elevated)',
                  borderColor: 'var(--rr-border)',
                  color: 'var(--rr-text-secondary)',
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Generate / Stop Action */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="raw-ai-generate-btn"
            disabled={isGenerating}
            onClick={() => void handleGenerate()}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-opacity disabled:opacity-60"
            style={{
              backgroundColor: 'var(--rr-accent)',
              color: '#141518',
            }}
          >
            {isGenerating ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>{strings.aiGeneratingBtn}</span>
              </>
            ) : (
              <>
                <Wand2 size={14} />
                <span>{strings.aiGenerateBtn}</span>
              </>
            )}
          </button>

          {isGenerating && (
            <button
              type="button"
              onClick={handleCancel}
              className="flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--rr-bg-elevated)',
                borderColor: 'var(--rr-border-strong)',
                color: 'var(--rr-text-primary)',
              }}
            >
              <Square size={12} />
              <span>{strings.aiCancelBtn}</span>
            </button>
          )}
        </div>

        {/* Error Display */}
        {errorText && (
          <div
            data-testid="raw-ai-error"
            role="alert"
            className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {errorText}
          </div>
        )}

        {/* Live streaming raw preview */}
        {isGenerating && streamPreview && (
          <pre
            className="max-h-32 overflow-y-auto rounded-md border p-2.5 font-mono text-[10px] whitespace-pre-wrap"
            style={{
              backgroundColor: 'var(--rr-bg-input)',
              borderColor: 'var(--rr-border)',
              color: 'var(--rr-text-secondary)',
            }}
          >
            {streamPreview}
          </pre>
        )}

        {/* Generated Look Recipe Card */}
        {resultLook && (
          <div
            className="space-y-3 rounded-lg border p-3"
            style={{
              backgroundColor: 'var(--rr-bg-elevated)',
              borderColor: 'var(--rr-accent-border)',
            }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-sm font-semibold"
                  style={{ color: 'var(--rr-text-primary)' }}
                >
                  {resultLook.presetName}
                </h3>
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor: 'var(--rr-accent-soft)',
                    color: 'var(--rr-accent)',
                  }}
                >
                  AI Look
                </span>
              </div>
              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: 'var(--rr-text-secondary)' }}
              >
                {resultLook.description}
              </p>
            </div>

            {/* Adjustment Pills */}
            <div>
              <div
                className="mb-1.5 text-[10px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--rr-text-muted)' }}
              >
                {strings.aiParamsHeading}
              </div>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                {[
                  ['EV', `${resultLook.adjustments.exposure >= 0 ? '+' : ''}${resultLook.adjustments.exposure.toFixed(2)}`],
                  ['Temp', `${resultLook.adjustments.temperature}K`],
                  ['Tint', `${resultLook.adjustments.tint >= 0 ? '+' : ''}${resultLook.adjustments.tint}`],
                  ['Contrast', `${resultLook.adjustments.contrast}`],
                  ['Highl.', `${resultLook.adjustments.highlights}`],
                  ['Shadows', `${resultLook.adjustments.shadows}`],
                  ['Vibrance', `${resultLook.adjustments.vibrance}`],
                  ['Sat', `${resultLook.adjustments.saturation}`],
                  ['Clarity', `${resultLook.adjustments.clarity}`],
                  ['Grain', `${resultLook.adjustments.grain}`],
                  ['Vignette', `${resultLook.adjustments.vignette}`],
                  ['Curve B/M/W', `${resultLook.adjustments.toneCurve.black}/${resultLook.adjustments.toneCurve.mid}/${resultLook.adjustments.toneCurve.white}`],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded border px-1.5 py-1"
                    style={{
                      backgroundColor: 'var(--rr-bg-input)',
                      borderColor: 'var(--rr-border)',
                    }}
                  >
                    <span style={{ color: 'var(--rr-text-muted)' }}>{label}</span>
                    <span style={{ color: 'var(--rr-text-primary)' }}>{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {resultLook.notes.length > 0 && (
              <div>
                <div
                  className="mb-1 text-[10px] font-semibold tracking-wider uppercase"
                  style={{ color: 'var(--rr-text-muted)' }}
                >
                  {strings.aiNotesHeading}
                </div>
                <ul
                  className="list-disc space-y-1 pl-4 text-[11px] leading-snug"
                  style={{ color: 'var(--rr-text-secondary)' }}
                >
                  {resultLook.notes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              data-testid="raw-ai-apply-btn"
              onClick={handleApply}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-95"
              style={{
                backgroundColor: 'var(--rr-accent)',
                color: '#141518',
              }}
            >
              <CheckCircle2 size={14} />
              <span>{strings.aiApplyBtn}</span>
            </button>

            {appliedNotice && (
              <p className="text-center text-[11px] font-medium text-emerald-400">
                {strings.aiAppliedNotice}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Footer AI Disclosure Notice */}
      <div
        className="border-t px-4 py-2 text-[10px] leading-relaxed"
        style={{
          borderColor: 'var(--rr-border)',
          color: 'var(--rr-text-muted)',
        }}
      >
        {strings.aiNoticeFooter}
      </div>
    </div>
  );
};
