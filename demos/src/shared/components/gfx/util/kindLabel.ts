import type { GfxElement, ElementBodyKind } from '../types';

export const BASE_LABELS: Record<ElementBodyKind, string> = {
  particle: 'PARTICLE',
  decal: 'DECAL',
  trail: 'TRAIL',
  light: 'LIGHT',
  ring: 'RING',
  model: 'MODEL',
  ec_model: 'ECM MODEL',
  container: 'CONTAINER',
  grid_decal_3d: 'GRID DECAL 3D',
  lightning: 'LIGHTNING',
  lightning_ex: 'LIGHTNING EX',
  ltn_bolt: 'LTN BOLT',
  sound: 'SOUND',
  unknown: 'UNKNOWN',
};

/** Exhaustive list of every ElementBody kind, derived from BASE_LABELS so a
 *  new parser kind makes the typed Record (and therefore this list) update
 *  in one place. */
export const ALL_ELEMENT_BODY_KINDS = Object.keys(BASE_LABELS) as ElementBodyKind[];

/** Subtype-aware badge label; falls back to the kind tag for single-subtype kinds. */
export function formatKindBadge(element: GfxElement): string {
  if (element.body.kind === 'decal') {
    switch (element.type_id) {
      case 100: return 'DECAL 3D';
      case 101: return 'DECAL 2D';
      case 102: return 'DECAL BB';
    }
  }
  if (element.type_id === 211) return 'GRID DECAL 2D';
  return BASE_LABELS[element.body.kind];
}
