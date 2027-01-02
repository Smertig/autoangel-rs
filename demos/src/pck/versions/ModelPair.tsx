import { useMemo } from 'react';
import { HoverCanvasPreview, type HoverCanvasRenderer } from '@shared/components/hover-preview/HoverCanvasPreview';
import { renderEcmHoverPreview } from '@shared/components/model-viewer/internal/render-ecm-hover';
import { createLinkedViews } from '@shared/components/model-viewer/internal/linked-views';
import { createPackageView } from '@shared/package';
import { normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import styles from './versions.module.css';

type Files = ReadonlyMap<string, Uint8Array>;

function ModelView({ title, files, path, wasm, render }: {
  title: string;
  files: Files;
  path: string;
  wasm: AutoangelModule;
  render: HoverCanvasRenderer;
}) {
  const pkg = useMemo(() => createPackageView({
    getData: async (p) => files.get(p)!,
    resolve: (p) => (files.has(normalizePath(p)) ? normalizePath(p) : null),
    list: (prefix) => [...files.keys()].filter((p) => p.startsWith(normalizePath(prefix))),
  }), [files]);
  return (
    <figure className={styles.view}>
      <div className={styles.canvas}>
        <HoverCanvasPreview
          path={path}
          data={files.get(path)!}
          pkg={pkg}
          wasm={wasm}
          render={render}
          label="the model"
          width={295}
          height={200}
        />
      </div>
      <figcaption>{title}</figcaption>
    </figure>
  );
}

/** A model before and, once there is something to convert, after the conversion, turned together. */
export default function ModelPair({ path, original, converted, wasm }: {
  path: string;
  original: Files;
  converted: Files | null;
  wasm: AutoangelModule;
}) {
  const render = useMemo<HoverCanvasRenderer>(() => {
    const onView = createLinkedViews();
    return (args) => renderEcmHoverPreview({ ...args, onView });
  }, []);
  const shared = { path, wasm, render };
  return (
    <div className={styles.views}>
      <ModelView title="Original" files={original} {...shared} />
      {converted && <ModelView title="Converted" files={converted} {...shared} />}
    </div>
  );
}
