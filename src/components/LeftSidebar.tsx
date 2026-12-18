import React, { useRef, useState } from 'react';
import {
  Camera,
  CopyPlus,
  Download,
  FileCode2,
  History,
  Plus,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Strings } from '@/core/i18n';
import type {
  DevelopAdjustments,
  DevelopPreset,
  PhotoItem,
} from '@/core/types';

export type LeftSidebarTab = 'presets' | 'history' | 'copies';

interface LeftSidebarProps {
  readonly photo: PhotoItem;
  readonly presets: readonly DevelopPreset[];
  readonly strings: Strings;
  readonly onApplyPreset: (preset: DevelopPreset) => void;
  readonly onSaveCurrentAsPreset: (name: string) => void;
  readonly onDeletePreset: (presetId: string) => void;
  readonly onExportPresetXmp: (preset: DevelopPreset) => void;
  readonly onExportAllPresetsJson: () => void;
  readonly onImportPresetFile: (file: File) => void;
  readonly onRestoreHistory: (adjustments: DevelopAdjustments, label: string) => void;
  readonly onCreateVirtualCopy: () => void;
  readonly onSelectVirtualCopy: (copyId: string | null) => void;
  readonly onDeleteVirtualCopy: (copyId: string) => void;
  readonly statusBanner: string | null;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  photo,
  presets,
  strings,
  onApplyPreset,
  onSaveCurrentAsPreset,
  onDeletePreset,
  onExportPresetXmp,
  onExportAllPresetsJson,
  onImportPresetFile,
  onRestoreHistory,
  onCreateVirtualCopy,
  onSelectVirtualCopy,
  onDeleteVirtualCopy,
  statusBanner,
}) => {
  const [activeTab, setActiveTab] = useState<LeftSidebarTab>('presets');
  const [newPresetName, setNewPresetName] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    onSaveCurrentAsPreset(trimmed);
    setNewPresetName('');
  };

  return (
    <aside
      className="flex h-full w-[264px] shrink-0 flex-col border-r"
      style={{
        backgroundColor: 'var(--rr-bg-panel)',
        borderColor: 'var(--rr-border)',
      }}
    >
      {/* Left Navigation Tabs */}
      <div
        className="grid grid-cols-3 border-b text-[11px] font-medium"
        style={{ borderColor: 'var(--rr-border)' }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('presets')}
          className="flex cursor-pointer items-center justify-center gap-1 border-b-2 px-2 py-2.5 transition-colors"
          style={{
            borderBottomColor: activeTab === 'presets' ? 'var(--rr-accent)' : 'transparent',
            color:
              activeTab === 'presets' ? 'var(--rr-text-primary)' : 'var(--rr-text-muted)',
          }}
        >
          <Sliders size={12} />
          <span>{strings.presetsTab}</span>
          <span
            data-testid="raw-preset-count"
            className="rounded-full px-1.5 py-0.2 font-mono text-[10px]"
            style={{
              backgroundColor: 'var(--rr-bg-elevated)',
              color: 'var(--rr-accent)',
            }}
          >
            {presets.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className="flex cursor-pointer items-center justify-center gap-1 border-b-2 px-2 py-2.5 transition-colors"
          style={{
            borderBottomColor: activeTab === 'history' ? 'var(--rr-accent)' : 'transparent',
            color:
              activeTab === 'history' ? 'var(--rr-text-primary)' : 'var(--rr-text-muted)',
          }}
        >
          <History size={12} />
          <span>{strings.historyTab}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('copies')}
          className="flex cursor-pointer items-center justify-center gap-1 border-b-2 px-2 py-2.5 transition-colors"
          style={{
            borderBottomColor: activeTab === 'copies' ? 'var(--rr-accent)' : 'transparent',
            color:
              activeTab === 'copies' ? 'var(--rr-text-primary)' : 'var(--rr-text-muted)',
          }}
        >
          <Camera size={12} />
          <span className="truncate">{strings.copiesExifTab}</span>
        </button>
      </div>

      {statusBanner && (
        <div
          className="border-b px-3 py-1.5 text-[11px]"
          style={{
            borderColor: 'var(--rr-border)',
            backgroundColor: 'var(--rr-accent-soft)',
            color: 'var(--rr-accent)',
          }}
        >
          {statusBanner}
        </div>
      )}

      {/* PRESETS TAB */}
      {activeTab === 'presets' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Save Current Look form */}
          <form
            onSubmit={handleSavePreset}
            className="flex gap-1.5 border-b p-2.5"
            style={{ borderColor: 'var(--rr-border)' }}
          >
            <input
              type="text"
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              placeholder={strings.presetNamePlaceholder}
              maxLength={64}
              className="min-w-0 flex-1 rounded border px-2 py-1 text-xs outline-none focus:border-amber-500"
              style={{
                backgroundColor: 'var(--rr-bg-input)',
                borderColor: 'var(--rr-border)',
                color: 'var(--rr-text-primary)',
              }}
            />
            <button
              type="submit"
              disabled={!newPresetName.trim()}
              title={strings.savePreset}
              className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                backgroundColor: 'var(--rr-accent)',
                color: '#141518',
              }}
            >
              <Plus size={13} />
            </button>
          </form>

          {/* Preset List */}
          <div className="rr-scroll flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {presets.map((preset) => {
              const isSelected = photo.activePresetId === preset.id;
              return (
                <div
                  key={preset.id}
                  className="group rounded-md border p-2 transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--rr-accent-soft)'
                      : 'var(--rr-bg-elevated)',
                    borderColor: isSelected
                      ? 'var(--rr-accent-border)'
                      : 'var(--rr-border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onApplyPreset(preset)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="truncate text-xs font-semibold"
                          style={{ color: 'var(--rr-text-primary)' }}
                        >
                          {preset.name}
                        </span>
                        <span
                          className="shrink-0 rounded px-1 py-0.5 text-[9px] font-medium uppercase"
                          style={{
                            backgroundColor: 'var(--rr-bg-input)',
                            color: 'var(--rr-text-muted)',
                          }}
                        >
                          {preset.category}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed"
                        style={{ color: 'var(--rr-text-secondary)' }}
                      >
                        {preset.description}
                      </p>
                      <div
                        className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[9px]"
                        style={{ color: 'var(--rr-text-muted)' }}
                      >
                        <span>
                          EV {preset.adjustments.exposure >= 0 ? '+' : ''}
                          {preset.adjustments.exposure.toFixed(2)}
                        </span>
                        <span>·</span>
                        <span>{preset.adjustments.temperature}K</span>
                        <span>·</span>
                        <span>C {preset.adjustments.contrast}</span>
                        <span>·</span>
                        <span>G {preset.adjustments.grain}</span>
                      </div>
                    </button>

                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => onExportPresetXmp(preset)}
                        title={strings.exportXmp}
                        className="cursor-pointer rounded p-1 opacity-70 hover:opacity-100"
                        style={{ color: 'var(--rr-text-secondary)' }}
                      >
                        <FileCode2 size={12} />
                      </button>
                      {!preset.builtIn && (
                        <button
                          type="button"
                          onClick={() => onDeletePreset(preset.id)}
                          title={strings.deletePreset}
                          className="cursor-pointer rounded p-1 text-red-400/80 hover:text-red-400"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Preset Interchange Footer (.xmp / JSON) */}
          <div
            className="flex items-center gap-1.5 border-t p-2.5"
            style={{ borderColor: 'var(--rr-border)' }}
          >
            <input
              ref={importInputRef}
              type="file"
              accept=".xmp,.json,application/json,application/xml,text/xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportPresetFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded border px-2 py-1.5 text-[11px] font-medium transition-colors hover:border-amber-500/60"
              style={{
                backgroundColor: 'var(--rr-bg-elevated)',
                borderColor: 'var(--rr-border)',
                color: 'var(--rr-text-primary)',
              }}
            >
              <Upload size={11} />
              <span>{strings.importPreset}</span>
            </button>
            <button
              type="button"
              onClick={onExportAllPresetsJson}
              title={strings.exportJson}
              className="flex cursor-pointer items-center justify-center gap-1 rounded border px-2 py-1.5 text-[11px] font-medium transition-colors hover:border-amber-500/60"
              style={{
                backgroundColor: 'var(--rr-bg-elevated)',
                borderColor: 'var(--rr-border)',
                color: 'var(--rr-text-secondary)',
              }}
            >
              <Download size={11} />
              <span>JSON</span>
            </button>
          </div>
        </div>
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="rr-scroll flex-1 space-y-1 overflow-y-auto p-2.5">
          {[...photo.history].reverse().map((entry, idx) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onRestoreHistory(entry.adjustments, entry.label)}
              className="flex w-full cursor-pointer items-center justify-between rounded border px-2.5 py-1.5 text-left text-xs transition-colors hover:border-amber-500/60"
              style={{
                backgroundColor: idx === 0 ? 'var(--rr-accent-soft)' : 'var(--rr-bg-elevated)',
                borderColor: idx === 0 ? 'var(--rr-accent-border)' : 'var(--rr-border)',
                color: 'var(--rr-text-primary)',
              }}
            >
              <span className="truncate font-medium">{entry.label}</span>
              <span className="ml-2 shrink-0 font-mono text-[10px]" style={{ color: 'var(--rr-text-muted)' }}>
                {entry.adjustments.temperature}K
              </span>
            </button>
          ))}
        </div>
      )}

      {/* VIRTUAL COPIES & EXIF TAB */}
      {activeTab === 'copies' && (
        <div className="rr-scroll flex-1 space-y-3 overflow-y-auto p-2.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span
                className="text-[10px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--rr-text-muted)' }}
              >
                {strings.virtualCopy}
              </span>
              <button
                type="button"
                onClick={onCreateVirtualCopy}
                className="flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor: 'var(--rr-accent-soft)',
                  color: 'var(--rr-accent)',
                }}
              >
                <CopyPlus size={11} />
                <span>{strings.newVirtualCopy}</span>
              </button>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => onSelectVirtualCopy(null)}
                className="flex w-full cursor-pointer items-center justify-between rounded border px-2.5 py-1.5 text-left text-xs"
                style={{
                  backgroundColor:
                    photo.activeCopyId === null ? 'var(--rr-accent-soft)' : 'var(--rr-bg-elevated)',
                  borderColor:
                    photo.activeCopyId === null ? 'var(--rr-accent-border)' : 'var(--rr-border)',
                  color: 'var(--rr-text-primary)',
                }}
              >
                <span className="font-medium">{strings.masterCopy}</span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--rr-text-muted)' }}>
                  RAW
                </span>
              </button>

              {photo.virtualCopies.map((copy) => {
                const active = photo.activeCopyId === copy.id;
                return (
                  <div
                    key={copy.id}
                    className="flex items-center justify-between rounded border px-2.5 py-1.5 text-xs"
                    style={{
                      backgroundColor: active ? 'var(--rr-accent-soft)' : 'var(--rr-bg-elevated)',
                      borderColor: active ? 'var(--rr-accent-border)' : 'var(--rr-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectVirtualCopy(copy.id)}
                      className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium"
                      style={{ color: 'var(--rr-text-primary)' }}
                    >
                      {copy.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteVirtualCopy(copy.id)}
                      className="ml-1 cursor-pointer text-red-400/75 hover:text-red-400"
                      aria-label={`Delete ${copy.name}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* EXIF & Lens Metadata Card */}
          <div
            className="rounded-md border p-2.5"
            style={{
              backgroundColor: 'var(--rr-bg-elevated)',
              borderColor: 'var(--rr-border)',
            }}
          >
            <h3
              className="mb-2 text-[10px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--rr-text-muted)' }}
            >
              {strings.exifMetadata}
            </h3>
            <dl className="space-y-1.5 text-[11px]">
              {[
                ['File', photo.filename],
                ['Camera', photo.exif.camera],
                ['Lens', photo.exif.lens],
                ['Exposure', `${photo.exif.aperture} · ${photo.exif.shutterSpeed} · ISO ${photo.exif.iso}`],
                ['Focal', photo.exif.focalLength],
                ['Sensor', `${photo.exif.bitDepth} · ${photo.exif.colorSpace}`],
                ['Captured', photo.exif.capturedAt],
                ['Location', photo.exif.location],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt style={{ color: 'var(--rr-text-muted)' }}>{k}</dt>
                  <dd
                    className="truncate text-right font-mono"
                    style={{ color: 'var(--rr-text-primary)' }}
                    title={v}
                  >
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </aside>
  );
};
