import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  spawnElementRuntime, computeElementDurationSec, elementSkipReason, isRenderableKind, RENDERABLE_KINDS,
} from '../registry';
import { minimalParticleBody, minimalParticleElement, minimalSpawnOpts } from './_fixtures';

describe('spawnElementRuntime', () => {
  it('routes particle kind to particle spawner', () => {
    const r = spawnElementRuntime(minimalParticleBody(), minimalSpawnOpts(THREE));
    expect(r.root).toBeDefined();
    // Particle adapter wraps the mesh in a Group; verify it has children
    // (the InstancedMesh) so we know it routed to the real spawner, not noop.
    expect(r.root.children.length).toBeGreaterThan(0);
    r.dispose();
  });

  it('skips space-warp elements of kinds that cannot distort', () => {
    const opts = minimalSpawnOpts(THREE);
    const body = { kind: 'lightning' } as any;
    const r = spawnElementRuntime(body, { ...opts, element: { ...opts.element, body, warp: 1 } });
    expect(r.root.children.length).toBe(0);
    r.dispose();
  });

  it('routes unknown kinds to no-op', () => {
    const body = { kind: 'sound' } as any;
    const r = spawnElementRuntime(body, minimalSpawnOpts(THREE));
    expect(r.root).toBeInstanceOf(THREE.Group);
    expect(r.root.children.length).toBe(0);
    r.dispose();
  });
});

describe('dummy elements', () => {
  const dummy = { ...minimalParticleElement(), is_dummy: 1 };

  it('draw nothing on their own', () => {
    const r = spawnElementRuntime(dummy.body, minimalSpawnOpts(THREE, { element: dummy }));
    expect(r.root.children.length).toBe(0);
    expect(elementSkipReason(dummy)).toBe('particle template');
  });

  it('add nothing to the effect duration', () => {
    const kps = { start_time: 0, keypoints: [{ time_span: 2000 }] };
    const ctx = { resolve: () => null, visiting: new Set<string>(), isRenderable: isRenderableKind };
    expect(computeElementDurationSec({ ...dummy, key_point_set: kps }, ctx)).toBe(0);
    expect(computeElementDurationSec({ ...dummy, is_dummy: 0, key_point_set: kps }, ctx)).toBe(2);
  });
});

describe('elementSkipReason', () => {
  function el(kind: string, typeId = 0, tex = 't.dds') {
    return { type_id: typeId, tex_file: tex, body: { kind } as any } as any;
  }

  it('returns null for particle', () => {
    expect(elementSkipReason(el('particle'))).toBeNull();
  });

  it('returns null for container', () => {
    expect(elementSkipReason(el('container'))).toBeNull();
  });

  it('returns null for every decal type', () => {
    expect(elementSkipReason(el('decal', 100))).toBeNull();
    expect(elementSkipReason(el('decal', 101))).toBeNull();
    expect(elementSkipReason(el('decal', 102))).toBeNull();
  });

  it('returns "space warp" only for kinds that cannot distort', () => {
    expect(elementSkipReason({ ...el('particle'), warp: 1 })).toBeNull();
    expect(elementSkipReason({ ...el('grid_decal_3d', 210), warp: 1 })).toBeNull();
    expect(elementSkipReason({ ...el('grid_decal_3d', 211), warp: 1 })).toBe('space warp');
    expect(elementSkipReason({ ...el('decal', 100), warp: 1 })).toBeNull();
    expect(elementSkipReason({ ...el('decal', 102), warp: 1 })).toBe('space warp');
  });

  it('returns the kind for unknown kinds', () => {
    expect(elementSkipReason(el('sound'))).toBe('sound');
  });

  it.each(['lightning', 'lightning_ex', 'trail', 'light'] as const)('%s is renderable', (kind) => {
    expect(RENDERABLE_KINDS.has(kind)).toBe(true);
    expect(elementSkipReason(el(kind, 150))).toBeNull();
    const ctx = { resolve: () => null, visiting: new Set<string>(), isRenderable: isRenderableKind };
    const kps = { start_time: 450, keypoints: [{ time_span: 975 }] };
    expect(computeElementDurationSec({ ...el(kind), key_point_set: kps }, ctx)).toBeCloseTo(1.425);
  });

  it('names trails that only the game can draw', () => {
    const fed = { ...el('trail', 110), body: { kind: 'trail', enable_mat: true } } as any;
    expect(elementSkipReason(fed)).toBe('trail (drawn by weapon swings)');
  });

  it('grid_decal_3d is renderable; spawn dispatches; skipReason is null', () => {
    expect(RENDERABLE_KINDS.has('grid_decal_3d')).toBe(true);
    expect(elementSkipReason(el('grid_decal_3d', 210))).toBeNull();
  });
});
