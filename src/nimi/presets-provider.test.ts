import { describe, expect, it, vi } from 'vitest';
import type { NimiAppIntegrationProvider } from '@nimiplatform/sdk/app';
import { BUILTIN_PRESETS } from '@/core/presets';
import type { DevelopPreset } from '@/core/types';
import {
  dispatchRapidRawPresetsOperation,
  PRESETS_CREATE_OP,
  PRESETS_LIST_OP,
  RAPIDRAW_INTEGRATION_ID,
  RAPIDRAW_INTEGRATION_OPERATIONS,
  serveRapidRawPresetsIntegrationScope,
  type PresetsCreateOutput,
  type PresetsListOutput,
  type RapidRawPresetsStoreAdapter,
} from './presets-provider';

function createMemoryStore(initial: readonly DevelopPreset[] = BUILTIN_PRESETS) {
  let presets = [...initial];
  const store: RapidRawPresetsStoreAdapter = {
    listPresets: () => presets,
    createPreset: (preset) => {
      presets = [...presets, preset];
      return presets;
    },
  };
  return store;
}

describe('RapidRAW Cross-App Integration Provider (io.github.nimiplatform.rapidraw.presets.v1)', () => {
  it('declares presets.list and presets.create with retryPolicy none and supportsCancel false', () => {
    expect(RAPIDRAW_INTEGRATION_OPERATIONS).toHaveLength(2);
    for (const op of RAPIDRAW_INTEGRATION_OPERATIONS) {
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
    }
    expect(RAPIDRAW_INTEGRATION_OPERATIONS.map((o) => o.name)).toEqual([
      PRESETS_LIST_OP,
      PRESETS_CREATE_OP,
    ]);
  });

  it('lists and filters presets via presets.list', () => {
    const store = createMemoryStore();
    const all = dispatchRapidRawPresetsOperation(store, PRESETS_LIST_OP, '{}') as PresetsListOutput;
    expect(all.totalPresets).toBe(5);

    const mono = dispatchRapidRawPresetsOperation(
      store,
      PRESETS_LIST_OP,
      JSON.stringify({ category: 'Monochrome' }),
    ) as PresetsListOutput;
    expect(mono.totalPresets).toBe(1);
    expect(mono.presets[0]!.name).toBe('Ilford HP5 B&W');

    const queried = dispatchRapidRawPresetsOperation(
      store,
      PRESETS_LIST_OP,
      JSON.stringify({ query: 'portra' }),
    ) as PresetsListOutput;
    expect(queried.totalPresets).toBe(1);
    expect(queried.presets[0]!.name).toBe('Portra 400 Warm');
  });

  it('creates and clamps new presets via presets.create and rejects invalid input', () => {
    const store = createMemoryStore();
    const created = dispatchRapidRawPresetsOperation(
      store,
      PRESETS_CREATE_OP,
      JSON.stringify({
        name: 'Arctic Tungsten',
        category: 'AI Look',
        description: 'Cool indigo shadows with warm tungsten highlights.',
        adjustments: {
          exposure: 5.5,
          temperature: 3900,
          shadows: 30,
          grain: 120,
        },
      }),
    ) as PresetsCreateOutput;

    expect(created.totalPresets).toBe(6);
    expect(created.preset.name).toBe('Arctic Tungsten');
    expect(created.preset.adjustments.exposure).toBe(3); // clamped
    expect(created.preset.adjustments.grain).toBe(100); // clamped
    expect(store.listPresets()).toHaveLength(6);

    expect(() =>
      dispatchRapidRawPresetsOperation(store, PRESETS_CREATE_OP, JSON.stringify({ adjustments: {} })),
    ).toThrow('RAPIDRAW_PRESET_NAME_REQUIRED');

    expect(() =>
      dispatchRapidRawPresetsOperation(store, 'presets.unknown', '{}'),
    ).toThrow('RAPIDRAW_UNSUPPORTED_OPERATION');
  });

  it('registers, serves poll calls, completes responses, and unregisters cleanly on abort', async () => {
    const store = createMemoryStore();
    const controller = new AbortController();
    let pollCount = 0;

    const completeProvider = vi.fn(async () => {
      controller.abort();
      return {};
    });
    const unregisterProvider = vi.fn(async () => ({}));
    const registerProvider = vi.fn(async () => ({ targetRef: 'target-rapidraw-1' }));

    const provider = {
      registerProvider,
      unregisterProvider,
      completeProvider,
      pollProvider: vi.fn(async () => {
        pollCount += 1;
        if (pollCount === 1) {
          return {
            calls: [
              {
                callId: 'call-1',
                targetRef: 'target-rapidraw-1',
                operation: PRESETS_LIST_OP,
                inputJson: JSON.stringify({ category: 'Editorial' }),
              },
            ],
          };
        }
        return { calls: [] };
      }),
    } as unknown as NimiAppIntegrationProvider;

    await serveRapidRawPresetsIntegrationScope(provider, store, controller.signal);

    expect(registerProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationId: RAPIDRAW_INTEGRATION_ID,
      }),
    );
    expect(completeProvider).toHaveBeenCalledTimes(1);
    const completionArg = (
      completeProvider.mock.calls[0] as unknown as [
        { callId: string; resultJson: string; errorCode: string },
      ]
    )[0];
    expect(completionArg.callId).toBe('call-1');
    expect(completionArg.errorCode).toBe('');
    const parsed = JSON.parse(completionArg.resultJson) as PresetsListOutput;
    expect(parsed.totalPresets).toBe(1);
    expect(parsed.presets[0]!.name).toBe('Matte Editorial');
    expect(unregisterProvider).toHaveBeenCalledWith({ targetRef: 'target-rapidraw-1' });
  });
});
