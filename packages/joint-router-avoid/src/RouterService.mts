import { g, mvc, alg } from '@joint/core';

import type { dia, anchors } from '@joint/core';
import type { ConnDirFlags } from 'libavoid-js';
import type { Connector, Provider, ProviderEventMap, Shape } from './providers/Provider.mjs';

const DEFAULT_PIN_CLASS_ID = 1;

/** The fallback route applied directly to a link, bypassing avoid. */
export interface FallbackRouteAttributes {
    /** The route's vertices, computed by the built-in `rightAngle` path algorithm. */
    vertices: dia.Point[];
}

/** The route to apply to a link - computed by avoid, or by the built-in `rightAngle` fallback. */
export interface RouteAttributes {
    /** The link's new source end, including the anchor to use for the new route. */
    source: dia.Link.EndJSON;
    /** The link's new target end, including the anchor to use for the new route. */
    target: dia.Link.EndJSON;
    /** The route's vertices, excluding the source and target points. */
    vertices: dia.Point[];
}

/** Parameters passed to a {@link TrackLinkCallback}. */
export type TrackLinkCallbackParameters = {
    /** The link being considered. */
    link: dia.Link;
}
/**
 * Determines whether a link should be tracked for routing by this
 * {@link RouterService} instance.
 *
 * @param params - The link being considered.
 * @returns `true` to track (route) the link, `false` to exclude it entirely.
 */
export type TrackLinkCallback = (params: TrackLinkCallbackParameters) => boolean;

/** Parameters passed to a {@link TrackElementCallback}. */
export type TrackElementCallbackParameters = {
    /** The element being considered. */
    element: dia.Element;
}
/**
 * Determines whether an element should be tracked as an avoid obstacle by
 * this {@link RouterService} instance.
 *
 * @param params - The element being considered.
 * @returns `true` to track (route around) the element, `false` to exclude it entirely.
 */
export type TrackElementCallback = (params: TrackElementCallbackParameters) => boolean;

/** Where a route came from: computed by avoid, or the built-in `rightAngle` fallback. */
export type RouteOrigin = 'avoid' | 'fallback';

/** Parameters passed to a {@link SetRouteAttributesCallback}. */
export type SetRouteAttributesCallbackParameters = {
    /** The link the route applies to. */
    link: dia.Link;
    /** The computed route attributes to apply to the link. */
    attributes: RouteAttributes;
    /** Where the route came from: computed by avoid, or the built-in `rightAngle` fallback. */
    origin: RouteOrigin;
    /**
     * `true` when this route is provisional - avoid is still computing and
     * another call for the same link follows (matches the `link:routing`
     * event cycle). `false` when this is the link's final route for the
     * current change.
     */
    routing?: boolean;
    /**
     * Why avoid could not route the link. Only set when the fallback route
     * is applied because the link is unroutable (and the consumer did not
     * claim it via `interceptUnroutableLink`).
     */
    unroutableReason?: UnroutableReason;
}
/**
 * Applies computed route attributes to a link, overriding the default
 * behavior of calling `link.set()` directly. Useful for routing the update
 * through a command manager or other change-tracking layer.
 *
 * @param params - The link, its computed route attributes, and whether they came from the fallback route.
 */
export type SetRouteAttributesCallback = (params: SetRouteAttributesCallbackParameters) => void;

/**
 * Why a link could not be routed by avoid:
 * - `'unconnected'` - one or both ends aren't connected to a cell at all.
 * - `'unsupported'` - one or both ends are connected to another link, which avoid cannot route to.
 * - `'untracked'` - both ends are connected to an element, but at least
 *   one of those elements is excluded from the router via `trackElement`.
 */
export type UnroutableReason = 'unconnected' | 'untracked' | 'unsupported';

/** Parameters passed to an {@link UnroutableLinkCallback}. */
export type UnroutableLinkCallbackParameters = {
    /** The link that could not be routed by avoid. */
    link: dia.Link;
    /** Why the link could not be routed. */
    reason: UnroutableReason;
}
/**
 * Gives the consumer first refusal on a link that avoid cannot route.
 *
 * @param params - The unroutable link and the reason it could not be routed.
 * @returns `true` to claim the link, skipping the built-in `rightAngle` fallback route entirely.
 */
export type UnroutableLinkCallback = (params: UnroutableLinkCallbackParameters) => boolean;

/**
 * A link whose route was applied, and where the route came from - the
 * payload of the `link:routed` event, returned as a value by the
 * synchronous passes ({@link RouterService.routeAllSync} /
 * {@link RouterService.routeSubgraphSync}).
 */
export interface RoutedLink {
    /** The link whose route was applied. */
    link: dia.Link;
    /** Where the route came from: computed by avoid, or the built-in `rightAngle` fallback. */
    origin: RouteOrigin;
    /** Why avoid could not route the link; set only when the fallback route was applied because the link is unroutable. */
    reason?: UnroutableReason;
}

/**
 * Outcome of a one-shot routing pass ({@link RouterService.routeAll} /
 * {@link RouterService.routeSubgraph}): `'done'` when every route was
 * applied - with the routed links, the same information the `link:routed`
 * events carried - or `'cancelled'` when the pass was interrupted by
 * {@link RouterService.destroy} before completing.
 */
export type RoutingResult =
    | {
        status: 'done';
        /** The links whose route was applied, in application order; links claimed via `interceptUnroutableLink` are not included. */
        routedLinks: RoutedLink[];
    }
    | { status: 'cancelled' };

/** Options used to configure a {@link RouterService} instance. */
export interface RouterServiceOptions {
    /** Determines which links to track for routing. Defaults to tracking every link. */
    trackLink?: TrackLinkCallback;
    /** Determines which elements to track for routing. Defaults to tracking every element as obstacle. */
    trackElement?: TrackElementCallback;
    /** Overrides how computed route attributes are applied to a link. Defaults to calling `link.set()` directly. */
    setRouteAttributes?: SetRouteAttributesCallback;
    /** Gives the consumer first refusal on links avoid cannot route. Defaults to always falling back to the built-in `rightAngle` route. */
    interceptUnroutableLink?: UnroutableLinkCallback;
    /** The margin to apply around elements when computing fallback route. */
    shapeBufferDistance?: number;
    /** Name of the `opt` flag set on `link.set()` calls made by this instance, so its own changes can be told apart from the consumer's. Defaults to `'avoidRouter'`. */
    changeFlag?: string;
}

/** Events emitted by a {@link RouterService}. */
export interface RouterServiceEventMap {
    /**
     * Emitted when a link's route is (re-)computing.
     *
     * @param link - The link entering a routing cycle.
     */
    'link:routing': (link: dia.Link) => void;
    /**
     * Emitted once a link's route has been applied.
     *
     * @param link - The link whose route was just applied.
     * @param opt - Options describing the routing outcome.
     */
    'link:routed': (link: dia.Link, opt: { origin: RouteOrigin, reason?: UnroutableReason }) => void;
    /**
     * Emitted when a link with an open `link:routing` cycle becomes
     * unroutable (e.g. disconnected) before avoid produced a route for it.
     *
     * @param link - The link whose open routing cycle was abandoned.
     */
    'link:routing:cancelled': (link: dia.Link) => void;
    /**
     * Emitted when there are no more pending routing cycles for any links in the graph.
     */
    'idle': () => void;
}

/** Typed `on()` for a {@link RouterService}, keyed to its {@link RouterServiceEventMap}. */
export interface RouterServiceEvents_On<BaseT> {
    <T extends BaseT, K extends keyof RouterServiceEventMap>(this: T, eventName: K, callback: RouterServiceEventMap[K], context?: unknown): T;
    <T extends BaseT>(this: T, eventMap: Partial<RouterServiceEventMap>, context?: unknown): T;
}

/** Typed `trigger()` for a {@link RouterService}, keyed to its {@link RouterServiceEventMap}. */
export interface RouterServiceEvents_Trigger<BaseT> {
    <T extends BaseT, K extends keyof RouterServiceEventMap>(this: T, eventName: K, ...args: Parameters<RouterServiceEventMap[K]>): T;
}

/**
 * Keeps a JointJS graph's links routed via the
 * [libavoid](https://www.adaptagrams.org/documentation/annotated.html)
 * orthogonal routing library, delegating the actual route computation to a
 * {@link Provider} (either on the main thread or inside a Worker).
 *
 * Instances are normally created via `initAvoidRouter()` rather than
 * directly, and are not started automatically. Call {@link start} to begin
 * listening to the graph and keeping it continuously routed (until
 * {@link stop} or {@link destroy}), or use {@link routeAll}/
 * {@link routeSubgraph} for a one-shot routing pass with no graph listener.
 * Emits the events in {@link RouterServiceEventMap} as links are (re-)routed.
 */
export class RouterService {

    // Provided by the `mvc.Events` mixin applied below the class body.
    // Allows `RouterService` instances to emit the events in
    // `RouterServiceEventMap` (`link:routing`, `link:routed`,
    // `link:routing:cancelled`, `idle`). See `Keyboard` in `@joint/keyboard`
    // for the same pattern.
    declare on: RouterServiceEvents_On<RouterService>;
    declare off: mvc.Events_Off<RouterService>;
    declare trigger: RouterServiceEvents_Trigger<RouterService>;

    private readonly defaultTrackLink: TrackLinkCallback = () => true;
    private readonly defaultTrackElement: TrackElementCallback = () => true;

    /** Maps `${elementId}:${portId}` to the avoid pin id allocated for that port. */
    private readonly pinIds: Record<string, number> = {};
    private readonly trackLink: TrackLinkCallback;
    private readonly trackElement: TrackElementCallback;

    // Links with an open routing cycle, i.e. `link:routing` was emitted for
    // them and `link:routed` hasn't closed it out yet. Checked wherever avoid is
    // definitively given up on for a change (rather than merely retried),
    // so a link detached mid-flight - while avoid was still computing its
    // route - gets its stranded cycle closed instead of staying stuck. Kept
    // as a regular Set (not a WeakSet) so destroy() can enumerate and
    // cancel every still-open cycle.
    private readonly pendingLinks: Set<dia.Link> = new Set();

    // Whether a route is currently being applied to a link.
    // This is used to avoid re-entrant calls to `link.set()` when the router
    // applies a new route to a link, which can trigger `change` events that would
    // otherwise cause the router to try to apply a new route while it's still applying the previous one.
    private applyingRoute = false;

    // Serializes one-shot routing passes (see `route()`).
    private routeChain: Promise<unknown> = Promise.resolve();

    // Queued one-shot passes (see `route()`) not yet settled. Lets the
    // synchronous passes (see `routeSync()`) refuse to run behind one.
    private pendingPasses = 0;

    // Non-null while a one-shot pass runs. Every route applied during the
    // pass is collected into `routedLinks`, which the pass returns. A
    // synchronous pass (see `routeSync()`) is also `quiet`: the routing-cycle
    // events describe an asynchronous gap - a link whose route is pending,
    // the moment nothing is pending any more - and a synchronous pass has no
    // such gap; the call returning is the completion signal, a throw the
    // failure signal, and the collected links replace `link:routed`.
    private pass: { quiet: boolean; routedLinks: RoutedLink[] } | null = null;

    private nextPinId = 100000;
    private graphListener?: mvc.Listener<[]>;
    private destroyed = false;

    /** Bitmask flags, per side, of the directions from which a connector may approach a pin. */
    private connectionDirections: {
        top: ConnDirFlags;
        right: ConnDirFlags;
        bottom: ConnDirFlags;
        left: ConnDirFlags;
        all: ConnDirFlags;
    };

    /**
     * @param graph - The graph to route.
     * @param provider - Drives the underlying avoid router, either on the main thread or inside a Worker.
     * @param options - Configuration for this instance.
     */
    constructor(
        private readonly graph: dia.Graph,
        private readonly provider: Provider,
        private readonly options: RouterServiceOptions = {}
    ) {
        if (this.options.shapeBufferDistance == null) {
            this.options.shapeBufferDistance = 0;
        }
        if (this.options.changeFlag == null) {
            this.options.changeFlag = 'avoidRouter';
        }

        this.trackLink = options.trackLink ?? this.defaultTrackLink;
        this.trackElement = options.trackElement ?? this.defaultTrackElement;

        // connection directions flags for avoid shapes' pins.
        // The flags are used to indicate which directions a pin can connect to.
        // The values are defined in the `ConnDirFlag` enum in `libavoid-js`.
        this.connectionDirections = {
            top: 1,
            right: 8,
            bottom: 2,
            left: 4,
            all: 15,
        };

        this.provider.on('connector:changed', (linkId, points, isValid) => this.routeLink(linkId, points, isValid));
        this.provider.on('processed', () => {
            if (!this.pass?.quiet) this.trigger('idle');
        });
    }

    /**
     * The `opt` flag name used to mark changes this instance makes to a
     * link/element itself (via `link.set()`/`element.set()`), so
     * `onCellChanged` can recognize and ignore its own writes instead of
     * treating them as an external change to react to.
    */
    get changeFlag() {
        return this.options.changeFlag!;
    }

    /**
     * Whether this instance can route synchronously: `true` with the
     * main-thread provider (`worker: false`), where {@link routeAllSync} /
     * {@link routeSubgraphSync} are available, `false` with a Worker
     * provider, where they throw. Check it when the code must work with
     * either provider.
     */
    get isSynchronous(): boolean {
        return this.provider.isSynchronous;
    }

    /**
     * Whether the router is currently listening to its graph for changes,
     * i.e. {@link start} has been called and not yet followed by
     * {@link stop}. Must be `false` before calling {@link routeAll} or
     * {@link routeSubgraph}: both fully reset the underlying avoid engine's
     * state in one go, which would conflict with the incremental updates
     * the graph listener applies while started.
     */
    get isStarted(): boolean {
        return !!this.graphListener;
    }

    /**
     * Starts listening to graph changes and automatically updates the
     * router. Also (re-)syncs every cell the graph already holds - e.g.
     * cells added before `start()` was called, or while stopped - since
     * referencing an element that was never registered as an avoid shape
     * aborts the underlying WASM module irrecoverably.
     *
     * @throws With the main-thread provider, if the initial sync fails inside this call (a throwing consumer callback, a WASM abort) - the router is left stopped, so the call can be retried.
     */
    start(): void {
        this.stop();

        const listener = new mvc.Listener<[]>();
        // Listens to the per-attribute `change:*` events, NOT the catch-all
        // `change` event: `change:*` events fire synchronously inside
        // `cell.set()`, while the catch-all `change` of a nested `set()` (one
        // made from within a change listener, e.g. a `setRouteAttributes`
        // callback) is deferred and delivered only after the outer `set()`
        // finishes - by which point the `applyingRoute` guard has been
        // released and the router would treat its own write as a consumer
        // change (an infinite routing loop, when the callback does not pass
        // the `changeFlag`).
        listener.listenTo(this.graph, {
            remove: (cell: dia.Cell) => this.onCellRemoved(cell),
            add: (cell: dia.Cell) => this.onCellAdded(cell),
            'change:source': (link: dia.Link, _end: unknown, opt: dia.Cell.Options) => this.onLinkEndChanged(link, opt),
            'change:target': (link: dia.Link, _end: unknown, opt: dia.Cell.Options) => this.onLinkEndChanged(link, opt),
            'change:position': (element: dia.Element, _position: unknown, opt: dia.Cell.Options) => this.onElementGeometryChanged(element, opt),
            'change:size': (element: dia.Element, _size: unknown, opt: dia.Cell.Options) => this.onElementGeometryChanged(element, opt),
            reset: () => this.backgroundSync(),
        });

        this.graphListener = listener;

        let initialSync: Promise<void>;
        try {
            initialSync = this.sync(this.graph.getCells());
        } catch (error) {
            // Main-thread provider: the sync failed inside this call. Do not
            // stay started over a partially populated engine.
            this.stop();
            // A `destroy()` from a callback during the sync is a normal
            // teardown, as on the asynchronous path below.
            this.rethrowUnlessDestroyed(error);
            return;
        }
        initialSync.catch((error) => this.rethrowUnlessDestroyed(error));
    }

    /**
     * Swallows the rejection produced when {@link destroy} interrupts a
     * background sync, so a normal teardown does not surface as an unhandled
     * promise rejection. Anything else is re-thrown and stays unhandled -
     * there is no caller to propagate it to.
     */
    private rethrowUnlessDestroyed(error: unknown): void {
        if (this.destroyed) return;
        throw error;
    }

    /**
     * Runs {@link sync} for the whole graph in reaction to the graph's
     * `reset` event. There is no caller to report to, and a synchronous
     * throw from inside the graph's event dispatch would also skip the
     * graph's later `reset` listeners (`mvc.Events` does not guard them), so
     * a synchronous failure is reported the same way as an asynchronous
     * one: as a rejection, swallowed only when {@link destroy} caused it.
     */
    private backgroundSync(): void {
        let run: Promise<void>;
        try {
            run = this.sync(this.graph.getCells());
        } catch (error) {
            run = Promise.reject(error);
        }
        run.catch((error) => this.rethrowUnlessDestroyed(error));
    }

    /** Stops listening to graph changes. */
    stop(): void {
        this.graphListener?.stopListening();
        this.graphListener = undefined;
    }

    /**
     * Stops routing this graph and releases the resources held by this
     * instance and its provider (e.g. terminates a Worker thread). Any
     * link with an open routing cycle - `link:routing` fired for it, but
     * avoid never got to answer with `link:routed` - has that cycle closed
     * via `link:routing:cancelled` instead of being left stuck. The
     * instance must not be used after calling this.
     */
    destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;

        Array.from(this.pendingLinks).forEach((link) => this.setRoutingCanceled(link));

        this.stop();
        this.provider.destroy();
    }

    /**
     * Routes every cell currently in the graph in a single one-shot pass,
     * resetting the underlying avoid engine's state to match exactly the
     * graph's current cells. Unlike {@link start}, this attaches no graph
     * listener - nothing keeps the graph routed as it changes afterwards.
     *
     * The pass is queued and runs asynchronously on every provider - the
     * routes are on the links once the returned promise resolves, and the
     * result lists them with their `origin`/`reason` (the same information
     * the `link:routed` events carry). With the main-thread provider
     * (`worker: false`), {@link routeAllSync} routes synchronously instead.
     *
     * @returns The {@link RoutingResult} of the pass.
     * @throws If the router is currently started (see {@link isStarted}) - call {@link stop} first.
     */
    routeAll(): Promise<RoutingResult> {
        this.assertStopped('routeAll');
        return this.route(this.graph.getCells());
    }

    /**
     * Synchronous counterpart of {@link routeAll}: routes every cell
     * currently in the graph during this call, so every route is on its
     * link by the time the method returns - for synchronous export,
     * headless pipelines, fixtures and tests, with no promise plumbing.
     * Errors raised during the pass (a throwing consumer callback, a WASM
     * abort) throw out of this call. Emits none of the routing events
     * (`link:routing`, `link:routed`, `link:routing:cancelled`, `idle`) -
     * they describe an asynchronous gap a synchronous pass does not have.
     * What `link:routed` would have reported is returned instead: one
     * {@link RoutedLink} per link whose route was applied, with its
     * `origin` and, for unroutable links, the `reason`. Links claimed via
     * `interceptUnroutableLink` are not included (nothing was applied to
     * them). Requires the main-thread provider; check {@link isSynchronous}
     * when the code must work with either.
     *
     * @returns The links whose route was applied, in application order.
     * @throws If a Worker provider is in use (`worker: true`) - use {@link routeAll} instead.
     * @throws If a {@link routeAll}/{@link routeSubgraph} pass is still in flight - `await` it first.
     * @throws If the router is currently started (see {@link isStarted}) - call {@link stop} first.
     * @throws If the router has been destroyed (see {@link destroy}).
     */
    routeAllSync(): RoutedLink[] {
        this.assertStopped('routeAllSync');
        return this.routeSync(this.graph.getCells());
    }

    /**
     * Routes only the given `cells` in a single one-shot pass, resetting
     * the underlying avoid engine's state to contain exactly this subset.
     * Cells outside `cells` are neither routed nor considered as obstacles
     * for this pass, and any routes already applied to links outside
     * `cells` are left untouched - useful for routing independent groups
     * (e.g. each container's own content) in isolation from one another and
     * from the rest of the graph. Like {@link routeAll}, this attaches no
     * graph listener, and the pass is queued and runs asynchronously; see
     * {@link routeSubgraphSync} for the synchronous counterpart.
     *
     * @param cells - The cells to route; only the elements and links in this array are considered.
     * @returns The {@link RoutingResult} of the pass.
     * @throws If the router is currently started (see {@link isStarted}) - call {@link stop} first.
     */
    routeSubgraph(cells: dia.Cell[]): Promise<RoutingResult> {
        this.assertStopped('routeSubgraph');
        return this.route(cells);
    }

    /**
     * Synchronous counterpart of {@link routeSubgraph}: routes exactly
     * `cells` during this call, so their routes are on the links by the
     * time the method returns. Same requirements, error behaviour, return
     * value and (absence of) events as {@link routeAllSync}.
     *
     * @param cells - The cells to route; only the elements and links in this array are considered.
     * @returns The links whose route was applied, in application order.
     * @throws If a Worker provider is in use (`worker: true`) - use {@link routeSubgraph} instead.
     * @throws If a {@link routeAll}/{@link routeSubgraph} pass is still in flight - `await` it first.
     * @throws If the router is currently started (see {@link isStarted}) - call {@link stop} first.
     * @throws If the router has been destroyed (see {@link destroy}).
     */
    routeSubgraphSync(cells: dia.Cell[]): RoutedLink[] {
        this.assertStopped('routeSubgraphSync');
        return this.routeSync(cells);
    }

    private assertStopped(method: string): void {
        if (this.isStarted) {
            throw new Error(`RouterService is already started. Stop it before calling ${method}().`);
        }
    }

    /**
     * Runs a one-shot routing pass over `cells`. A pass interrupted by
     * {@link destroy} - whether still queued or already waiting on the
     * provider - resolves with `{ status: 'cancelled' }` instead of
     * rejecting, so fire-and-forget callers are not left with unhandled
     * rejections; provider errors unrelated to destruction still reject.
     * A pass superseded by {@link start} while still queued also resolves
     * with `{ status: 'cancelled' }`.
     *
     * Passes run strictly one after another: a pass invoked while another
     * is still in flight waits for it, since each pass replaces the
     * provider's entire content.
     *
     * @param cells - The cells to route.
     * @returns The result of the pass.
     */
    private route(cells: dia.Cell[]): Promise<RoutingResult> {
        const run = this.routeChain.then(() => this.performRoute(cells));
        this.pendingPasses++;
        const settled = () => { this.pendingPasses--; };
        this.routeChain = run.then(settled, settled);
        return run;
    }

    /**
     * Runs a one-shot routing pass over `cells` synchronously. No `async`
     * wrapper anywhere on this path, so an error (a consumer callback, a
     * WASM abort) throws out of the calling frame - the same way a failing
     * callback throws out of the originating `cell.set()` while started.
     * Refuses to run while a queued asynchronous pass is in flight: that
     * pass would otherwise replace this one's result a microtask later,
     * silently reversing the call order. Emits no routing events - the pass
     * either completed (every route is on its link) or threw - and returns
     * what `link:routed` would have reported (see {@link pass}). No
     * `RoutingResult` wrapper: the asynchronous passes need it only to
     * report a `destroy()` that interrupted a queued pass without
     * rejecting, which cannot happen to a pass that runs inside the call.
     *
     * @param cells - The cells to route.
     * @returns The links whose route was applied, in application order.
     */
    private routeSync(cells: dia.Cell[]): RoutedLink[] {
        if (!this.provider.isSynchronous) {
            throw new Error('Synchronous routing requires the main-thread provider (worker: false). Use routeAll()/routeSubgraph() instead.');
        }
        if (this.destroyed) {
            throw new Error('RouterService has been destroyed.');
        }
        if (this.pendingPasses > 0) {
            throw new Error('A routeAll()/routeSubgraph() pass is still in flight. Await it before routing synchronously.');
        }

        const pass = { quiet: true, routedLinks: [] };
        this.pass = pass;
        try {
            // A synchronous provider completes the whole pass inside this
            // call; the promise it returns is already resolved and carries
            // nothing (see `MainThreadProvider.sync`).
            void this.sync(cells);
        } finally {
            this.pass = null;
        }
        return pass.routedLinks;
    }

    private async performRoute(cells: dia.Cell[]): Promise<RoutingResult> {
        if (this.destroyed) return { status: 'cancelled' };
        // A queued one-shot pass must not replace the full graph installed by start().
        if (this.isStarted) return { status: 'cancelled' };

        // Passes are serialized (see `route()`) and cannot run while started,
        // so every route applied until the provider reports the pass as
        // processed belongs to this pass.
        const pass = { quiet: false, routedLinks: [] };
        this.pass = pass;
        try {
            await this.sync(cells);
        } catch (error) {
            if (this.destroyed) return { status: 'cancelled' };
            throw error;
        } finally {
            this.pass = null;
        }

        return { status: 'done', routedLinks: pass.routedLinks };
    }

    /**
     * Handles a cell being removed from the graph: untracks the avoid
     * shape/connector it owned, if any.
     *
     * @param cell - The cell that was removed.
     */
    private onCellRemoved(cell: dia.Cell): void {
        if (cell.isElement()) {
            this.deletePinIds(cell.id);
            if (this.trackElement({ element: cell })) {
                this.provider.deleteShape(cell.id);
            }
        } else if (cell.isLink() && this.trackLink({ link: cell })) {
            if (this.pendingLinks.has(cell)) {
                this.setRoutingCanceled(cell);
            }
            this.provider.deleteConnector(cell.id);
        }
    }

    /**
     * Removes the pin ids allocated for the element's ports so `pinIds`
     * does not grow unboundedly as elements are added and removed over
     * the lifetime of the router.
     *
     * @param elementId - Id of the element whose pin ids should be forgotten.
     */
    private deletePinIds(elementId: dia.Cell.ID): void {
        const prefix = `${elementId}:`;
        Object.keys(this.pinIds).forEach((pinKey) => {
            if (pinKey.startsWith(prefix)) {
                delete this.pinIds[pinKey];
            }
        });
    }

    /**
     * Handles a cell being added to the graph: registers its avoid
     * shape/connector, unless it (or, for a link, one of its ends) is
     * excluded from routing.
     *
     * @param cell - The cell that was added.
     */
    private onCellAdded(cell: dia.Cell): void {
        if (cell.isElement() && this.trackElement({ element: cell })) {
            this.provider.setShape(this.getAvoidShape(cell));
            return;
        }

        if (!cell.isLink() || !this.trackLink({ link: cell })) return;

        if (!this.validateEnds(cell)) {
            // In scope for the router, but avoid can't route a link that
            // isn't connected to an element on both ends.
            this.resolveUnroutableLink(cell);
            return;
        }

        this.applyFallbackRoute(cell, { routing: true });
        this.provider.setConnector(this.getAvoidConnector(cell));
    }

    /**
     * Handles a link's source/target changing: re-registers its avoid
     * connector and re-routes it.
     *
     * @param link - The link whose end changed.
     * @param opt - The options the change was made with; changes flagged with {@link changeFlag} (this instance's own writes) are ignored.
     */
    private onLinkEndChanged(link: dia.Link, opt: dia.Cell.Options = {}): void {
        if (opt[this.changeFlag] || this.applyingRoute) return;

        if (!this.trackLink({ link })) return;

        if (!this.validateEnds(link)) {
            // Giving up on avoid for this change - hand off to the
            // consumer via `interceptUnroutableLink`, or fall back to the
            // built-in rightAngle route.
            this.resolveUnroutableLink(link);
            this.provider.deleteConnector(link.id);
            return;
        }

        this.applyFallbackRoute(link, { routing: true });
        this.provider.setConnector(this.getAvoidConnector(link));
    }

    /**
     * Handles an element's position/size changing: re-registers its avoid
     * shape, and re-routes the links connected to it.
     *
     * @param element - The element that changed.
     * @param opt - The options the change was made with; changes flagged with {@link changeFlag} (this instance's own writes) are ignored.
     */
    private onElementGeometryChanged(element: dia.Element, opt: dia.Cell.Options = {}): void {
        if (opt[this.changeFlag] || this.applyingRoute) return;

        this.graph.getConnectedLinks(element).filter((link) => this.trackLink({ link })).forEach((link) => {
            if (!this.validateEnds(link)) {
                this.resolveUnroutableLink(link);
                return;
            }

            this.applyFallbackRoute(link, { routing: true });
        });

        if (!this.trackElement({ element })) return;

        this.provider.setShape(this.getAvoidShape(element));
    }

    /**
     * Registers exactly `cells`' tracked elements and routable links with
     * the provider in a single transaction, replacing whatever shapes and
     * connectors the underlying avoid engine previously knew about. Opens
     * a routing cycle (`link:routing`) for each routable link; with an
     * asynchronous provider it also applies the interim fallback route, the
     * same placeholder used for any other change, so every link has a sane
     * route while avoid computes the real ones. Shared by `start()`'s
     * initial sync (and its reaction to a `reset` graph event),
     * {@link routeAll}, {@link routeSubgraph} and their synchronous
     * counterparts.
     *
     * NOT `async` - see {@link routeSync}: errors must escape this frame
     * synchronously.
     *
     * @param cells - The cells to register; only the elements and links in this array are considered.
     */
    private sync(cells: dia.Cell[]): Promise<void> {
        const routableLinks: dia.Link[] = [];
        cells.filter((cell) => cell.isLink()).filter((link) => this.trackLink({ link })).forEach((link) => {
            if (!this.validateEnds(link)) {
                this.resolveUnroutableLink(link);
                return;
            }

            if (this.provider.isSynchronous) {
                // The real route lands within this same call - an interim
                // fallback route could never be observed; it would only cost
                // a `rightAngle` computation and a second write per link.
                this.setRouting(link);
            } else {
                this.applyFallbackRoute(link, { routing: true });
            }
            routableLinks.push(link);
        });

        return this.provider.sync(
            cells.filter((cell) => cell.isElement()).filter((element) => this.trackElement({ element })).map((element) => this.getAvoidShape(element)),
            routableLinks.map((link) => this.getAvoidConnector(link))
        );
    }

    /**
     * Maps a JointJS port id to an avoid pin id (a number). The pin id
     * does not need to be unique across the whole diagram, only per shape.
     *
     * @param elementId - Id of the element the port belongs to.
     * @param portId - Id of the port.
     * @returns The pin id allocated for this port, allocating a new one on first use.
     */
    private getConnectionPinId(elementId: dia.Cell.ID, portId: string): number {
        const pinKey = `${elementId}:${portId}`;
        const existingPinId = this.pinIds[pinKey];
        if (existingPinId !== undefined) return existingPinId;
        const pinId = this.nextPinId++;
        this.pinIds[pinKey] = pinId;
        return pinId;
    }

    /**
     * Builds the avoid {@link Shape} representation of a JointJS element:
     * its bounding box, a default connection pin at its center, plus one
     * pin per port.
     *
     * @param element - The element to convert.
     * @returns The avoid shape representing `element`.
     */
    private getAvoidShape(element: dia.Element): Shape {
        const pins = [];

        pins.push({
            id: DEFAULT_PIN_CLASS_ID,
            x: 0.5,
            y: 0.5,
            connectionDirection: this.connectionDirections.all,
        });

        element.getPortGroupNames().forEach((groupName) => {
            const portsPositions = element.getPortsPositions(groupName);
            const { width, height } = element.size();
            const rect = new g.Rect(0, 0, width, height);
            Object.keys(portsPositions).forEach((portId) => {
                const { x, y } = portsPositions[portId]!;
                const side = rect.sideNearestToPoint({ x, y }) as keyof typeof this.connectionDirections;
                pins.push({
                    id: this.getConnectionPinId(element.id, portId),
                    // Guard against zero-size elements - dividing by a zero
                    // dimension would feed NaN/Infinity pin coordinates into
                    // the avoid WASM module.
                    x: width ? x / width : 0,
                    y: height ? y / height : 0,
                    connectionDirection: this.connectionDirections[side]
                });
            });
        });

        return {
            id: element.id,
            bbox: element.getBBox(),
            pins
        };
    }

    /**
     * Builds the avoid {@link Connector} representation of a JointJS link:
     * the shape/pin ids its source and target ends connect to.
     *
     * @param link - The link to convert.
     * @returns The avoid connector representing `link`.
     */
    private getAvoidConnector(link: dia.Link): Connector {
        const { id: sourceId, port: sourcePortId = null } = link.source();
        const { id: targetId, port: targetPortId = null } = link.target();

        let sourcePinId: number | undefined = undefined;
        if (sourceId) {
            sourcePinId = sourcePortId
                ? this.getConnectionPinId(sourceId, sourcePortId)
                : DEFAULT_PIN_CLASS_ID;
        }

        let targetPinId: number | undefined = undefined;
        if (targetId) {
            targetPinId = targetPortId
                ? this.getConnectionPinId(targetId, targetPortId)
                : DEFAULT_PIN_CLASS_ID;
        }

        return {
            id: link.id,
            sourceId,
            sourcePinId,
            targetId,
            targetPinId
        };
    }

    /**
     * Marks `link` as having an in-flight routing computation and emits
     * `link:routing`. A no-op when the link's routing cycle is already
     * open (e.g. repeated changes while dragging), so each `link:routing`
     * is paired with exactly one later `link:routed`/
     * `link:routing:cancelled` closing the cycle.
     *
     * @param link - The link entering a routing cycle.
     */
    private setRouting(link: dia.Link): void {
        if (this.pass?.quiet) return;
        if (this.pendingLinks.has(link)) return;
        this.pendingLinks.add(link);
        this.trigger('link:routing', link);
    }

    /**
     * Closes `link`'s routing cycle, if one is open, and emits `link:routed`.
     *
     * @param link - The link whose route was just applied.
     * @param options - Describes the routing outcome: `origin` is where the applied route came from, and `reason` is set when it's the fallback route for a link avoid could not route at all.
     */
    private setRouted(link: dia.Link, options: { origin: RouteOrigin, reason?: UnroutableReason }): void {
        this.pass?.routedLinks.push({ link, ...options });
        if (this.pass?.quiet) return;
        this.pendingLinks.delete(link);
        this.trigger('link:routed', link, options);
    }

    /**
     * Closes `link`'s routing cycle without a route being applied, and emits `link:routing:cancelled`.
     *
     * @param link - The link whose open routing cycle is being abandoned.
     */
    private setRoutingCanceled(link: dia.Link): void {
        if (this.pass?.quiet) return;
        this.pendingLinks.delete(link);
        this.trigger('link:routing:cancelled', link);
    }

    /**
     * Callback registered for the provider's `connector:changed` event (see
     * {@link ProviderEventMap}), invoked whenever avoid recomputes a link's
     * route. Applies the route if it is still valid for a still-existing
     * link, otherwise falls back to the built-in `rightAngle` route.
     *
     * @param linkId - Id of the link whose route changed.
     * @param points - The new route, including the source and target points.
     * @param isValid - `false` if avoid found no route and fell back to a straight line between the ends.
     */
    private routeLink(linkId: dia.Cell.ID, points: dia.Point[], isValid: boolean): void {
        // `destroy()` may have been called from a consumer callback while the
        // pass that produced this route was still running (the main-thread
        // provider's `destroy()` does not stop the engine mid-transaction);
        // `destroy()` already reported those links as `link:routing:cancelled`.
        if (this.destroyed) return;
        const link = this.graph.getCell(linkId) as dia.Link | undefined;
        // The link may have been removed from the graph while avoid was still
        // computing its route or became unroutable, so check for existence and validity before applying the route.
        if (!link || !this.provider.hasConnector(linkId)) return;

        const fallback = !isValid || !points || !this.isRouteValid(points, link);

        if (fallback) {
            this.applyFallbackRoute(link);
            return;
        }

        this.applyRoute(link, points);
    }

    /**
     * Applies the route computed by avoid to the link, updating its
     * source/target anchors and vertices, then closes its routing cycle.
     *
     * @param link - The link to update.
     * @param points - The route computed by avoid, including the source and target points.
     */
    private applyRoute(link: dia.Link, points: dia.Point[]): void {
        const updatedRoute = this.getUpdatedRoute(points, link);
        const attributes = {
            source: {
                ...link.source(),
                anchor: updatedRoute.sourceAnchor
            },
            target: {
                ...link.target(),
                anchor: updatedRoute.targetAnchor
            },
            vertices: updatedRoute.vertices
        };

        // trigger change on vertices setter to update the link view
        this.applySafely(link, () => {
            if (this.options.setRouteAttributes) {
                this.options.setRouteAttributes({
                    link,
                    attributes,
                    origin: 'avoid',
                    routing: false
                });
            } else {
                link.set(attributes, { [this.changeFlag]: true });
            }
        });

        this.setRouted(link, { origin: 'avoid' });
    }

    /**
     * Runs `apply` (the consumer's `setRouteAttributes` callback, or a
     * `link.set()` call whose `change` events consumer listeners may react
     * to) with the {@link applyingRoute} re-entrancy guard held. If `apply`
     * throws, any open routing cycle of `link` is closed via
     * `link:routing:cancelled` before the error propagates, so a buggy
     * consumer callback/listener cannot leave the link stuck "routing".
     *
     * @param link - The link the attributes are being applied to.
     * @param apply - Applies the attributes.
     */
    private applySafely(link: dia.Link, apply: () => void): void {
        let applied = false;
        this.applyingRoute = true;
        try {
            apply();
            applied = true;
        } finally {
            this.applyingRoute = false;
            if (!applied && this.pendingLinks.has(link)) {
                this.setRoutingCanceled(link);
            }
        }
    }

    /**
     * Applies the manual `rightAngle` route directly to the link, bypassing
     * avoid. Used when a route computed by avoid should not be trusted, or
     * when the link can't be routed by avoid at all.
     *
     * @param link - The link to update.
     * @param options - `routing`, if `true`, applies the route as an interim placeholder and emits `link:routing` instead of closing the cycle with `link:routed`. `reason` is forwarded as the unroutable reason when this fallback is final (see {@link resolveUnroutableLink}).
     */
    private applyFallbackRoute(link: dia.Link, options: { routing?: boolean, reason?: UnroutableReason } = {}): void {
        const rightAngleVertices = this.getFallbackRoute(link);

        const attributes = {
            source: {
                ...link.source(),
                anchor: {
                    name: 'modelCenter',
                }
            },
            target: {
                ...link.target(),
                anchor: {
                    name: 'modelCenter',
                }
            },
            vertices: rightAngleVertices
        };

        this.applySafely(link, () => {
            if (this.options.setRouteAttributes) {
                this.options.setRouteAttributes({
                    link,
                    attributes,
                    origin: 'fallback',
                    routing: !!options.routing,
                    unroutableReason: options.reason,
                });
            } else {
                link.set(attributes, { [this.changeFlag]: true });
            }
        });

        if (options.routing) {
            this.setRouting(link);
        } else {
            this.setRouted(link, { origin: 'fallback', reason: options.reason });
        }
    }

    /**
     * Computes a `rightAngle`-routed fallback path for `link`, using its
     * source/target elements' bounding boxes (or a zero-size box at the
     * link's loose end point, if unconnected).
     *
     * @param link - The link to compute a fallback route for.
     * @returns The fallback route's vertices.
     */
    private getFallbackRoute(link: dia.Link): dia.Point[] {
        const sourcePoint = link.getSourcePoint();
        const targetPoint = link.getTargetPoint();

        let sourceBBox = link.getSourceElement()?.getBBox();
        if (!sourceBBox) {
            sourceBBox = new g.Rect(sourcePoint.x, sourcePoint.y, 0, 0);
        }

        const sourceSide = sourceBBox.center().equals(sourcePoint)
            ? sourceBBox.sideNearestToPoint(targetPoint)
            : sourceBBox.sideNearestToPoint(sourcePoint);

        const source = {
            endPoint: sourcePoint,
            bbox: new g.Rect(sourceBBox.x, sourceBBox.y, sourceBBox.width, sourceBBox.height),
            side: sourceSide,
            margin: this.options.shapeBufferDistance ?? 0,
        };

        let targetBBox = link.getTargetElement()?.getBBox();
        if (!targetBBox) {
            targetBBox = new g.Rect(targetPoint.x, targetPoint.y, 0, 0);
        }

        const targetSide = targetBBox.center().equals(targetPoint)
            ? targetBBox.sideNearestToPoint(sourcePoint)
            : targetBBox.sideNearestToPoint(targetPoint);

        const target = {
            endPoint: targetPoint,
            bbox: new g.Rect(targetBBox.x, targetBBox.y, targetBBox.width, targetBBox.height),
            side: targetSide,
            margin: this.options.shapeBufferDistance ?? 0,
        };

        return alg.rightAnglePath(source, target);
    }

    /**
     * Determines whether a route avoid did find (see `ConnRef.hasValidRoute()`)
     * should be used or whether to fall back to the `rightAngle` router.
     * Avoid still reports a route as found when the linked elements overlap,
     * e.g. a straight line running backwards from one port to the other.
     *
     * @param route - The route computed by avoid, including the source and target points.
     * @param link - The link the route was computed for.
     * @returns `true` if the route should be trusted and applied as-is.
     */
    private isRouteValid(
        route: dia.Point[],
        link: dia.Link
    ): boolean {
        const { port: sourcePortId = null } = link.source();
        const { port: targetPortId = null } = link.target();

        const sourceElement = link.getSourceElement() as dia.Element;
        const targetElement = link.getTargetElement() as dia.Element;

        if (!sourceElement || !targetElement) {
            return false;
        }

        // Avoid always returns at least the source and target points. Only a
        // straight, two-point route can be the degenerate one between
        // overlapping elements; a route with more points is considered valid.
        if (route.length > 2) {
            return true;
        }

        const sourcePoint = route[0]!;
        const targetPoint = route[route.length - 1]!;

        if (sourcePortId && targetElement!.getBBox().inflate(this.options.shapeBufferDistance).containsPoint(sourcePoint)) {
            // The source point is inside the target element.
            return false;
        }

        if (targetPortId && sourceElement!.getBBox().inflate(this.options.shapeBufferDistance).containsPoint(targetPoint)) {
            // The target point is inside the source element.
            return false;
        }

        return true;
    }

    /**
     * Derives the link attributes to apply from a route computed by avoid:
     * anchors (as an offset from the source/target ports, so the link stays
     * attached where avoid routed it) and the vertices in between.
     *
     * @param route - The route computed by avoid, including the source and target points.
     * @param link - The link the route was computed for.
     * @returns The new source/target anchors and the route's inner vertices.
     */
    private getUpdatedRoute(route: dia.Point[], link: dia.Link): { sourceAnchor: anchors.AnchorJSON, targetAnchor: anchors.AnchorJSON, vertices: dia.Point[] } {
        const { port: sourcePortId = null } = link.source();
        const { port: targetPortId = null } = link.target();

        const sourceElement = link.getSourceElement() as dia.Element;
        const targetElement = link.getTargetElement() as dia.Element;

        const sourcePoint = route[0]!;
        const targetPoint = route[route.length - 1]!;
        const vertices = route.slice(1, -1);

        const sourceAnchorDelta = this.getLinkAnchorDelta(sourceElement, sourcePortId, sourcePoint);
        const targetAnchorDelta = this.getLinkAnchorDelta(targetElement, targetPortId, targetPoint);

        // temporarily set the anchors to the new positions so that the link is drawn correctly
        const sourceAnchor = {
            name: 'modelCenter',
            args: {
                dx: sourceAnchorDelta.x,
                dy: sourceAnchorDelta.y
            }
        };

        const targetAnchor = {
            name: 'modelCenter',
            args: {
                dx: targetAnchorDelta.x,
                dy: targetAnchorDelta.y
            }
        };

        return {
            sourceAnchor,
            targetAnchor,
            vertices
        };
    }

    /**
     * Computes the offset between a route's end point and the element's
     * port (or center, if unconnected to a port), to be used as a
     * `modelCenter` anchor delta.
     *
     * @param element - The element the link end connects to.
     * @param portId - Id of the port the link end connects to, or `null` if it connects to the element directly.
     * @param point - The route's end point on this side.
     * @returns The offset from the port's (or element's center's) position to `point`.
     */
    private getLinkAnchorDelta(element: dia.Element, portId: string | null, point: dia.Point): dia.Point {
        let anchorPosition: dia.Point;
        if (portId) {
            const port = element.getPort(portId);
            if (port) {
                const portPosition = element.getPortsPositions(port.group as string)[portId]!;
                anchorPosition = element.position().offset(portPosition);
            } else {
                anchorPosition = element.getBBox().center();
            }
        } else {
            anchorPosition = element.getBBox().center();
        }
        return new g.Point(point).difference(anchorPosition);
    }

    /**
     * A link cannot be routed by avoid when one of its ends is a loose
     * point rather than being connected to a cell, when either end is
     * connected to another link, or when either connected element is
     * excluded from routing via `trackElement`.
     *
     * @param link - The link to validate.
     * @returns `true` if both ends are connected to a tracked element.
     */
    private validateEnds(link: dia.Link): boolean {
        const sourceCell = link.getSourceCell();
        const targetCell = link.getTargetCell();

        // Avoid cannot route a link that is not connected to an element on both ends.
        if (!sourceCell || !targetCell) {
            return false;
        }

        // Avoid cannot route a link that is connected to another link on either end.
        if (sourceCell?.isLink() || targetCell?.isLink()) {
            return false;
        }

        // Avoid cannot route a link that is connected to an element that is excluded from routing.
        if (!this.trackElement({ element: sourceCell as dia.Element }) || !this.trackElement({ element: targetCell as dia.Element })) {
            return false;
        }

        return true;
    }

    /**
     * Determines why {@link validateEnds}`(link)` failed, for
     * `interceptUnroutableLink`. Only meaningful when `validateEnds` has
     * already returned `false`.
     *
     * @param link - The link that failed {@link validateEnds}.
     * @returns Why the link could not be routed.
     */
    private getUnroutableReason(link: dia.Link): UnroutableReason {
        const sourceCell = link.getSourceCell();
        const targetCell = link.getTargetCell();

        // Avoid cannot route a link that is not connected to a cell on both ends.
        if (!sourceCell || !targetCell) {
            return 'unconnected';
        }

        // Avoid cannot route a link that is connected to another link on either end.
        if (sourceCell?.isLink() || targetCell?.isLink()) {
            return 'unsupported';
        }

        // Avoid cannot route a link that is connected to an element that is excluded from routing.
        return 'untracked';
    }

    /**
     * Gives the consumer first refusal on a link that failed
     * {@link validateEnds}. If `interceptUnroutableLink` claims it (returns
     * `true`), the open routing cycle (if any) is closed and the built-in
     * `rightAngle` route is skipped entirely. Otherwise falls through to
     * the built-in {@link applyFallbackRoute}.
     *
     * @param link - The unroutable link.
     */
    private resolveUnroutableLink(link: dia.Link): void {
        if (this.pendingLinks.has(link)) {
            this.setRoutingCanceled(link);
        }

        const { interceptUnroutableLink } = this.options;
        const reason = this.getUnroutableReason(link);
        if (interceptUnroutableLink && interceptUnroutableLink({
            link,
            reason
        })) {
            return;
        }

        this.applyFallbackRoute(link, { reason });
    }
}

Object.assign(RouterService.prototype, mvc.Events);
