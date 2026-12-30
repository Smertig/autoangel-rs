import type * as ThreeModule from 'three';

const FADE_SECONDS = 1.8;

/** Uniforms on their way from 0 to 1, by which a texture replaces the drawing. */
export class Fades {
  private readonly running = new Set<ThreeModule.IUniform<number>>();

  constructor(private readonly instant: boolean) {}

  get active(): boolean {
    return this.running.size > 0;
  }

  start(uniform: ThreeModule.IUniform<number>): void {
    if (this.instant) uniform.value = 1;
    else this.running.add(uniform);
  }

  /** Called before each frame. */
  update(seconds: number): void {
    // The time since the last frame is long when nothing moved before.
    const step = Math.min(0.05, seconds) / FADE_SECONDS;
    for (const uniform of this.running) {
      uniform.value = Math.min(1, uniform.value + step);
      if (uniform.value === 1) this.running.delete(uniform);
    }
  }
}
