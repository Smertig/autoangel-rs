import type { Vec3 } from './worker-protocol';

/** The game shows what maps place up to this distance with its best settings, in meters. */
export const VIEW_DISTANCE = 260;

type Point = { x: number; y: number; z: number };

/** What stands in several places and is loaded from one file. */
interface Kind {
  path: string;
  places: ReadonlyArray<{ pos: Vec3 }>;
}

/** A file since the camera has come near until it leaves. */
interface OpenFile<F> {
  /** Null while it is being loaded or when it failed. */
  loaded: F | null;
}

export interface NearFilesOptions<K extends Kind, F> {
  kinds: readonly K[];
  /** The same for a kind whose places have changed. */
  key: (kind: K) => string;
  /** Null when there is nothing to show. After `cancelled` returns true the result is only closed. */
  load: (kind: K, cancelled: () => boolean) => Promise<F | null>;
  close: (file: F) => void;
  /** A file has loaded or failed. */
  onChange: () => void;
}

export function distanceTo({ pos: [x, y, z] }: { pos: Vec3 }, eye: Point): number {
  return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
}

/** Files of what the map places near the camera. */
export class NearFiles<K extends Kind, F> {
  private readonly files = new Map<K, OpenFile<F>>();
  private readonly kinds: K[];
  private loading = 0;

  constructor(private readonly options: NearFilesOptions<K, F>) {
    this.kinds = options.kinds.map((kind) => ({ ...kind }));
  }

  /** Show other places. Files that are still needed stay open, and their kinds get new `places`. */
  setKinds(kinds: readonly K[]): void {
    const { key } = this.options;
    const next = new Map(kinds.map((kind) => [key(kind), kind]));
    for (const kind of this.kinds) {
      kind.places = next.get(key(kind))?.places ?? [];
      next.delete(key(kind));
    }
    this.kinds.push(...[...next.values()].map((kind) => ({ ...kind })));
  }

  /** Number of files being loaded. */
  get pending(): number {
    return this.loading;
  }

  /** Open and close files as the camera needs; returns those that are ready. Only `wanted` ones are opened. */
  update(eye: Point, wanted: (kind: K) => boolean = () => true): F[] {
    const ready: F[] = [];
    for (const kind of this.kinds) {
      if (!wanted(kind) || !kind.places.some((place) => distanceTo(place, eye) < VIEW_DISTANCE)) {
        this.close(kind);
        continue;
      }
      if (!this.files.has(kind)) void this.open(kind);
      const loaded = this.files.get(kind)?.loaded;
      if (loaded) ready.push(loaded);
    }
    return ready;
  }

  dispose(): void {
    for (const kind of [...this.files.keys()]) this.close(kind);
  }

  private async open(kind: K): Promise<void> {
    const file: OpenFile<F> = { loaded: null };
    this.files.set(kind, file);
    this.loading++;
    // The camera may have left meanwhile, and even come back, which loads the file anew.
    const cancelled = () => this.files.get(kind) !== file;
    try {
      const loaded = await this.options.load(kind, cancelled);
      if (loaded && cancelled()) this.options.close(loaded);
      else file.loaded = loaded;
    } catch (e) {
      // The file stays registered while in view, so it is not requested in a loop.
      console.warn('[maps] File failed:', kind.path, e);
    } finally {
      this.loading--;
      this.options.onChange();
    }
  }

  private close(kind: K): void {
    const file = this.files.get(kind)?.loaded;
    this.files.delete(kind);
    if (file) this.options.close(file);
  }
}
