import { describe, it, expect } from 'vitest';
import { applyController, type CtrlState } from '../util/controllers';

const baseState: CtrlState = { color: 0xFF808080, scale: 1, scaleNoise: 0, position: [0, 0, 0], rad2d: 0, axisOff: [0, 0, 0] };

function fresh(): CtrlState {
  return {
    ...baseState,
    position: [...baseState.position] as [number, number, number],
    axisOff: [...baseState.axisOff] as [number, number, number],
  };
}

const wrap = (kind: any, body: any) => ({ start_time: 0, end_time: -1, body: { kind, ...body } });

describe('applyController', () => {
  it('color: per-channel signed delta accumulates linearly per second', () => {
    // color_delta = (R+10/s, G-20/s, B+0, A+0); after 500 ms → (+5, -10, 0, 0)
    const s = fresh();
    s.color = 0xFF808080;
    const handled = applyController(
      wrap('color', { color_delta: [10, -20, 0, 0] }) as any,
      s,
      { localMs: 500, dtMs: 0, spanMs: 1000, noises: new Map() },
    );
    expect(handled).toBe(true);
    // ARGB format: 0xAARRGGBB. R=128+5=133, G=128-10=118, B=128.
    const r = (s.color >>> 16) & 0xff;
    const g = (s.color >>> 8) & 0xff;
    expect(r).toBe(133);
    expect(g).toBe(118);
  });

  it('color: clamps channels at [0, 255]', () => {
    const s = fresh();
    s.color = 0xFF000000; // all channels at 0 except alpha
    applyController(
      wrap('color', { color_delta: [-50, -50, -50, 100] }) as any,
      s,
      { localMs: 1000, dtMs: 0, spanMs: 1000, noises: new Map() },
    );
    // RGB stays at 0, alpha clamps to 255 (already at FF).
    expect(s.color & 0xff).toBe(0); // B
    expect((s.color >>> 8) & 0xff).toBe(0); // G
    expect((s.color >>> 16) & 0xff).toBe(0); // R
    expect((s.color >>> 24) & 0xff).toBe(255); // A clamped
  });

  it('scale: scale_delta * localMs/1000, clamped to [min, max]', () => {
    const s = fresh();
    s.scale = 1;
    applyController(
      wrap('scale', { scale_delta: 2, min_scale: 0.5, max_scale: 4 }) as any,
      s,
      { localMs: 500, dtMs: 0, spanMs: 1000, noises: new Map() },
    );
    // 1 + 2 * 0.5 = 2 (within range)
    expect(s.scale).toBe(2);

    s.scale = 1;
    applyController(
      wrap('scale', { scale_delta: 100, min_scale: 0.5, max_scale: 4 }) as any,
      s,
      { localMs: 1000, dtMs: 0, spanMs: 1000, noises: new Map() },
    );
    expect(s.scale).toBe(4); // clamped to max
  });

  it('cl_trans: walks dest_colors by trans_times_ms with linear interpolation', () => {
    // origin red → dest[0] green over 1000ms → dest[1] blue over 500ms.
    const s = fresh();
    s.color = 0xFF000000; // ignored — cl_trans uses color_origin
    const ctrl = wrap('cl_trans', {
      color_origin: 0xFFFF0000,
      dest_colors: [0xFF00FF00, 0xFF0000FF],
      trans_times_ms: [1000, 500],
      alpha_only: false,
    });

    // At 500 ms (mid first segment) → halfway between red and green.
    const s1 = fresh();
    s1.color = 0;
    applyController(ctrl as any, s1, { localMs: 500, dtMs: 0, spanMs: 1000, noises: new Map() });
    // 127.5 → rounds to 128 on both channels (Math.round half-up).
    expect((s1.color >>> 16) & 0xff).toBe(128); // R halfway
    expect((s1.color >>> 8) & 0xff).toBe(128);  // G halfway

    // At 1250 ms (mid second segment) → halfway between green and blue.
    const s2 = fresh();
    applyController(ctrl as any, s2, { localMs: 1250, dtMs: 0, spanMs: 1000, noises: new Map() });
    expect((s2.color >>> 16) & 0xff).toBe(0);
    expect((s2.color >>> 8) & 0xff).toBe(128);  // G halfway
    expect(s2.color & 0xff).toBe(128);          // B halfway
  });

  it('cl_trans: alpha_only=true lerps alpha and keeps the current RGB', () => {
    const ctrl = wrap('cl_trans', {
      color_origin: 0xFFFFFFFF,
      dest_colors: [0x00FFFFFF],   // alpha 0 at end
      trans_times_ms: [1000],
      alpha_only: true,
    });
    const s = fresh();
    s.color = 0xFFFF8040;
    applyController(ctrl as any, s, { localMs: 500, dtMs: 0, spanMs: 1000, noises: new Map() });
    // 255 → 0 at t=0.5 is 127.5 → Math.round = 128.
    expect((s.color >>> 24) & 0xff).toBe(128); // alpha halfway
    expect((s.color >>> 16) & 0xff).toBe(0xFF); // RGB untouched
    expect((s.color >>> 8) & 0xff).toBe(0x80);
    expect(s.color & 0xff).toBe(0x40);
  });

  it('scale_trans: walks dest_scales by trans_times_ms with linear interpolation', () => {
    const ctrl = wrap('scale_trans', {
      scale_origin: 1,
      dest_scales: [2, 0.5],
      trans_times_ms: [1000, 500],
    });
    const s = fresh();
    applyController(ctrl as any, s, { localMs: 500, dtMs: 0, spanMs: 1000, noises: new Map() });
    expect(s.scale).toBeCloseTo(1.5);  // halfway 1→2

    const s2 = fresh();
    applyController(ctrl as any, s2, { localMs: 1250, dtMs: 0, spanMs: 1000, noises: new Map() });
    expect(s2.scale).toBeCloseTo(1.25); // halfway 2→0.5
  });

  it('rot_axis: turns the orientation along with the position', () => {
    const s: CtrlState = { ...fresh(), position: [1, 0, 0], direction: [0, 0, 0, 1] };
    const ctrl = wrap('rot_axis', { pos: [0, 0, 0], axis: [0, 1, 0], vel: Math.PI / 2, acc: 0 });
    applyController(ctrl as any, s, { localMs: 1000, dtMs: 1000, spanMs: 1000, noises: new Map() });
    expect(s.position[2]).toBeCloseTo(-1);
    expect(s.direction![1]).toBeCloseTo(Math.SQRT1_2);
    expect(s.direction![3]).toBeCloseTo(Math.SQRT1_2);
  });

  it('works only between start_time and end_time, keeping the result', () => {
    const ctrl = {
      ...wrap('scale', { scale_delta: 1, min_scale: 0, max_scale: 10 }),
      start_time: 1, end_time: 2,
    };
    const at = (localMs: number) => {
      const s = fresh();
      applyController(ctrl as any, s, { localMs, dtMs: 16, spanMs: 1000, noises: new Map() });
      return s.scale;
    };
    expect(at(500)).toBe(1);
    expect(at(1500)).toBe(1.5);
    expect(at(5000)).toBe(2);
  });

  const noise = { buf_len: 64, amplitude: 40, wave_len: 100, persistence: 0.5, octave_num: 3 };

  it('sca_noise: sets a separate channel, one curve per map of noises', () => {
    const ctrl = wrap('sca_noise', { noise }) as any;
    const s = fresh();
    const noises = new Map();
    const at = (localMs: number) => {
      applyController(ctrl, s, { localMs, dtMs: 16, spanMs: 1000, noises });
      return s.scaleNoise;
    };
    const values = [0, 130, 270, 410].map(at);
    expect(new Set(values).size).toBe(4);
    for (const v of values) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(40);
    }
    expect(at(130)).toBe(values[1]);
    expect(s.scale).toBe(1);
  });

  it('cl_noise: takes base_color and only raises its alpha', () => {
    const alphas = [0, 130, 270, 410].map((localMs) => {
      const s = fresh();
      applyController(wrap('cl_noise', { noise, base_color: 0x80102030 }) as any, s,
        { localMs, dtMs: 16, spanMs: 1000, noises: new Map() });
      expect(s.color & 0xffffff).toBe(0x102030);
      return s.color >>> 24;
    });
    for (const a of alphas) {
      expect(a).toBeGreaterThanOrEqual(0x80);
      expect(a).toBeLessThanOrEqual(0x80 + 40);
    }
    const opaque = fresh();
    applyController(wrap('cl_noise', { noise, base_color: 0xff102030 }) as any, opaque,
      { localMs: 130, dtMs: 16, spanMs: 1000, noises: new Map() });
    expect(opaque.color).toBe(0xff102030);
  });

  it('returns false for still-deferred kinds', () => {
    const deferred = ['noise_base', 'unknown'];
    for (const kind of deferred) {
      const s = fresh();
      const handled = applyController(wrap(kind, {}) as any, s, { localMs: 0, dtMs: 0, spanMs: 1000, noises: new Map() });
      expect(handled).toBe(false);
    }
  });
});
