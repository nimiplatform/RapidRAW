import {
  getNimiShell,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiAppScope,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import { clampAdjustments } from '@/core/develop';
import { loadPersistedWorkspace, savePersistedWorkspace } from '@/core/storage';
import type { DevelopAdjustments, DevelopPreset, PresetCategory } from '@/core/types';

export const RAPIDRAW_INTEGRATION_ID = 'io.github.nimiplatform.rapidraw.presets.v1';
export const RAPIDRAW_INTEGRATION_DISPLAY_NAME =
  'RapidRAW · Darkroom Presets Library Provider';
export const PRESETS_LIST_OP = 'presets.list';
export const PRESETS_CREATE_OP = 'presets.create';

export interface PresetsListOutput {
  readonly totalPresets: number;
  readonly presets: readonly {
    readonly id: string;
    readonly name: string;
    readonly category: PresetCategory;
    readonly description: string;
    readonly builtIn: boolean;
    readonly adjustments: DevelopAdjustments;
    readonly createdAt: string;
  }[];
}

export interface PresetsCreateOutput {
  readonly totalPresets: number;
  readonly preset: {
    readonly id: string;
    readonly name: string;
    readonly category: PresetCategory;
    readonly description: string;
    readonly builtIn: boolean;
    readonly adjustments: DevelopAdjustments;
    readonly createdAt: string;
  };
}

const ADJUSTMENTS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    exposure: { type: 'number', minimum: -3, maximum: 3 },
    contrast: { type: 'number', minimum: -100, maximum: 100 },
    highlights: { type: 'number', minimum: -100, maximum: 100 },
    shadows: { type: 'number', minimum: -100, maximum: 100 },
    temperature: { type: 'number', minimum: 2500, maximum: 10000 },
    tint: { type: 'number', minimum: -100, maximum: 100 },
    vibrance: { type: 'number', minimum: -100, maximum: 100 },
    saturation: { type: 'number', minimum: -100, maximum: 100 },
    clarity: { type: 'number', minimum: -100, maximum: 100 },
    grain: { type: 'number', minimum: 0, maximum: 100 },
    vignette: { type: 'number', minimum: -100, maximum: 100 },
    toneCurve: {
      type: 'object',
      additionalProperties: false,
      properties: {
        black: { type: 'number', minimum: -50, maximum: 50 },
        mid: { type: 'number', minimum: -50, maximum: 50 },
        white: { type: 'number', minimum: -50, maximum: 50 },
      },
    },
  },
};

const PRESET_OBJECT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    category: { type: 'string' },
    description: { type: 'string' },
    builtIn: { type: 'boolean' },
    adjustments: ADJUSTMENTS_SCHEMA,
    createdAt: { type: 'string' },
  },
  required: ['id', 'name', 'category', 'description', 'builtIn', 'adjustments', 'createdAt'],
};

const LIST_PRESETS_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    category: {
      type: 'string',
      enum: ['Film', 'Editorial', 'Monochrome', 'AI Look', 'Custom'],
    },
    query: { type: 'string' },
  },
});

const LIST_PRESETS_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalPresets: { type: 'integer' },
    presets: { type: 'array', items: PRESET_OBJECT_SCHEMA },
  },
  required: ['totalPresets', 'presets'],
});

const CREATE_PRESET_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 64 },
    category: {
      type: 'string',
      enum: ['Film', 'Editorial', 'Monochrome', 'AI Look', 'Custom'],
    },
    description: { type: 'string', maxLength: 240 },
    adjustments: ADJUSTMENTS_SCHEMA,
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['name', 'adjustments'],
});

const CREATE_PRESET_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalPresets: { type: 'integer' },
    preset: PRESET_OBJECT_SCHEMA,
  },
  required: ['totalPresets', 'preset'],
});

export const RAPIDRAW_INTEGRATION_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: PRESETS_LIST_OP,
      displayName: 'List darkroom presets',
      description:
        'Lists built-in and custom RapidRAW darkroom grading presets with optional category and search query filters.',
      inputSchemaJson: LIST_PRESETS_INPUT_SCHEMA,
      outputSchemaJson: LIST_PRESETS_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: PRESETS_CREATE_OP,
      displayName: 'Create darkroom preset',
      description:
        'Validates, clamps, and persists a new RapidRAW darkroom grading preset into the local presets library.',
      inputSchemaJson: CREATE_PRESET_INPUT_SCHEMA,
      outputSchemaJson: CREATE_PRESET_OUTPUT_SCHEMA,
      effect: 'write',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

export interface RapidRawPresetsStoreAdapter {
  readonly listPresets: () => readonly DevelopPreset[];
  readonly createPreset: (preset: DevelopPreset) => readonly DevelopPreset[];
}

function createDefaultStoreAdapter(
  onPresetCreated?: (preset: DevelopPreset) => void,
): RapidRawPresetsStoreAdapter {
  return {
    listPresets: () => loadPersistedWorkspace().presets,
    createPreset: (preset) => {
      const current = loadPersistedWorkspace();
      const nextPresets = [...current.presets, preset];
      savePersistedWorkspace({
        ...current,
        presets: nextPresets,
      });
      onPresetCreated?.(preset);
      return nextPresets;
    },
  };
}

function normalizeCategory(raw: unknown): PresetCategory {
  if (
    raw === 'Film' ||
    raw === 'Editorial' ||
    raw === 'Monochrome' ||
    raw === 'AI Look' ||
    raw === 'Custom'
  ) {
    return raw;
  }
  return 'Custom';
}

function projectPreset(p: DevelopPreset) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description,
    builtIn: p.builtIn,
    adjustments: clampAdjustments(p.adjustments),
    createdAt: p.createdAt,
  };
}

export function dispatchRapidRawPresetsOperation(
  store: RapidRawPresetsStoreAdapter,
  operation: string,
  inputJson: string,
): PresetsListOutput | PresetsCreateOutput {
  let parsedInput: Record<string, unknown> = {};
  if (inputJson && inputJson.trim()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(inputJson);
    } catch {
      throw new Error('RAPIDRAW_INVALID_INPUT');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('RAPIDRAW_INVALID_INPUT');
    }
    parsedInput = parsed as Record<string, unknown>;
  }

  if (operation === PRESETS_LIST_OP) {
    const allPresets = store.listPresets();
    const categoryFilter =
      typeof parsedInput.category === 'string' && parsedInput.category.trim()
        ? parsedInput.category.trim()
        : null;
    const queryFilter =
      typeof parsedInput.query === 'string' && parsedInput.query.trim()
        ? parsedInput.query.trim().toLowerCase()
        : null;

    const filtered = allPresets.filter((p) => {
      if (categoryFilter && p.category !== categoryFilter) return false;
      if (
        queryFilter &&
        !p.name.toLowerCase().includes(queryFilter) &&
        !p.description.toLowerCase().includes(queryFilter)
      ) {
        return false;
      }
      return true;
    });

    return {
      totalPresets: filtered.length,
      presets: filtered.map(projectPreset),
    };
  }

  if (operation === PRESETS_CREATE_OP) {
    const rawName = typeof parsedInput.name === 'string' ? parsedInput.name.trim() : '';
    if (!rawName) {
      throw new Error('RAPIDRAW_PRESET_NAME_REQUIRED');
    }
    const rawAdj = parsedInput.adjustments;
    if (!rawAdj || typeof rawAdj !== 'object' || Array.isArray(rawAdj)) {
      throw new Error('RAPIDRAW_ADJUSTMENTS_REQUIRED');
    }

    const description =
      typeof parsedInput.description === 'string' && parsedInput.description.trim()
        ? parsedInput.description.trim().slice(0, 240)
        : 'Created via RapidRAW cross-app presets integration.';
    const notes = Array.isArray(parsedInput.notes)
      ? parsedInput.notes
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 200))
          .slice(0, 6)
      : undefined;

    const created: DevelopPreset = {
      id: `preset-int-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: rawName.slice(0, 64),
      category: normalizeCategory(parsedInput.category),
      description,
      builtIn: false,
      adjustments: clampAdjustments(rawAdj as Partial<DevelopAdjustments>),
      ...(notes && notes.length > 0 ? { notes } : {}),
      createdAt: new Date().toISOString(),
    };

    const nextPresets = store.createPreset(created);
    return {
      totalPresets: nextPresets.length,
      preset: projectPreset(created),
    };
  }

  throw new Error('RAPIDRAW_UNSUPPORTED_OPERATION');
}

/**
 * Resolves the integration provider directly from `scope.client.integration`
 * without importing runtime code from `@nimiplatform/sdk`.
 */
export function resolveRapidRawIntegrationProvider(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * On-demand runtime check helper for integration setup, intentionally omitting `action`
 * because `NimiRequireRuntimeAction` does not include an integration action.
 */
export async function requireRapidRawIntegrationRuntime(
  options: {
    readonly silent?: boolean;
    readonly signal?: AbortSignal;
  } = {},
): Promise<NimiRequireRuntimeResult> {
  return requireNimiRuntime({
    feature: 'RapidRAW Presets Integration',
    ...(options.silent !== undefined ? { silent: options.silent } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

export async function serveRapidRawPresetsIntegrationScope(
  provider: NimiAppIntegrationProvider,
  store: RapidRawPresetsStoreAdapter,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: RAPIDRAW_INTEGRATION_ID,
    displayName: RAPIDRAW_INTEGRATION_DISPLAY_NAME,
    skill:
      'List built-in and custom RapidRAW darkroom photo grading presets or create new clamped look presets in the user library.',
    operations: [...RAPIDRAW_INTEGRATION_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25_000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('RAPIDRAW_TARGET_MISMATCH');
          }
          const payload = dispatchRapidRawPresetsOperation(
            store,
            call.operation,
            call.inputJson,
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^RAPIDRAW_[A-Z_]+$/u.test(cause.message)
              ? cause.message
              : 'RAPIDRAW_OPERATION_FAILED';
        }

        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

/**
 * Passively attaches to `<nimi-shell>` and registers `io.github.nimiplatform.rapidraw.presets.v1`
 * whenever a connected Runtime scope provides `scope.client.integration`.
 */
export function attachRapidRawPresetsIntegrationProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly store?: RapidRawPresetsStoreAdapter;
    readonly onPresetCreated?: (preset: DevelopPreset) => void;
  } = {},
): () => void {
  const store = options.store ?? createDefaultStoreAdapter(options.onPresetCreated);

  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined): void => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveRapidRawIntegrationProvider(scope);
    if (!provider) return;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveRapidRawPresetsIntegrationScope(provider, store, controller.signal)
      .catch(() => {
        // Provider unavailable or integration.provide not active on this session.
      })
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event): void => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onDisconnected = (): void => {
    stopCurrent();
  };

  const onRevoked = (): void => {
    stopCurrent();
  };

  const bind = (shell: NimiShellElement): void => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}
