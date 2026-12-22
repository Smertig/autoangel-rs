import { describe, it, expect } from 'vitest';
import { isReflectMaskTexture } from '../mesh';

describe('isReflectMaskTexture', () => {
  it('matches r_ file titles regardless of directory and case', () => {
    expect(isReflectMaskTexture('r_镰刀100级.dds')).toBe(true);
    expect(isReflectMaskTexture('textures\\R_Sword.DDS')).toBe(true);
    expect(isReflectMaskTexture('models/x/textures/r_a.dds')).toBe(true);
  });

  it('leaves rw_ and other textures alone', () => {
    expect(isReflectMaskTexture('rw_fashion.dds')).toBe(false);
    expect(isReflectMaskTexture('hair_r_01.dds')).toBe(false);
    expect(isReflectMaskTexture('r_dir\\hair.dds')).toBe(false);
  });
});
