// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import type { AnimatedModel, Effect } from 'autoangel';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { GizmoDrag } from '../../gizmo';
import type { MapWorld, Selection } from '../../map-world';
import { MapEditor, type MapEditorHandle } from '../MapEditor';
import { useMapEdits } from '../useMapEdits';

const lion: AnimatedModel = {
  export_id: 7, model_path: 'models\\lion.ecm', action: '', pos: [0, 0, 0], dir: [0, 0, 1], up: [0, 1, 0], scale: 1,
};

const fire: Effect = {
  export_id: 9, gfx_path: 'town\\fire.gfx', pos: [0, 2, 0], dir: [0, 0, 1], up: [0, 1, 0],
  scale: 1, speed: 1, alpha: 1, valid_time: 1, attenuation: true,
};

beforeAll(() => { HTMLElement.prototype.setPointerCapture = () => {}; });
afterEach(cleanup);

const ORIGINAL = { models: [lion], effects: [fire] };

const readActions = async (path: string) => (path.includes('cat') ? ['跑', '站立'] : ['run', 'rest']);

/** A flat map, a pixel in a meter, where every click hits the same. */
function setup(name: string, under: Selection = { kind: 'model', id: 7 }) {
  let groundLoads = Promise.resolve();
  const world = {
    setModels: vi.fn(),
    setEffects: vi.fn(),
    showMarkers: () => {},
    pickAny: () => under,
    showGizmo: async () => {},
    hover: () => (under.kind === 'effect' ? under.id : null),
    grabGizmo: (): GizmoDrag | null => null,
    surfaceAt: (x: number, z: number) => ({ point: [x, 0, z], isGround: true }),
    floorUnder: ([x, , z]: number[]) => ({ point: [x, 0, z], isGround: true }),
    toPage: ([x, , z]: number[]) => ({ x, y: z }),
    groundHeight: async () => { await groundLoads; return 0; },
    camera: { interrupt: () => {}, view: { eye: [0, 5, 50], target: [0, 0, 0] } },
  };
  const canvas = { current: document.body.appendChild(document.createElement('div')) };
  const editor = createRef<MapEditorHandle>();
  function Page() {
    const edits = useMapEdits(name, (message) => { throw new Error(message); });
    const [selected, select] = useState<Selection | null>(under);
    return (
      <>
        <button onClick={() => edits.setEditing(!edits.editing)}>{edits.ready ? 'Toggle' : 'Wait'}</button>
        <output>{selected?.kind}</output>
        {edits.editing && (
          <MapEditor
            ref={editor} world={world as unknown as MapWorld} original={ORIGINAL} name={name} write={async () => new Blob()}
            edits={edits}
            onImport={async () => {}} modelFiles={['models/cat.ecm']} ofHost={false} readActions={readActions} containerRef={canvas}
            selection={selected} onSelect={select} onError={(message) => { throw new Error(message); }} clickDistance={5}
            clean={false}
          />
        )}
      </>
    );
  }
  render(<Page />);
  const pointer = (type: string, x: number, y: number) => act(() => {
    canvas.current.dispatchEvent(Object.assign(
      new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }), { pointerId: 1, isPrimary: true },
    ));
  });
  const shown = () => (world.setModels.mock.lastCall![0] as AnimatedModel[]).map((m) => [m.export_id, ...m.pos]);
  const actions = () => (world.setModels.mock.lastCall![0] as AnimatedModel[]).map((m) => m.action);
  return {
    pointer, shown, actions, editor,
    shownEffects: () => (world.setEffects.mock.lastCall![0] as Effect[]).map((e) => [e.export_id, ...e.pos]),
    toggle: async () => fireEvent.click(await screen.findByText('Toggle')),
    holdGround: () => { let go = () => {}; groundLoads = new Promise((resolve) => { go = resolve; }); return () => go(); },
  };
}
const steps = () => screen.getAllByRole('listitem').map((li) => li.textContent!.replace(/\d+:.*/, ''));

it('shows a dragged model under the pointer and saves it once it is dropped', async () => {
  const { pointer, shown, toggle } = setup('drop');
  await toggle();
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 20);
  // The scene has Z negated.
  expect(shown()).toEqual([[7, 30, 0, -20]]);
  expect(steps()).toEqual(['Original map']);
  pointer('pointerup', 30, 20);
  await waitFor(() => expect(steps()).toEqual(['Moved lion.ecm', 'Original map']));
  expect(shown()).toEqual([[7, 30, 0, -20]]);
});

it('forgets a drag when editing ends or the browser takes the pointer', async () => {
  const { pointer, shown, toggle } = setup('cancel');
  await toggle();
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 20);
  pointer('lostpointercapture', 30, 20);
  expect(shown()).toEqual([[7, 0, 0, 0]]);
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 20);
  await toggle();
  expect(shown()).toEqual([[7, 0, 0, 0]]);
  pointer('pointerup', 30, 20);
  await toggle();
  await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  expect(steps()).toEqual(['Original map']);
});

it('does not bring back a model deleted while its new place is found', async () => {
  const { pointer, shown, toggle, holdGround } = setup('delete');
  await toggle();
  const loaded = holdGround();
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 20);
  pointer('pointerup', 30, 20);
  fireEvent.click(screen.getByText('Delete'));
  await waitFor(() => expect(steps()).toEqual(['Deleted lion.ecm', 'Original map']));
  loaded();
  await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  expect([steps(), shown()]).toEqual([['Deleted lion.ecm', 'Original map'], []]);
});

it('adds one model by a double click', async () => {
  const { shown, actions, toggle, editor } = setup('place');
  await toggle();
  fireEvent.change(screen.getByPlaceholderText('Add model'), { target: { value: 'cat' } });
  fireEvent.click(screen.getByText('cat.ecm'));
  act(() => { expect(editor.current!.click(10, 20)).toBe(true); });
  act(() => { editor.current!.click(10, 20); });
  await waitFor(() => expect(steps()).toEqual(['Added cat.ecm', 'Original map']));
  // The map gets the models after the list has the step.
  await waitFor(() => expect(shown()).toEqual([[7, 0, 0, 0], [-1, 10, 0, -20]]));
  // It has no default action, so it would freeze without this one.
  expect(actions()).toEqual(['', '站立']);
});

it('changes the animation of a model', async () => {
  const { actions, toggle } = setup('animation');
  await toggle();
  const field = await screen.findByLabelText<HTMLSelectElement>('Animation');
  expect([...field.options].map((o) => o.text)).toEqual(['None', 'run', 'rest']);
  fireEvent.change(field, { target: { value: 'run' } });
  await waitFor(() => expect(steps()).toEqual(['Changed the animation of lion.ecm', 'Original map']));
  expect(actions()).toEqual(['run']);
  expect([field.value, ...[...field.options].map((o) => o.text)]).toEqual(['run', 'run', 'rest']);
});

it('keeps showing the next drag while the last one is saved', async () => {
  const { pointer, shown, toggle, holdGround } = setup('next');
  await toggle();
  const loaded = holdGround();
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 20);
  pointer('pointerup', 30, 20);
  pointer('pointerdown', 30, 20);
  pointer('pointermove', 60, 20);
  loaded();
  await waitFor(() => expect(steps()).toEqual(['Moved lion.ecm', 'Original map']));
  await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  expect(shown()).toEqual([[7, 60, 0, -20]]);
});

it('moves and deletes an effect by its marker', async () => {
  const { pointer, shown, shownEffects, toggle } = setup('effect', { kind: 'effect', id: 9 });
  await toggle();
  expect(screen.getByTestId('effect-selection').textContent).toContain('gfx/town/fire.gfx');
  expect(screen.getByText('At night')).toBeTruthy();
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 20);
  // It stays as high above the ground.
  expect(shownEffects()).toEqual([[9, 30, 2, -20]]);
  pointer('pointerup', 30, 20);
  await waitFor(() => expect(steps()).toEqual(['Moved fire.gfx', 'Original map']));
  fireEvent.click(screen.getByText('Delete'));
  await waitFor(() => expect(steps()).toEqual(['Deleted fire.gfx', 'Moved fire.gfx', 'Original map']));
  expect([shownEffects(), shown()]).toEqual([[], [[7, 0, 0, 0]]]);
  expect(screen.queryByTestId('effect-selection')).toBeNull();
  fireEvent.click(screen.getByText('Undo'));
  await waitFor(() => expect(shownEffects()).toEqual([[9, 30, 2, -20]]));
});

it('names the effect whose marker is under the pointer', async () => {
  const { pointer, toggle } = setup('tooltip', { kind: 'effect', id: 9 });
  await toggle();
  pointer('pointermove', 30, 20);
  expect(screen.getByRole('tooltip').textContent).toBe('fire.gfx');
  pointer('wheel', 30, 20);
  expect(screen.queryByRole('tooltip')).toBeNull();
});
