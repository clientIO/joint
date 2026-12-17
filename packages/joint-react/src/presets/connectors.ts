import { connectors } from '@joint/core';

/**
 * Curve connector with outwards tangent direction.
 * @param sourcePoint
 * @param targetPoint
 * @param routePoints
 * @param _args
 * @param linkView
 */
export const outwardsCurveConnector: connectors.Connector = (sourcePoint, targetPoint, routePoints, _args, linkView) =>
  connectors.curve(sourcePoint, targetPoint, routePoints, {
    sourceDirection: connectors.curve.TangentDirections.OUTWARDS,
    targetDirection: connectors.curve.TangentDirections.OUTWARDS,
  }, linkView);
