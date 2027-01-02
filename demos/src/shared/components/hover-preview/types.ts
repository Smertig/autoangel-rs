import type * as ThreeModule from 'three';
import type { PackageView } from '@shared/package';
import type { AutoangelModule } from '../../../types/autoangel';

export interface HoverCanvasRenderArgs {
  canvas: HTMLCanvasElement;
  path: string;
  data: Uint8Array;
  pkg: PackageView;
  wasm: AutoangelModule;
  /** Returns true once the popover has unmounted; renderers check between
   *  async steps so resources allocated post-cancel are disposed inline. */
  cancelled: () => boolean;
  /** Called once the model is drawn; returns its own cleanup. Renderers of models that can be
   *  turned call it. */
  onView?: (view: HoverView) => () => void;
}

export interface HoverView {
  canvas: HTMLCanvasElement;
  camera: ThreeModule.Camera;
  /** What the camera looks at. */
  center: ThreeModule.Vector3;
  /** Draw after the camera has moved. */
  redraw: () => void;
}

/** Render fn invoked by the hover popover; returns its own cleanup callback. */
export type HoverCanvasRenderer = (args: HoverCanvasRenderArgs) => Promise<() => void>;
