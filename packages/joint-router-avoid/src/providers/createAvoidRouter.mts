import type { Avoid as AvoidInstance, Router as AvoidRouter } from 'libavoid-js';
import type { ProviderOptions } from './Provider.mjs';

/**
 * Creates and configures a new avoid `Router` instance. Shared by the
 * main-thread provider and the Worker, so both route alike.
 *
 * @param Avoid - The `Avoid` WASM module instance.
 * @param options - Configuration for the avoid router instance.
 * @returns The configured avoid router.
 */
export function createAvoidRouter(Avoid: AvoidInstance, options: ProviderOptions): AvoidRouter {
    const {
        shapeBufferDistance = 10,
        idealNudgingDistance = 5,
        nudgeOrthogonalSegmentsConnectedToShapes = true,
        nudgeOrthogonalTouchingColinearSegments = false
    } = options;
    const { RouterFlag, RoutingParameter, RoutingOption } = Avoid;
    const router = new Avoid.Router(RouterFlag.OrthogonalRouting);

    // This parameter defines the spacing distance used for nudging apart
    // overlapping corners and line segments of connectors.
    router.setRoutingParameter(RoutingParameter.idealNudgingDistance, idealNudgingDistance);

    // This parameter defines the spacing distance added to the sides of
    // each shape when determining obstacle sizes for routing.
    router.setRoutingParameter(RoutingParameter.shapeBufferDistance, shapeBufferDistance);

    // Controls whether collinear line segments touching just at their
    // ends will be nudged apart. Not suitable for links connected to ports.
    router.setRoutingOption(RoutingOption.nudgeOrthogonalTouchingColinearSegments, nudgeOrthogonalTouchingColinearSegments);

    // Controls whether the router performs a preprocessing step before
    // orthogonal nudging that generally results in better nudging quality.
    router.setRoutingOption(RoutingOption.performUnifyingNudgingPreprocessingStep, true);

    // Controls whether connectors sharing an end point are nudged apart
    // along the path they share, rather than running as one line. Not
    // configurable: with `false`, libavoid-js 0.5 aborts the WASM module
    // on some graphs.
    router.setRoutingOption(RoutingOption.nudgeSharedPathsWithCommonEndPoint, true);

    // Controls whether the final segments of connectors attached to shapes
    // may be nudged apart, moving the connector ends off their pins.
    router.setRoutingOption(RoutingOption.nudgeOrthogonalSegmentsConnectedToShapes, nudgeOrthogonalSegmentsConnectedToShapes);

    return router;
}
