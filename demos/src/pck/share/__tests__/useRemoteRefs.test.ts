// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { Edge } from '../../index/types';
import type { PckRefs } from '../protocol';
import { useRemoteRefs } from '../useRemoteRefs';

afterEach(cleanup);

function refsOf(path: string): PckRefs {
  const edge: Edge = {
    fromPkgId: 1,
    fromPath: path,
    fromName: 'ecm',
    kind: 'skin-model',
    raw: 'x.ski',
    candidates: ['x.ski'],
    resolved: 'x.ski',
  };
  return { outgoing: [edge], incoming: [] };
}

interface Props {
  selected: { path: string } | null;
  enabled: boolean;
}

function setup(initial: Props) {
  const pending = new Map<string, (r: PckRefs) => void>();
  const getRefs = vi.fn(
    (path: string) => new Promise<PckRefs>((resolve) => pending.set(path, resolve)),
  );
  const hook = renderHook(
    ({ selected, enabled }: Props) => useRemoteRefs(getRefs, selected, enabled, null),
    { initialProps: initial },
  );
  const reply = (path: string) => act(async () => pending.get(path)!(refsOf(path)));
  return { ...hook, getRefs, reply };
}

describe('useRemoteRefs', () => {
  it('fetches once per selection and ignores replies for an earlier selection', async () => {
    const { result, rerender, getRefs, reply } = setup({ selected: { path: 'a.ecm' }, enabled: true });
    expect(getRefs).toHaveBeenCalledTimes(1);

    await reply('a.ecm');
    expect(result.current).toEqual(refsOf('a.ecm'));

    // A new selection shows no references until its own reply, even if the old one lands late.
    getRefs.mockClear();
    rerender({ selected: { path: 'b.ecm' }, enabled: true });
    expect(result.current.outgoing).toEqual([]);
    await reply('a.ecm');
    expect(result.current.outgoing).toEqual([]);
    await reply('b.ecm');
    expect(result.current).toEqual(refsOf('b.ecm'));

    // Selecting the same file again asks the host again.
    rerender({ selected: { path: 'b.ecm' }, enabled: true });
    expect(getRefs).toHaveBeenCalledTimes(2);
    expect(result.current.outgoing).toEqual([]);
  });

  it('does not ask the host while indexing is off or nothing is selected', () => {
    const { result, rerender, getRefs } = setup({ selected: { path: 'a.ecm' }, enabled: false });
    rerender({ selected: null, enabled: true });
    expect(getRefs).not.toHaveBeenCalled();
    expect(result.current).toEqual({ outgoing: [], incoming: [] });
  });
});
