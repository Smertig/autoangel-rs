/** A sample from `test_data`, published with the demos for visitors without game files. */
export interface DemoFile {
  url: string;
  name: string;
}

export async function fetchDemoFile({ url, name }: DemoFile, signal?: AbortSignal): Promise<File> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    // A constant date, as files are told apart by name, size and date.
    return new File([await response.blob()], name, { lastModified: 0 });
  } catch (e) {
    throw new Error(`Could not load demo data: ${(e as Error).message}`);
  }
}
