import type { dia } from '@joint/core';
import { AvoidLib } from 'libavoid-js';
import { RouterService } from './RouterService.mjs';
import type { UnroutableLinkCallback, TrackElementCallback, TrackLinkCallback, SetRouteAttributesCallback, RouterServiceOptions } from './RouterService.mjs';
import { MainThreadProvider } from './providers/MainThreadProvider.mjs';
import { WorkerProvider } from './providers/WorkerProvider.mjs';

let loadAvoidPromise: Promise<void> | null = null;

const defaultShapeBufferDistance = 10;
const defaultIdealNudgingDistance = 5;
const defaultUpdateDebounceTime = 100;
const defaultNudgeOrthogonalSegmentsConnectedToShapes = true;
const defaultNudgeSharedPathsWithCommonEndPoint = true;
const defaultNudgeOrthogonalTouchingColinearSegments = false;

/**
 * Loads the avoid WASM module on the main thread. Safe to call multiple
 * times - subsequent calls return the same in-flight/resolved promise -
 * and is also called automatically by {@link initAvoidRouter} if needed.
 *
 * @param filePath - Path to the avoid WASM binary. Defaults to the library's own resolution of the asset.
 * @returns A promise that resolves once the module has loaded.
 */
export function loadAvoidRouter(filePath?: string): Promise<void> {
    if (!loadAvoidPromise) {
        loadAvoidPromise = AvoidLib.load(filePath).catch((error) => {
            loadAvoidPromise = null;
            throw error;
        });
    }
    return loadAvoidPromise;
}

/** Options for the Worker-based provider, passed as `worker` to {@link initAvoidRouter}. */
export interface WorkerOptions {
    /**
     * Milliseconds the Worker waits after the last received graph change
     * before applying the queued changes to avoid and recomputing routes.
     * Changes arriving within this window are batched into a single routing
     * pass. Set to `0` to apply every change immediately. Defaults to `100`.
     */
    debounceTime?: number;
    /**
     * Overrides how the routing Worker is created. Required with bundlers
     * that do not transform `new Worker(new URL(...))` spawns inside
     * dependencies (e.g. the Angular CLI esbuild builder).
     *
     * Add a worker-entry file to your application's sources whose only
     * content is a side-effect import of the routing Worker's runtime:
     *
     * ```ts
     * // src/my-avoid.worker.ts
     * import '@joint/router-avoid/worker';
     * ```
     *
     * Then spawn that file - the `new Worker(new URL(...))` call now sits
     * in your own sources, where the bundler's Worker handling applies:
     *
     * ```ts
     * // src/diagram.ts
     * initAvoidRouter(graph, {
     *     worker: {
     *         createWorker: () => new Worker(new URL('./my-avoid.worker', import.meta.url), { type: 'module' })
     *     }
     * });
     * ```
     */
    createWorker?: () => Worker;
}

/** Options used to configure {@link initAvoidRouter}. */
export interface InitAvoidOptions {
    /** Determines which links to track for routing. Defaults to tracking every link. */
    trackLink?: TrackLinkCallback;
    /** Determines which elements to track for routing. Defaults to tracking every element as obstacle. */
    trackElement?: TrackElementCallback;
    /** Gives the consumer first refusal on links avoid cannot route. Defaults to always falling back to the built-in `rightAngle` route. */
    interceptUnroutableLink?: UnroutableLinkCallback;
    /** Overrides how computed route attributes are applied to a link. Defaults to calling `link.set()` directly. */
    setRouteAttributes?: SetRouteAttributesCallback;
    /** Name of the `opt` flag set on `link.set()` calls made by this instance, so its own changes can be told apart from the consumer's. Defaults to `'avoidRouter'`. */
    changeFlag?: string;
    /** Spacing distance added to the sides of each shape when determining obstacle sizes for routing, and used as the {@link RouterService}'s fallback-route margin. Defaults to `10`. */
    shapeBufferDistance?: number;
    /** Spacing distance used for nudging apart overlapping corners and line segments of connectors. Defaults to `5`. */
    idealNudgingDistance?: number;
    /**
     * Whether the final segments of links connected to an element may be
     * nudged apart, moving the link ends off their ports along the element's
     * side. Set to `false` to keep every link end on its port. Applies to the
     * whole graph. libavoid's `nudgeOrthogonalSegmentsConnectedToShapes`
     * routing option. Defaults to `true`.
     */
    nudgeOrthogonalSegmentsConnectedToShapes?: boolean;
    /**
     * Whether links sharing an end are nudged apart along the path they
     * share. Set to `false` to have them leave the shared end as one line
     * that branches where their routes diverge. Applies to the whole graph.
     * libavoid's `nudgeSharedPathsWithCommonEndPoint` routing option.
     * Defaults to `true`.
     */
    nudgeSharedPathsWithCommonEndPoint?: boolean;
    /**
     * Whether collinear link segments that only touch at their ends are
     * nudged apart. Applies to the whole graph. libavoid's
     * `nudgeOrthogonalTouchingColinearSegments` routing option. Defaults to
     * `false`.
     */
    nudgeOrthogonalTouchingColinearSegments?: boolean;
    /** Runs the avoid router inside a Worker thread instead of the main thread. Pass `true` for the defaults, or a {@link WorkerOptions} object to configure the Worker. Defaults to `false`. */
    worker?: boolean | WorkerOptions;
    /** Path to the avoid WASM binary. Defaults to the library's own resolution of the asset. */
    libavoidFilePath?: string;
}

/**
 * Loads avoid (if needed) and creates a {@link RouterService} for `graph`,
 * using either a main-thread or Worker-based {@link Provider} depending on
 * `options.worker`. The returned `RouterService` is not started - call
 * its `start()` to begin keeping `graph`'s links continuously routed via
 * libavoid, or use `routeAll()`/`routeSubgraph()` (or, with the
 * main-thread provider, `routeAllSync()`/`routeSubgraphSync()`) for a
 * one-shot routing pass instead.
 *
 * @param graph - The graph to route.
 * @param options - Configuration for the avoid router and the resulting {@link RouterService}.
 * @returns A promise resolving to the `RouterService` instance for `graph`.
 */
export async function initAvoidRouter(graph: dia.Graph, options: InitAvoidOptions = {}): Promise<RouterService> {
    const provider = options.worker ? new WorkerProvider() : new MainThreadProvider();

    // The Worker loads its own copy of the avoid WASM module inside the
    // Worker thread; loading it on the main thread too would only waste
    // memory and startup time.
    if (provider instanceof MainThreadProvider) {
        if (loadAvoidPromise) {
            await loadAvoidPromise;
        } else if (!AvoidLib.avoidLib) {
            await loadAvoidRouter(options.libavoidFilePath);
        }
    }

    const shapeBufferDistance = options.shapeBufferDistance ?? defaultShapeBufferDistance;
    const idealNudgingDistance = options.idealNudgingDistance ?? defaultIdealNudgingDistance;
    const workerOptions = typeof options.worker === 'object' ? options.worker : {};
    const updateDebounceTime = workerOptions.debounceTime ?? defaultUpdateDebounceTime;
    const routerOptions = {
        shapeBufferDistance,
        idealNudgingDistance,
        nudgeOrthogonalSegmentsConnectedToShapes: options.nudgeOrthogonalSegmentsConnectedToShapes ?? defaultNudgeOrthogonalSegmentsConnectedToShapes,
        nudgeSharedPathsWithCommonEndPoint: options.nudgeSharedPathsWithCommonEndPoint ?? defaultNudgeSharedPathsWithCommonEndPoint,
        nudgeOrthogonalTouchingColinearSegments: options.nudgeOrthogonalTouchingColinearSegments ?? defaultNudgeOrthogonalTouchingColinearSegments
    };

    if (provider instanceof WorkerProvider) {
        await provider.init({
            ...routerOptions,
            updateDebounceTime: updateDebounceTime,
            libavoidFilePath: options.libavoidFilePath,
            createWorker: workerOptions.createWorker
        });
    } else {
        await provider.init(routerOptions);
    }

    const routerServiceOptions: RouterServiceOptions = {
        shapeBufferDistance,
        trackLink: options.trackLink,
        trackElement: options.trackElement,
        interceptUnroutableLink: options.interceptUnroutableLink,
        setRouteAttributes: options.setRouteAttributes,
        changeFlag: options.changeFlag,
    };

    const routerService = new RouterService(
        graph,
        provider,
        routerServiceOptions
    );

    return routerService;
}
