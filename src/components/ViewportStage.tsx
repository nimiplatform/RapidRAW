import React, { useEffect, useRef, useState } from 'react';
import { Columns2, Upload } from 'lucide-react';
import type { Strings } from '@/core/i18n';
import type { PhotoItem, PixelBuffer } from '@/core/types';

interface ViewportStageProps {
  readonly photo: PhotoItem;
  readonly sourceBuffer: PixelBuffer;
  readonly developedBuffer: PixelBuffer;
  readonly splitCompare: boolean;
  readonly splitRatio: number;
  readonly activePresetName: string | null;
  readonly strings: Strings;
  readonly onSplitRatioChange: (ratio: number) => void;
  readonly onDropPhotoFile: (file: File) => void;
}

function paintBufferToCanvas(
  canvas: HTMLCanvasElement,
  source: PixelBuffer,
  developed: PixelBuffer,
  splitCompare: boolean,
  splitRatio: number,
): void {
  if (canvas.width !== developed.width || canvas.height !== developed.height) {
    canvas.width = developed.width;
    canvas.height = developed.height;
  }

  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    return;
  }
  if (!ctx || typeof ctx.createImageData !== 'function') return;

  const imgData = ctx.createImageData(developed.width, developed.height);
  if (!splitCompare || source.width !== developed.width || source.height !== developed.height) {
    imgData.data.set(developed.data);
  } else {
    const splitCol = Math.max(0, Math.min(developed.width, Math.round(developed.width * splitRatio)));
    const rowBytes = developed.width * 4;
    const leftBytes = splitCol * 4;
    for (let y = 0; y < developed.height; y += 1) {
      const rowOffset = y * rowBytes;
      if (leftBytes > 0) {
        imgData.data.set(
          source.data.subarray(rowOffset, rowOffset + leftBytes),
          rowOffset,
        );
      }
      if (leftBytes < rowBytes) {
        imgData.data.set(
          developed.data.subarray(rowOffset + leftBytes, rowOffset + rowBytes),
          rowOffset + leftBytes,
        );
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export const ViewportStage: React.FC<ViewportStageProps> = ({
  photo,
  sourceBuffer,
  developedBuffer,
  splitCompare,
  splitRatio,
  activePresetName,
  strings,
  onSplitRatioChange,
  onDropPhotoFile,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [dragFileActive, setDragFileActive] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    paintBufferToCanvas(canvas, sourceBuffer, developedBuffer, splitCompare, splitRatio);
  }, [sourceBuffer, developedBuffer, splitCompare, splitRatio]);

  const updateSplitFromClientX = (clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
    onSplitRatioChange(next);
  };

  useEffect(() => {
    if (!draggingSplit) return;
    const onMove = (e: PointerEvent) => updateSplitFromClientX(e.clientX);
    const onUp = () => setDraggingSplit(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingSplit]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!dragFileActive) setDragFileActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setDragFileActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragFileActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onDropPhotoFile(file);
    }
  };

  const activeCopy = photo.activeCopyId
    ? photo.virtualCopies.find((c) => c.id === photo.activeCopyId)
    : null;

  return (
    <main
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden p-4 select-none"
      style={{ backgroundColor: 'var(--rr-bg-canvas)' }}
    >
      {/* Interactive Canvas Frame */}
      <div
        ref={frameRef}
        className="relative flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-md shadow-2xl"
        style={{
          border: '1px solid var(--rr-border)',
          backgroundColor: '#0b0c0e',
        }}
      >
        <canvas
          ref={canvasRef}
          data-testid="raw-viewport-canvas"
          width={developedBuffer.width}
          height={developedBuffer.height}
          className="block max-h-[calc(100vh-220px)] max-w-full object-contain"
          style={{ aspectRatio: `${developedBuffer.width} / ${developedBuffer.height}` }}
        />

        {/* Before / After Interactive Split-Wipe Divider */}
        {splitCompare && (
          <>
            <div
              className="pointer-events-none absolute top-2.5 left-2.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white/90"
              style={{ backgroundColor: 'rgba(12, 13, 16, 0.75)' }}
            >
              {strings.beforeLabel}
            </div>
            <div
              className="pointer-events-none absolute top-2.5 right-2.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider"
              style={{
                backgroundColor: 'rgba(12, 13, 16, 0.75)',
                color: '#fbbf24',
              }}
            >
              {strings.afterLabel}
            </div>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Before and after split divider"
              aria-valuemin={5}
              aria-valuemax={95}
              aria-valuenow={Math.round(splitRatio * 100)}
              onPointerDown={(e) => {
                e.preventDefault();
                setDraggingSplit(true);
                updateSplitFromClientX(e.clientX);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  onSplitRatioChange(Math.max(0.05, splitRatio - 0.05));
                } else if (e.key === 'ArrowRight') {
                  onSplitRatioChange(Math.min(0.95, splitRatio + 0.05));
                }
              }}
              className="absolute top-0 bottom-0 z-10 w-5 -translate-x-1/2 cursor-ew-resize"
              style={{ left: `${splitRatio * 100}%` }}
            >
              <div className="mx-auto h-full w-[1.5px] bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.9)]" />
              <div
                className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 text-white shadow-lg"
                style={{ backgroundColor: 'rgba(20, 21, 24, 0.88)' }}
              >
                <Columns2 size={13} />
              </div>
            </div>
          </>
        )}

        {/* Drag-and-drop image overlay */}
        {dragFileActive && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/75 backdrop-blur-xs">
            <Upload size={28} className="text-amber-400" />
            <p className="text-sm font-medium text-white">{strings.dropPhotoHint}</p>
          </div>
        )}
      </div>

      {/* Subtle Photo Telemetry Footer Strip */}
      <div
        className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]"
        style={{ color: 'var(--rr-text-muted)' }}
      >
        <span className="font-medium" style={{ color: 'var(--rr-text-primary)' }}>
          {photo.title}
        </span>
        <span>·</span>
        <span className="font-mono">
          {developedBuffer.width}×{developedBuffer.height}
        </span>
        <span>·</span>
        <span className="font-mono">
          {photo.exif.aperture} · {photo.exif.shutterSpeed} · ISO {photo.exif.iso}
        </span>
        {activeCopy && (
          <>
            <span>·</span>
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--rr-accent-soft)',
                color: 'var(--rr-accent)',
              }}
            >
              {activeCopy.name}
            </span>
          </>
        )}
        {activePresetName && (
          <>
            <span>·</span>
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--rr-bg-elevated)',
                color: 'var(--rr-text-secondary)',
                border: '1px solid var(--rr-border)',
              }}
            >
              {activePresetName}
            </span>
          </>
        )}
      </div>
    </main>
  );
};
