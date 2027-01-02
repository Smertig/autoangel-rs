import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@shared/components/Modal';
import type { PackageView } from '@shared/package';
import { collectDependencies } from '@shared/util/collect-dependencies';
import { basename, normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import editStyles from '../edits/edits.module.css';
import { ConvertVersions } from './ConvertVersions';
import { convertFiles } from './convert';
import { FORMATS, newestVersions, type Versions } from './formats';

/** What the window needs to change the files, and not only to show how they would be. */
export interface ModelEditing {
  /** Returns whether the files are replaced. */
  replaceFiles: (title: string, files: ReadonlyMap<string, Uint8Array>) => Promise<boolean>;
  /** Paths of the models that use a file, itself or through other files; `null` if it is not known. */
  modelsUsing: ((path: string) => string[]) | null;
}

interface ConvertDialogProps {
  path: string;
  pkg: PackageView;
  wasm: AutoangelModule;
  editing?: ModelEditing;
  onClose: () => void;
}

/** Shows a model converted to older versions, and replaces its files while editing. */
export function ConvertDialog({ path, pkg, wasm, editing, onClose }: ConvertDialogProps) {
  const [files, setFiles] = useState<Map<string, Uint8Array> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Versions>({});
  const [replacing, setReplacing] = useState(false);

  useEffect(() => {
    let isActive = true;
    void collectDependencies(wasm, path, pkg).then(
      (report) => {
        if (isActive) setFiles(new Map([...report.files].map(([p, data]) => [normalizePath(p), data])));
      },
      (e: unknown) => {
        if (isActive) setError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => { isActive = false; };
  }, [path, pkg, wasm]);

  const newest = useMemo(() => newestVersions(files ?? new Map()), [files]);
  const targets = useMemo(() => ({ ...newest, ...picked }), [newest, picked]);
  const formats = FORMATS.filter(({ ext, convertsTo }) => newest[ext]! > convertsTo.at(-1)!);
  const conversions = useMemo(
    () => (files ? convertFiles(wasm, files, targets) : []),
    [wasm, files, targets],
  );
  const ready = conversions.flatMap((c) => ('data' in c ? [[c.path, c.data] as const] : []));
  const name = basename(path);
  const count = `${ready.length} ${ready.length === 1 ? 'file' : 'files'}`;

  const replace = async () => {
    setReplacing(true);
    await editing!.replaceFiles(`Converted ${count} for ${name}`, new Map(ready));
    // If it failed, the error is on the page.
    onClose();
  };

  const describe = (file: string) => {
    const others = editing?.modelsUsing?.(file).filter((p) => !files!.has(p)).length ?? 0;
    return others > 0 && `Used by ${others} other ${others === 1 ? 'model' : 'models'}`;
  };

  return (
    <Modal
      title={`Convert files for ${name}`}
      onClose={onClose}
      testId="convert-model"
      wide
      actions={
        <>
          <button type="button" className={editStyles.button} onClick={onClose}>
            {editing ? 'Cancel' : 'Close'}
          </button>
          {editing && (
            <button
              type="button"
              className={`${editStyles.button} ${editStyles.primary}`}
              disabled={ready.length === 0 || replacing}
              onClick={() => void replace()}
            >
              Convert {count}
            </button>
          )}
        </>
      }
    >
      {error !== null && <div className={editStyles.patchError}>{error}</div>}
      {!files && error === null && <div>Reading the files of the model{'\u2026'}</div>}
      {files && formats.length === 0 && <div>Its files cannot be converted to older versions.</div>}
      {files && formats.length > 0 && (
        <ConvertVersions
          wasm={wasm}
          modelPath={normalizePath(path)}
          files={files}
          formats={formats}
          newest={newest}
          targets={targets}
          onChange={(ext, version) => setPicked({ ...picked, [ext]: version })}
          conversions={conversions}
          describe={describe}
          notes={[
            ...(conversions.length === 0 ? ['Choose an older version to preview the changes.'] : []),
            ...(!editing ? ['Preview only. Files in the open packages will stay unchanged.'] : []),
            ...(editing && !editing.modelsUsing
              ? ['Enable indexing to see which of these files other models use.']
              : []),
          ]}
        />
      )}
    </Modal>
  );
}
