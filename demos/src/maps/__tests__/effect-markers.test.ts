import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { EffectMarkers, type MarkedEffect } from '../effect-markers';

vi.mock('../marker-image', () => ({ drawMarker: () => ({}) }));

/** Seen from the origin towards -Z, on a page of 1000 by 1000 pixels. */
function setup(effects: MarkedEffect[], selected: number | null = null) {
  const camera = new THREE.PerspectiveCamera(90, 1, 1, 1000);
  camera.updateMatrixWorld();
  const markers = new EffectMarkers(THREE, effects);
  const pick = (x: number, y: number, surface = Infinity) => markers.pick(camera, x, y, (pos) => {
    const point = new THREE.Vector3(...pos).project(camera);
    return point.z > 1 ? null : { x: (point.x + 1) * 500, y: (1 - point.y) * 500 };
  }, () => surface, selected);
  /** Ids would be lost in the buffers, so these are the distances of markers by their look. */
  const drawn = () => {
    const found: Record<string, number[]> = {};
    markers.render({
      autoClear: true,
      render: (scene: THREE.Scene) => scene.children.forEach((points, i) => {
        const { array } = (points as THREE.Points).geometry.getAttribute('position');
        found[['normal', 'selected', 'hovered'][i]] = [...array].filter((_, k) => k % 3 === 2).map((z) => -z);
      }),
    } as unknown as THREE.WebGLRenderer, camera, selected);
    return found;
  };
  return { markers, pick, drawn };
}

describe('EffectMarkers', () => {
  it('finds the marker under a point, the nearest one first', () => {
    const { pick } = setup([
      { id: 1, pos: [0, 0, -40] }, { id: 2, pos: [0, 0, -20] }, { id: 3, pos: [10, 0, -20] }, { id: 4, pos: [0, 0, 20] },
    ]);
    expect(pick(500, 510)).toBe(2);
    expect(pick(750, 500)).toBe(3);
    expect(pick(500, 520)).toBeNull();
  });

  it('prefers the selected one of those at the same point', () => {
    const { pick } = setup([{ id: 1, pos: [0, 0, -40] }, { id: 2, pos: [0, 0, -20] }], 1);
    expect(pick(500, 500)).toBe(1);
  });

  it('shows effects right behind a surface, but not behind a wall', () => {
    const { pick } = setup([{ id: 1, pos: [0, 0, -20] }]);
    expect(pick(500, 500, 19)).toBe(1);
    expect(pick(500, 500, 10)).toBeNull();
  });

  it('marks only near effects and the selected one, a little before their places', () => {
    const { markers, drawn } = setup([
      { id: 1, pos: [0, 0, -20] }, { id: 2, pos: [0, 0, -200] }, { id: 3, pos: [0, 0, -300] }, { id: 4, pos: [0, 0, -30] },
    ], 3);
    markers.hovered = 1;
    expect(drawn()).toEqual({ normal: [28.5], selected: [298.5], hovered: [18.5] });
  });
});
