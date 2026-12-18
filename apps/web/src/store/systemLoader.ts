/**
 * Downloads systems' catalog entries on demand, each at most once (ADR 0032). Pure logic, no
 * React and no bundler: store/catalog.ts gives it the real loaders, tests give it fakes.
 *
 * A *promise* is JavaScript's value for "a result that arrives later" (like a Python
 * `asyncio.Future`): `.then(f)` runs `f` when it arrives, `await p` waits for it inside an
 * `async` function. Here every system has at most one promise in flight, so two boxes that
 * ask for the same system at once share one download.
 */

/** Where a system stands: not asked for yet, downloading, ready, or the download failed. */
export type SystemStatus = "idle" | "loading" | "loaded" | "failed";

/** A function that downloads one system's entry (in the app: a dynamic `import()`). */
export type Loader<E> = () => Promise<{ default: E }>;

export class SystemLoader<E> {
  private readonly loaders: Readonly<Record<string, Loader<E>>>;
  private readonly onLoaded: (name: string, entry: E) => void;
  private readonly onChange: () => void;
  private readonly statuses = new Map<string, SystemStatus>();
  private readonly inFlight = new Map<string, Promise<void>>();

  /**
   * `onLoaded` receives each entry once, when it arrives (it may throw to refuse it: the
   * system is then "failed"). `onChange` is called after every change of status.
   */
  constructor(
    loaders: Readonly<Record<string, Loader<E>>>,
    onLoaded: (name: string, entry: E) => void,
    onChange: () => void,
  ) {
    this.loaders = loaders;
    this.onLoaded = onLoaded;
    this.onChange = onChange;
  }

  status(name: string): SystemStatus {
    return this.statuses.get(name) ?? "idle";
  }

  /**
   * Download `name` unless it is here already. Concurrent calls share one promise. After a
   * failure the promise rejects, and the next call tries again (the Retry button).
   */
  load(name: string): Promise<void> {
    if (this.status(name) === "loaded") return Promise.resolve();
    const running = this.inFlight.get(name);
    if (running !== undefined) return running;
    const loader = Object.hasOwn(this.loaders, name) ? this.loaders[name] : undefined;
    if (loader === undefined) return Promise.reject(new Error(`unknown system ${name}`));
    this.set(name, "loading");
    const promise = loader()
      .then((module) => {
        this.onLoaded(name, module.default);
        this.set(name, "loaded");
      })
      .catch((error: unknown) => {
        this.set(name, "failed");
        throw error;
      })
      .finally(() => this.inFlight.delete(name));
    this.inFlight.set(name, promise);
    return promise;
  }

  /** Download several systems; resolves when all are here, rejects if one fails. */
  loadAll(names: Iterable<string>): Promise<void> {
    return Promise.all([...new Set(names)].map((n) => this.load(n))).then(() => undefined);
  }

  private set(name: string, status: SystemStatus): void {
    this.statuses.set(name, status);
    this.onChange();
  }
}
