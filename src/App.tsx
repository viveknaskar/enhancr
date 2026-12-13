import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import toast, { Toaster } from 'react-hot-toast';

import { AppMode, DEFAULT_CROP, EditSnapshot, FILTER_DEFAULTS, ResizeState, ResizeUnit } from './types';
import { ACCEPTED_TYPES, PICKER_ACCEPT, MAX_BATCH, MAX_UPLOAD_BYTES, REDUCE_DEFAULT_PERCENT } from './constants';
import { cropToView } from './lib/cropOrientation';
import { processPixels } from './lib/pixelWorker';
import { ImageEdits, fillBackground, renderImage } from './lib/renderImage';
import { useHistory } from './hooks/useHistory';
import { useFilters } from './hooks/useFilters';
import { useTransform } from './hooks/useTransform';
import { useResize } from './hooks/useResize';
import { useExport } from './hooks/useExport';
import { useCrop } from './hooks/useCrop';
import { useHideAreas } from './hooks/useHideAreas';
import { usePersistentState } from './hooks/usePersistentState';
import { EncodedFile, useEncodedPreview } from './hooks/useEncodedPreview';
import { useBatch } from './hooks/useBatch';
import { BatchResize, sortFiles, uniqueNames } from './lib/batch';
import { convertFile } from './lib/convertFile';
import { isHeic, readableImage } from './lib/heic';
import { unreadableMessage } from './lib/unreadable';
import { zipBlobs } from './lib/zip';
import { encodeImage } from './lib/encodeImage';
import { SizeUnit, fitReduced, targetBytes } from './lib/fitToSize';
import { canCopyImages, copyImage, pastedFiles } from './lib/clipboard';
import { CROP_ASPECTS, CropAspect } from './lib/cropAspect';
import { ImageUploadZone } from './components/ImageUploadZone';
import { HideOverlay } from './components/HideOverlay';
import { ActionBar } from './components/ActionBar';
import { BatchList } from './components/BatchList';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Segmented } from './components/Segmented';
import { EditMode, EditPanel } from './components/modes/EditMode';
import { ConvertMode } from './components/modes/ConvertMode';
import { BatchMode } from './components/modes/BatchMode';
import { ReduceMode } from './components/modes/ReduceMode';
import { SplitDirection, SplitMode } from './components/modes/SplitMode';

const NO_RESIZE: ResizeState = { enabled: false, width: 0, height: 0, unit: 'px', mode: 'fit', lockAspect: true };

const NO_EDITS: ImageEdits = {
  hidden: [],
  crop: DEFAULT_CROP, resize: NO_RESIZE, rotation: 0, flipH: false, flipV: false, straighten: 0, filters: FILTER_DEFAULTS,
};

const MODES: { value: AppMode; label: string }[] = [
  { value: 'edit', label: 'Edit' },
  { value: 'convert', label: 'Convert' },
  { value: 'reduce', label: 'Reduce' },
  { value: 'split', label: 'Split' },
];

interface Target { enabled: boolean; amount: number; unit: SizeUnit }

const DEFAULT_TARGET: Target = { enabled: false, amount: 500, unit: 'KB' };

function isTarget(saved: unknown): saved is Target {
  if (typeof saved !== 'object' || saved === null) return false;
  const { enabled, amount, unit } = saved as Partial<Target>;
  return typeof enabled === 'boolean' && typeof amount === 'number' && amount > 0 && (unit === 'KB' || unit === 'MB');
}

const UNSUPPORTED_MESSAGE = 'Enhancr opens PNG, JPG, WebP, GIF, AVIF, and HEIC images.';

/** Keys typed into these belong to the field, including its own undo. */
function isTextEntry(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button', 'color', 'file'].includes(target.type);
}

function resizeSnapshot({ enabled, width, height, unit, mode, lockAspect }: ResizeState): ResizeState {
  return { enabled, width, height, unit, mode, lockAspect };
}

function App() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageType, setImageType] = useState('image/jpeg');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [mode, setMode] = useState<AppMode>('edit');
  const [editPanel, setEditPanel] = useState<EditPanel>('transform');
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [cropAspect, setCropAspect] = useState<CropAspect>('free');
  const [showOriginal, setShowOriginal] = useState(false);
  const [splitDirection, setSplitDirection] = useState<SplitDirection>('grid');
  const [splitColumns, setSplitColumns] = useState(2);
  const [splitRows, setSplitRows] = useState(2);
  const [target, setTarget] = usePersistentState('target-size', DEFAULT_TARGET, isTarget);
  const [batchResize, setBatchResize] = useState<BatchResize>({ enabled: true, by: 'percent', percent: REDUCE_DEFAULT_PERCENT, side: 2000 });
  /** Images waiting for the person to agree to lose their edits. */
  const [pendingFiles, setPendingFiles] = useState<File[] | null>(null);

  const [isOpening, setIsOpening] = useState(false);
  /** Counts images opened, so a slow one can tell it has been replaced. */
  const openCount = useRef(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const unmountRef = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    unmountRef.current = controller;
    return () => controller.abort();
  }, []);

  // A decoded photo is large, so let go of it once another takes its place.
  useEffect(() => {
    if (!selectedImage?.startsWith('blob:')) return;
    return () => URL.revokeObjectURL(selectedImage);
  }, [selectedImage]);

  const filters = useFilters();
  const transform = useTransform();
  const editResize = useResize();
  const reduceResize = useResize(REDUCE_DEFAULT_PERCENT);
  // Reduce has its own resize; every other mode exports with the one set in Edit.
  const resize = mode === 'reduce' ? reduceResize : editResize;
  const exportSettings = useExport(imageType, mode);
  const cropTool = useCrop();
  const hideTool = useHideAreas();
  const history = useHistory<EditSnapshot>();

  // ── Output settings ────────────────────────────────────────────────────────

  const outputMime = exportSettings.getMimeType();
  const background = outputMime === 'image/jpeg' ? exportSettings.bgColor : undefined;
  const quality = outputMime !== 'image/png' ? filters.filters.quality / 100 : undefined;
  const showQuality = outputMime === 'image/jpeg' || outputMime === 'image/webp' || outputMime === 'image/avif';
  // In Reduce, people can set a file size and leave the quality to us. PNG has none to adjust.
  const sizeLimit = mode === 'reduce' && target.enabled && showQuality ? targetBytes(target.amount, target.unit) : null;

  // Several images open together. Each is converted as it is, with these settings.
  const batchSettings = {
    mime: outputMime,
    quality,
    background,
    resize: { ...batchResize, enabled: mode === 'reduce' && batchResize.enabled },
    limit: sizeLimit === null ? null : { bytes: sizeLimit, label: `${target.amount} ${target.unit}` },
  };
  const batch = useBatch(JSON.stringify([mode, batchSettings]));
  const batchOpen = batch.rows.length > 0;

  // ── Undo / Redo ────────────────────────────────────────────────────────────

  const captureSnapshot = useCallback((): EditSnapshot => ({
    filters: { ...filters.filters },
    rotation: transform.rotation,
    flipH: transform.flipH,
    flipV: transform.flipV,
    straighten: transform.straighten,
    // A crop selection only counts once it is applied.
    crop: cropTool.cropMode ? cropTool.getCropBeforeEdit() : cropTool.crop,
    hidden: hideTool.active ? hideTool.before : hideTool.areas,
    resize: resizeSnapshot(editResize),
    reduceResize: resizeSnapshot(reduceResize),
  }), [cropTool, hideTool.active, hideTool.areas, hideTool.before, editResize, filters.filters, reduceResize, transform.flipH, transform.flipV, transform.rotation, transform.straighten]);

  const applySnapshot = useCallback((snap: EditSnapshot) => {
    filters.restoreFilters(snap.filters);
    transform.restoreTransform(snap.rotation, snap.flipH, snap.flipV, snap.straighten);
    cropTool.restoreCrop(snap.crop);
    hideTool.restore(snap.hidden);
    editResize.restoreResize(snap.resize);
    reduceResize.restoreResize(snap.reduceResize);
  }, [cropTool, hideTool, editResize, filters, reduceResize, transform]);

  // While areas are being hidden, these step through the boxes first.
  const canUndo = hideTool.canUndo || history.canUndo;
  const canRedo = hideTool.canRedo || (!hideTool.changed && history.canRedo);

  const handleUndo = useCallback(() => {
    if (hideTool.canUndo) { hideTool.undo(); return; }
    const snap = history.undo(captureSnapshot());
    if (snap) applySnapshot(snap);
  }, [hideTool, history, applySnapshot, captureSnapshot]);

  const handleRedo = useCallback(() => {
    if (hideTool.canRedo) { hideTool.redo(); return; }
    if (!canRedo) return;
    const snap = history.redo(captureSnapshot());
    if (snap) applySnapshot(snap);
  }, [canRedo, hideTool, history, applySnapshot, captureSnapshot]);

  const asking = pendingFiles !== null;
  useEffect(() => {
    if (asking || batchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || isTextEntry(e.target)) return;
      const key = e.key.toLowerCase(); // Shift makes it 'Z' on some platforms
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); handleUndo(); }
      if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); handleRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [asking, batchOpen, handleUndo, handleRedo]);

  // Controls can be moved before an image is open, with nothing yet to lose.
  const hasUnsaved = selectedImage !== null && (history.hasUnsaved || hideTool.changed);
  useEffect(() => {
    if (!hasUnsaved && !batch.running) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = ''; // Older browsers ask only if this is set
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [hasUnsaved, batch.running]);

  const withHistory = useCallback(<T extends unknown[]>(fn: (...args: T) => void) =>
    (...args: T) => { history.push(captureSnapshot()); fn(...args); },
  [history, captureSnapshot]);

  const applyCropWithHistory = useCallback(() => {
    history.push(captureSnapshot());
    cropTool.applyCrop();
  }, [captureSnapshot, cropTool, history]);

  const finishHiding = useCallback(() => {
    if (!hideTool.active) return;
    if (hideTool.changed) history.push(captureSnapshot());
    hideTool.apply();
  }, [captureSnapshot, hideTool, history]);

  const resetAll = useCallback(() => {
    history.push(captureSnapshot());
    filters.reset();
    transform.reset();
    editResize.reset();
    cropTool.resetCrop();
    hideTool.reset();
  }, [filters, transform, editResize, cropTool, hideTool, history, captureSnapshot]);

  // ── Derived values ─────────────────────────────────────────────────────────

  const outDims = useMemo(() => {
    const orig = resize.originalDimensions;
    const base = orig
      ? { w: Math.round(cropTool.crop.w * orig.w), h: Math.round(cropTool.crop.h * orig.h) }
      : undefined;
    return resize.getOutputDimensions(transform.rotation, base);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resize.getOutputDimensions, resize.originalDimensions, transform.rotation, cropTool.crop]);

  // The cropped size as shown, to tell when a resize enlarges it.
  const cropBase = useMemo(() => {
    const orig = resize.originalDimensions;
    if (!orig) return null;
    const w = Math.round(cropTool.crop.w * orig.w);
    const h = Math.round(cropTool.crop.h * orig.h);
    return transform.rotation % 180 === 0 ? { w, h } : { w: h, h: w };
  }, [resize.originalDimensions, cropTool.crop, transform.rotation]);


  const { enabled, width, height, unit, mode: resizeMode, lockAspect } = resize;
  const { rotation, flipH, flipV, straighten } = transform;
  const edits = useMemo((): ImageEdits => ({
    hidden: hideTool.areas,
    crop: cropTool.crop,
    resize: { enabled, width, height, unit, mode: resizeMode, lockAspect },
    rotation,
    flipH,
    flipV,
    straighten,
    filters: filters.filters,
  }), [hideTool.areas, cropTool.crop, enabled, width, height, unit, resizeMode, lockAspect, rotation, flipH, flipV, straighten, filters.filters]);

  // Compare shows the untouched image; the crop and hide tools need the whole image to select from.
  const previewEdits = useMemo((): ImageEdits => {
    // Outside Edit, Compare shows the edited image at full quality.
    if (showOriginal && mode === 'edit') return NO_EDITS;
    if (cropTool.cropMode) return { ...edits, crop: DEFAULT_CROP, resize: NO_RESIZE };
    if (hideTool.active) return { ...edits, crop: DEFAULT_CROP, resize: NO_RESIZE, straighten: 0 };
    return edits;
  }, [edits, showOriginal, mode, cropTool.cropMode, hideTool.active]);

  const showBgColor = outputMime === 'image/jpeg';
  const formatLabel = (mime: string) => ({ 'image/jpeg': 'JPG', 'image/webp': 'WebP' }[mime] ?? mime.replace('image/', '').toUpperCase());
  const sourceFormatLabel = formatLabel(imageType);
  const outputFormatLabel = formatLabel(outputMime);

  // ── Image loading ──────────────────────────────────────────────────────────

  const openImage = useCallback((file: File) => {
    const turn = ++openCount.current;
    const isCurrent = () => turn === openCount.current;
    setImageType(file.type || 'image/heic'); // Only HEIC gets this far without a type
    setFileSize(file.size);
    exportSettings.setFileName(file.name.replace(/\.[^/.]+$/, ''));
    transform.reset();
    filters.reset();
    cropTool.resetCrop();
    hideTool.reset();
    setCropAspect('free');
    history.clear();

    const show = (src: string) => {
      setSelectedImage(src);
      const img = new Image();
      img.onload = () => {
        if (!isCurrent()) return;
        editResize.init(img.width, img.height);
        reduceResize.init(img.width, img.height);
      };
      img.onerror = () => {
        if (!isCurrent()) return;
        setSelectedImage(null);
        toast.error(unreadableMessage(file.type));
      };
      img.src = src;
    };

    if (isHeic(file)) {
      setSelectedImage(null);
      setIsOpening(true);
      readableImage(file)
        .then((blob) => { if (isCurrent()) show(URL.createObjectURL(blob)); })
        .catch((error) => { if (isCurrent()) toast.error(error instanceof Error ? error.message : unreadableMessage(file.type)); })
        .finally(() => { if (isCurrent()) setIsOpening(false); });
      return;
    }
    setIsOpening(false);
    const reader = new FileReader();
    reader.onload = () => { if (isCurrent()) show(reader.result as string); };
    reader.onerror = () => toast.error('The file couldn’t be read. Try choosing it again.');
    reader.readAsDataURL(file);
  }, [cropTool, hideTool, editResize, exportSettings, filters, history, reduceResize, transform]);

  const { add: addToBatch, running: batchRunning } = batch;
  const batchCount = batch.rows.length;

  /** Open files already checked: one for editing, or several as a list. */
  const openUsable = useCallback((files: File[]) => {
    if (batchCount === 0 && files.length === 1) {
      openImage(files[0]);
      return;
    }
    const room = MAX_BATCH - batchCount;
    if (files.length > room) toast.error(`Enhancr opens up to ${MAX_BATCH} images together. The rest were left out.`);
    if (batchCount === 0) {
      // The list takes the place of the image being edited, or still opening.
      openCount.current += 1;
      setIsOpening(false);
      setSelectedImage(null);
      transform.reset();
      filters.reset();
      cropTool.resetCrop();
      hideTool.reset();
      history.clear();
    }
    addToBatch(files.slice(0, room));
  }, [addToBatch, batchCount, cropTool, hideTool, filters, history, openImage, transform]);

  const openFiles = useCallback((files: File[]) => {
    if (files.length === 0) return;
    if (batchRunning) {
      toast.error('Wait for these images to finish, or cancel, before adding more.');
      return;
    }
    const { usable, skipped } = sortFiles(files);
    const maxMb = MAX_UPLOAD_BYTES / (1024 * 1024);
    if (files.length === 1 && skipped.length === 1) {
      toast.error(ACCEPTED_TYPES.includes(files[0].type) || isHeic(files[0])
        ? `This image is larger than ${maxMb} MB. Choose a smaller one.`
        : UNSUPPORTED_MESSAGE);
    } else if (skipped.length > 0) {
      toast.error(`${skipped.length === 1 ? '1 file was' : `${skipped.length} files were`} skipped. ${UNSUPPORTED_MESSAGE.slice(0, -1)} up to ${maxMb} MB each.`);
    }
    if (usable.length === 0) return;
    if (hasUnsaved) setPendingFiles(usable);
    else openUsable(usable);
  }, [batchRunning, hasUnsaved, openUsable]);

  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    openFiles(Array.from(e.target.files ?? []));
    e.target.value = ''; // So choosing the same file again still counts as a change
  }, [openFiles]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    openFiles(Array.from(e.dataTransfer.files ?? []));
  }, [openFiles]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTextEntry(e.target)) return;
      const files = pastedFiles(e.clipboardData);
      if (files.length === 0) return;
      e.preventDefault();
      openFiles(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [openFiles]);

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  // ── Export ─────────────────────────────────────────────────────────────────

  const renderProcessedCanvas = useCallback(async (): Promise<HTMLCanvasElement> => {
    if (!selectedImage) throw new Error('No image selected');
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('The image couldn’t be processed. Try again.'));
      el.src = selectedImage;
    });

    const canvas = document.createElement('canvas');
    const rendered = renderImage(canvas, img, edits);
    if (!rendered) throw new Error('The browser couldn’t prepare the image. Try a smaller image or reload the page.');
    const { ctx, pendingFilters } = rendered;

    // Pixel work on a full-size image is slow, so it runs off the main thread.
    if (pendingFilters || edits.filters.denoise > 0) {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const job = { filters: pendingFilters, denoise: edits.filters.denoise / 100 };
      ctx.putImageData(await processPixels(pixels, job, unmountRef.current.signal), 0, 0);
    }
    fillBackground(ctx, background);
    return canvas;
  }, [selectedImage, edits, background]);

  const encodeFile = useCallback(async (canvas: HTMLCanvasElement, mime: string, q: number | undefined, signal: AbortSignal): Promise<EncodedFile> => {
    if (sizeLimit === null) return { blob: await encodeImage(canvas, mime, q, signal) };
    const original = imageType === mime ? fileSize : null;
    return fitReduced((percent) => encodeImage(canvas, mime, percent / 100, signal), sizeLimit, original, signal);
  }, [sizeLimit, imageType, fileSize]);

  // Convert and Reduce encode the image in the background to show its size and quality.
  const encoded = useEncodedPreview({
    enabled: selectedImage !== null && (mode === 'convert' || mode === 'reduce'),
    render: renderProcessedCanvas,
    mime: outputMime,
    quality,
    encode: encodeFile,
  });

  const toBlob = (canvas: HTMLCanvasElement) => encodeImage(canvas, outputMime, quality, unmountRef.current.signal);

  const save = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = name;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const cols = splitDirection === 'horizontal' ? 1 : Math.max(1, splitColumns);
  const rows = splitDirection === 'vertical' ? 1 : Math.max(1, splitRows);
  const extension = exportSettings.getExtension();

  const downloadImage = async () => {
    if (!selectedImage) return;
    finishHiding(); // So the boxes count as saved too
    const finishSave = history.startSave();
    setIsProcessing(true);
    try {
      // The previewed file is the download, unless settings have just changed.
      const file = encoded.file
        ?? await encodeFile(await renderProcessedCanvas(), outputMime, quality, unmountRef.current.signal);
      if (file.fits === false) {
        throw new Error(`This image can’t get under ${target.amount} ${target.unit} at any quality. Choose smaller dimensions under Resize.`);
      }
      save(file.blob, `${exportSettings.fileName.trim() || 'enhanced-image'}.${extension}`);
      finishSave();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The image couldn’t be processed. Try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  // The clipboard takes PNG only, which would undo a conversion or reduction, so this is for Edit.
  const canCopy = mode === 'edit' && canCopyImages();
  const { startSave } = history;
  const copyResult = useCallback(async () => {
    if (!selectedImage) return;
    finishHiding();
    const finishSave = startSave();
    setIsProcessing(true);
    try {
      await copyImage(renderProcessedCanvas().then((canvas) => encodeImage(canvas, 'image/png')));
      finishSave();
      toast.success('Copied as PNG.');
    } catch {
      toast.error('The image couldn’t be copied. Try again, or download it instead.');
    } finally {
      setIsProcessing(false);
    }
  }, [selectedImage, finishHiding, renderProcessedCanvas, startSave]);

  useEffect(() => {
    if (!canCopy || isProcessing || asking) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'c') return;
      // Selected text is copied as usual.
      if (!selectedImage || isTextEntry(e.target) || window.getSelection()?.toString()) return;
      e.preventDefault();
      copyResult();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canCopy, isProcessing, asking, selectedImage, copyResult]);

  const splitImage = async () => {
    if (!selectedImage) return;
    const finishSave = startSave();
    setIsProcessing(true);
    try {
      const canvas = await renderProcessedCanvas();
      const base = exportSettings.fileName.trim() || 'split-image';
      const pieces: { name: string; blob: Blob }[] = [];
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const sx = Math.round((col * canvas.width) / cols);
          const sy = Math.round((row * canvas.height) / rows);
          const piece = document.createElement('canvas');
          piece.width = Math.round(((col + 1) * canvas.width) / cols) - sx;
          piece.height = Math.round(((row + 1) * canvas.height) / rows) - sy;
          const ctx = piece.getContext('2d');
          if (!ctx) throw new Error('The browser couldn’t prepare the pieces. Try a smaller image or reload the page.');
          ctx.drawImage(canvas, sx, sy, piece.width, piece.height, 0, 0, piece.width, piece.height);
          const suffix = rows > 1 && cols > 1 ? `r${row + 1}-c${col + 1}` : rows > 1 ? `part-${row + 1}` : `part-${col + 1}`;
          pieces.push({ name: `${base}-${suffix}.${extension}`, blob: await toBlob(piece) });
        }
      }
      // One ZIP, since browsers block or ask about a page that starts many downloads.
      save(await zipBlobs(pieces), `${base}.zip`);
      finishSave();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The image couldn’t be split. Try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const showEncoded = encoded.url !== null && !showOriginal && (mode === 'convert' || mode === 'reduce');

  const downloadBatch = () => batch.run(
    (file, signal) => convertFile(file, batchSettings, signal),
    async (results) => {
      const failed = batchCount - results.length;
      if (results.length === 0) return 'None of the images could be converted. The list says why.';
      const names = uniqueNames(results.map((r) => r.name), extension);
      const name = results.length === 1 ? names[0] : `${mode === 'reduce' ? 'reduced' : 'converted'}-images.zip`;
      save(results.length === 1 ? results[0].blob : await zipBlobs(results.map(({ blob }, i) => ({ name: names[i], blob }))), name);
      const where = results.length === 1 ? `as ${name}` : `in ${name}`;
      if (failed > 0) return `${results.length} of ${batchCount} images saved ${where}. ${failed} couldn’t be converted; the list says why.`;
      return `${results.length} ${results.length === 1 ? 'image' : 'images'} saved ${where}.`;
    },
  );

  // ── Mode switching ─────────────────────────────────────────────────────────

  // The crop and hide tools live in Edit, so leaving keeps the current selection.
  const handleModeChange = useCallback((next: AppMode) => {
    if (cropTool.cropMode && next !== 'edit') applyCropWithHistory();
    if (next !== 'edit') finishHiding();
    setMode(next);
  }, [applyCropWithHistory, cropTool.cropMode, finishHiding]);

  // ── Shared props ───────────────────────────────────────────────────────────

  const sharedExportSettings = {
    format: exportSettings.format,
    bgColor: exportSettings.bgColor,
    fileName: exportSettings.fileName,
    extension,
    showBgColor,
    showQuality,
    quality: filters.filters.quality,
    onFormatChange: exportSettings.setFormat,
    onBgColorChange: exportSettings.setBgColor,
    onFileNameChange: exportSettings.setFileName,
    onQualityChange: (v: number) => filters.setFilter('quality', v),
    onQualityEditStart: () => { if (!batchOpen) history.push(captureSnapshot()); },
  };

  const resizeSettings = {
    enabled: resize.enabled,
    width: resize.width,
    height: resize.height,
    unit: resize.unit as ResizeUnit,
    mode: resize.mode,
    lockAspect: resize.lockAspect,
    onToggle: () => resize.setEnabled((v) => !v),
    onWidthChange: resize.handleWidthChange,
    onHeightChange: resize.handleHeightChange,
    onUnitChange: resize.handleUnitChange,
    onModeChange: resize.setMode,
    onLockAspectToggle: () => resize.setLockAspect((v) => !v),
    onPercent: resize.setPercent,
    // Sizes are given as the image is shown; resize works before any quarter turn.
    onSize: (w: number, h: number) => (transform.rotation % 180 === 0 ? resize.setSize(w, h) : resize.setSize(h, w)),
    enlarges: !!(outDims && cropBase && (outDims.w > cropBase.w || outDims.h > cropBase.h)),
  };

  const targetSettings = {
    ...target,
    onToggle: (enabled: boolean) => setTarget((t) => ({ ...t, enabled })),
    onAmountChange: (amount: number) => setTarget((t) => ({ ...t, amount })),
    onUnitChange: (unit: SizeUnit) => setTarget((t) => ({ ...t, unit })),
    file: encoded.file,
  };

  const primaryLabel = batchOpen
    ? `Download ${batchCount} ${batchCount === 1 ? 'Image' : 'Images'}`
    : mode === 'split'
    ? `Download ${cols * rows} Pieces`
    : `Download ${extension === 'webp' ? 'WebP' : extension.toUpperCase()}`;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex lg:h-screen lg:flex-col">
      <Toaster
        position="top-center"
        toastOptions={{
          style: { background: 'var(--raised)', color: 'var(--ink)', border: '1px solid var(--line)', fontSize: '14px' },
          error: { duration: 6000, iconTheme: { primary: 'var(--warm-to)', secondary: 'var(--canvas)' } },
        }}
      />

      {pendingFiles && (
        <ConfirmDialog
          title="Replace this image?"
          message="Your latest edits haven’t been downloaded or copied. Replacing the image discards them."
          confirmLabel="Replace Image"
          onConfirm={() => { setPendingFiles(null); openUsable(pendingFiles); }}
          onCancel={() => setPendingFiles(null)}
        />
      )}

      <input ref={fileInputRef} type="file" multiple className="hidden" accept={PICKER_ACCEPT} onChange={handleImageUpload} />

      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-4 lg:gap-4 lg:px-6 coarse:h-16">
          {/* The full logo on wide screens; the mark alone where space is tight */}
          <img src="/enhancr/favicon.svg" alt="" className="h-9 w-9 shrink-0 lg:hidden" aria-hidden="true" />
          <img src="/enhancr/logo.svg" alt="" className="hidden h-8 shrink-0 lg:block" aria-hidden="true" />
          <h1 className="sr-only">Enhancr</h1>
          <Segmented label="Mode" options={MODES} value={mode} onChange={handleModeChange} className="min-w-0 flex-1 lg:mx-auto lg:max-w-[22rem]" />
          <ActionBar
            canUndo={!batchOpen && canUndo}
            canRedo={!batchOpen && canRedo}
            canSave={batchOpen ? mode === 'convert' || mode === 'reduce' : !!selectedImage}
            isProcessing={isProcessing || batch.running}
            primaryLabel={primaryLabel}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onPrimary={batchOpen ? downloadBatch : mode === 'split' ? splitImage : downloadImage}
            onCopy={canCopy && !batchOpen ? copyResult : undefined}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 pb-24 pt-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6 lg:px-6 lg:pb-6 lg:pt-4">
        {/* Once open, the photo stays in view while the controls scroll beneath it. */}
        <section
          aria-label="Image"
          className={`-mx-4 mb-3 bg-canvas px-4 pb-1 lg:m-0 lg:flex lg:min-h-0 lg:flex-col lg:p-0 ${selectedImage ? 'sticky top-0 z-10 lg:static' : ''}`}
        >
          {!selectedImage && !batchOpen && !isOpening && (
            <div className="pb-4 pt-2 lg:pb-6 lg:pt-4">
              <h2 className="text-balance text-2xl font-semibold tracking-tight text-ink lg:text-3xl">Edit, convert, and shrink images in your browser</h2>
              <p className="mt-1.5 text-balance text-sm text-ink-2 lg:text-base">No account, no uploads. Your images never leave your device.</p>
            </div>
          )}
          {batchOpen ? (
            <div className="lg:min-h-0 lg:flex-1" onDrop={handleDrop} onDragOver={handleDragOver} onDragLeave={handleDragLeave}>
              <BatchList
                rows={batch.rows}
                running={batch.running}
                message={batch.message}
                isDragging={isDragging}
                onAdd={() => fileInputRef.current?.click()}
                onClear={batch.clear}
                onRemove={batch.remove}
                onCancel={batch.cancel}
              />
            </div>
          ) : (
            <div className="h-[42svh] lg:h-auto lg:min-h-0 lg:flex-1">
              <ImageUploadZone
                selectedImage={selectedImage}
                isDragging={isDragging}
                isOpening={isOpening}
                isProcessing={isProcessing}
                showOriginal={showOriginal}
                mode={mode}
                setShowOriginal={setShowOriginal}
                compareLabel={mode === 'edit' ? 'Original' : 'Full Quality'}
                src={showEncoded ? encoded.url : null}
                edits={showEncoded ? NO_EDITS : previewEdits}
                background={showEncoded || (showOriginal && mode === 'edit') ? undefined : background}
                cropMode={cropTool.cropMode}
                crop={cropToView(cropTool.crop, transform)}
                hideOverlay={hideTool.active && resize.originalDimensions && (
                  <HideOverlay
                    tool={hideTool}
                    orientation={transform}
                    viewWidth={transform.rotation % 180 === 0 ? resize.originalDimensions.w : resize.originalDimensions.h}
                    viewHeight={transform.rotation % 180 === 0 ? resize.originalDimensions.h : resize.originalDimensions.w}
                  />
                )}
                originalDimensions={resize.originalDimensions}
                outDims={outDims}
                splitDirection={splitDirection}
                splitColumns={splitColumns}
                splitRows={splitRows}
                isDraggingCrop={cropTool.isDragging}
                onHandlePointerDown={cropTool.onHandlePointerDown}
                onPointerMove={(e, bounds) => cropTool.onPointerMove(e, bounds, transform)}
                onPointerUp={cropTool.onPointerUp}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                  onReplaceClick={() => fileInputRef.current?.click()}
                fileInputRef={fileInputRef}
              />
            </div>
          )}
        </section>

        <aside aria-label="Settings" className="lg:min-h-0 lg:overflow-y-auto lg:pb-2 lg:pr-1">
          {batchOpen && (
            <BatchMode
              mode={mode}
              count={batchCount}
              running={batch.running}
              exportSettings={sharedExportSettings}
              target={targetSettings}
              resize={batchResize}
              onResizeChange={setBatchResize}
              onModeChange={handleModeChange}
            />
          )}

          {!batchOpen && mode === 'edit' && (
            <EditMode
              panel={editPanel}
              onPanelChange={setEditPanel}
              transform={{
                flipH: transform.flipH,
                flipV: transform.flipV,
                onRotateLeft: transform.rotateLeft,
                onRotateRight: transform.rotateRight,
                onToggleFlipH: transform.toggleFlipH,
                onToggleFlipV: transform.toggleFlipV,
                straighten: transform.shownStraighten,
                onStraightenChange: transform.setShownStraighten,
                onStraightenStart: () => history.push(captureSnapshot()),
              }}
              crop={{
                active: cropTool.cropMode,
                aspect: cropTool.aspect === null ? 'free' : cropAspect,
                onAspectChange: (choice) => {
                  const dims = resize.originalDimensions;
                  if (!dims) return;
                  const turned = transform.rotation % 180 !== 0;
                  const view = turned ? { w: dims.h, h: dims.w } : dims;
                  const preset = CROP_ASPECTS.find((a) => a.value === choice);
                  const ratio = choice === 'original' ? view.w / view.h : preset?.ratio ?? null;
                  setCropAspect(choice);
                  cropTool.setAspect(ratio, view, transform);
                },
                onEnter: cropTool.enterCropMode,
                onApply: applyCropWithHistory,
                onCancel: cropTool.cancelCrop,
              }}
              hide={{
                active: hideTool.active,
                canEnter: selectedImage !== null,
                hasSelection: hideTool.selected !== null,
                style: hideTool.style,
                onEnter: hideTool.enter,
                onStyleChange: hideTool.setStyle,
                onAdd: () => hideTool.add(transform),
                onRemove: () => hideTool.remove(hideTool.selected),
                onApply: finishHiding,
                onCancel: hideTool.cancel,
              }}
              resize={resizeSettings}
              filters={{
                values: filters.filters,
                onChange: filters.setFilter,
                onEditStart: () => history.push(captureSnapshot()),
              }}
              exportSettings={sharedExportSettings}
              withHistory={withHistory}
              onReset={resetAll}
            />
          )}

          {!batchOpen && mode === 'convert' && (
            <ConvertMode
              hasImage={!!selectedImage}
              sourceFormatLabel={sourceFormatLabel}
              outputFormatLabel={outputFormatLabel}
              fileSize={fileSize}
              estimatedSize={encoded.size}
              exportSettings={sharedExportSettings}
            />
          )}

          {!batchOpen && mode === 'reduce' && (
            <ReduceMode
              hasImage={!!selectedImage}
              sourceFormatLabel={sourceFormatLabel}
              outputFormatLabel={outputFormatLabel}
              originalDimensions={resize.originalDimensions}
              outDims={outDims}
              fileSize={fileSize}
              estimatedSize={encoded.size}
              resize={resizeSettings}
              exportSettings={sharedExportSettings}
              withHistory={withHistory}
              target={targetSettings}
            />
          )}

          {!batchOpen && mode === 'split' && (
            <SplitMode
              splitDirection={splitDirection}
              setSplitDirection={setSplitDirection}
              splitColumns={splitColumns}
              setSplitColumns={setSplitColumns}
              splitRows={splitRows}
              setSplitRows={setSplitRows}
              exportSettings={sharedExportSettings}
            />
          )}
        </aside>
      </main>
    </div>
  );
}

export default App;
