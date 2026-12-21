import { g, V, type dia } from '@joint/core';
import type { ElementAttributes, ElementPresetAttributes } from './element-attributes';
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

const warnedShapes = new Set<string>();

/**
 * Adds the closing edge to a subpath that does not end where it starts.
 * A port is drawn filled, and the fill closes every subpath even without `Z`,
 * so the outline needs that edge for a link to end on it.
 * @param polyline - The flattened subpath, closed in place.
 */
function closePolyline(polyline: g.Polyline): void {
  const { points } = polyline;
  const start = points.at(0);
  const end = points.at(-1);
  if (!start || !end || start.equals(end)) return;
  points.push(start.clone());
}

/**
 * Creates the outline of a path from its flattened subpaths. It is made of lines only,
 * so that intersecting it does not subdivide curves on every call.
 * @param polylines - The flattened subpaths.
 * @returns The polyline of a single subpath, a path of all the subpaths otherwise.
 */
function createOutline(polylines: g.Polyline[]): g.Shape | null {
  if (polylines.length === 0) return null;
  for (const polyline of polylines) closePolyline(polyline);
  if (polylines.length === 1) return polylines[0];
  // The subpaths can lie next to each other (e.g. two separate boxes), so none of them
  // is the outline alone. A path keeps them all: a link ends on the one it meets first.
  return new g.Path(polylines);
}

/**
 * Warns once per shape when the `shape` of a `portMap` port is not valid SVG
 * path data. The browser still draws what it can, but links end on the
 * rectangle of the port instead of its shape. Dev-only.
 * It is not part of `utils/dev-warnings`, which imports the paper and with it the presets.
 * @param shape - The shape that could not be turned into a path.
 */
function warnInvalidPortShape(shape: unknown): void {
  if (process.env.NODE_ENV === 'production') return;
  const key = String(shape);
  if (warnedShapes.has(key)) return;
  warnedShapes.add(key);
  console.warn(
    `[elementPort] The port shape "${key}" is not valid SVG path data. ` +
      'Links connected to the port end on its rectangle instead of its shape.\n\n' +
      'Fix: use \'ellipse\', \'rect\' or the `d` attribute of an SVG path.'
  );
}

/**
 * Creates the outline of a port drawn as a path. This runs while links are
 * rendered, so invalid path data must not throw: the port then has no geometry
 * of its own and links end on its rectangle.
 * @param pathData - The `d` attribute of the port path.
 * @returns The outline, or `null` when the path data is not valid.
 */
function createPathGeometry(pathData: string): g.Shape | null {
  let outline: g.Shape | null = null;
  try {
    const path = new g.Path(V.normalizePathData(pathData));
    outline = createOutline(path.toPolylines({ precision: PATH_PRECISION }) ?? []);
  } catch {
    // Broken numbers (e.g. `L 10 - 5`) or a value that is not a string make
    // the path constructor throw. Path data that is merely unknown does not
    // throw: it is normalized to an empty path.
  }
  if (!outline) warnInvalidPortShape(pathData);
  return outline;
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
  // Only the ports of the map itself: a native port named e.g. `constructor`
  // must not be read from the prototype of the map.
  if (!portMap || !Object.hasOwn(portMap, portId)) return NO_PORT_SHAPE;
  const port = portMap[portId];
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
function getPortShape(element: dia.Element<ElementAttributes>, portId: dia.Element.PortID): PortShape {
  const portMap = element.get('portMap');
  const portStyle = element.get('portStyle');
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
