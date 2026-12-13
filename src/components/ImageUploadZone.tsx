import React from 'react';
import { ImagePlus } from 'lucide-react';
import type { AppMode, CropRect, CropHandle } from '../types';
import type { ImageBounds } from '../hooks/useCrop';
import type { ImageEdits } from '../lib/renderImage';
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES } from '../constants';
import { CropOverlay } from './CropOverlay';
import { ImagePreview } from './ImagePreview';
import { SplitOverlay } from './SplitOverlay';
import type { SplitDirection } from './modes/SplitMode';
import { primaryButton } from './styles';

type Dims = { w: number; h: number } | null;

interface Props {
  selectedImage: string | null;
  /** An image to show instead, already edited: the encoded file in Convert and Reduce. */
  src: string | null;
  isDragging: boolean;
  isProcessing: boolean;
  showOriginal: boolean;
  mode: AppMode;
  setShowOriginal: (v: boolean) => void;
  /** What holding Compare shows: the original in Edit, full quality in Convert and Reduce. */
  compareLabel: string;
  edits: ImageEdits;
  background?: string;
  cropMode: boolean;
  crop: CropRect;
  originalDimensions: Dims;
  outDims: Dims;
  splitDirection?: SplitDirection;
  splitColumns?: number;
  splitRows?: number;
  isDraggingCrop: boolean;
  onHandlePointerDown: (handle: CropHandle, e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent, bounds: ImageBounds) => void;
  onPointerUp: () => void;
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onReplaceClick: () => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
}

export function ImageUploadZone({
  selectedImage, src, isDragging, isProcessing, showOriginal, mode, setShowOriginal, compareLabel,
  edits, background, cropMode, crop, originalDimensions, outDims,
  isDraggingCrop, splitDirection, splitColumns, splitRows,
  onHandlePointerDown, onPointerMove, onPointerUp,
  onDrop, onDragOver, onDragLeave, onFileChange, onReplaceClick, fileInputRef,
}: Props) {
  const isTurned = edits.rotation % 180 !== 0;
  const sizeChanged = originalDimensions && outDims &&
    (outDims.w !== originalDimensions.w || outDims.h !== originalDimensions.h);

  const surface = selectedImage
    ? `bg-[#0a0b0c] ${cropMode ? 'ring-1 ring-inset ring-accent' : ''}`
    : `cursor-pointer border-2 border-dashed ${isDragging ? 'border-accent bg-raised' : 'border-line bg-panel hover:border-ink-3'}`;

  // Compare sits under the photo on narrow screens and over its corner on wide ones.
  return (
    <div className="relative flex h-full flex-col">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={ACCEPTED_TYPES.join(',')}
        onChange={onFileChange}
      />

      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={() => { if (!selectedImage) fileInputRef.current?.click(); }}
        className={`relative min-h-0 flex-1 overflow-hidden rounded-xl transition-colors ${surface}`}
      >
        {selectedImage ? (
          <>
            {/* A margin wide enough that crop handles on the photo's edges stay reachable */}
            <div className="absolute inset-4 coarse:inset-6">
                <ImagePreview src={src ?? selectedImage} edits={edits} background={background} />
              {cropMode && originalDimensions && (
                <CropOverlay
                  crop={crop}
                  viewWidth={isTurned ? originalDimensions.h : originalDimensions.w}
                  viewHeight={isTurned ? originalDimensions.w : originalDimensions.h}
                  onHandlePointerDown={onHandlePointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  isDragging={isDraggingCrop}
                />
              )}
              {mode === 'split' && outDims && splitDirection !== undefined && (
                <SplitOverlay
                  splitDirection={splitDirection}
                  splitColumns={splitColumns ?? 2}
                  splitRows={splitRows ?? 2}
                  naturalWidth={outDims.w}
                  naturalHeight={outDims.h}
                />
              )}
            </div>
            {isProcessing && (
              <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50">
                <svg className="h-8 w-8 animate-spin text-ink" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span className="text-sm text-ink">Preparing image…</span>
              </div>
            )}
          </>
        ) : (
          <div className="pointer-events-none flex h-full flex-col items-center justify-center p-6 text-center">
            <ImagePlus className="mb-4 h-10 w-10 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
            <p className="mb-1 text-base font-semibold text-ink">Drop or paste an image</p>
            <p className="mb-5 max-w-xs text-sm text-ink-2">
              PNG, JPG, WebP, GIF, or AVIF up to {MAX_UPLOAD_BYTES / (1024 * 1024)} MB. It never leaves your device.
            </p>
            {/* The click bubbles to the drop zone, which opens the picker. */}
            <button type="button" className={`${primaryButton} pointer-events-auto`}>Choose File</button>
          </div>
        )}
      </div>

      {selectedImage && (
        <div className="flex h-9 shrink-0 items-center gap-3 pt-1 coarse:h-12">
          <button type="button" onClick={onReplaceClick} className="-ml-2 h-8 shrink-0 whitespace-nowrap rounded-md px-2 text-xs text-ink-2 hover:bg-raised hover:text-ink">
            Replace image
          </button>
          {outDims && (
            <span className="ml-auto whitespace-nowrap text-xs tabular-nums text-ink-2">
              {/* Narrow screens have room for the new size only */}
              <span className={sizeChanged ? 'hidden sm:inline' : undefined}>{originalDimensions?.w} × {originalDimensions?.h}</span>
              {sizeChanged && <span className="text-ink"> → {outDims.w} × {outDims.h}</span>}
              {' '}px
            </span>
          )}
          {!isProcessing && !cropMode && mode !== 'split' && (
            <button
              type="button"
              onPointerDown={() => setShowOriginal(true)}
              onPointerUp={() => setShowOriginal(false)}
              onPointerLeave={() => setShowOriginal(false)}
              onPointerCancel={() => setShowOriginal(false)}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setShowOriginal(true); }}
              onKeyUp={() => setShowOriginal(false)}
              onBlur={() => setShowOriginal(false)}
              className="h-8 shrink-0 select-none rounded-lg bg-raised px-3 text-xs font-medium text-ink hover:bg-raised-hover lg:absolute lg:bottom-12 lg:right-3 lg:bg-[var(--chip)] lg:hover:bg-[var(--chip)] lg:hover:text-white"
              aria-label={showOriginal ? `Showing ${compareLabel.toLowerCase()}` : `Hold to compare ${compareLabel.toLowerCase()}`}
            >
              {showOriginal ? compareLabel : 'Compare'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
