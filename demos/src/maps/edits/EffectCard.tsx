import type { Effect } from 'autoangel';
import { ObjectCard } from './ObjectCard';
import { effectName, effectPath } from './types';

/** By `Effect.valid_time`. */
const TIMES = ['By day', 'At night', 'Always'];

interface EffectCardProps {
  /** As it is shown. */
  effect: Effect;
  onPreview: (effect: Effect) => void;
  onChange: (title: string, edit: (effect: Effect) => Effect | null) => void;
  onFrame: () => void;
  onClose: () => void;
}

/** The selected effect. */
export function EffectCard({ effect, ...handlers }: EffectCardProps) {
  return (
    <ObjectCard
      kind="effect"
      name={effectName(effect)}
      path={effectPath(effect)}
      object={effect}
      hint="Drag the marker of the effect over the map, or use its arrows and rings."
      {...handlers}
    >
      <dt>Shown</dt>
      <dd>{TIMES[effect.valid_time]}</dd>
    </ObjectCard>
  );
}
