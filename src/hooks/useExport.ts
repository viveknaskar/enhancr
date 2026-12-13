import { useState, useCallback } from 'react';
import { AppMode, ExportFormat, TRANSPARENT_MIME_TYPES } from '../types';
import { usePersistentState } from './usePersistentState';

const DEFAULT_FORMATS: Record<AppMode, ExportFormat> = {
  edit: 'auto',
  convert: 'jpg',
  reduce: 'jpg',
  split: 'png',
};

const FORMATS = ['jpg', 'png', 'webp', 'avif'];

/** Every mode has a format it offers; only Edit offers Auto. */
function isFormats(saved: unknown): saved is Record<AppMode, ExportFormat> {
  if (typeof saved !== 'object' || saved === null) return false;
  const formats = saved as Record<string, unknown>;
  return Object.keys(DEFAULT_FORMATS).every((mode) =>
    FORMATS.includes(formats[mode] as string) || (mode === 'edit' && formats[mode] === 'auto'));
}

/** Each mode remembers its own format, so a choice in one never changes another's export. */
export function useExport(imageType: string, mode: AppMode) {
  const [formats, setFormats] = usePersistentState('formats', DEFAULT_FORMATS, isFormats);
  const format = formats[mode];
  const setFormat = useCallback((next: ExportFormat) =>
    setFormats((prev) => ({ ...prev, [mode]: next })), [mode, setFormats]);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [fileName, setFileName] = useState('enhanced-image');

  const getMimeType = useCallback((): string => {
    if (format === 'jpg') return 'image/jpeg';
    if (format === 'png') return 'image/png';
    if (format === 'webp') return 'image/webp';
    if (format === 'avif') return 'image/avif';
    return TRANSPARENT_MIME_TYPES.has(imageType) ? 'image/png' : 'image/jpeg';
  }, [format, imageType]);

  const getExtension = useCallback((): string => {
    const mime = getMimeType();
    if (mime === 'image/jpeg') return 'jpg';
    if (mime === 'image/webp') return 'webp';
    if (mime === 'image/avif') return 'avif';
    return 'png';
  }, [getMimeType]);

  return { format, setFormat, bgColor, setBgColor, fileName, setFileName, getMimeType, getExtension };
}
