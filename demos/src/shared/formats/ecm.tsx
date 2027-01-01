import { copyModel } from '@shared/util/copied-model';
import { downloadFile } from '@shared/util/download';
import { downloadModel, packPck, packZip } from '@shared/util/download-model';
import { EcmViewer, bridgeModelStatePorts } from '@shared/components/model-viewer';
import { renderEcmHoverPreview } from '@shared/components/model-viewer/internal/render-ecm-hover';
import { HoverCanvasPreview } from '@shared/components/hover-preview/HoverCanvasPreview';
import { sideBySideDiffer } from './helpers';
import type { DownloadAction, FormatDescriptor, HoverContext, ViewerContext } from './types';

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
  copy: copyModel,
};
