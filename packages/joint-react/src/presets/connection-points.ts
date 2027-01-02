import { connectionPoints, dia, g } from '@joint/core';
import { BOUNDARY_OPTIONS, EMPTY_OPTIONS, getMarkerLength, MODEL_GEOMETRY_OPTIONS } from './utils';
import { getPortOutlineWidth } from './element-geometry';

const EXTENDED_LINE_LENGTH = 1e6;
// The geometry of a port is relative to the port center.
const PORT_CENTER = { x: 0, y: 0 } as const;

/**
 * Moves the connection point of a port back along the link by half of the
 * outline width set on the port, so the link ends at the outer edge of the outline
 * (exactly when the link meets the shape at a right angle).
 * @param point - The connection point on the port shape.
 * @param line - The end segment of the link.
 * @param outlineWidth - The outline width set on the port, `0` for none.
 * @returns The connection point, moved when the port has an outline width.
 */
function withPortOutline(point: g.Point, line: g.Line, outlineWidth: number): g.Point {
  if (outlineWidth === 0) return point;
  const distance = point.distance(line.start);
  return point.move(line.start, -Math.min(outlineWidth / 2, Math.max(distance - 1, 0)));
}

/**
 * Finds the point where the line meets the geometry of the port.
 *
 * The anchor of a port is not always inside its shape (e.g. a perpendicular
 * anchor next to a triangular port). When the line stops short of a shape
 * other than a rectangle, it is extended in its own direction, so the link
 * keeps its direction and still ends on the shape.
 * @param element - The connected element.
 * @param portId - The id of the connected port.
 * @param line - The end segment of the link, ending at the anchor.
 * @returns The intersection, or `null` when there is none.
 */
function portGeometryPoint(element: dia.Element, portId: dia.Element.PortID, line: g.Line): g.Point | null {
  const point = element.getPortGeometryIntersection(portId, line);
  if (point) return point;
  const { graph } = element;
  if (!graph) return null;
  const geometry = graph.getPortGeometry(element, portId);
  if (geometry.type === g.types.Rect) return null;
  // A line that starts inside the shape does not stop short of it: extended,
  // it would run through the anchor and end on the far side of the shape.
  if (isInsidePortGeometry(element, portId, geometry, line.start)) return null;
  return element.getPortGeometryIntersection(portId, line.clone().setLength(EXTENDED_LINE_LENGTH));
}

/**
 * Tells whether the point lies inside the geometry of the port. The geometry
 * is relative to the center of the port and follows the angle of the port.
 * @param element - The element of the port.
 * @param portId - The id of the port.
 * @param geometry - The geometry of the port.
 * @param point - The absolute point.
 * @returns `true` when the geometry is an area that contains the point.
 */
function isInsidePortGeometry(
  element: dia.Element,
  portId: dia.Element.PortID,
  geometry: g.Shape,
  point: g.Point
): boolean {
  // `g.Point` is the only `g.Shape` without `containsPoint()`. The check can be
  // dropped once the point is removed from the `g.Shape` type (a breaking change).
  if (!('containsPoint' in geometry)) return false;
  const { x, y, angle } = element.getPortRelativePosition(portId);
  const relativePoint = element.getRelativePointFromAbsolute(point).offset(-x, -y).rotate(PORT_CENTER, angle);
  return geometry.containsPoint(relativePoint);
}

/**
 * Finds the point where the line meets the model geometry of the element
 * (for the root magnet) or of the port (for a port magnet). A port with an
 * `outlineWidth` moves the point to the outer edge of its outline.
 * @param line - The end segment of the link, ending at the anchor.
 * @param endView - The view of the connected cell.
 * @param portId - The id of the connected port, or `null` for the root magnet.
 * @returns The connection point, or `null` when the line does not meet the geometry.
 */
function modelGeometryPoint(line: g.Line, endView: dia.CellView, portId: dia.Element.PortID | null): g.Point | null {
  if (!(endView instanceof dia.ElementView)) return null;
  const element = endView.model;
  if (portId === null) return element.getGeometryIntersection(line);
  const point = portGeometryPoint(element, portId, line);
  return point && withPortOutline(point, line, getPortOutlineWidth(element, portId));
}

/**
 * Finds the port of the model the magnet stands for: a default port magnet
 * (a node with a `port` attribute) whose port exists on the element.
 * @param endView - The view of the connected cell.
 * @param endMagnet - The connected magnet.
 * @returns The id of the port, or `null` when the model has no such port.
 */
function findModelPortId(endView: dia.CellView, endMagnet: SVGElement): dia.Element.PortID | null {
  if (!(endView instanceof dia.ElementView) || !endMagnet.getAttribute('port')) return null;
  const portId = endView.findNodePortId(endMagnet);
  return (portId !== null && endView.model.hasPort(portId)) ? portId : null;
}

/**
 * Tells whether the link end takes its shape from the model geometry (see
 * `graph.getElementGeometry()` and `graph.getPortGeometry()`) instead of measuring
 * a DOM node. It does when the magnet is the root of the cell (portal wrapper)
 * or a port magnet of a port that exists on the model. Any other magnet is a node
 * the model does not describe (e.g. a sub-element registered via `selectorRef`).
 * @param endView - The view of the connected cell.
 * @param endMagnet - The connected magnet.
 * @returns `true` for the root magnet and for the magnets of the model ports.
 */
function isUsingModelGeometry(endView: dia.CellView, endMagnet: SVGElement): boolean {
  return endMagnet === endView.el || findModelPortId(endView, endMagnet) !== null;
}

/**
 * Default connection point function for React-rendered elements.
 *
 * Uses the model geometry (see `graph.getElementGeometry()`) for:
 * - The root element (portal wrapper)
 * - Default port magnets (nodes with a `port` attribute) of the ports that
 *   exist on the model, so a link ends on the boundary of the port shape
 *
 * Falls back to `rectangle` (model geometry) when the link does not intersect it.
 * A port with an `outlineWidth` moves the point to the outer edge of its outline.
 *
 * Uses `boundary` for custom sub-elements registered via `selectorRef`.
 * @param endPathSegmentLine
 * @param endView
 * @param endMagnet
 * @param _opt
 * @param endType
 * @param linkView
 */
export const boundaryPoint: connectionPoints.ConnectionPoint = (
  endPathSegmentLine,
  endView,
  endMagnet,
  _opt,
  endType,
  linkView,
) => {
  const isRootMagnet = endMagnet === endView.el;
  // The port is looked up once, here, and reused below.
  const portId = isRootMagnet ? null : findModelPortId(endView, endMagnet);
  if (isRootMagnet || portId !== null) {
    // The root and the model ports are described by the model geometry,
    // so the link ends on the shape itself (ellipse, rhombus, port shape...).
    const point = modelGeometryPoint(endPathSegmentLine, endView, portId);
    if (point) {
      return point;
    }
    // The end segment does not cross the shape (e.g. the anchor lies outside
    // a rectangular port), or the end is not an element: end the link on the
    // rectangle of the model instead. No DOM node is measured here either.
    return connectionPoints.rectangle(endPathSegmentLine, endView, endMagnet, MODEL_GEOMETRY_OPTIONS, endType, linkView);
  } else {
    // A custom magnet (`selectorRef`) has no model geometry: measure its DOM node.
    return connectionPoints.boundary(endPathSegmentLine, endView, endMagnet, BOUNDARY_OPTIONS, endType, linkView);
  }
};

/**
 * Connection point for elements using `midSideAnchor`.
 * For ports: returns the anchor (already at port edge via smartAnchor).
 * For root element: returns the anchor (already on boundary via midSide).
 * For custom magnets: uses `rectangle` with model geometry.
 * @param endPathSegmentLine
 * @param endView
 * @param endMagnet
 * @param _opt
 * @param endType
 * @param linkView
 */
export const anchorPoint: connectionPoints.ConnectionPoint = (
  endPathSegmentLine,
  endView,
  endMagnet,
  _opt,
  endType,
  linkView,
) => {
  if (isUsingModelGeometry(endView, endMagnet)) {
    return endPathSegmentLine.end.clone();
  }
  // For custom magnets, use rectangle with DOM geometry to find the point on the magnet itself.
  return connectionPoints.rectangle(endPathSegmentLine, endView, endMagnet, EMPTY_OPTIONS, endType, linkView);
};

/**
 * Wraps a connection point function and applies per-end offsets to the result.
 * @param cp
 * @param sourceOffset
 * @param targetOffset
 * @param markerSelector
 */
export function withOffsets(
  cp: connectionPoints.ConnectionPoint,
  sourceOffset: number,
  targetOffset: number,
  markerSelector = 'line',
): connectionPoints.ConnectionPoint {
  return (endPathSegmentLine, endView, endMagnet, opt, endType, linkView) => {
    const point = cp(endPathSegmentLine, endView, endMagnet, opt, endType, linkView);
    const userOffset = endType === 'source' ? sourceOffset : targetOffset;
    const markerLength = getMarkerLength(linkView, endType, markerSelector);
    const offset = userOffset + markerLength;
    if (offset === 0) return point;
    const ref = endPathSegmentLine.start;
    return point.move(ref, -offset);
  };
}
