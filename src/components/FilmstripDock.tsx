import React, { useEffect, useRef } from 'react';
import { ImagePlus, Star } from 'lucide-react';
import { developImageData } from '@/core/develop';
import type { Strings } from '@/core/i18n';
import { renderSyntheticSample, THUMB_HEIGHT, THUMB_WIDTH } from '@/core/samples';
import type { PhotoItem } from '@/core/types';

interface FilmstripDockProps {
  readonly photos: readonly PhotoItem[];
  readonly activePhotoId: string;
  readonly strings: Strings;
  readonly onSelectPhoto: (id: string) => void;
  readonly onTriggerOpenPhoto: () => void;
}

const PhotoThumbCanvas: React.FC<{ readonly photo: PhotoItem }> = ({ photo }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (photo.sourceKind === 'uploaded' && photo.uploadedDataUrl) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
    if (!ctx || typeof ctx.createImageData !== 'function') return;

    const kind =
      photo.sourceKind === 'uploaded' ? 'synthetic-alpine' : photo.sourceKind;
    const base = renderSyntheticSample(kind, THUMB_WIDTH, THUMB_HEIGHT);
    const developed = developImageData(base, photo.adjustments);
    const imgData = ctx.createImageData(THUMB_WIDTH, THUMB_HEIGHT);
    imgData.data.set(developed.data);
    ctx.putImageData(imgData, 0, 0);
  }, [photo.sourceKind, photo.uploadedDataUrl, photo.adjustments]);

  if (photo.sourceKind === 'uploaded' && photo.uploadedDataUrl) {
    return (
      <img
        src={photo.uploadedDataUrl}
        alt={photo.title}
        className="h-full w-full object-cover"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={THUMB_WIDTH}
      height={THUMB_HEIGHT}
      className="block h-full w-full object-cover"
    />
  );
};

export const FilmstripDock: React.FC<FilmstripDockProps> = ({
  photos,
  activePhotoId,
  strings,
  onSelectPhoto,
  onTriggerOpenPhoto,
}) => (
  <footer
    aria-label={strings.filmstripLabel}
    className="rr-scroll flex h-[92px] shrink-0 items-center gap-2.5 overflow-x-auto border-t px-3 py-2"
    style={{
      backgroundColor: 'var(--rr-bg-panel)',
      borderColor: 'var(--rr-border)',
    }}
  >
    {photos.map((photo) => {
      const isActive = photo.id === activePhotoId;
      return (
        <button
          key={photo.id}
          type="button"
          onClick={() => onSelectPhoto(photo.id)}
          className="group relative flex h-[72px] w-[118px] shrink-0 cursor-pointer flex-col overflow-hidden rounded-md border text-left transition-all"
          style={{
            borderColor: isActive ? 'var(--rr-accent)' : 'var(--rr-border)',
            boxShadow: isActive ? '0 0 0 1px var(--rr-accent)' : 'none',
            backgroundColor: '#0e1014',
          }}
        >
          <div className="relative flex-1 overflow-hidden">
            <PhotoThumbCanvas photo={photo} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-1.5 pt-3 pb-1">
              <div className="truncate text-[10px] font-medium text-white">
                {photo.title}
              </div>
            </div>
            {photo.rating > 0 && (
              <div className="pointer-events-none absolute top-1 right-1 flex items-center gap-0.5 rounded bg-black/65 px-1 py-0.5 text-[9px] text-amber-400">
                <Star size={8} fill="currentColor" />
                <span>{photo.rating}</span>
              </div>
            )}
          </div>
        </button>
      );
    })}

    <button
      type="button"
      onClick={onTriggerOpenPhoto}
      className="flex h-[72px] w-[108px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-[11px] transition-colors hover:border-amber-500/70"
      style={{
        borderColor: 'var(--rr-border-strong)',
        color: 'var(--rr-text-secondary)',
        backgroundColor: 'var(--rr-bg-elevated)',
      }}
    >
      <ImagePlus size={16} />
      <span>{strings.openPhoto}</span>
    </button>
  </footer>
);
