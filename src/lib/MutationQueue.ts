/** Bounded, serial and retryable. Each task retains its idempotency key. */
export class MutationQueue {
  private tasks: {
    run: () => Promise<void>;
    onConflict: () => Promise<void>;
    scope: string;
  }[] = [];
  private running = false;
  private stopped = false;
  constructor(
    private changed: (pending: number, error: unknown | null) => void,
    private idle: () => Promise<void>,
  ) {}
  add(
    run: () => Promise<void>,
    onConflict: () => Promise<void>,
    scope = "all",
  ) {
    if (this.stopped) throw Error("This workspace is closed.");
    if (this.tasks.length >= 100)
      throw Error(
        "Wait for the current changes to sync before making more changes.",
      );
    this.tasks.push({ run, onConflict, scope });
    this.changed(this.tasks.length, null);
    void this.drain();
  }
  get size() {
    return this.tasks.length;
  }
  retry() {
    void this.drain();
  }
  close() {
    this.stopped = true;
    this.tasks = [];
  }
  private async drain() {
    if (this.running || this.stopped) return;
    this.running = true;
    let refreshing = false;
    try {
      while (this.tasks.length && !this.stopped) {
        const task = this.tasks[0];
        try {
          await task.run();
          if (this.stopped) return;
          this.tasks.shift();
          this.changed(this.tasks.length, null);
        } catch (error) {
          if (this.stopped) return;
          if (
            ["PT409", "PT404", "22023", "42501", "P0002"].includes(
              (error as { code?: string }).code ?? "",
            )
          ) {
            this.tasks = this.tasks.filter((t) => t.scope !== task.scope);
            await task.onConflict();
            this.changed(this.tasks.length, error);
            continue;
          } else this.changed(this.tasks.length, error);
          return;
        }
      }
      if (!this.stopped) {
        refreshing = true;
        await this.idle();
      }
    } catch (error) {
      if (!this.stopped) this.changed(this.tasks.length, error);
    } finally {
      this.running = false;
      // A write queued while the account snapshot was loading saw running=true.
      // Resume it now, without automatically retrying a failed write.
      if (refreshing && this.tasks.length) void this.drain();
    }
  }
}
