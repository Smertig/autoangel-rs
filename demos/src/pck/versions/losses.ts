import type { LostField } from 'autoangel';

const basename = (path: string) => path.split(/[\\/]/).pop();

/** What to call fields that an older version cannot hold; the others go by their names. */
const LABELS: Readonly<Record<string, string | ((value: string) => string)>> = {
  tangents: 'tangents for normal maps',
  frame_rate: 'action frame rates',
  shaderFile: (path) => `shader ${basename(path)}`,
  ShaderFile: (path) => `shader ${basename(path)}`,
  ShaderTex: (path) => `shader texture ${basename(path)}`,
  PSConstCount: 'shader constants',
  InitRandomTexture: 'random first texture',
  SoftEdge: 'soft edges',
  ZOffset: 'depth offset',
  ScreenSpace: 'screen space',
  FaceCamera: 'facing the camera',
  bAlwaysOnGround: 'staying on the ground',
  PerturbMode: 'trail perturbation',
  GfxRotWithModel: 'rotation of effects with the model',
  GFXELEMENTID: (type) => `effect element of type ${type}`,
  CtrlType: (type) => `controller of type ${type}`,
  EventType: (type) => `event of type ${type}`,
};

/** E.g. `Soft edges ×2, depth offset`. */
export function describeLosses(lost: readonly LostField[]): string {
  const counts = new Map<string, number>();
  for (const { field, value } of lost) {
    const name = field.slice(field.lastIndexOf('.') + 1);
    const label = LABELS[name] ?? name;
    const text = typeof label === 'string' ? label : label(value);
    counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  const all = [...counts].map(([text, n]) => (n > 1 ? `${text} \u00d7${n}` : text)).join(', ');
  return all.charAt(0).toUpperCase() + all.slice(1);
}
