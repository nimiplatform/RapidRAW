import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import { clampAdjustments } from '@/core/develop';
import type {
  DevelopAdjustments,
  HistogramData,
  Locale,
  PhotoItem,
  ToneCurvePoints,
} from '@/core/types';
import {
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  requireNimiRuntime,
  type NimiRequireRuntimeBlockedResult,
  type RequireRuntimeFn,
} from './runtime';

export const DARKROOM_COLORIST_SLOT_ID = 'darkroom_colorist';
export const COLORIST_MAX_TOKENS = 2048;

export const SAMPLE_COLORIST_BRIEF =
  'Cinematic moody Nordic twilight with lifted teal shadows, warm amber highlights, gentle contrast, and subtle 35mm film grain';

export interface AiDarkroomLook {
  readonly presetName: string;
  readonly description: string;
  readonly adjustments: DevelopAdjustments;
  readonly notes: readonly string[];
  readonly rawText: string;
}

export type DarkroomColoristOutcome =
  | { readonly status: 'completed'; readonly look: AiDarkroomLook }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | {
      readonly status: 'connection-required';
      readonly blocked: NimiRequireRuntimeBlockedResult;
    }
  | {
      readonly status: 'failed';
      readonly message: string;
      readonly partialText: string;
    };

export interface ColoristContext {
  readonly brief: string;
  readonly photo: Pick<PhotoItem, 'title' | 'subtitle' | 'exif' | 'adjustments'>;
  readonly histogram: Pick<
    HistogramData,
    'meanLumaPct' | 'clippedShadowsPct' | 'clippedHighlightsPct'
  >;
  readonly locale?: Locale;
}

export function buildColoristMessages(
  context: ColoristContext,
): readonly NimiLocalAppTextMessage[] {
  const langHint =
    context.locale === 'zh'
      ? 'Write presetName concisely (2-5 words), and write description and notes in clear Simplified Chinese.'
      : 'Write presetName concisely (2-5 words), and write description and notes in crisp photography darkroom English.';

  const systemText = [
    'You are RapidRAW AI Darkroom Colorist — a master cinematographer and photographic film grader.',
    langHint,
    'Translate the user visual look brief into exact non-destructive darkroom slider values.',
    'Return ONLY a single valid JSON object matching this exact schema (no commentary outside JSON):',
    '{',
    '  "presetName": "Concise evocative look name",',
    '  "description": "1-2 sentence darkroom grade summary",',
    '  "adjustments": {',
    '    "exposure": 0.15,',
    '    "contrast": 14,',
    '    "highlights": -26,',
    '    "shadows": 28,',
    '    "temperature": 4650,',
    '    "tint": -8,',
    '    "vibrance": 16,',
    '    "saturation": -8,',
    '    "clarity": 10,',
    '    "vignette": -22,',
    '    "grain": 24,',
    '    "toneCurve": { "black": 12, "mid": 2, "white": -8 }',
    '  },',
    '  "notes": [',
    '    "Brief darkroom note explaining key highlight/shadow balance",',
    '    "Brief note on color temperature, tint, and film texture"',
    '  ]',
    '}',
    'Valid parameter ranges:',
    '- exposure: -3.0 to +3.0 (EV stops)',
    '- contrast, highlights, shadows, tint, vibrance, saturation, clarity, vignette: -100 to +100',
    '- temperature: 2500 to 10000 (Kelvin; 5500 neutral daylight, lower = cooler/teal-blue, higher = warmer/amber)',
    '- grain: 0 to 100',
    '- toneCurve.black / mid / white: -50 to +50',
  ].join('\n');

  const userText = [
    `Visual Look Brief: ${context.brief.trim()}`,
    '',
    'Active Photograph Context:',
    `- Scene: ${context.photo.title} (${context.photo.subtitle})`,
    `- Camera / Lens: ${context.photo.exif.camera} · ${context.photo.exif.lens}`,
    `- Capture: ${context.photo.exif.aperture}, ${context.photo.exif.shutterSpeed}, ISO ${context.photo.exif.iso}`,
    `- Current Histogram: mean luminance ${context.histogram.meanLumaPct}%, shadow clip ${context.histogram.clippedShadowsPct}%, highlight clip ${context.histogram.clippedHighlightsPct}%`,
  ].join('\n');

  return [
    { role: 'system', text: systemText },
    { role: 'user', text: userText },
  ];
}

function extractBalancedJsonObject(raw: string): string | null {
  const fenceMatch = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/iu.exec(raw);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1];
  }

  const start = raw.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < raw.length; i += 1) {
    const ch = raw[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return raw.slice(start, i + 1);
      }
    }
  }

  return null;
}

function coerceNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/[Kk%]+$/u, '');
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function parseAdjustmentRecord(raw: Record<string, unknown>): DevelopAdjustments {
  const curveRaw =
    raw.toneCurve && typeof raw.toneCurve === 'object' && !Array.isArray(raw.toneCurve)
      ? (raw.toneCurve as Record<string, unknown>)
      : null;

  const toneCurve: Partial<ToneCurvePoints> | undefined = curveRaw
    ? {
        black: coerceNumber(curveRaw.black),
        mid: coerceNumber(curveRaw.mid),
        white: coerceNumber(curveRaw.white),
      }
    : undefined;

  return clampAdjustments({
    exposure: coerceNumber(raw.exposure),
    contrast: coerceNumber(raw.contrast),
    highlights: coerceNumber(raw.highlights),
    shadows: coerceNumber(raw.shadows),
    temperature: coerceNumber(raw.temperature),
    tint: coerceNumber(raw.tint),
    vibrance: coerceNumber(raw.vibrance),
    saturation: coerceNumber(raw.saturation),
    clarity: coerceNumber(raw.clarity ?? raw.sharpen),
    grain: coerceNumber(raw.grain),
    vignette: coerceNumber(raw.vignette),
    ...(toneCurve ? { toneCurve } : {}),
  });
}

/**
 * Parses and strictly clamps an AI Colorist JSON response into a validated `AiDarkroomLook`.
 */
export function parseColoristResponse(
  rawText: string,
  fallbackBrief = 'Custom AI Darkroom Look',
): AiDarkroomLook {
  const trimmed = rawText.trim();
  const jsonSlice = extractBalancedJsonObject(trimmed);

  if (jsonSlice) {
    try {
      const parsed = JSON.parse(jsonSlice) as Record<string, unknown>;
      const rawName =
        typeof parsed.presetName === 'string' && parsed.presetName.trim()
          ? parsed.presetName.trim()
          : typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim()
            : 'AI Darkroom Grade';
      const presetName = rawName.slice(0, 56);

      const description =
        typeof parsed.description === 'string' && parsed.description.trim()
          ? parsed.description.trim().slice(0, 240)
          : `Custom darkroom grade tailored for: ${fallbackBrief.slice(0, 120)}`;

      const adjSource =
        parsed.adjustments &&
        typeof parsed.adjustments === 'object' &&
        !Array.isArray(parsed.adjustments)
          ? (parsed.adjustments as Record<string, unknown>)
          : parsed;
      const adjustments = parseAdjustmentRecord(adjSource);

      const notes = Array.isArray(parsed.notes)
        ? parsed.notes
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim().slice(0, 200))
            .slice(0, 6)
        : [];

      return {
        presetName,
        description,
        adjustments,
        notes,
        rawText: trimmed,
      };
    } catch {
      // Fall through to structured prose fallback below.
    }
  }

  // Graceful fallback if a model returns plain prose without strict JSON
  const lines = trimmed
    .split('\n')
    .map((line) => line.replace(/^[-*#\d.)\s]+/u, '').trim())
    .filter(Boolean);

  return {
    presetName: (lines[0] ?? 'AI Darkroom Grade').slice(0, 56),
    description:
      (lines[1] ?? lines[0] ?? 'Generated darkroom grade from text brief.').slice(0, 220),
    adjustments: clampAdjustments({
      exposure: 0.1,
      contrast: 12,
      highlights: -18,
      shadows: 20,
      temperature: 5200,
      tint: -4,
      vibrance: 14,
      saturation: -4,
      clarity: 8,
      vignette: -16,
      grain: 18,
    }),
    notes: lines.slice(0, 3),
    rawText: trimmed,
  };
}

/**
 * Invokes the on-demand `darkroom_colorist` slot via Nimi Runtime using
 * `requireNimiRuntime({ feature: 'AI Darkroom Colorist', slotId: 'darkroom_colorist' })`.
 */
export async function generateDarkroomLook(options: {
  readonly context: ColoristContext;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<DarkroomColoristOutcome> {
  if (!options.context.brief.trim()) {
    return {
      status: 'failed',
      message: 'Enter a visual look or mood brief before generating.',
      partialText: '',
    };
  }

  const messages = buildColoristMessages(options.context);
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;
  const runtime = await requireFn({
    feature: 'AI Darkroom Colorist',
    slotId: DARKROOM_COLORIST_SLOT_ID,
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (isNimiConnectionRequiredResult(runtime) || !runtime.ok) {
    return { status: 'connection-required', blocked: runtime };
  }

  const { scope } = runtime;
  if (scope.signal.aborted || options.signal?.aborted) {
    return { status: 'cancelled', partialText: '' };
  }

  let cancelled = false;
  let cancelStreamFn: (() => Promise<void>) | null = null;
  const triggerCancel = () => {
    if (cancelled) return;
    cancelled = true;
    void cancelStreamFn?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(triggerCancel);
  options.signal?.addEventListener('abort', triggerCancel, { once: true });
  scope.signal.addEventListener('abort', triggerCancel, { once: true });

  let accumulated = '';
  try {
    const turnInput: NimiLocalAppTextTurnInput = {
      selection: { slotId: DARKROOM_COLORIST_SLOT_ID },
      messages: [...messages],
      maxTokens: COLORIST_MAX_TOKENS,
      temperature: 0.35,
    };

    const stream = await scope.client.ai.text.streamTurn(turnInput);
    cancelStreamFn = () => stream.cancel();

    if (cancelled || scope.signal.aborted || options.signal?.aborted) {
      await stream.cancel().catch(() => undefined);
      return { status: 'cancelled', partialText: accumulated };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (cancelled || scope.signal.aborted || options.signal?.aborted) {
        await stream.cancel().catch(() => undefined);
        return { status: 'cancelled', partialText: accumulated };
      }

      if (event.type === 'delta' && event.text) {
        accumulated += event.text;
        options.onDelta?.(event.text, accumulated);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'AI Colorist generation failed'}${hint}`,
          partialText: accumulated,
        };
      } else if (event.type === 'completed') {
        const clean = accumulated.trim();
        if (!clean) {
          return {
            status: 'failed',
            message: 'Model returned an empty look recipe. Please try again.',
            partialText: '',
          };
        }
        return {
          status: 'completed',
          look: parseColoristResponse(clean, options.context.brief),
        };
      }
    }

    if (cancelled) {
      return { status: 'cancelled', partialText: accumulated };
    }

    const finalClean = accumulated.trim();
    if (!finalClean) {
      return {
        status: 'failed',
        message: 'Model finished without returning darkroom grading parameters.',
        partialText: '',
      };
    }

    return {
      status: 'completed',
      look: parseColoristResponse(finalClean, options.context.brief),
    };
  } catch (error) {
    if (cancelled || scope.signal.aborted || options.signal?.aborted) {
      return { status: 'cancelled', partialText: accumulated };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      partialText: accumulated,
    };
  } finally {
    unregister();
    options.signal?.removeEventListener('abort', triggerCancel);
    scope.signal.removeEventListener('abort', triggerCancel);
  }
}
