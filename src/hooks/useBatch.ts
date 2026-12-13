import { useCallback, useEffect, useRef, useState } from 'react';
import { BatchChange, BatchItem, runBatch } from '../lib/batch';
import { makeThumbnail } from '../lib/thumbnail';

export type BatchRow = BatchItem & BatchChange & { thumbnail: string | null };

const waiting = ({ id, file, thumbnail }: BatchRow): BatchRow => ({ id, file, thumbnail, status: 'waiting' });

let nextId = 0;

/** The list of images open together, and the run that converts them. */
export function useBatch(settingsKey: string) {
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [running, setRunning] = useState(false);
  /** How the last run ended. */
  const [message, setMessage] = useState<string | null>(null);
  const runAbort = useRef<AbortController | null>(null);
  const thumbnailAborts = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const aborts = thumbnailAborts.current;
    return () => {
      runAbort.current?.abort();
      aborts.forEach((abort) => abort.abort());
    };
  }, []);

  const change = useCallback((id: string, next: BatchChange) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...waiting(row), ...next } : row)));
  }, []);

  // Results no longer apply once a setting changes. Settings are locked during a run.
  const isRunning = useRef(false);
  useEffect(() => {
    if (isRunning.current) return;
    setRows((prev) => (prev.some((row) => row.status !== 'waiting') ? prev.map(waiting) : prev));
    setMessage(null);
  }, [settingsKey]);

  const add = useCallback((files: File[]) => {
    const added = files.map((file): BatchRow => ({ id: String(++nextId), file, status: 'waiting', thumbnail: null }));
    setMessage(null);
    setRows((prev) => [...prev, ...added]);
    for (const { id, file } of added) {
      const abort = new AbortController();
      thumbnailAborts.current.set(id, abort);
      makeThumbnail(file, abort.signal).then((thumbnail) => {
        thumbnailAborts.current.delete(id);
        if (thumbnail && !abort.signal.aborted) setRows((prev) => prev.map((row) => (row.id === id ? { ...row, thumbnail } : row)));
      });
    }
  }, []);

  const remove = useCallback((id: string) => {
    thumbnailAborts.current.get(id)?.abort();
    setMessage(null);
    setRows((prev) => prev.filter((row) => row.id !== id));
  }, []);

  const clear = useCallback(() => {
    thumbnailAborts.current.forEach((abort) => abort.abort());
    setMessage(null);
    setRows([]);
  }, []);

  /** Convert every image, then hand the results to `finish`, which saves them and returns what to tell people. */
  const run = async (
    convert: (file: File, signal: AbortSignal) => Promise<Blob>,
    finish: (results: { name: string; blob: Blob }[]) => Promise<string>,
  ) => {
    if (isRunning.current) return;
    const abort = new AbortController();
    runAbort.current = abort;
    isRunning.current = true;
    setRunning(true);
    setMessage(null);
    setRows((prev) => prev.map(waiting));
    const names = new Map(rows.map((row) => [row.id, row.file.name]));
    try {
      const results = await runBatch(rows, convert, abort.signal, change);
      setMessage(await finish(results.map(({ id, blob }) => ({ name: names.get(id) ?? 'image', blob }))));
    } catch (error) {
      if (abort.signal.aborted) {
        setRows((prev) => prev.map(waiting));
        setMessage('Cancelled. Nothing was downloaded.');
      } else {
        setMessage(error instanceof Error ? error.message : 'The images couldn’t be saved. Try again with fewer images.');
      }
    } finally {
      isRunning.current = false;
      setRunning(false);
    }
  };

  const cancel = useCallback(() => runAbort.current?.abort(), []);

  return { rows, running, message, add, remove, clear, run, cancel };
}
