import { zip } from 'fflate';
import { downloadBlob, downloadFile } from '@shared/util/download';
import { EcmViewer, bridgeModelStatePorts } from '@shared/components/model-viewer';
import { renderEcmHoverPreview } from '@shared/components/model-viewer/internal/render-ecm-hover';
import { HoverCanvasPreview } from '@shared/components/hover-preview/HoverCanvasPreview';
import { collectDependencies } from '@shared/util/collect-dependencies';
import { basename } from '@shared/util/path';
import { sideBySideDiffer } from './helpers';
import type { AutoangelModule } from '../../types/autoangel';
import type { DownloadAction, DownloadReport, FormatDescriptor, HoverContext, ViewerContext } from './types';

function EcmFormatViewer({
  path, pkg, wasm, onNavigateToFile, state,
}: ViewerContext) {
  return (
    <EcmViewer
      path={path}
      wasm={wasm}
      pkg={pkg}
      onNavigateToFile={onNavigateToFile}
      state={bridgeModelStatePorts(state)}
    />
  );
}

/** Collect the model with its dependencies and download them as one archive. */
async function downloadModel(
  { path, pkg, wasm }: ViewerContext,
  ext: '.zip' | '.pck',
  pack: (files: Map<string, Uint8Array>) => Promise<Blob>,
): Promise<DownloadReport> {
  const { files, missing, unparsed } = await collectDependencies(wasm, path, pkg);
  downloadBlob(await pack(files), basename(path).replace(/\.ecm$/i, '') + ext);
  return { fileCount: files.size, missing, unparsed };
}

async function packZip(files: Map<string, Uint8Array>): Promise<Blob> {
  const zipped = await new Promise<Uint8Array>((resolve, reject) =>
    zip(Object.fromEntries(files), (err, data) => err ? reject(err) : resolve(data)),
  );
  return new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
}

async function packPck(files: Map<string, Uint8Array>, wasm: AutoangelModule): Promise<Blob> {
  using builder = new wasm.PckBuilder();
  for (const [filePath, data] of files) {
    builder.addFile(filePath, data);
  }
  return new Blob([builder.toBytes().buffer as ArrayBuffer], { type: 'application/octet-stream' });
}

function EcmHoverPreview(ctx: HoverContext) {
  return (
    <HoverCanvasPreview
      path={ctx.path} data={ctx.data} pkg={ctx.pkg} wasm={ctx.wasm}
      render={renderEcmHoverPreview}
      label="ECM"
    />
  );
}

export const ecmFormat: FormatDescriptor = {
  name: 'ecm',
  matches: (ext) => ext === '.ecm',
  Viewer: EcmFormatViewer,
  Differ: sideBySideDiffer(EcmFormatViewer),
  HoverPreview: EcmHoverPreview,
  downloadActions(ctx: ViewerContext): DownloadAction[] | undefined {
    if (ctx.ext !== '.ecm') return undefined;
    return [
      { label: '⬇ Download file',        onClick: () => downloadFile(ctx.path, ctx.pkg) },
      { label: '⬇ Download model (ZIP)', onClick: () => downloadModel(ctx, '.zip', packZip) },
      { label: '⬇ Download model (PCK)', onClick: () => downloadModel(ctx, '.pck', (files) => packPck(files, ctx.wasm)) },
    ];
  },
};
