export interface BlockGrid {
  rows: number;
  cols: number;
  blockSize: number;
}

export interface BlockStreamerOptions<T> {
  grid: BlockGrid;
  /** Load blocks whose center is closer than this to the view center, in meters. */
  radius: number;
  concurrency: number;
  load: (row: number, col: number) => Promise<T>;
  /** A loaded block is still wanted: put it into the scene. */
  show: (block: T) => void;
  /** The block left the view, or did so before it finished loading. */
  dispose: (block: T) => void;
  onError: (error: unknown) => void;
}

interface Entry<T> {
  block?: T;
  wanted: boolean;
  failed?: boolean;
}

/**
 * Keeps the blocks around a moving point loaded, nearest first.
 * The grid is centered on the origin; row 0 is at the maximum Z.
 */
export class BlockStreamer<T> {
  private readonly entries = new Map<number, Entry<T>>();
  private queue: number[] = [];
  private active = 0;

  constructor(private readonly options: BlockStreamerOptions<T>) {}

  /** Number of blocks still to be loaded for the current center. */
  get pending(): number {
    return this.queue.length + this.active;
  }

  moveTo(x: number, z: number): void {
    const wanted = this.around(x, z);
    const wantedKeys = new Set(wanted);
    for (const [key, entry] of this.entries) {
      entry.wanted = wantedKeys.has(key);
      if (entry.wanted) continue;
      if (entry.block !== undefined) this.remove(key, entry.block);
      else if (entry.failed) this.entries.delete(key);
    }
    this.queue = wanted.filter((key) => !this.entries.has(key));
    this.pump();
  }

  dispose(): void {
    this.queue = [];
    for (const [key, entry] of this.entries) {
      entry.wanted = false;
      if (entry.block !== undefined) this.remove(key, entry.block);
    }
  }

  private around(x: number, z: number): number[] {
    const { grid: { rows, cols, blockSize }, radius } = this.options;
    const centerCol = (x + (cols * blockSize) / 2) / blockSize - 0.5;
    const centerRow = ((rows * blockSize) / 2 - z) / blockSize - 0.5;
    const reach = radius / blockSize;

    const found: Array<{ key: number; distance: number }> = [];
    const lastRow = Math.min(rows - 1, Math.floor(centerRow + reach));
    const lastCol = Math.min(cols - 1, Math.floor(centerCol + reach));
    for (let row = Math.max(0, Math.ceil(centerRow - reach)); row <= lastRow; row++) {
      for (let col = Math.max(0, Math.ceil(centerCol - reach)); col <= lastCol; col++) {
        const distance = Math.hypot(row - centerRow, col - centerCol);
        if (distance <= reach) found.push({ key: row * cols + col, distance });
      }
    }
    return found.sort((a, b) => a.distance - b.distance).map(({ key }) => key);
  }

  private pump(): void {
    while (this.active < this.options.concurrency && this.queue.length > 0) {
      void this.loadBlock(this.queue.shift()!);
    }
  }

  private async loadBlock(key: number): Promise<void> {
    const { grid: { cols }, load, show, dispose, onError } = this.options;
    const entry: Entry<T> = { wanted: true };
    this.entries.set(key, entry);
    this.active++;
    try {
      const block = await load(Math.floor(key / cols), key % cols);
      if (entry.wanted) {
        entry.block = block;
        show(block);
      } else {
        this.entries.delete(key);
        dispose(block);
      }
    } catch (error) {
      // A failed block stays registered while in view, so it is not requested in a loop.
      if (entry.wanted) entry.failed = true;
      else this.entries.delete(key);
      onError(error);
    } finally {
      this.active--;
      this.pump();
    }
  }

  private remove(key: number, block: T): void {
    this.entries.delete(key);
    this.options.dispose(block);
  }
}
