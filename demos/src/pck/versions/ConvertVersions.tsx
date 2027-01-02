import { lazy, useMemo } from 'react';
import type { ReactNode } from 'react';
import { LazyBoundary } from '@shared/components/LazyBoundary';
import { loadPart } from '@shared/util/load-part';
import type { AutoangelModule } from '../../types/autoangel';
import { FileGroup } from '../edits/FileGroup';
import editStyles from '../edits/edits.module.css';
import { withConverted, type Conversion } from './convert';
import type { VersionedFormat, Versions } from './formats';
import { describeLosses } from './losses';
import styles from './versions.module.css';

const ModelPair = lazy(() => loadPart(import('./ModelPair')));

/** More files than this are folded. */
const MAX_OPEN = 10;

function VersionSelect({ format, newest, target, detected, saved, onChange }: {
  format: VersionedFormat;
  newest: number;
  target: number;
  detected?: number;
  saved?: number;
  onChange: (version: number) => void;
}) {
  const known = [...format.convertsTo, target, detected, saved].filter((v) => v !== undefined && v < newest);
  const options = [...new Set([newest, ...known as number[]])].sort((a, b) => b - a);
  const label = (version: number) => {
    const notes = [
      version === newest && 'as is',
      version === saved && 'saved',
      version === detected && 'detected',
    ].filter(Boolean);
    return notes.length > 0 ? `${version} (${notes.join(', ')})` : version;
  };
  return (
    <label>
      {format.name}
      <select value={target} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((v) => <option key={v} value={v}>{label(v)}</option>)}
      </select>
    </label>
  );
}

const versionsMark = ({ from, to }: Conversion) => (
  <span className={styles.change}>{from} {'\u2192'} {to}</span>
);

interface ConvertVersionsProps {
  wasm: AutoangelModule;
  /** The `.ecm`. */
  modelPath: string;
  files: ReadonlyMap<string, Uint8Array>;
  /** Formats to choose versions of. */
  formats: readonly VersionedFormat[];
  /** The newest version in `files`, which means to leave them as they are. */
  newest: Versions;
  targets: Versions;
  detected?: Versions;
  saved?: Versions;
  onChange: (ext: string, version: number) => void;
  conversions: readonly Conversion[];
  /** Shown under the versions. */
  notes: readonly string[];
  /** What else to show under a file. */
  describe?: (path: string) => ReactNode;
}

/** Chooses versions to convert files of a model to, and shows what becomes of it. */
export function ConvertVersions({
  wasm, modelPath, files, formats, newest, targets, detected = {}, saved = {}, onChange,
  conversions, notes, describe,
}: ConvertVersionsProps) {
  const converted = useMemo(
    () => (conversions.length > 0 ? withConverted(files, conversions) : null),
    [files, conversions],
  );
  const failed = conversions.filter((c) => 'error' in c);
  const lossy = conversions.filter((c) => 'lost' in c && c.lost.length > 0);
  const lossless = conversions.filter((c) => 'lost' in c && c.lost.length === 0);
  const usedBy = (path: string) => describe && <div className={styles.usedBy}>{describe(path)}</div>;

  return (
    <section className={styles.block} aria-label="Target versions">
      <h3 className={styles.heading}>Target versions</h3>
      <div className={styles.choices}>
        {formats.map((format) => (
          <VersionSelect
            key={format.ext}
            format={format}
            newest={newest[format.ext]!}
            target={targets[format.ext]!}
            detected={detected[format.ext]}
            saved={saved[format.ext]}
            onChange={(version) => onChange(format.ext, version)}
          />
        ))}
      </div>
      {notes.map((note) => <div key={note} className={styles.note}>{note}</div>)}
      <LazyBoundary fallback={<div>Loading the model{'\u2026'}</div>}>
        <ModelPair wasm={wasm} path={modelPath} original={files} converted={converted} />
      </LazyBoundary>
      {conversions.length > 0 && (
        <div className={editStyles.patchFiles}>
          <FileGroup title="Cannot convert" files={failed} mark={versionsMark} open>
            {(c) => 'error' in c && <div className={editStyles.patchError}>{c.error}</div>}
          </FileGroup>
          <FileGroup title="Files with known data loss" files={lossy} mark={versionsMark} open={lossy.length <= MAX_OPEN}>
            {(c) => 'lost' in c && (
              <>
                <div className={styles.lost} title={c.lost.map((l) => `${l.field}: ${l.value}`).join('\n')}>
                  {describeLosses(c.lost)}
                </div>
                {usedBy(c.path)}
              </>
            )}
          </FileGroup>
          <FileGroup title="Files with no known data loss" files={lossless} mark={versionsMark} open={false}>
            {(c) => usedBy(c.path)}
          </FileGroup>
        </div>
      )}
    </section>
  );
}
