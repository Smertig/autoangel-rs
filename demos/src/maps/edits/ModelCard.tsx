import type { AnimatedModel } from 'autoangel';
import { useEffect, useId, useState } from 'react';
import { normalizePath } from '@shared/util/path';
import { playedAction } from '../model-actions';
import { ObjectCard } from './ObjectCard';
import styles from './edits.module.css';
import { modelName } from './types';

interface AnimationFieldProps {
  path: string;
  action: string;
  readActions: (path: string) => Promise<string[]>;
  onChange: (action: string) => void;
}

/** Absent for a model that has no animations. */
function AnimationField({ path, action, readActions, onChange }: AnimationFieldProps) {
  const id = useId();
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    void readActions(path).then((names) => { if (current) setNames(names); });
    return () => { current = false; };
  }, [path, readActions]);
  if (names.length === 0) return null;

  const played = playedAction(names, action);
  return (
    <>
      <dt><label htmlFor={id}>Animation</label></dt>
      <dd className={styles.field}>
        <select id={id} value={played ?? ''} onChange={(e) => onChange(e.currentTarget.value)}>
          {played === null && <option value="">None</option>}
          {names.map((name) => <option key={name}>{name}</option>)}
        </select>
      </dd>
    </>
  );
}

interface ModelCardProps {
  /** As it is shown. */
  model: AnimatedModel;
  /** Names of the actions of an `.ecm` file. */
  readActions: (path: string) => Promise<string[]>;
  onPreview: (model: AnimatedModel) => void;
  onChange: (title: string, edit: (model: AnimatedModel) => AnimatedModel | null) => void;
  onFrame: () => void;
  onClose: () => void;
}

/** The selected animated model. */
export function ModelCard({ model, readActions, onPreview, onChange, onFrame, onClose }: ModelCardProps) {
  const name = modelName(model);
  const path = normalizePath(model.model_path);
  return (
    <ObjectCard
      kind="model"
      name={name}
      path={path}
      object={model}
      hint="Drag the model over the map, or use its arrows and rings."
      onPreview={onPreview}
      onChange={onChange}
      onFrame={onFrame}
      onClose={onClose}
    >
      <AnimationField
        path={path}
        action={model.action}
        readActions={readActions}
        onChange={(action) => onChange(`Changed the animation of ${name}`, (before) => ({ ...before, action }))}
      />
    </ObjectCard>
  );
}
