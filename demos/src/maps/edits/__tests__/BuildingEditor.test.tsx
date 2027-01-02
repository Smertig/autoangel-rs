// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import type { BmdModel } from 'autoangel';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useMemo } from 'react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { GizmoDrag } from '../../gizmo';
import type { MapWorld } from '../../map-world';
import type { BuildingInfo, EditedBuilding, Vec3 } from '../../worker-protocol';
import { BuildingEditor } from '../BuildingEditor';
import { currentBuildings, heading, type MapHistory } from '../types';
import { useMapEdits } from '../useMapEdits';

/** In scene space, as buildings of maps are. */
const gate: BuildingInfo = { id: 7, path: 'gate.bmd', pos: [0, 3, 0], reflect: true, refract: false };
/** Its origin is 10 meters to the west of its middle. */
const MIDDLE = 10;
const original = [gate];

beforeAll(() => { HTMLElement.prototype.setPointerCapture = () => {}; });
afterEach(cleanup);

/** A flat map, a pixel in a meter, where every click hits the gate. */
function setup(name: string, { check = async () => {}, canDrag = true }: {
  check?: (history: MapHistory) => Promise<void>; canDrag?: boolean;
} = {}) {
  const world = {
    previewBuilding: vi.fn(),
    pickAny: () => ({ kind: 'building', id: 7 }),
    grabGizmo: (): GizmoDrag | null => null,
    middleAt: (_: number, { pos: [x, y, z], dir, size = 1 }: EditedBuilding): Vec3 =>
      [x + MIDDLE * size * dir[2], y, -(z - MIDDLE * size * dir[0])],
    /** Its bottom is a meter below its origin. */
    boundsAt: (id: number, building: EditedBuilding) => {
      const middle = world.middleAt(id, building);
      const { size = 1 } = building;
      return { min: middle.map((v) => v - size) as Vec3, max: middle.map((v) => v + size) as Vec3 };
    },
    groundAtPage: (x: number, z: number) => ({ point: [x, 0, z], isGround: true }),
    groundUnder: ([x, , z]: Vec3) => ({ point: [x, 0, z], isGround: true }),
    groundHeight: async () => 0,
    toPage: ([x, , z]: Vec3) => ({ x, y: z }),
    camera: { interrupt: () => {} },
  };
  const canvas = { current: document.body.appendChild(document.createElement('div')) };
  const errors: string[] = [];
  let now: readonly BuildingInfo[] = [];
  let history: MapHistory;
  const readModel = async () => ({ dir: [0, 0, 1], up: [0, 1, 0] }) as unknown as BmdModel;
  function Page() {
    const edits = useMapEdits(name, (message) => { throw new Error(message); });
    now = useMemo(() => currentBuildings(original, edits.history), [edits.history]);
    history = edits.history;
    return (
      <>
        <button aria-pressed={edits.editing} onClick={() => edits.setEditing(!edits.editing)}>{edits.ready ? 'Edit' : 'Wait'}</button>
        {edits.editing && now.map((building) => (
          <BuildingEditor
            key={building.id} world={world as unknown as MapWorld} map="hill" building={building} original={gate}
            edits={edits} readModel={readModel} check={check} containerRef={canvas} clickDistance={5}
            canDrag={() => canDrag} onClose={() => {}} onError={(message) => errors.push(message)}
          />
        ))}
      </>
    );
  }
  render(<Page />);
  return {
    errors,
    world,
    open: async () => {
      fireEvent.click(await screen.findByText('Edit'));
      await screen.findByLabelText('Rotation Y');
    },
    pointer: (type: string, x: number, y: number) => act(() => {
      canvas.current.dispatchEvent(Object.assign(
        new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }), { pointerId: 1, isPrimary: true },
      ));
    }),
    preview: () => (world.previewBuilding.mock.lastCall![1] as EditedBuilding | null)?.pos ?? null,
    titles: () => history.steps.map((step) => step.title),
    buildings: () => now.map((building) => building.edited),
  };
}

it('raises and turns a building by its handles', async () => {
  const { world, open, pointer, preview, titles, buildings } = setup('handles');
  await open();
  const end = vi.fn();
  world.grabGizmo = () => ({ type: 'raise', move: (_, y) => ({ offset: [0, -y, 0], degrees: 0 }), end });
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 0, -12);
  expect(preview()).toEqual([0, 15, 0]);
  pointer('pointerup', 0, -12);
  await waitFor(() => expect(titles()).toEqual(['Changed the height of gate.bmd']));
  expect(end).toHaveBeenCalledOnce();

  world.grabGizmo = () => ({ type: 'turn', axis: 'y', move: (x) => ({ offset: [0, 0, 0], degrees: x }), end });
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 90, 0);
  pointer('pointerup', 90, 0);
  await waitFor(() => expect(titles()).toHaveLength(2));
  expect(titles()[1]).toBe('Turned gate.bmd');
  expect(heading(buildings()[0]!)).toBe(90);
  // Around its middle.
  buildings()[0]!.pos.forEach((v, i) => expect(v).toBeCloseTo([10, 15, 10][i]));

  world.grabGizmo = () => ({ type: 'turn', axis: 'z', move: (x) => ({ offset: [0, 0, 0], degrees: x }), end });
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 0);
  pointer('pointerup', 30, 0);
  await waitFor(() => expect(titles()).toHaveLength(3));
  expect(titles()[2]).toBe('Tilted gate.bmd');
  expect(buildings()[0]!.up[1]).toBeCloseTo(Math.cos(Math.PI / 6));

  // The same button takes back the turn and the tilt, and the middle stays.
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Reset rotation' });
  const middle = world.middleAt(7, buildings()[0]!);
  fireEvent.click(button);
  await waitFor(() => expect(titles()).toHaveLength(4));
  expect(buildings()[0]).toMatchObject({ dir: [0, 0, 1], up: [0, 1, 0] });
  world.middleAt(7, buildings()[0]!).forEach((v, i) => expect(v).toBeCloseTo(middle[i]));
  await waitFor(() => expect(button.disabled).toBe(true));

  // Closing the editor lets the handle go.
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 30, 0);
  fireEvent.click(screen.getByText('Edit'));
  expect(end).toHaveBeenCalledTimes(4);
  fireEvent.click(screen.getByText('Edit'));
  await screen.findByLabelText('Rotation Y');

  // A click on a handle changes nothing.
  pointer('pointerdown', 0, 0);
  pointer('pointerup', 0, 0);
  expect(end).toHaveBeenCalledTimes(5);
  expect(titles()).toHaveLength(4);
});

it('shows a dragged building at once and saves it with its height above the ground', async () => {
  const { open, pointer, preview, titles, buildings } = setup('drag');
  await open();
  pointer('pointerdown', 4, 0);
  pointer('pointermove', 34, 20);
  // The scene has Z negated.
  expect(preview()).toEqual([30, 3, -20]);
  expect(titles()).toEqual([]);
  pointer('pointerup', 34, 20);
  await waitFor(() => expect(titles()).toEqual(['Moved gate.bmd']));
  expect(buildings()).toEqual([
    { file: 'litmodels/hill/gate.bmd', pos: [30, 3, -20], dir: [0, 0, 1], up: [0, 1, 0], reflect: true, refract: false },
  ]);
  await waitFor(() => expect(preview()).toBeNull());
});

it('turns a building around its middle', async () => {
  const { open, preview, titles, buildings } = setup('turn');
  await open();
  const turn = screen.getByLabelText<HTMLInputElement>('Rotation Y');
  for (const degrees of ['30', '60', '90']) fireEvent.input(turn, { target: { value: degrees } });
  const expected = [expect.closeTo(MIDDLE), 3, expect.closeTo(MIDDLE)];
  expect(preview()).toEqual(expected);
  act(() => { turn.dispatchEvent(new Event('change', { bubbles: true })); });
  await waitFor(() => expect(titles()).toEqual(['Turned gate.bmd']));
  const [turned] = buildings();
  expect([turned!.pos, heading(turned!)]).toEqual([expected, 90]);
});

it('shows the degrees as they were entered, also past a right angle', async () => {
  const { open, titles, buildings } = setup('past');
  await open();
  const fields = ['X', 'Y', 'Z'].map((axis) => screen.getByLabelText<HTMLInputElement>(`Rotation ${axis}`));
  const shown = () => fields.map((field) => field.valueAsNumber);
  const enter = (field: HTMLInputElement, value: string) => {
    for (let end = 1; end <= value.length; end++) fireEvent.input(field, { target: { value: value.slice(0, end) } });
    act(() => { field.dispatchEvent(new Event('change', { bubbles: true })); });
  };
  fireEvent.input(fields[1], { target: { value: '0.05' } });
  // Not rounded while it is being typed.
  expect(fields[1].value).toBe('0.05');
  fireEvent.input(fields[1], { target: { value: '0' } });
  enter(fields[0], '100');
  await waitFor(() => expect(titles()).toEqual(['Tilted gate.bmd']));
  expect(shown()).toEqual([100, 0, 0]);
  expect(buildings()[0]!.up[1]).toBeCloseTo(Math.cos((100 * Math.PI) / 180));
  enter(fields[2], '-20');
  await waitFor(() => expect(titles()).toHaveLength(2));
  expect(shown()).toEqual([100, 0, -20]);
});

it('resizes a building that stays on the ground', async () => {
  const { open, preview, titles, buildings } = setup('size');
  await open();
  const size = screen.getByLabelText<HTMLInputElement>('Size, %');
  expect(size.value).toBe('100');
  const enter = (value: string) => {
    fireEvent.input(size, { target: { value } });
    act(() => { size.dispatchEvent(new Event('change', { bubbles: true })); });
  };
  fireEvent.input(size, { target: { value: '300' } });
  // The middle stays 10 meters to the east, and the bottom 2 meters above zero.
  expect(preview()).toEqual([-20, 5, 0]);
  enter('200');
  await waitFor(() => expect(titles()).toEqual(['Resized gate.bmd']));
  expect(buildings()[0]).toMatchObject({ pos: [-10, 4, 0], size: 2 });

  enter('100');
  await waitFor(() => expect(titles()).toHaveLength(2));
  expect(buildings()[0]).toMatchObject({ pos: [0, 3, 0], size: 1 });
  fireEvent.input(size, { target: { value: '0' } });
  expect(size.value).toBe('0');
  enter('66.67');
  await waitFor(() => expect(titles()).toHaveLength(3));
  expect(buildings()[0]!.size).toBeCloseTo(0.6667, 6);
  expect(size.value).toBe('66.67');
  enter('0');
  await waitFor(() => expect(titles()).toHaveLength(4));
  expect(buildings()[0]!.size).toBe(0.01);
});

it('deletes a building', async () => {
  const { open, titles, buildings } = setup('delete');
  await open();
  fireEvent.click(screen.getByText('Delete'));
  await waitFor(() => expect(titles()).toEqual(['Deleted gate.bmd']));
  expect(buildings()).toEqual([]);
});

it('puts a building back if the map cannot be written with it', async () => {
  const { open, pointer, preview, titles, errors } = setup('check', {
    check: async () => { throw new Error('Unsupported version'); },
  });
  await open();
  pointer('pointerdown', 4, 0);
  pointer('pointermove', 34, 20);
  pointer('pointerup', 34, 20);
  await waitFor(() => expect(errors).toEqual(['Unsupported version']));
  await waitFor(() => expect(preview()).toBeNull());
  expect(titles()).toEqual([]);
});

it('does not return to editing when a change is saved after leaving it', async () => {
  let finish = () => {};
  const { open, titles } = setup('leave', { check: () => new Promise((resolve) => { finish = resolve; }) });
  await open();
  const wait = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  fireEvent.click(screen.getByText('Delete'));
  await wait();
  fireEvent.click(screen.getByText('Edit'));
  finish();
  await waitFor(() => expect(titles()).toEqual(['Deleted gate.bmd']));
  expect(screen.getByRole('button', { name: 'Edit' }).getAttribute('aria-pressed')).toBe('false');
});

it('leaves the pointer to the placing of a model', async () => {
  const { open, pointer, preview } = setup('placing', { canDrag: false });
  await open();
  pointer('pointerdown', 4, 0);
  pointer('pointermove', 34, 20);
  expect(preview()).toBeNull();
});
