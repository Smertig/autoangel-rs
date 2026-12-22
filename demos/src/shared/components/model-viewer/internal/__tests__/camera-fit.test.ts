import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { fitCameraToObject } from '../camera-fit';

describe('fitCameraToObject', () => {
  it('frames a skinned mesh where its bones put it', () => {
    const bone = new THREE.Bone();
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const count = geom.attributes.position.count;
    const weights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) weights[i * 4] = 1;
    geom.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    geom.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(count * 4), 4));
    const mesh = new THREE.SkinnedMesh(geom, new THREE.MeshBasicMaterial());
    mesh.bind(new THREE.Skeleton([bone], [new THREE.Matrix4()]), new THREE.Matrix4());
    const group = new THREE.Group();
    group.add(bone, mesh);

    bone.position.y = 7; // as the mixer leaves it: world matrices not updated yet

    const { center } = fitCameraToObject(THREE, group, 100, 100);
    expect(center.y).toBeCloseTo(7);
  });
});
