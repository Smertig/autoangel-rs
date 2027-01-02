async function fetchContent(url: string, signal: AbortSignal): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (e) {
    throw new Error(
      `Failed to fetch ${url}: ${e instanceof Error ? e.message : String(e)}. Check that the server is running `
        + 'and sends "Access-Control-Allow-Origin: *", and that the user has allowed access to the local network.',
    );
  }
  if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  return new Blob([await response.arrayBuffer()]);
}

/** Contents of a file that an agent gives as text or by an address. */
export async function readGivenFile(
  name: string, { text, url }: { text?: string; url?: string }, signal: AbortSignal,
): Promise<Blob> {
  if ((text === undefined) === (url === undefined)) throw new Error(`Give either text or url to write ${name}.`);
  return url !== undefined ? fetchContent(url, signal) : new Blob([text!]);
}
