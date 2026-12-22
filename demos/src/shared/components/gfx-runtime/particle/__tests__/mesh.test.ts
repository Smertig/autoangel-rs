import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import type { SimConfig, SimState, ParticleInstance } from '../simulation';
import { createParticleMesh } from '../mesh';
import { minimalParticleBody } from '../../__tests__/_fixtures';

function minimalCfg(quota: number): SimConfig {
  return {
    quota, emissionRate: 0, ttl: 1,
    angle: 0, speed: 0, parAcc: 0, acc: 0,
    accDir: [0, 1, 0], dragPow: undefined,
    colorMin: 0xffffffff, colorMax: 0xffffffff,
    scaleMin: 1, scaleMax: 1, rotMin: 0, rotMax: 0,
    atlasRows: 1, atlasCols: 1, atlasFrames: 1,
    initRandomTexture: false,
    shape: { kind: 'point' },
    affectors: [],
    hasMotionAffector: false,
  };
}

function particle(overrides: Partial<ParticleInstance> = {}): ParticleInstance {
  return {
    px: 0, py: 0, pz: 0, oldX: 0, oldY: 0, oldZ: 0, dx: 0, dy: 0, dz: 1,
    selfVel: 0, velAlongAcc: 0,
    r: 1, g: 1, b: 1, a: 1,
    scale: 1, rot: 0, age: 0, ttl: 1, atlasFrame: 0,
    baseColor: 0xffffffff,
    baseScale: 1,
    ...overrides,
  };
}

describe('createParticleMesh', () => {
  it('creates an InstancedMesh sized to cfg.quota', () => {
    const m = createParticleMesh(minimalCfg(42), minimalParticleBody(), null as any, THREE);
    expect(m.object3D).toBeInstanceOf(THREE.InstancedMesh);
    const mesh = m.object3D as THREE.InstancedMesh;
    // Capacity = underlying InstancedBufferAttribute length. `mesh.count` starts
    // at 0 and is set per-frame by writeState — it is not capacity.
    expect(mesh.instanceMatrix.count).toBe(42);
    expect(mesh.count).toBe(0);
    m.dispose();
  });

  it('writeState pushes alive particle positions to instance matrix', () => {
    const m = createParticleMesh(minimalCfg(4), minimalParticleBody(), null as any, THREE);
    const state: SimState = {
      alive: [particle({ px: 1, py: 2, pz: 3 })],
      emissionAcc: 0, time: 0, dirtyIndices: [0], shapeState: null,
    };
    m.writeState(state);
    const mesh = m.object3D as THREE.InstancedMesh;
    const mat = new THREE.Matrix4();
    mesh.getMatrixAt(0, mat);
    const pos = new THREE.Vector3().setFromMatrixPosition(mat);
    expect(pos.x).toBeCloseTo(1, 5);
    expect(pos.y).toBeCloseTo(2, 5);
    expect(pos.z).toBeCloseTo(3, 5);
    m.dispose();
  });

  it('dispose frees geometry + material', () => {
    const m = createParticleMesh(minimalCfg(4), minimalParticleBody(), null as any, THREE);
    const mesh = m.object3D as THREE.InstancedMesh;
    const geomDispose = vi.spyOn(mesh.geometry, 'dispose');
    const matDispose = vi.spyOn(mesh.material as THREE.Material, 'dispose');
    m.dispose();
    expect(geomDispose).toHaveBeenCalled();
    expect(matDispose).toHaveBeenCalled();
  });
});

describe('particle quads', () => {
  /** Corner of one particle's quad that shows the given UV, before the shader. */
  function cornerAt(
    body: Record<string, unknown>, p: Partial<ParticleInstance>, u: number, v: number,
  ): number[] {
    const m = createParticleMesh(
      minimalCfg(1), { ...minimalParticleBody(), ...body }, null, THREE,
    );
    m.writeState({
      alive: [particle(p)], emissionAcc: 0, time: 0, dirtyIndices: [0], shapeState: null,
    });
    const mesh = m.object3D as THREE.InstancedMesh;
    const mat = new THREE.Matrix4();
    mesh.getMatrixAt(0, mat);
    const { position, uv } = mesh.geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) !== u || uv.getY(i) !== v) continue;
      const at = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mat);
      m.dispose();
      return at.toArray().map((c) => Math.round(c * 1e4) / 1e4 + 0);
    }
    throw new Error('no such corner');
  }
  const size = { particle_width: 2, particle_height: 3 };

  // Engine Fill_Vert_2D: width and height are half sides, V = 0 on top.
  it('spans twice the particle width and height', () => {
    expect(cornerAt(size, {}, 0, 0)).toEqual([-2, 3, 0]);
    expect(cornerAt(size, { scale: 0.5 }, 1, 1)).toEqual([1, -1.5, 0]);
  });

  it('keeps the axes marked NoScale at full size', () => {
    expect(cornerAt({ ...size, no_scale: [true, false] }, { scale: 0.5 }, 0, 0))
      .toEqual([-2, 1.5, 0]);
  });

  // The billboard's Y offset is applied to downward screen coordinates.
  it('shifts the quad by its origin point', () => {
    const org = { ...size, org_pt: [0, 0] };
    expect(cornerAt(org, {}, 0, 0)).toEqual([0, 0, 0]);
    expect(cornerAt({ ...org, three_d_particle: true }, {}, 0, 0)).toEqual([4, 6, 0]);
  });

  // Engine Fill_Vert_3D: verts[1] = center + axisX + axisY shows (U, V) = 0.
  it('lays 3D particles flat, texture top along +X', () => {
    const flat = { ...size, three_d_particle: true };
    expect(cornerAt(flat, {}, 0, 0)).toEqual([2, 3, 0]);
    expect(cornerAt(flat, {}, 0, 1)).toEqual([-2, 3, 0]);
    expect(cornerAt(flat, { rot: Math.PI / 2 }, 0, 0)).toEqual([-3, 2, 0]);
  });

  it('points the width of facing particles back along the path', () => {
    const facing = { particle_width: 2, particle_height: 0, three_d_particle: true, facing: 1 };
    expect(cornerAt(facing, { py: 5, oldY: 4 }, 0, 0)).toEqual([0, 3, 0]);
    // Standing still: along the emission direction.
    expect(cornerAt(facing, { dy: 1, dz: 0 }, 0, 0)).toEqual([0, 2, 0]);
  });
});
