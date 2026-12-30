/** Values by key, each created for its first user and disposed after the last one. */
export class RefCache<T> {
  private readonly entries = new Map<string, { value: T; users: number }>();

  constructor(
    private readonly create: (key: string) => T,
    private readonly dispose: (value: T) => void,
  ) {}

  acquire(key: string): T {
    let entry = this.entries.get(key);
    if (!entry) {
      entry = { value: this.create(key), users: 0 };
      this.entries.set(key, entry);
    }
    entry.users++;
    return entry.value;
  }

  release(key: string): void {
    const entry = this.entries.get(key);
    if (!entry || --entry.users > 0) return;
    this.entries.delete(key);
    this.dispose(entry.value);
  }

  /** Whether the value is still in use: it may be gone by the time its data arrives. */
  has(key: string, value: T): boolean {
    return this.entries.get(key)?.value === value;
  }

  *[Symbol.iterator](): Iterator<[string, T]> {
    for (const [key, { value }] of this.entries) yield [key, value];
  }
}
