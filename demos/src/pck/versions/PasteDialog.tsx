import { useEffect, useMemo, useState } from 'react';
import type { CopiedModel } from '@shared/util/copied-model';
import { createPatch } from '@shared/util/create-patch';
import { normalizePath } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import { ApplyPatchDialog } from '../edits/ApplyPatchDialog';
import type { EditedPackages } from '../edits/planPatch';
import type { EditsApi } from '../edits/useEdits';
import { ConvertVersions } from './ConvertVersions';
import { convertFiles, withConverted } from './convert';
import { detectVersions } from './detect';
import { FORMATS, formatOf, newestVersions, readVersion, type Versions } from './formats';
import { savedVersions, saveVersions } from './saved';
import styles from './versions.module.css';

interface PasteDialogProps {
  copied: CopiedModel;
  wasm: AutoangelModule;
  packages: EditedPackages;
  /** The packages without the edits: what their client reads. */
  originals: Pick<EditedPackages, 'slots' | 'getFile'>;
  addStep: EditsApi['addStep'];
  onClose: () => void;
}

interface Model {
  files: Map<string, Uint8Array>;
  detected: Versions;
  saved: Versions;
}

/** The patch of a copied model adds all its files. */
async function readFiles(wasm: AutoangelModule, blob: Blob): Promise<Map<string, Uint8Array>> {
  using patch = wasm.Patch.parse(new Uint8Array(await blob.arrayBuffer()));
  return new Map(patch.files().map(({ path }) => [normalizePath(path), patch.apply(path)!]));
}

/** Pastes a copied model, converted to the versions that the client of the packages reads. */
export function PasteDialog({ copied, wasm, packages, originals, addStep, onClose }: PasteDialogProps) {
  const [model, setModel] = useState<Model | null>(null);
  /** Versions chosen in this window. */
  const [picked, setPicked] = useState<Versions>({});

  // Nothing can change the packages while the window is open.
  const [{ slots, getFile }] = useState(originals);
  useEffect(() => {
    const abort = new AbortController();
    void (async () => {
      try {
        const files = await readFiles(wasm, copied.patch);
        const detected = await detectVersions(slots, getFile, abort.signal);
        abort.signal.throwIfAborted();
        setModel({ files, detected, saved: savedVersions(slots) });
      } catch (e) {
        if (abort.signal.aborted) return;
        console.warn('Failed to compare versions of the copied model:', e);
        // The window tells what is wrong with the patch.
        setModel({ files: new Map(), detected: {}, saved: {} });
      }
    })();
    return () => abort.abort();
  }, [copied, wasm, slots, getFile]);

  const newest = useMemo(() => (model ? newestVersions(model.files) : {}), [model]);
  const targets = useMemo<Versions>(() => {
    if (!model) return {};
    const { detected, saved } = model;
    return Object.fromEntries(Object.entries(newest).map(([ext, version]) =>
      [ext, Math.min(version!, picked[ext] ?? saved[ext] ?? detected[ext] ?? version!)]));
  }, [model, newest, picked]);
  // Also those that a saved version leaves as they are, to be able to change it.
  const formats = FORMATS.filter(({ ext }) =>
    newest[ext]! > (model?.detected[ext] ?? Infinity) || newest[ext]! > targets[ext]!);
  const conversions = useMemo(
    () => (model ? convertFiles(wasm, model.files, targets) : []),
    [wasm, model, targets],
  );

  const patch = useMemo<Promise<Blob> | Blob | null>(() => {
    if (!model) return null;
    if (conversions.length === 0) return copied.patch;
    const files = [...withConverted(model.files, conversions)];
    return createPatch(
      wasm,
      files.map(([path, data]) => ({ path, before: null, after: async () => data })),
      '',
    );
  }, [copied, wasm, model, conversions]);

  const addAndSave: EditsApi['addStep'] = async (title, files) => {
    const isAdded = await addStep(title, files);
    if (isAdded && model) {
      saveVersions(slots, Object.fromEntries(Object.entries(picked).map(([ext, version]) =>
        [ext, version === model.detected[ext] ? null : version!])));
    }
    return isAdded;
  };

  const newer = model ? [...model.files].filter(([path, data]) => {
    const detected = model.detected[formatOf(path)?.ext ?? ''];
    return detected !== undefined && (readVersion(data) ?? 0) > detected;
  }).length : 0;

  return (
    <ApplyPatchDialog
      name={copied.name}
      file={patch}
      copied={copied}
      wasm={wasm}
      packages={packages}
      addStep={addAndSave}
      onClose={onClose}
      header={model && formats.length > 0 && (
        <>
          {newer > 0 && (
            <div className={styles.warning}>
              {newer === 1 ? '1 file uses a newer version' : `${newer} files use newer versions`} than we detected.
              {' '}Your game client may not load {newer === 1 ? 'it' : 'them'} as is.
            </div>
          )}
          <ConvertVersions
            wasm={wasm}
            modelPath={[...model.files.keys()][0]}
            files={model.files}
            formats={formats}
            newest={newest}
            targets={targets}
            detected={model.detected}
            saved={model.saved}
            onChange={(ext, version) => setPicked({ ...picked, [ext]: version })}
            conversions={conversions}
            notes={[
              'Detected versions are the newest we found in a sample of files from the open packages. '
              + 'Your client may support newer versions. This browser remembers your choices for these packages.',
            ]}
          />
        </>
      )}
    />
  );
}
