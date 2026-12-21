import { g, V, type dia } from '@joint/core';

const PATH_PRECISION = 2;
const PORT_BODY_SELECTOR = 'port';

type Ports = dia.Element.Attributes['ports'];
type PortDefinition = dia.Element.Port | dia.Element.PortGroup;
type PortBodyAttributes = NonNullable<dia.Cell.Selectors[string]>;

const NO_PORT_BODY_ATTRIBUTES: PortBodyAttributes = {};

interface PortShape {
  /** The geometry of the port body, or `null` when it is not drawn by `elementPort()`. */
  readonly geometry: g.Shape | null;
  /** The outline (stroke) width set on the port, `0` when it comes from the stylesheet. */
  readonly outlineWidth: number;
}

interface PortShapeCache {
  /** The `ports` attribute the shapes were created from. */
  readonly ports: Ports;
  readonly shapes: Map<dia.Element.PortID, PortShape>;
}

const NO_PORT_SHAPE: PortShape = { geometry: null, outlineWidth: 0 };

const portShapeCaches = new WeakMap<dia.Element, PortShapeCache>();

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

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
 * Creates the geometry of a port body as drawn by {@link elementPort}:
 * an `ellipse`, a `rect` or a `path` around the port center.
 * @param tagName - The tag name of the port body.
 * @param attributes - The attributes of the port body.
 * @returns The geometry relative to the port center, or `null` for any other markup.
 */
function createPortBodyGeometry(tagName: string | null, attributes: PortBodyAttributes): g.Shape | null {
  switch (tagName) {
    case 'ellipse': {
      const { rx, ry } = attributes;
      if (!isFiniteNumber(rx) || !isFiniteNumber(ry)) return null;
      return new g.Ellipse(new g.Point(0, 0), rx, ry);
    }
    case 'rect': {
      const { x, y, width, height } = attributes;
      if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(width) || !isFiniteNumber(height)) return null;
      return new g.Rect(x, y, width, height);
    }
    case 'path': {
      const { d } = attributes;
      if (typeof d !== 'string') return null;
      return createPathGeometry(d);
    }
    default: {
      return null;
    }
  }
}

function getPortBodyAttributes(definition: PortDefinition | undefined): PortBodyAttributes {
  return definition?.attrs?.[PORT_BODY_SELECTOR] ?? NO_PORT_BODY_ATTRIBUTES;
}

/**
 * Finds the tag name of the port body. As in JointJS, the markup of the port
 * replaces the markup of its group.
 * @param port - The port definition.
 * @param group - The definition of the port group, if any.
 * @returns The tag name, or `null` when the markup has no port body.
 */
function getPortBodyTagName(port: dia.Element.Port, group: dia.Element.PortGroup | undefined): string | null {
  const markup = port.markup ?? group?.markup;
  // A string markup is not drawn by `elementPort()`.
  if (!Array.isArray(markup)) return null;
  for (const node of markup) {
    if (typeof node !== 'string' && node.selector === PORT_BODY_SELECTOR) return node.tagName;
  }
  return null;
}

function getOutlineWidth(groupAttributes: PortBodyAttributes, portAttributes: PortBodyAttributes): number {
  const { strokeWidth }: { strokeWidth?: unknown } = { ...groupAttributes.style, ...portAttributes.style };
  return isFiniteNumber(strokeWidth) && strokeWidth > 0 ? strokeWidth : 0;
}

/**
 * Reads the id of a port. The core types declare `Port.id` as a string,
 * but it holds any port id (a string or a number).
 * @param port - The port definition.
 * @returns The id of the port, if it has one.
 */
function getPortId(port: dia.Element.Port): dia.Element.PortID | undefined {
  return port.id;
}

function createPortShape(ports: Ports, portId: dia.Element.PortID): PortShape {
  const port = ports?.items?.find((item) => getPortId(item) === portId);
  if (!port) return NO_PORT_SHAPE;
  const group = (port.group === undefined) ? undefined : ports?.groups?.[port.group];
  const tagName = getPortBodyTagName(port, group);
  const groupAttributes = getPortBodyAttributes(group);
  const portAttributes = getPortBodyAttributes(port);
  const geometry = createPortBodyGeometry(tagName, { ...groupAttributes, ...portAttributes });
  if (!geometry) return NO_PORT_SHAPE;
  return { geometry, outlineWidth: getOutlineWidth(groupAttributes, portAttributes) };
}

function getPortShapeCache(element: dia.Element, ports: Ports): PortShapeCache {
  const currentCache = portShapeCaches.get(element);
  if (currentCache && currentCache.ports === ports) return currentCache;
  const cache: PortShapeCache = { ports, shapes: new Map() };
  portShapeCaches.set(element, cache);
  return cache;
}

function getPortShape(element: dia.Element, portId: dia.Element.PortID): PortShape {
  const ports = element.get('ports');
  const cache = getPortShapeCache(element, ports);
  const cachedShape = cache.shapes.get(portId);
  if (cachedShape) return cachedShape;
  const shape = createPortShape(ports, portId);
  cache.shapes.set(portId, shape);
  return shape;
}

/**
 * The outline (stroke) width set with the `outlineWidth` option of {@link elementPort}.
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
 * A port drawn by {@link elementPort} gets the geometry of its shape (ellipse,
 * rectangle or path), so that links end on its boundary. The geometry is created
 * on demand and cached until the ports of the element change. Elements and
 * other ports use the default geometry (their rectangle).
 * @param params - The element and the id of its port (`null` for the element itself).
 * @param params.model - The element.
 * @param params.port - The id of the port, or `null`.
 * @returns The geometry relative to the port center, or `null` for the default geometry.
 */
export function defaultElementGeometry({ model, port }: dia.Graph.ElementGeometryCallbackArgs): g.Shape | null {
  if (port === null) return null;
  return getPortShape(model, port).geometry;
}
