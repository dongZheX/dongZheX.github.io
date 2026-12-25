/**
 * Mini Cordis-Inspired Plugin Meta-Framework (the core architecture behind DeepSeek Harness `dsh`).
 *
 * Faithful to real `cordisjs/cordis` / DeepSeek Harness semantics:
 *   - `ctx.provide(name, service)`   -> Exposes a service on the context graph (auto-rebinds consumers on replace).
 *   - `ctx.inject(deps, apply)`      -> Spatial Composability: order-independent topological activation.
 *   - `ctx.effect(setup)`            -> Temporal Composability (just like React `useEffect`):
 *                                       runs `setup()` immediately on mount and records its returned
 *                                       disposer for automatic LIFO cleanup on plugin unmount / HMR!
 *   - `ctx.onDispose(cleanup)`       -> Registers a raw cleanup callback directly.
 */

export type Disposer = () => void;

export type PluginStatus = "pending" | "active" | "disposed";

export interface CordisPlugin<TConfig = unknown> {
  name: string;
  inject?: readonly string[];
  apply: (ctx: CordisContext, config?: TConfig) => void;
}

export class PluginScope {
  readonly name: string;
  readonly inject: readonly string[];
  status: PluginStatus = "pending";
  private readonly cleanups: Disposer[] = [];
  private readonly childScopes = new Set<PluginScope>();
  private readonly applyFn: (ctx: CordisContext) => void;
  private readonly root: CordisRoot;
  private readonly parentScope?: PluginScope;

  constructor(
    root: CordisRoot,
    name: string,
    inject: readonly string[],
    applyFn: (ctx: CordisContext) => void,
    parentScope?: PluginScope,
  ) {
    this.root = root;
    this.name = name;
    this.inject = inject;
    this.applyFn = applyFn;
    this.parentScope = parentScope;
  }

  addCleanup(fn: Disposer): void {
    if (this.status === "disposed") {
      fn();
      return;
    }
    this.cleanups.push(fn);
  }

  addChild(child: PluginScope): void {
    this.childScopes.add(child);
  }

  tryActivate(): boolean {
    if (this.status !== "pending") return false;
    if (!this.inject.every((dep) => this.root.hasService(dep))) {
      return false;
    }
    this.status = "active";
    const scopedCtx = new CordisContext(this.root, this);
    try {
      this.applyFn(scopedCtx);
      return true;
    } catch (err) {
      // Atomic rollback: unwind any side effects registered before the error!
      this.deactivate(false);
      throw err;
    }
  }

  /**
   * Unwinds all side effects in reverse (LIFO) order and reverts back to PENDING if
   * triggered by a dependency going down, or DISPOSED if permanently unloaded.
   */
  deactivate(permanent: boolean): void {
    if (this.status === "disposed") return;

    for (const child of Array.from(this.childScopes)) {
      child.deactivate(true);
    }
    this.childScopes.clear();

    for (let i = this.cleanups.length - 1; i >= 0; i--) {
      try {
        this.cleanups[i]!();
      } catch {
        // Never allow one broken cleanup to leak remaining resources
      }
    }
    this.cleanups.length = 0;

    if (permanent) {
      this.status = "disposed";
      this.parentScope?.childScopes.delete(this);
      this.root.unregisterScope(this);
    } else {
      this.status = "pending";
    }
  }

  dispose(): void {
    this.deactivate(true);
  }
}

export class CordisRoot {
  private readonly services = new Map<string, unknown>();
  private readonly scopes = new Set<PluginScope>();
  private readonly listeners = new Map<string, Set<(payload: unknown) => void>>();
  private readonly rootCleanups: Disposer[] = [];

  hasService(name: string): boolean {
    return this.services.has(name);
  }

  getService<T = unknown>(name: string): T {
    if (!this.services.has(name)) {
      throw new Error(`Cordis service "${name}" is not provided yet. Declare it in inject: ["${name}"].`);
    }
    return this.services.get(name) as T;
  }

  addRootCleanup(fn: Disposer): void {
    this.rootCleanups.push(fn);
  }

  provideService(name: string, instance: unknown, ownerScope?: PluginScope): Disposer {
    const replacing = this.services.has(name) && this.services.get(name) !== instance;
    if (replacing) {
      // Suspend consumers bound to the previous service instance so they rebind cleanly!
      for (const scope of this.scopes) {
        if (scope.status === "active" && scope.inject.includes(name)) {
          scope.deactivate(false);
        }
      }
    }

    this.services.set(name, instance);
    this.emit("cordis/service-provided", { name, replaced: replacing });
    this.reconcilePendingScopes();

    const revoke = () => {
      if (this.services.get(name) === instance) {
        this.services.delete(name);
        this.emit("cordis/service-revoked", { name });
        for (const scope of this.scopes) {
          if (scope.status === "active" && scope.inject.includes(name)) {
            scope.deactivate(false);
          }
        }
      }
    };
    if (ownerScope) ownerScope.addCleanup(revoke);
    else this.addRootCleanup(revoke);
    return revoke;
  }

  registerScope(scope: PluginScope): void {
    this.scopes.add(scope);
    scope.tryActivate();
  }

  unregisterScope(scope: PluginScope): void {
    this.scopes.delete(scope);
  }

  private reconcilePendingScopes(): void {
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const scope of this.scopes) {
        if (scope.status === "pending" && scope.tryActivate()) {
          progressed = true;
        }
      }
    }
  }

  on<T = unknown>(event: string, handler: (payload: T) => void, ownerScope?: PluginScope): Disposer {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const wrapped = handler as (payload: unknown) => void;
    set.add(wrapped);
    const off = () => {
      set?.delete(wrapped);
    };
    if (ownerScope) ownerScope.addCleanup(off);
    else this.addRootCleanup(off);
    return off;
  }

  emit<T = unknown>(event: string, payload: T): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of Array.from(set)) {
      fn(payload);
    }
  }

  getPluginStatuses(): Array<{ name: string; status: PluginStatus; inject: readonly string[] }> {
    return Array.from(this.scopes).map((s) => ({
      name: s.name,
      status: s.status,
      inject: s.inject,
    }));
  }

  /** Reports any plugins still stuck in PENDING along with their missing service keys. */
  diagnosePending(): Array<{ name: string; missingServices: string[] }> {
    const stuck: Array<{ name: string; missingServices: string[] }> = [];
    for (const s of this.scopes) {
      if (s.status === "pending") {
        stuck.push({
          name: s.name,
          missingServices: s.inject.filter((dep) => !this.services.has(dep)),
        });
      }
    }
    return stuck;
  }

  dispose(): void {
    for (const scope of Array.from(this.scopes)) {
      scope.dispose();
    }
    for (let i = this.rootCleanups.length - 1; i >= 0; i--) {
      try {
        this.rootCleanups[i]!();
      } catch {
        // Ignore cleanup errors during shutdown
      }
    }
    this.rootCleanups.length = 0;
  }

  createContext(): CordisContext {
    return new CordisContext(this);
  }
}

export class CordisContext {
  readonly root: CordisRoot;
  readonly scope?: PluginScope;

  constructor(root: CordisRoot, scope?: PluginScope) {
    this.root = root;
    this.scope = scope;
  }

  /** Register a shared capability on the Cordis graph; auto-revoked on plugin dispose. */
  provide<T>(name: string, service: T): Disposer {
    return this.root.provideService(name, service, this.scope);
  }

  /** Consume a provided service with explicit typing. */
  service<T>(name: string): T {
    return this.root.getService<T>(name);
  }

  has(name: string): boolean {
    return this.root.hasService(name);
  }

  /**
   * Real Cordis `ctx.effect(setup)` semantics (identical to React `useEffect`):
   * Immediately executes `setup()`, and if it returns a disposer function, tracks that
   * disposer for automatic LIFO reversal when this plugin unmounts or hot-reloads!
   */
  effect(setup: () => Disposer | void): void {
    const cleanup = setup();
    if (typeof cleanup === "function") {
      this.onDispose(cleanup);
    }
  }

  /** Registers a raw cleanup callback directly on this plugin's lifecycle (or root). */
  onDispose(cleanup: Disposer): void {
    if (this.scope) {
      this.scope.addCleanup(cleanup);
    } else {
      this.root.addRootCleanup(cleanup);
    }
  }

  /** Subscribe to an event; automatically unsubscribed when the plugin unmounts. */
  on<T = unknown>(event: string, handler: (payload: T) => void): Disposer {
    return this.root.on(event, handler, this.scope);
  }

  emit<T = unknown>(event: string, payload: T): void {
    this.root.emit(event, payload);
  }

  /** Mount a declarative plugin (supports out-of-order dependency resolution). */
  plugin<TConfig = unknown>(plugin: CordisPlugin<TConfig>, config?: TConfig): PluginScope {
    const scope = new PluginScope(
      this.root,
      plugin.name,
      plugin.inject ?? [],
      (childCtx) => plugin.apply(childCtx, config),
      this.scope,
    );
    this.scope?.addChild(scope);
    this.root.registerScope(scope);
    return scope;
  }

  /** Shorthand matching Cordis `ctx.inject(['svc'], (ctx) => ...)` */
  inject(deps: readonly string[], apply: (ctx: CordisContext) => void, name = `inject(${deps.join(",")})`): PluginScope {
    return this.plugin({ name, inject: deps, apply });
  }
}
