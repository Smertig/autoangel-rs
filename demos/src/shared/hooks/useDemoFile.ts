import { useCallback, useRef, useState } from 'react';
import { fetchDemoFile, type DemoFile } from '@shared/util/demo-file';

/** Downloads a sample on request. A new download or `cancel` drops the one in progress. */
export function useDemoFile(demo: DemoFile) {
  const requestRef = useRef<AbortController | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const cancel = useCallback(() => requestRef.current?.abort(), []);

  /** Resolves to `null` if it was canceled. */
  const download = useCallback(async (): Promise<File | null> => {
    cancel();
    const request = new AbortController();
    requestRef.current = request;
    setIsDownloading(true);
    try {
      const file = await fetchDemoFile(demo, request.signal);
      return request.signal.aborted ? null : file;
    } catch (e) {
      if (request.signal.aborted) return null;
      throw e;
    } finally {
      if (requestRef.current === request) setIsDownloading(false);
    }
  }, [cancel, demo]);

  return { download, cancel, isDownloading };
}
