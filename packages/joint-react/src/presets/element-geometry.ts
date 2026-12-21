import { g, V, type dia } from '@joint/core';
import type { ElementPresetAttributes } from './element-attributes';
import { defaultPortStyle, type ElementPort } from './element-ports';

const PATH_PRECISION = 2;

interface PortShape {
  /** The geometry of the port shape, or `null` when the port is not described by the `portMap`. */
  readonly geometry: g.Shape | null;
  /** The outline (stroke) width set on the port, `0` when it comes from the stylesheet. */
  readonly outlineWidth: number;
}

interface PortShapeCache extends ElementPresetAttributes {
  readonly shapes: Map<dia.Element.PortID, PortShape>;
}

const NO_PORT_SHAPE: PortShape = { geometry: null, outlineWidth: 0 };

const portShapeCaches = new WeakMap<dia.Element, PortShapeCache>();

/**
 * Creates the outline of a path from its flattened subpaths. It is made of lines only,
 * so that intersecting it does not subdivide curves on every call.
 * @param polylines - The flattened subpaths.
 * @returns The polyline of a single subpath, a path of all the subpaths otherwise.
 */
function createOutline(polylines: g.Polyline[]): g.Shape | null {
  if (polylines.length === 0) return null;
  if (polylines.length === 1) return polylines[0];
  // The subpaths can lie next to each other (e.g. two separate boxes), so none of them
  // is the outline alone. A path keeps them all: a link ends on the one it meets first.
  return new g.Path(polylines);
}

function createPathGeometry(pathData: string): g.Shape | null {
  // Path data that cannot be parsed is normalized to an empty path (no outline).
  const path = new g.Path(V.normalizePathData(pathData));
  return createOutline(path.toPolylines({ precision: PATH_PRECISION }) ?? []);
}

/**
 * Creates the geometry of a port the way {@link elementPort} draws it:
 * an ellipse, a rectangle or a path around the port center.
 * @param port - The declarative port description.
 * @returns The geometry relative to the port center, or `null` for an empty path.
 */
function createPortGeometry(port: ElementPort): g.Shape | null {
  const {
    width = defaultPortStyle.width,
    height = defaultPortStyle.height,
    shape = defaultPortStyle.shape,
  } = port;
  switch (shape) {
    case 'ellipse': {
      return new g.Ellipse(new g.Point(0, 0), width / 2, height / 2);
    }
    case 'rect': {
      return new g.Rect(-width / 2, -height / 2, width, height);
    }
    default: {
      return createPathGeometry(shape);
    }
  }
}

function createPortShape({ portMap, portStyle }: ElementPresetAttributes, portId: dia.Element.PortID): PortShape {
  const port = portMap?.[portId];
  if (!port) return NO_PORT_SHAPE;
  // As in `elementPorts()`, the values of the port win over the shared `portStyle`.
  const style: ElementPort = { ...portStyle, ...port };
  const { outlineWidth = 0 } = style;
  return { geometry: createPortGeometry(style), outlineWidth: Math.max(outlineWidth, 0) };
}

/**
 * Reads the port shape described by the `portMap` and `portStyle` of the element.
 * The shapes are created on demand and cached until either attribute changes.
 * @param element - The element.
 * @param portId - The id of its port.
 * @returns The port shape, without a geometry for a port that is not in the `portMap`.
 */
function getPortShape(element: dia.Element, portId: dia.Element.PortID): PortShape {
  const portMap: ElementPresetAttributes['portMap'] = element.get('portMap');
  const portStyle: ElementPresetAttributes['portStyle'] = element.get('portStyle');
  let cache = portShapeCaches.get(element);
  if (!cache || cache.portMap !== portMap || cache.portStyle !== portStyle) {
    cache = { portMap, portStyle, shapes: new Map() };
    portShapeCaches.set(element, cache);
  }
  let shape = cache.shapes.get(portId);
  if (!shape) {
    shape = createPortShape(cache, portId);
    cache.shapes.set(portId, shape);
  }
  return shape;
}

/**
 * The outline (stroke) width set with the `outlineWidth` option of a `portMap` port.
 * An outline that comes from the stylesheet is not known to the model.
 * @param element - The element.
 * @param portId - The id of its port.
 * @returns The outline width in pixels, or `0` when it is not set on the port.
 */
export function getPortOutlineWidth(element: dia.Element, portId: dia.Element.PortID): number {
  return getPortShape(element, portId).outlineWidth;
}

/**
 * The default geometry of the graph created by `<GraphProvider />`, used when
 * its `elementGeometry` prop is not set or returns `null`.
 * A port described by the `portMap` of the element gets the geometry of its shape
 * (ellipse, rectangle or path), so that links end on its boundary. Elements and
 * ports defined with the native `ports` use the default geometry (their rectangle).
 * @param params - The element and the id of its port (`null` for the element itself).
 * @param params.model - The element.
 * @param params.port - The id of the port, or `null`.
 * @returns The geometry relative to the port center, or `null` for the default geometry.
 */
export function defaultElementGeometry({ model, port }: dia.Graph.ElementGeometryCallbackArgs): g.Shape | null {
  if (port === null) return null;
  return getPortShape(model, port).geometry;
}
