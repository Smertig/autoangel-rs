import type { ComponentType } from 'react';
import type { ViewerContext, DifferContext } from './types';

export function sideBySideDiffer(
  Viewer: ComponentType<ViewerContext>,
): ComponentType<DifferContext> {
  return function SideBySideDiffer({ path, ext, leftPkg, rightPkg, wasm }: DifferContext) {
    return (
      <div style={{ display: 'flex', gap: '8px', height: '100%' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Viewer path={path} ext={ext} pkg={leftPkg} wasm={wasm} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Viewer path={path} ext={ext} pkg={rightPkg} wasm={wasm} />
        </div>
      </div>
    );
  };
}
