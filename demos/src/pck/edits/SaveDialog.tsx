import { useState } from 'react';
import { Modal } from '@shared/components/Modal';
import { formatSize } from '@shared/util/files';
import { getHandles } from '../history/idb';
import { fileFingerprint } from '../history/types';
import { countLabel } from '@shared/edits/EditToggle';
import { NEW_SUFFIX, OLD_SUFFIX } from './replace';
import type { PackageToSave } from './save';
import type { SaveTarget } from './save-worker';
import { KeptFilesOptions, SavingWindow, useSaving, type KeptFiles } from './saving';
import styles from './edits.module.css';

interface SaveDialogProps {
  cdn: string;
  /** The changed packages. */
  packages: PackageToSave[];
  /** Download a patch from the edited packages to the original ones. */
  downloadUndo: () => Promise<void>;
  /** The open packages are replaced with `files` of each, which are in `folder`. */
  onReplaced: (folder: FileSystemDirectoryHandle, files: string[][]) => Promise<void>;
  onClose: () => void;
}

/** E.g. `autoangel-2027-01-01-17-05-12`. */
function folderName(date: Date): string {
  const parts = [
    date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(),
  ].map((n) => String(n).padStart(2, '0'));
  return ['autoangel', date.getFullYear(), ...parts].join('-');
}

/** Saves edited packages to a new folder on the disk or in place of the open ones. */
export function SaveDialog({ cdn, packages, downloadUndo, onReplaced, onClose }: SaveDialogProps) {
  const [replace, setReplace] = useState(false);
  const [kept, setKept] = useState<KeptFiles>({ undo: true, old: false });
  /** The folder with the saved packages. */
  const [savedTo, setSavedTo] = useState('');
  /** The browser asks for a folder and for access to it; the window waits. */
  const [isPicking, setIsPicking] = useState(false);
  const saving = useSaving();
  const { state } = saving;

  const close = () => {
    if (!isPicking) onClose();
  };

  const save = async () => {
    let folder: FileSystemDirectoryHandle;
    setIsPicking(true);
    try {
      // Known only if the package was opened in a way that gives access to it.
      const [startIn] = replace ? await getHandles(fileFingerprint(packages[0].pckFile)) : [];
      folder = await window.showDirectoryPicker!({
        id: 'pck-save', mode: 'readwrite', ...(startIn && { startIn }),
      });
      if (replace && kept.undo) await downloadUndo();
    } catch (e) {
      // No folder was chosen.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      saving.fail(e instanceof Error ? e.message : String(e));
      return;
    } finally {
      setIsPicking(false);
    }

    const name = folderName(new Date());
    const target: SaveTarget = replace
      ? { kind: 'replace', folder, keepOld: kept.old }
      : { kind: 'new', parent: folder, name };
    setSavedTo(replace ? folder.name : `${folder.name}/${name}`);
    saving.start({ cdn, packages, target }, {
      afterCrash: replace
        ? `Look into the folder: delete files ending in ${NEW_SUFFIX}, and if a package is missing, rename its file ending in ${OLD_SUFFIX} or .bak back.`
        : `If there is a folder ${name}, delete it: its files are not usable.`,
      onSaved: (files) => {
        if (replace) void onReplaced(folder, files);
      },
      onCancelled: onClose,
    });
  };

  const button = (text: string, onClick: () => void, { primary = false, danger = false, disabled = false } = {}) => (
    <button
      type="button"
      className={[styles.button, primary && styles.primary, danger && styles.replaceButton].filter(Boolean).join(' ')}
      disabled={disabled || isPicking}
      onClick={onClick}
    >
      {text}
    </button>
  );

  const choice = (value: boolean, title: string, hint: string) => (
    <label className={styles.saveOption}>
      <input type="radio" name="save-target" checked={replace === value} onChange={() => setReplace(value)} />
      <span>
        {title}
        <span className={styles.saveHint}>{hint}</span>
      </span>
    </label>
  );

  const sizeOf = ({ pckFile, pkxFiles }: PackageToSave) =>
    [pckFile, ...pkxFiles].reduce((n, f) => n + f.size, 0);
  const totalSize = packages.reduce((n, p) => n + sizeOf(p), 0);
  const changes = countLabel(packages.reduce((n, p) => n + p.changes.length, 0));

  switch (state.phase) {
    case 'ready': {
      const isSupported = typeof window.showDirectoryPicker === 'function';
      return (
        <Modal
          title="Save packages"
          onClose={close}
          testId="save-packages"
          wide
          actions={
            <>
              {button(isSupported ? 'Cancel' : 'Close', onClose)}
              {isSupported && button(
                replace ? `Replace ${packages.length === 1 ? 'the package' : `${packages.length} packages`}\u2026` : 'Choose a folder\u2026',
                () => void save(),
                { primary: !replace, danger: replace },
              )}
            </>
          }
        >
          <ul className={styles.savedPackages}>
            {packages.map((pkg) => (
              <li key={pkg.pckFile.name}>
                <span>{[pkg.pckFile, ...pkg.pkxFiles].map((f) => f.name).join(' + ')}</span>
                <span>{countLabel(pkg.changes.length)}</span>
                <span>{formatSize(sizeOf(pkg))}</span>
              </li>
            ))}
          </ul>
          {isSupported ? (
            <>
              <div className={styles.saveChoices} role="radiogroup" aria-label="Where to save">
                {choice(false, 'To a new folder', 'The open packages and the history stay as they are.')}
                {choice(true, 'Replace the open packages', 'Nothing is changed until the new files are written and checked.')}
              </div>
              {replace && (
                <>
                  <KeptFilesOptions
                    value={kept}
                    onChange={setKept}
                    undoHint="The history starts anew after replacing."
                  />
                  <div className={styles.saveWarning}>
                    Close the game first. {formatSize(totalSize)} of free space is needed.
                    The browser will ask for the folder of the packages.
                  </div>
                </>
              )}
            </>
          ) : (
            <div className={styles.saveHint}>
              This browser does not let pages write to a folder. Open the page in Chrome or Edge, or download the changes as a .diff and apply it there.
            </div>
          )}
        </Modal>
      );
    }
    case 'saving':
      return <SavingWindow title="Saving packages" testId="save-packages" state={state} onCancel={saving.cancel} />;
    case 'saved': {
      const files = state.files.flat();
      return (
        <Modal
          title={replace ? 'Packages are replaced' : 'Packages are saved'}
          onClose={close}
          testId="save-packages"
          wide
          actions={button('Done', onClose, { primary: true })}
        >
          <div className={styles.savedText}>
            {files.join(', ')} in <b>{savedTo}</b>. They open and have {changes}, as expected.
          </div>
          {state.undeleted.length > 0 && (
            <div className={styles.saveError}>Could not delete the old files, do it yourself: {state.undeleted.join(', ')}.</div>
          )}
          {!replace && (
            <div className={styles.saveHint}>
              To use them in the game, close it and copy {files.length === 1 ? 'the file' : `all ${files.length} files`} to the client.
            </div>
          )}
        </Modal>
      );
    }
    case 'failed':
      return (
        <Modal
          title="Could not save the packages"
          onClose={close}
          testId="save-packages"
          wide
          actions={
            <>
              {button('Close', onClose)}
              {button('Back', saving.reset, { primary: true })}
            </>
          }
        >
          <div className={styles.saveError}>{state.message}</div>
          <div className={styles.saveHint}>Your changes are still here{replace ? '' : ', and the open packages were not touched'}.</div>
        </Modal>
      );
  }
}
