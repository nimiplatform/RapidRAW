import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  CopyPlus,
  Download,
  ImagePlus,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AiColoristDrawer } from '@/components/AiColoristDrawer';
import { DevelopPanel } from '@/components/DevelopPanel';
import { FilmstripDock } from '@/components/FilmstripDock';
import { LeftSidebar } from '@/components/LeftSidebar';
import { RapidRawLogo } from '@/components/RapidRawLogo';
import { ViewportStage } from '@/components/ViewportStage';
import { clampAdjustments, DEFAULT_ADJUSTMENTS, developImageData } from '@/core/develop';
import { computeHistogram } from '@/core/histogram';
import { getStrings } from '@/core/i18n';
import {
  exportPresetsToJson,
  exportPresetToXmp,
  parsePresetFromXmp,
  parsePresetsFromJson,
} from '@/core/presets';
import {
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  renderSyntheticSample,
} from '@/core/samples';
import { loadPersistedWorkspace, savePersistedWorkspace } from '@/core/storage';
import type {
  DevelopAdjustments,
  DevelopPreset,
  Locale,
  PhotoItem,
  PixelBuffer,
  RapidRawWorkspaceState,
} from '@/core/types';
import type { AiDarkroomLook } from '@/nimi/colorist';
import { attachRapidRawPresetsIntegrationProvider } from '@/nimi/presets-provider';
import {
  attachPassiveNimiLifecycle,
  type NimiShellElement,
  type RequireRuntimeFn,
} from '@/nimi/runtime';

interface AppProps {
  readonly initialWorkspace?: RapidRawWorkspaceState;
  readonly requireRuntimeFn?: RequireRuntimeFn;
  readonly shell?: NimiShellElement | null;
}

const MAX_UPLOAD_EDGE = 1080;

function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '-')
      .replace(/^-|-$/gu, '')
      .slice(0, 48) || 'rapidraw-export'
  );
}

function decodeImageFileToBuffer(
  file: File,
): Promise<{ readonly buffer: PixelBuffer; readonly dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data URL.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const scale = Math.min(1, MAX_UPLOAD_EDGE / Math.max(img.naturalWidth, img.naturalHeight, 1));
        const width = Math.max(16, Math.round(img.naturalWidth * scale));
        const height = Math.max(16, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        resolve({
          buffer: {
            width,
            height,
            data: new Uint8ClampedArray(imageData.data),
          },
          dataUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const App: React.FC<AppProps> = ({
  initialWorkspace,
  requireRuntimeFn,
  shell,
}) => {
  const [workspace, setWorkspace] = useState<RapidRawWorkspaceState>(
    () => initialWorkspace ?? loadPersistedWorkspace(),
  );
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [uploadedBuffers, setUploadedBuffers] = useState<Readonly<Record<string, PixelBuffer>>>(
    {},
  );

  const openPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  const strings = useMemo(() => getStrings(workspace.locale), [workspace.locale]);

  const showStatus = useCallback((msg: string) => {
    setStatusBanner(msg);
  }, []);

  useEffect(() => {
    if (!statusBanner) return;
    const timer = setTimeout(() => setStatusBanner(null), 3600);
    return () => clearTimeout(timer);
  }, [statusBanner]);

  // Persist workspace to localStorage whenever state updates
  useEffect(() => {
    savePersistedWorkspace(workspace);
  }, [workspace]);

  // Apply surface theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Passive Nimi lifecycle — retains ALL local photos, adjustments, virtual copies & presets on disconnect
  useEffect(() => {
    return attachPassiveNimiLifecycle({ shell });
  }, [shell]);

  // Cross-app `io.github.nimiplatform.rapidraw.presets.v1` integration provider
  useEffect(() => {
    return attachRapidRawPresetsIntegrationProvider({
      shell,
      store: {
        listPresets: () => workspaceRef.current.presets,
        createPreset: (preset) => {
          const nextPresets = [...workspaceRef.current.presets, preset];
          setWorkspace((prev) => ({
            ...prev,
            presets: [...prev.presets, preset],
          }));
          return nextPresets;
        },
      },
    });
  }, [shell]);

  const activePhoto: PhotoItem = useMemo(
    () =>
      workspace.photos.find((p) => p.id === workspace.activePhotoId) ??
      workspace.photos[0]!,
    [workspace.photos, workspace.activePhotoId],
  );

  const sourceBuffer: PixelBuffer = useMemo(() => {
    if (activePhoto.sourceKind === 'uploaded') {
      const existing = uploadedBuffers[activePhoto.id];
      if (existing) return existing;
      return renderSyntheticSample('synthetic-alpine', PREVIEW_WIDTH, PREVIEW_HEIGHT);
    }
    return renderSyntheticSample(activePhoto.sourceKind, PREVIEW_WIDTH, PREVIEW_HEIGHT);
  }, [activePhoto.id, activePhoto.sourceKind, uploadedBuffers]);

  // Re-hydrate uploaded dataUrl into PixelBuffer if reloaded from localStorage
  useEffect(() => {
    if (
      activePhoto.sourceKind !== 'uploaded' ||
      !activePhoto.uploadedDataUrl ||
      uploadedBuffers[activePhoto.id]
    ) {
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const scale = Math.min(1, MAX_UPLOAD_EDGE / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const width = Math.max(16, Math.round(img.naturalWidth * scale));
      const height = Math.max(16, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      setUploadedBuffers((prev) => ({
        ...prev,
        [activePhoto.id]: {
          width,
          height,
          data: new Uint8ClampedArray(imageData.data),
        },
      }));
    };
    img.src = activePhoto.uploadedDataUrl;
    return () => {
      cancelled = true;
    };
  }, [activePhoto.id, activePhoto.sourceKind, activePhoto.uploadedDataUrl, uploadedBuffers]);

  // Real-time non-destructive pixel pipeline & 64-bin RGB histogram
  const developedBuffer = useMemo(
    () => developImageData(sourceBuffer, activePhoto.adjustments),
    [sourceBuffer, activePhoto.adjustments],
  );

  const histogram = useMemo(
    () => computeHistogram(developedBuffer.data),
    [developedBuffer],
  );

  const activePresetName = useMemo(
    () =>
      activePhoto.activePresetId
        ? (workspace.presets.find((p) => p.id === activePhoto.activePresetId)?.name ?? null)
        : null,
    [activePhoto.activePresetId, workspace.presets],
  );

  const updateActivePhoto = useCallback(
    (updater: (photo: PhotoItem) => PhotoItem) => {
      setWorkspace((prev) => ({
        ...prev,
        photos: prev.photos.map((p) =>
          p.id === prev.activePhotoId ? updater(p) : p,
        ),
      }));
    },
    [],
  );

  const handleLiveAdjustmentsChange = useCallback(
    (nextRaw: DevelopAdjustments) => {
      const next = clampAdjustments(nextRaw);
      updateActivePhoto((photo) => {
        const updatedCopies = photo.activeCopyId
          ? photo.virtualCopies.map((c) =>
              c.id === photo.activeCopyId ? { ...c, adjustments: next } : c,
            )
          : photo.virtualCopies;
        return {
          ...photo,
          adjustments: next,
          activePresetId: null,
          virtualCopies: updatedCopies,
        };
      });
    },
    [updateActivePhoto],
  );

  const handleCommitAdjustments = useCallback(
    (label: string, nextRaw: DevelopAdjustments) => {
      const next = clampAdjustments(nextRaw);
      updateActivePhoto((photo) => ({
        ...photo,
        adjustments: next,
        history: [
          ...photo.history.slice(-23),
          {
            id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            label,
            adjustments: next,
          },
        ],
      }));
    },
    [updateActivePhoto],
  );

  const handleResetAdjustments = useCallback(() => {
    const reset = clampAdjustments(DEFAULT_ADJUSTMENTS);
    updateActivePhoto((photo) => ({
      ...photo,
      adjustments: reset,
      activePresetId: null,
      virtualCopies: photo.activeCopyId
        ? photo.virtualCopies.map((c) =>
            c.id === photo.activeCopyId ? { ...c, adjustments: reset } : c,
          )
        : photo.virtualCopies,
      history: [
        ...photo.history.slice(-23),
        {
          id: `hist-reset-${Date.now()}`,
          timestamp: new Date().toISOString(),
          label: 'Reset All Adjustments',
          adjustments: reset,
        },
      ],
    }));
  }, [updateActivePhoto]);

  const handleApplyPreset = useCallback(
    (preset: DevelopPreset) => {
      const clamped = clampAdjustments(preset.adjustments);
      updateActivePhoto((photo) => ({
        ...photo,
        adjustments: clamped,
        activePresetId: preset.id,
        virtualCopies: photo.activeCopyId
          ? photo.virtualCopies.map((c) =>
              c.id === photo.activeCopyId ? { ...c, adjustments: clamped } : c,
            )
          : photo.virtualCopies,
        history: [
          ...photo.history.slice(-23),
          {
            id: `hist-preset-${Date.now()}`,
            timestamp: new Date().toISOString(),
            label: `Preset: ${preset.name}`,
            adjustments: clamped,
          },
        ],
      }));
    },
    [updateActivePhoto],
  );

  const handleSaveCurrentAsPreset = useCallback(
    (name: string) => {
      const created: DevelopPreset = {
        id: `preset-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim().slice(0, 64),
        category: 'Custom',
        description: `Custom darkroom look saved from ${activePhoto.title}.`,
        builtIn: false,
        adjustments: clampAdjustments(activePhoto.adjustments),
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        presets: [...prev.presets, created],
        photos: prev.photos.map((p) =>
          p.id === prev.activePhotoId ? { ...p, activePresetId: created.id } : p,
        ),
      }));
      showStatus(`Saved preset "${created.name}"`);
    },
    [activePhoto.adjustments, activePhoto.title, showStatus],
  );

  const handleDeletePreset = useCallback((presetId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      presets: prev.presets.filter((p) => p.builtIn || p.id !== presetId),
      photos: prev.photos.map((p) =>
        p.activePresetId === presetId ? { ...p, activePresetId: null } : p,
      ),
    }));
  }, []);

  const handleApplyAiLookAndSavePreset = useCallback(
    (look: AiDarkroomLook) => {
      const clamped = clampAdjustments(look.adjustments);
      const created: DevelopPreset = {
        id: `preset-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: look.presetName,
        category: 'AI Look',
        description: look.description,
        builtIn: false,
        adjustments: clamped,
        ...(look.notes.length > 0 ? { notes: look.notes } : {}),
        createdAt: new Date().toISOString(),
      };

      setWorkspace((prev) => ({
        ...prev,
        presets: [...prev.presets, created],
        photos: prev.photos.map((p) =>
          p.id === prev.activePhotoId
            ? {
                ...p,
                adjustments: clamped,
                activePresetId: created.id,
                virtualCopies: p.activeCopyId
                  ? p.virtualCopies.map((c) =>
                      c.id === p.activeCopyId ? { ...c, adjustments: clamped } : c,
                    )
                  : p.virtualCopies,
                history: [
                  ...p.history.slice(-23),
                  {
                    id: `hist-ai-${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    label: `AI Look: ${created.name}`,
                    adjustments: clamped,
                  },
                ],
              }
            : p,
        ),
      }));
      showStatus(`Applied & saved "${created.name}"`);
    },
    [showStatus],
  );

  const handleExportPresetXmp = useCallback(
    (preset: DevelopPreset) => {
      const xmp = exportPresetToXmp(preset);
      const blob = new Blob([xmp], { type: 'application/rdf+xml;charset=utf-8' });
      triggerBlobDownload(`${slugify(preset.name)}.xmp`, blob);
      showStatus(`Exported ${slugify(preset.name)}.xmp`);
    },
    [showStatus],
  );

  const handleExportAllPresetsJson = useCallback(() => {
    const json = exportPresetsToJson(workspace.presets);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload('rapidraw-presets.json', blob);
    showStatus(`Exported ${workspace.presets.length} presets as JSON`);
  }, [workspace.presets, showStatus]);

  const handleImportPresetFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const isXmp =
          file.name.toLowerCase().endsWith('.xmp') || text.trimStart().startsWith('<');
        const imported: readonly DevelopPreset[] = isXmp
          ? [parsePresetFromXmp(text, file.name.replace(/\.xmp$/iu, ''))]
          : parsePresetsFromJson(text);

        setWorkspace((prev) => ({
          ...prev,
          presets: [...prev.presets, ...imported],
        }));
        showStatus(`Imported ${imported.length} preset${imported.length > 1 ? 's' : ''}`);
      } catch (err) {
        showStatus(err instanceof Error ? err.message : 'Failed to import preset file.');
      }
    },
    [showStatus],
  );

  const handleCreateVirtualCopy = useCallback(() => {
    updateActivePhoto((photo) => {
      const copyNum = photo.virtualCopies.length + 1;
      const copy = {
        id: `vcopy-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: `Virtual Copy ${copyNum}`,
        createdAt: new Date().toISOString(),
        adjustments: clampAdjustments(photo.adjustments),
      };
      return {
        ...photo,
        virtualCopies: [...photo.virtualCopies, copy],
        activeCopyId: copy.id,
      };
    });
    showStatus('Created Virtual Copy');
  }, [updateActivePhoto, showStatus]);

  const handleSelectVirtualCopy = useCallback(
    (copyId: string | null) => {
      updateActivePhoto((photo) => {
        if (copyId === null) {
          const masterAdj = photo.history[0]?.adjustments ?? DEFAULT_ADJUSTMENTS;
          return {
            ...photo,
            activeCopyId: null,
            adjustments: clampAdjustments(masterAdj),
            activePresetId: null,
          };
        }
        const copy = photo.virtualCopies.find((c) => c.id === copyId);
        if (!copy) return photo;
        return {
          ...photo,
          activeCopyId: copy.id,
          adjustments: clampAdjustments(copy.adjustments),
          activePresetId: null,
        };
      });
    },
    [updateActivePhoto],
  );

  const handleDeleteVirtualCopy = useCallback(
    (copyId: string) => {
      updateActivePhoto((photo) => ({
        ...photo,
        virtualCopies: photo.virtualCopies.filter((c) => c.id !== copyId),
        activeCopyId: photo.activeCopyId === copyId ? null : photo.activeCopyId,
      }));
    },
    [updateActivePhoto],
  );

  const handleRestoreHistory = useCallback(
    (adj: DevelopAdjustments, label: string) => {
      const clamped = clampAdjustments(adj);
      updateActivePhoto((photo) => ({
        ...photo,
        adjustments: clamped,
        activePresetId: null,
      }));
      showStatus(`Restored "${label}"`);
    },
    [updateActivePhoto, showStatus],
  );

  const handleImportPhotoFile = useCallback(
    async (file: File) => {
      try {
        const { buffer, dataUrl } = await decodeImageFileToBuffer(file);
        const photoId = `photo-upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const cleanTitle = file.name.replace(/\.[^.]+$/u, '').slice(0, 40) || 'Local Photo';
        const baseAdj = clampAdjustments(DEFAULT_ADJUSTMENTS);

        const newPhoto: PhotoItem = {
          id: photoId,
          title: cleanTitle,
          subtitle: 'Local Import',
          filename: file.name,
          sourceKind: 'uploaded',
          uploadedDataUrl: dataUrl,
          width: buffer.width,
          height: buffer.height,
          exif: {
            camera: 'Local Browser Import',
            lens: file.type.replace('image/', '').toUpperCase() || 'RGB Image',
            focalLength: '—',
            aperture: '—',
            shutterSpeed: '—',
            iso: 100,
            bitDepth: '8-bit sRGB',
            colorSpace: 'sRGB',
            capturedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            location: 'Local Device',
          },
          adjustments: baseAdj,
          activePresetId: null,
          history: [
            {
              id: `hist-init-${photoId}`,
              timestamp: new Date().toISOString(),
              label: 'Local Import',
              adjustments: baseAdj,
            },
          ],
          virtualCopies: [],
          activeCopyId: null,
          rating: 0,
          flagged: false,
        };

        setUploadedBuffers((prev) => ({ ...prev, [photoId]: buffer }));
        setWorkspace((prev) => ({
          ...prev,
          photos: [...prev.photos, newPhoto],
          activePhotoId: photoId,
        }));
        showStatus(`Loaded "${file.name}" (${buffer.width}×${buffer.height})`);
      } catch (err) {
        showStatus(err instanceof Error ? err.message : 'Unable to open image file.');
      }
    },
    [showStatus],
  );

  const handleExportDevelopedImage = useCallback(
    (format: 'png' | 'jpeg') => {
      setExportMenuOpen(false);
      const canvas = document.createElement('canvas');
      canvas.width = developedBuffer.width;
      canvas.height = developedBuffer.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const imgData = ctx.createImageData(developedBuffer.width, developedBuffer.height);
      imgData.data.set(developedBuffer.data);
      ctx.putImageData(imgData, 0, 0);

      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const quality = format === 'jpeg' ? 0.92 : undefined;
      const ext = format === 'png' ? 'png' : 'jpg';
      const filename = `${slugify(activePhoto.title)}-developed.${ext}`;

      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              triggerBlobDownload(filename, blob);
              showStatus(`Exported ${filename}`);
            }
          },
          mime,
          quality,
        );
      }
    },
    [developedBuffer, activePhoto.title, showStatus],
  );

  const handleSelectLocale = useCallback((locale: Locale) => {
    setWorkspace((prev) => ({ ...prev, locale }));
  }, []);

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--rr-bg-canvas)',
        color: 'var(--rr-text-primary)',
      }}
    >
      {/* Hidden local photo picker */}
      <input
        ref={openPhotoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImportPhotoFile(file);
          e.target.value = '';
        }}
      />

      {/* Sleek Obsidian Top Workstation Toolbar (Zero permanent Nimi status bars or badges) */}
      <header
        className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-3"
        style={{
          backgroundColor: 'var(--rr-bg-panel)',
          borderColor: 'var(--rr-border)',
        }}
      >
        {/* Brand + Active Photo Info */}
        <div className="flex min-w-0 items-center gap-2.5">
          <RapidRawLogo size={26} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight">
                {strings.appTitle}
              </span>
              <span
                className="hidden truncate font-mono text-[11px] sm:inline"
                style={{ color: 'var(--rr-text-muted)' }}
              >
                {activePhoto.filename}
              </span>
            </div>
          </div>
        </div>

        {/* Center Darkroom Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openPhotoInputRef.current?.click()}
            className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-amber-500/60"
            style={{
              backgroundColor: 'var(--rr-bg-elevated)',
              borderColor: 'var(--rr-border)',
              color: 'var(--rr-text-primary)',
            }}
          >
            <ImagePlus size={13} />
            <span className="hidden md:inline">{strings.openPhoto}</span>
          </button>

          <button
            type="button"
            onClick={() => setSplitCompare((prev) => !prev)}
            aria-pressed={splitCompare}
            className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: splitCompare ? 'var(--rr-accent-soft)' : 'var(--rr-bg-elevated)',
              borderColor: splitCompare ? 'var(--rr-accent-border)' : 'var(--rr-border)',
              color: splitCompare ? 'var(--rr-accent)' : 'var(--rr-text-primary)',
            }}
          >
            <Columns2 size={13} />
            <span className="hidden md:inline">{strings.splitCompare}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateVirtualCopy}
            title={strings.newVirtualCopy}
            className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-amber-500/60"
            style={{
              backgroundColor: 'var(--rr-bg-elevated)',
              borderColor: 'var(--rr-border)',
              color: 'var(--rr-text-primary)',
            }}
          >
            <CopyPlus size={13} />
            <span className="hidden lg:inline">{strings.virtualCopy}</span>
          </button>

          <button
            type="button"
            onClick={handleResetAdjustments}
            title={strings.resetAll}
            className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-amber-500/60"
            style={{
              backgroundColor: 'var(--rr-bg-elevated)',
              borderColor: 'var(--rr-border)',
              color: 'var(--rr-text-secondary)',
            }}
          >
            <RotateCcw size={13} />
            <span className="hidden lg:inline">{strings.resetAll}</span>
          </button>

          {/* 1-Click Developed PNG / JPEG Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-amber-500/60"
              style={{
                backgroundColor: 'var(--rr-bg-elevated)',
                borderColor: 'var(--rr-border)',
                color: 'var(--rr-text-primary)',
              }}
            >
              <Download size={13} />
              <span>{strings.exportPhoto}</span>
            </button>

            {exportMenuOpen && (
              <div
                className="absolute right-0 z-30 mt-1 w-40 rounded-md border p-1 shadow-xl"
                style={{
                  backgroundColor: 'var(--rr-bg-elevated)',
                  borderColor: 'var(--rr-border-strong)',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleExportDevelopedImage('png')}
                  className="block w-full cursor-pointer rounded px-2.5 py-1.5 text-left text-xs hover:bg-amber-500/15"
                  style={{ color: 'var(--rr-text-primary)' }}
                >
                  {strings.exportPng}
                </button>
                <button
                  type="button"
                  onClick={() => handleExportDevelopedImage('jpeg')}
                  className="block w-full cursor-pointer rounded px-2.5 py-1.5 text-left text-xs hover:bg-amber-500/15"
                  style={{ color: 'var(--rr-text-primary)' }}
                >
                  {strings.exportJpeg}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Controls: Locale, Surface Theme, On-Demand AI Colorist Toggle */}
        <div className="flex items-center gap-1.5">
          <div
            className="flex overflow-hidden rounded-md border text-[11px] font-medium"
            style={{
              borderColor: 'var(--rr-border)',
              backgroundColor: 'var(--rr-bg-input)',
            }}
          >
            <button
              type="button"
              onClick={() => handleSelectLocale('en')}
              className="cursor-pointer px-2 py-1"
              style={{
                backgroundColor:
                  workspace.locale === 'en' ? 'var(--rr-bg-elevated)' : 'transparent',
                color:
                  workspace.locale === 'en' ? 'var(--rr-text-primary)' : 'var(--rr-text-muted)',
              }}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => handleSelectLocale('zh')}
              className="cursor-pointer px-2 py-1"
              style={{
                backgroundColor:
                  workspace.locale === 'zh' ? 'var(--rr-bg-elevated)' : 'transparent',
                color:
                  workspace.locale === 'zh' ? 'var(--rr-text-primary)' : 'var(--rr-text-muted)',
              }}
            >
              中文
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? strings.lightTheme : strings.darkroomTheme}
            aria-label={theme === 'dark' ? strings.lightTheme : strings.darkroomTheme}
            className="flex cursor-pointer items-center justify-center rounded-md border p-1.5"
            style={{
              backgroundColor: 'var(--rr-bg-elevated)',
              borderColor: 'var(--rr-border)',
              color: 'var(--rr-text-secondary)',
            }}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            type="button"
            data-testid="raw-open-ai-btn"
            onClick={() => setAiDrawerOpen((prev) => !prev)}
            className="flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-95"
            style={{
              backgroundColor: 'var(--rr-accent)',
              color: '#141518',
            }}
          >
            <Sparkles size={13} />
            <span>{strings.aiColorist}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workstation Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftSidebar
          photo={activePhoto}
          presets={workspace.presets}
          strings={strings}
          onApplyPreset={handleApplyPreset}
          onSaveCurrentAsPreset={handleSaveCurrentAsPreset}
          onDeletePreset={handleDeletePreset}
          onExportPresetXmp={handleExportPresetXmp}
          onExportAllPresetsJson={handleExportAllPresetsJson}
          onImportPresetFile={(file) => void handleImportPresetFile(file)}
          onRestoreHistory={handleRestoreHistory}
          onCreateVirtualCopy={handleCreateVirtualCopy}
          onSelectVirtualCopy={handleSelectVirtualCopy}
          onDeleteVirtualCopy={handleDeleteVirtualCopy}
          statusBanner={statusBanner}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <ViewportStage
            photo={activePhoto}
            sourceBuffer={sourceBuffer}
            developedBuffer={developedBuffer}
            splitCompare={splitCompare}
            splitRatio={splitRatio}
            activePresetName={activePresetName}
            strings={strings}
            onSplitRatioChange={setSplitRatio}
            onDropPhotoFile={(file) => void handleImportPhotoFile(file)}
          />

          <FilmstripDock
            photos={workspace.photos}
            activePhotoId={activePhoto.id}
            strings={strings}
            onSelectPhoto={(id) =>
              setWorkspace((prev) => ({ ...prev, activePhotoId: id }))
            }
            onTriggerOpenPhoto={() => openPhotoInputRef.current?.click()}
          />
        </div>

        <DevelopPanel
          adjustments={activePhoto.adjustments}
          histogram={histogram}
          strings={strings}
          onChange={handleLiveAdjustmentsChange}
          onCommit={handleCommitAdjustments}
        />
      </div>

      {/* On-Demand AI Darkroom Colorist Drawer */}
      {aiDrawerOpen && (
        <AiColoristDrawer
          photo={activePhoto}
          histogram={histogram}
          locale={workspace.locale}
          strings={strings}
          requireRuntimeFn={requireRuntimeFn}
          onApplyLookAndSavePreset={handleApplyAiLookAndSavePreset}
          onClose={() => setAiDrawerOpen(false)}
        />
      )}
    </div>
  );
};
