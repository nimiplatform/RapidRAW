import { describe, expect, it, vi } from 'vitest';
import type { NimiLocalAppTextTurnInput } from '@nimiplatform/sdk/app';
import { DEFAULT_ADJUSTMENTS } from '@/core/develop';
import { createSeedPhotos } from '@/core/samples';
import {
  COLORIST_MAX_TOKENS,
  DARKROOM_COLORIST_SLOT_ID,
  generateDarkroomLook,
  parseColoristResponse,
  SAMPLE_COLORIST_BRIEF,
} from './colorist';
import {
  NIMI_CONNECTION_REQUIRED_REASON_CODE,
  type RequireRuntimeFn,
} from './runtime';

describe('AI Darkroom Colorist JSON Parser, Parameter Clamping & Runtime Flow', () => {
  it('parses fenced JSON, coerces numeric strings, and clamps out-of-bounds parameters', () => {
    const raw = [
      'Here is your Nordic darkroom recipe:',
      '```json',
      JSON.stringify({
        presetName: 'Nordic Twilight 35mm',
        description: 'Teal lifted shadows paired with warm amber horizon highlights.',
        adjustments: {
          exposure: '+4.8',
          contrast: 16,
          highlights: -28,
          shadows: 34,
          temperature: '4550K',
          tint: -10,
          vibrance: 18,
          saturation: -6,
          clarity: 12,
          vignette: -140,
          grain: 28,
          toneCurve: { black: 80, mid: 4, white: -10 },
        },
        notes: [
          'Cool 4550K balance accentuates twilight slate and fjord blues.',
          'Moderate 35mm grain ties lifted matte shadows together.',
        ],
      }),
      '```',
    ].join('\n');

    const look = parseColoristResponse(raw);
    expect(look.presetName).toBe('Nordic Twilight 35mm');
    expect(look.adjustments.exposure).toBe(3); // clamped from 4.8
    expect(look.adjustments.temperature).toBe(4550); // coerced from "4550K"
    expect(look.adjustments.vignette).toBe(-100); // clamped from -140
    expect(look.adjustments.toneCurve.black).toBe(50); // clamped from 80
    expect(look.adjustments.grain).toBe(28);
    expect(look.notes).toHaveLength(2);
  });

  it('falls back gracefully when a model emits plain prose instead of JSON', () => {
    const look = parseColoristResponse('Moody Film Grade\nSoft shadows with warm highlights.');
    expect(look.presetName).toBe('Moody Film Grade');
    expect(look.adjustments.temperature).toBeGreaterThanOrEqual(2500);
    expect(look.adjustments.temperature).toBeLessThanOrEqual(10000);
  });

  it('invokes requireNimiRuntime with darkroom_colorist slot and maxTokens 2048', async () => {
    const photo = createSeedPhotos()[0]!;
    let capturedInput: NimiLocalAppTextTurnInput | null = null;

    const mockRequire: RequireRuntimeFn = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: new AbortController().signal,
        client: {
          ai: {
            text: {
              streamTurn: async (input: NimiLocalAppTextTurnInput) => {
                capturedInput = input;
                async function* gen() {
                  yield {
                    type: 'delta',
                    text: JSON.stringify({
                      presetName: 'Fjord Ember',
                      description: 'Cool slate twilight with amber highlight warmth.',
                      adjustments: {
                        exposure: 0.2,
                        contrast: 12,
                        highlights: -22,
                        shadows: 30,
                        temperature: 4700,
                        tint: -6,
                        vibrance: 16,
                        saturation: -8,
                        vignette: -20,
                        grain: 24,
                      },
                      notes: ['Balances cobalt twilight and amber sunset highlights.'],
                    }),
                  };
                  yield { type: 'completed' };
                }
                return Object.assign(gen(), { cancel: async () => undefined });
              },
            },
          },
        },
      },
    })) as unknown as RequireRuntimeFn;

    const outcome = await generateDarkroomLook({
      context: {
        brief: SAMPLE_COLORIST_BRIEF,
        photo: {
          title: photo.title,
          subtitle: photo.subtitle,
          exif: photo.exif,
          adjustments: DEFAULT_ADJUSTMENTS,
        },
        histogram: {
          meanLumaPct: 48,
          clippedShadowsPct: 0.2,
          clippedHighlightsPct: 0.4,
        },
      },
      requireRuntimeFn: mockRequire,
    });

    expect(mockRequire).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'AI Darkroom Colorist',
        slotId: DARKROOM_COLORIST_SLOT_ID,
      }),
    );
    expect(capturedInput).not.toBeNull();
    expect(capturedInput!.selection).toEqual({ slotId: DARKROOM_COLORIST_SLOT_ID });
    expect(capturedInput!.maxTokens).toBe(COLORIST_MAX_TOKENS);
    expect(outcome.status).toBe('completed');
    if (outcome.status === 'completed') {
      expect(outcome.look.presetName).toBe('Fjord Ember');
      expect(outcome.look.adjustments.temperature).toBe(4700);
    }
  });

  it('returns connection-required cleanly without throwing when Nimi Runtime is disconnected', async () => {
    const photo = createSeedPhotos()[0]!;
    const mockRequire: RequireRuntimeFn = vi.fn(async () => ({
      ok: false as const,
      reason: 'disconnected',
      reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
      prompted: true,
    })) as unknown as RequireRuntimeFn;

    const outcome = await generateDarkroomLook({
      context: {
        brief: SAMPLE_COLORIST_BRIEF,
        photo,
        histogram: { meanLumaPct: 50, clippedShadowsPct: 0, clippedHighlightsPct: 0 },
      },
      requireRuntimeFn: mockRequire,
    });

    expect(outcome.status).toBe('connection-required');
  });
});
