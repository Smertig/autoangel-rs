import { zip } from 'fflate';
import { collectDependencies } from './collect-dependencies';
import { downloadBlob } from './download';
import { basename } from './path';
import type { AutoangelModule } from '../../types/autoangel';
import type { DownloadReport, ViewerContext } from '../formats/types';

/** Collect a model or an effect with its dependencies and download them as one archive. */
export async function downloadModel(
  { path, pkg, wasm }: Pick<ViewerContext, 'path' | 'pkg' | 'wasm'>,
  ext: '.zip' | '.pck',
  pack: (files: Map<string, Uint8Array>) => Promise<Blob>,
): Promise<DownloadReport & { fileName: string }> {
  const { files, missing, unparsed } = await collectDependencies(wasm, path, pkg);
  const fileName = basename(path).replace(/\.[^.]+$/, '') + ext;
  downloadBlob(await pack(files), fileName);
  return { fileName, fileCount: files.size, missing, unparsed };
}

export async function packZip(files: Map<string, Uint8Array>): Promise<Blob> {
  const zipped = await new Promise<Uint8Array>((resolve, reject) =>
    zip(Object.fromEntries(files), (err, data) => err ? reject(err) : resolve(data)),
  );
  return new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
}

export async function packPck(files: Map<string, Uint8Array>, wasm: AutoangelModule): Promise<Blob> {
  using builder = new wasm.PckBuilder();
  for (const [filePath, data] of files) {
    builder.addFile(filePath, data);
  }
  return new Blob([builder.toBytes().buffer as ArrayBuffer], { type: 'application/octet-stream' });
}
