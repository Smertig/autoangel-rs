import { describe, it, expect } from 'vitest';
import { summarizeTrack } from '../util/keypointTrack';

const kp = (time_span: number, controllers: any[] = []) => ({
  interpolate_mode: 0, time_span, position: [0, 0, 0] as [number, number, number],
  color: 0xffffffff, scale: 1, direction: [0, 0, 0, 1] as [number, number, number, number],
  rad_2d: 0, controllers,
});

describe('summarizeTrack', () => {
  it('is empty without keypoints', () => {
    expect(summarizeTrack(undefined).count).toBe(0);
  });

  it('sums the spans of one pass, a single keypoint included', () => {
    expect(summarizeTrack({ start_time: 100, keypoints: [kp(200), kp(100)] }))
      .toMatchObject({ count: 2, startTimeMs: 100, passMs: 300 });
    expect(summarizeTrack({ start_time: 0, keypoints: [kp(200)] }).passMs).toBe(200);
  });

  it('has no pass length when a keypoint is held forever', () => {
    expect(summarizeTrack({ start_time: 0, keypoints: [kp(200), kp(-1)] }).passMs).toBeNull();
  });

  it('records unhandled controller kinds', () => {
    const ctrl = { start_time: 0, end_time: -1, body: { kind: 'curve_move', calc_dir: false, vertices: [] } };
    const t = summarizeTrack({ start_time: 0, keypoints: [kp(100, [ctrl])] });
    expect([...t.unhandledKinds]).toEqual(['curve_move']);
  });
});
