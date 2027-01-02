import { useEffect, useRef, useState } from 'react';
import { Modal } from '@shared/components/Modal';
import { createPatch } from '@shared/util/create-patch';
import { downloadBlob } from '@shared/util/download';
import { fileStem, formatSize } from '@shared/util/files';
import type { AutoangelModule } from '../../types/autoangel';
import type { KeyConfig } from '../worker-protocol';
import { ClientFolder, groupChanges, isClientFolder, type ClientChange } from './clientFolder';
import { PatchDescription, PatchFiles, usePatchChoice } from './PatchFiles';
import { comparePatch, type PlannedFile } from './planPatch';
import { isInterrupted, restoreInterrupted } from './renameJournal';
import { errorText, packageSize } from './save';
import { KeptFilesOptions, SavingWindow, UndeletedFiles, useSaving, type KeptFiles } from './saving';
import styles from './edits.module.css';

interface ClientPatchDialogProps {
  cdn: string;
  wasm: AutoangelModule;
  /** Keys of the packages, if they are not the default ones. */
  keys: KeyConfig | null;
  /** What to apply; the user chooses a file if absent. */
  patch?: File;
  /** The user has seen that the files of this folder are changed; called before `onClose`. */
  onApplied?: (folder: FileSystemDirectoryHandle) => void;
  onClose: () => void;
}

interface Compared {
  /** What `files` are for. */
  patch: File;
  folder: FileSystemDirectoryHandle;
  client: ClientFolder;
  description: string;
  files: PlannedFile<ClientChange>[];
}

const TITLE = 'Apply a patch to the game folder';
const TEST_ID = 'client-patch';

/** Applies a patch to the files of the game on the disk, in its packages or not. */
export function ClientPatchDialog({
  cdn, wasm, keys, patch: givenPatch, onApplied, onClose,
}: ClientPatchDialogProps) {
  const [patch, setPatch] = useState<File | null>(givenPatch ?? null);
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null);
  /** An earlier patch was interrupted in this folder. */
  const [interrupted, setInterrupted] = useState<FileSystemDirectoryHandle | null>(null);
  const [compared, setCompared] = useState<Compared | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kept, setKept] = useState<KeptFiles>({ undo: true, old: false });
  /** The window waits for the browser or the disk. */
  const [isBusy, setIsBusy] = useState(false);
  const patchInputRef = useRef<HTMLInputElement>(null);
  const saving = useSaving();
  const choice = usePatchChoice(compared?.files);

  useEffect(() => {
    setCompared(null);
    if (!patch || !folder) return;
    setError(null);
    const abort = new AbortController();
    const client = new ClientFolder(wasm, folder, keys);
    const comparing = (async () => {
      const parsed = wasm.Patch.parse(new Uint8Array(await patch.arrayBuffer()));
      try {
        const files = await comparePatch(parsed, async (path) => {
          const { place, content: before } = await client.find(path);
          return { before, toStep: (content): ClientChange => ({ path, place, exists: before !== undefined, content }) };
        }, abort.signal);
        if (!abort.signal.aborted) setCompared({ patch, folder, client, description: parsed.description, files });
      } finally {
        parsed.free();
      }
    })().catch((e: unknown) => {
      if (!abort.signal.aborted) setError(errorText(e));
    });
    return () => {
      abort.abort();
      void comparing.then(() => client.close());
    };
  }, [patch, folder, wasm, keys]);

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      // No folder was chosen.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(errorText(e));
    } finally {
      setIsBusy(false);
    }
  };

  /** Its files are compared anew, even if it is the same folder. */
  const openFolder = async (chosen: FileSystemDirectoryHandle) => {
    setFolder(null);
    setInterrupted(null);
    choice.setAccepted(new Set());
    if (await isInterrupted(chosen)) setInterrupted(chosen);
    else if (await isClientFolder(chosen)) setFolder(chosen);
    else throw new Error(`There are no .pck files or maps in the folder ${chosen.name}. Choose the one named element.`);
  };

  const chooseFolder = () => run(async () =>
    openFolder(await window.showDirectoryPicker!({ id: 'client', mode: 'readwrite' })));

  const restore = (from: FileSystemDirectoryHandle) => run(async () => {
    await restoreInterrupted(from);
    await openFolder(from);
  });

  const changes = choice.applied.map((f) => f.step);
  const { packages, files } = groupChanges(changes, keys);
  const sizeNeeded = packages.reduce((n, p) => n + packageSize(p), 0)
    + files.reduce((n, f) => n + (f.content?.size ?? 0), 0);

  const downloadUndo = async ({ patch, client }: Compared) => {
    const undone = changes.map(({ path, exists, content }) => ({
      path,
      before: content && (async () => new Uint8Array(await content.arrayBuffer())),
      after: exists ? async () => (await client.find(path)).content! : null,
    }));
    downloadBlob(await createPatch(wasm, undone, `Undoes ${patch.name}`), `${fileStem(patch.name)}-undo.diff`);
  };

  const apply = (target: Compared) => run(async () => {
    if (kept.undo) await downloadUndo(target);
    saving.start({ cdn, packages, target: { kind: 'client', folder: target.folder, files, keepOld: kept.old } }, {
      afterCrash: 'Choose the folder again: if the old files have to be put back, the page will offer it.',
      onCancelled: onClose,
    });
  });

  const button = (text: string, onClick: () => void, { className = '', disabled = false } = {}) => (
    <button type="button" className={`${styles.button} ${className}`} disabled={disabled || isBusy} onClick={onClick}>
      {text}
    </button>
  );
  const close = () => {
    if (!isBusy) onClose();
  };

  const { state } = saving;
  if (state.phase === 'saving') {
    return <SavingWindow title="Applying the patch" testId={TEST_ID} state={state} onCancel={saving.cancel} />;
  }
  if (state.phase === 'saved') {
    const finish = () => {
      onApplied?.(folder!);
      onClose();
    };
    return (
      <Modal
        title="The patch is applied"
        onClose={finish}
        testId={TEST_ID}
        wide
        actions={button('Done', finish, { className: styles.primary })}
      >
        <div className={styles.savedText}>{choice.summary} in <b>{folder!.name}</b>.</div>
        <UndeletedFiles names={state.undeleted} />
      </Modal>
    );
  }
  if (state.phase === 'failed') {
    return (
      <Modal
        title="Could not apply the patch"
        onClose={onClose}
        testId={TEST_ID}
        wide
        actions={
          <>
            {button('Close', onClose)}
            {button('Back', () => {
              saving.reset();
              void run(() => openFolder(folder!));
            }, { className: styles.primary })}
          </>
        }
      >
        <div className={styles.saveError}>{state.message}</div>
      </Modal>
    );
  }

  if (typeof window.showDirectoryPicker !== 'function') {
    return (
      <Modal title={TITLE} onClose={onClose} testId={TEST_ID} wide actions={button('Close', onClose)}>
        <div className={styles.saveHint}>
          This browser does not let pages write to a folder. Open the page in Chrome or Edge.
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={TITLE}
      onClose={close}
      testId={TEST_ID}
      wide
      actions={
        <>
          <span className={styles.patchSummary}>{compared && choice.summary}</span>
          {button('Cancel', onClose)}
          {button(
            `Apply to ${changes.length} ${changes.length === 1 ? 'file' : 'files'}`,
            () => void apply(compared!),
            { className: styles.replaceButton, disabled: changes.length === 0 },
          )}
        </>
      }
    >
      <ul className={styles.savedPackages}>
        <li>
          <span>{patch?.name ?? 'Patch'}</span>
          {!givenPatch && button(patch ? 'Change\u2026' : 'Choose a .patch or .diff\u2026', () => patchInputRef.current!.click())}
        </li>
        <li>
          <span>{(folder ?? interrupted)?.name ?? 'The folder element of the game'}</span>
          {button(folder ?? interrupted ? 'Change\u2026' : 'Choose a folder\u2026', () => void chooseFolder())}
        </li>
      </ul>
      <input
        ref={patchInputRef}
        type="file"
        accept=".diff,.patch"
        hidden
        data-testid="client-patch-input"
        onChange={(e) => {
          const [chosen] = e.target.files!;
          // The same file may be chosen again after it has changed.
          e.target.value = '';
          if (!chosen) return;
          choice.setAccepted(new Set());
          setPatch(chosen);
        }}
      />
      {error !== null && <div className={styles.saveError}>{error}</div>}
      {interrupted && (
        <div className={styles.saveWarning}>
          An earlier patch was interrupted here, so some files may be new and some old. Close the game and put the old ones back.
          <div>{button('Put the old files back', () => void restore(interrupted))}</div>
        </div>
      )}
      {patch && folder && !compared && error === null && <div>Comparing with the files of the game{'\u2026'}</div>}
      {compared && (
        <>
          <PatchDescription text={compared.description} />
          <PatchFiles choice={choice} impossible="Cannot apply" same="Already as in the patch" />
          {changes.length > 0 && (
            <>
              <KeptFilesOptions value={kept} onChange={setKept} />
              <div className={styles.saveWarning}>
                Close the game first. {formatSize(sizeNeeded)} of free space is needed
                {packages.length > 0 && `: ${packages.map((p) => p.pckFile.name).join(', ')} will be written anew`}.
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
