import { clampAdjustments } from './develop';
import { BUILTIN_PRESETS } from './presets';
import { createSeedPhotos } from './samples';
import type { DevelopPreset, PhotoItem, RapidRawWorkspaceState } from './types';

export const RAPIDRAW_STORAGE_KEY = 'rapidraw.workspace.v1';

export function createSeedWorkspace(): RapidRawWorkspaceState {
  const photos = createSeedPhotos();
  return {
    version: 1,
    photos,
    activePhotoId: photos[0]!.id,
    presets: [...BUILTIN_PRESETS],
    locale: 'en',
  };
}

function mergePresets(stored: readonly DevelopPreset[]): readonly DevelopPreset[] {
  const byId = new Map<string, DevelopPreset>();
  for (const preset of BUILTIN_PRESETS) {
    byId.set(preset.id, preset);
  }
  for (const preset of stored) {
    if (!preset || typeof preset.id !== 'string' || !preset.name) continue;
    if (byId.has(preset.id) && byId.get(preset.id)!.builtIn) continue;
    byId.set(preset.id, {
      ...preset,
      builtIn: false,
      adjustments: clampAdjustments(preset.adjustments),
    });
  }
  return [...byId.values()];
}

function sanitizePhoto(raw: PhotoItem): PhotoItem {
  return {
    ...raw,
    adjustments: clampAdjustments(raw.adjustments),
    history: Array.isArray(raw.history)
      ? raw.history.slice(-24).map((h) => ({
          ...h,
          adjustments: clampAdjustments(h.adjustments),
        }))
      : [],
    virtualCopies: Array.isArray(raw.virtualCopies)
      ? raw.virtualCopies.slice(-16).map((c) => ({
          ...c,
          adjustments: clampAdjustments(c.adjustments),
        }))
      : [],
    rating: typeof raw.rating === 'number' ? Math.max(0, Math.min(5, Math.round(raw.rating))) : 0,
    flagged: Boolean(raw.flagged),
  };
}

export function loadPersistedWorkspace(): RapidRawWorkspaceState {
  const seed = createSeedWorkspace();
  if (typeof window === 'undefined' || !window.localStorage) {
    return seed;
  }

  try {
    const raw = window.localStorage.getItem(RAPIDRAW_STORAGE_KEY);
    if (!raw) return seed;
    const parsed = JSON.parse(raw) as Partial<RapidRawWorkspaceState>;
    if (!parsed || typeof parsed !== 'object') return seed;

    const storedPhotos = Array.isArray(parsed.photos)
      ? parsed.photos.filter(
          (p): p is PhotoItem =>
            Boolean(p && typeof p === 'object' && typeof p.id === 'string' && typeof p.sourceKind === 'string'),
        )
      : [];

    // Ensure all 4 built-in sample photos exist while preserving edits and uploaded photos
    const photoMap = new Map<string, PhotoItem>();
    for (const seedPhoto of seed.photos) {
      photoMap.set(seedPhoto.id, seedPhoto);
    }
    for (const storedPhoto of storedPhotos) {
      photoMap.set(storedPhoto.id, sanitizePhoto(storedPhoto));
    }

    const photos = [...photoMap.values()];
    const activePhotoId =
      typeof parsed.activePhotoId === 'string' && photoMap.has(parsed.activePhotoId)
        ? parsed.activePhotoId
        : photos[0]!.id;

    const presets = Array.isArray(parsed.presets)
      ? mergePresets(parsed.presets)
      : [...BUILTIN_PRESETS];

    const locale = parsed.locale === 'zh' ? 'zh' : 'en';

    return {
      version: 1,
      photos,
      activePhotoId,
      presets,
      locale,
    };
  } catch {
    return seed;
  }
}

export function savePersistedWorkspace(state: RapidRawWorkspaceState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;

  try {
    window.localStorage.setItem(RAPIDRAW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Fallback if large uploaded image data URL exceeds localStorage quota:
    // keep adjustments, presets, and synthetic samples persisted cleanly.
    try {
      const compact: RapidRawWorkspaceState = {
        ...state,
        photos: state.photos.map((p) =>
          p.uploadedDataUrl && p.uploadedDataUrl.length > 260_000
            ? { ...p, uploadedDataUrl: undefined }
            : p,
        ),
      };
      window.localStorage.setItem(RAPIDRAW_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors in restricted/private contexts.
    }
  }
}
