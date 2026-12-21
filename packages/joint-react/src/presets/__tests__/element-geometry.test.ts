import { connectionPoints, dia, g, shapes } from '@joint/core';
import { defaultElementGeometry, getPortOutlineWidth } from '../element-geometry';
import { elementPorts, type ElementPort } from '../element-ports';
import { elementAttributes } from '../element-attributes';
import { boundaryPoint } from '../connection-points';
import { GraphStore } from '../../store/graph-store';

const TRIANGLE_PATH = 'M -10 -10 L 10 0 L -10 10 Z';

// `@joint/mock-svg` counts a node as part of the render tree only when its mocked
// `getBBox()` is non-empty, and the mock is always empty. The paper suites render
// links, so every node is treated as rendered.
let checkVisibilitySpy: jest.SpyInstance;
beforeEach(() => {
  checkVisibilitySpy = jest.spyOn(SVGElement.prototype, 'checkVisibility').mockReturnValue(true);
});
afterEach(() => {
  checkVisibilitySpy.mockRestore();
});

function createElement(portMap?: Record<string, ElementPort>, portStyle?: Partial<ElementPort>): dia.Element {
  return new shapes.standard.Rectangle(elementAttributes({
    position: { x: 0, y: 0 },
    size: { width: 100, height: 100 },
    portMap,
    portStyle,
  }));
}

function bboxOf(geometry: g.Shape | null): string | undefined {
  return geometry && 'bbox' in geometry ? geometry.bbox()?.toString() : undefined;
}

describe('presets / element-geometry', () => {
  it('uses the default geometry for the element', () => {
    const element = createElement();
    expect(defaultElementGeometry({ model: element, port: null })).toBeNull();
  });

  it('returns an ellipse for an ellipse port', () => {
    const element = createElement({ out: { cx: 100, cy: 50, width: 20, height: 10 } });
    const geometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(geometry?.type).toBe(g.types.Ellipse);
    expect(bboxOf(geometry)).toBe('-10@-5 10@5');
  });

  it('returns a rectangle for a rect port', () => {
    const element = createElement({ out: { shape: 'rect', width: 20, height: 10 } });
    const geometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(geometry?.type).toBe(g.types.Rect);
    expect(geometry?.toString()).toBe('-10@-5 10@5');
  });

  it('returns a polyline for a path port', () => {
    const element = createElement({ out: { shape: TRIANGLE_PATH } });
    const geometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(geometry?.type).toBe(g.types.Polyline);
    expect(bboxOf(geometry)).toBe('-10@-10 10@10');
  });

  it('supports arcs, relative and shorthand path commands', () => {
    const paths = [
      'M -10 0 A 10 10 0 1 0 10 0 A 10 10 0 1 0 -10 0 Z',
      'm -10 -10 l 20 0 l 0 20 l -20 0 z',
      'M -10 -10 H 10 V 10 H -10 Z',
      'M -10 10 Q 0 -30 10 10 Z',
    ];
    for (const path of paths) {
      const element = createElement({ out: { shape: path } });
      const geometry = defaultElementGeometry({ model: element, port: 'out' });
      expect(geometry?.type).toBe(g.types.Polyline);
    }
  });

  it('keeps every subpath of a path port', () => {
    const element = createElement({
      out: { shape: 'M -20 -5 L -10 -5 L -10 5 L -20 5 Z M 10 -5 L 20 -5 L 20 5 L 10 5 Z' },
    });
    const geometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(geometry?.type).toBe(g.types.Path);
    expect(bboxOf(geometry)).toBe('-20@-5 20@5');
    const line = new g.Line(new g.Point(15, 20), new g.Point(15, 0));
    expect(line.intersect(geometry as g.Path)).not.toBeNull();
  });

  it('uses the default size and shape of a port', () => {
    const element = createElement({ out: {} });
    const geometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(geometry?.type).toBe(g.types.Ellipse);
    expect(bboxOf(geometry)).toBe('-4@-4 4@4');
  });

  it('merges the port over the shared port style', () => {
    const element = createElement(
      { a: {}, b: { width: 30 } },
      { shape: 'rect', width: 20, height: 10, outlineWidth: 4 }
    );
    expect(defaultElementGeometry({ model: element, port: 'a' })?.toString()).toBe('-10@-5 10@5');
    expect(defaultElementGeometry({ model: element, port: 'b' })?.toString()).toBe('-15@-5 15@5');
    expect(getPortOutlineWidth(element, 'a')).toBe(4);
  });

  it('reads the outline width of the port', () => {
    const element = createElement({ a: { outlineWidth: 4 }, b: {}, c: { outlineWidth: -4 } });
    expect(getPortOutlineWidth(element, 'a')).toBe(4);
    expect(getPortOutlineWidth(element, 'b')).toBe(0);
    expect(getPortOutlineWidth(element, 'c')).toBe(0);
    expect(getPortOutlineWidth(element, 'unknown')).toBe(0);
    expect(getPortOutlineWidth(createElement(), 'out')).toBe(0);
  });

  it('uses the default geometry for ports defined with the native ports', () => {
    const element = new shapes.standard.Rectangle({
      size: { width: 100, height: 100 },
      ports: elementPorts({ out: { width: 20, height: 10, outlineWidth: 4 } }),
    });
    expect(defaultElementGeometry({ model: element, port: 'out' })).toBeNull();
    expect(getPortOutlineWidth(element, 'out')).toBe(0);
  });

  it('uses the default geometry for a port with invalid path data, and warns once', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      // Unknown data is normalized to an empty path; broken numbers and a value
      // that is not a string make the path constructor throw.
      const invalidShapes: unknown[] = ['not a path', '', 'M 0 0 L 10 - 5 Z', 'M 0 0 L 10 . Z', 'M 0 0 L 1e400 0', [[1]]];
      for (const shape of invalidShapes) {
        const element = createElement({ out: { shape: shape as string, width: 20, height: 10 } });
        expect(defaultElementGeometry({ model: element, port: 'out' })).toBeNull();
        // The result is cached: the path is not parsed (and reported) again.
        expect(defaultElementGeometry({ model: element, port: 'out' })).toBeNull();
      }
      expect(warn).toHaveBeenCalledTimes(invalidShapes.length);
      expect(warn.mock.calls[2][0]).toContain('"M 0 0 L 10 - 5 Z" is not valid SVG path data');
    } finally {
      warn.mockRestore();
    }
  });

  it('does not read a native port from the prototype of the port map', () => {
    const element = createElement({ out: {} });
    element.addPort({ id: 'constructor', size: { width: 30, height: 30 } });
    expect(defaultElementGeometry({ model: element, port: 'constructor' })).toBeNull();
    expect(defaultElementGeometry({ model: element, port: 'toString' })).toBeNull();
    expect(getPortOutlineWidth(element, 'constructor')).toBe(0);
  });

  it('uses the default geometry for unknown ports', () => {
    const element = createElement({ out: {} });
    expect(defaultElementGeometry({ model: element, port: 'unknown' })).toBeNull();
    expect(defaultElementGeometry({ model: createElement(), port: 'out' })).toBeNull();
  });

  it('writes the source of the ports next to the ports', () => {
    const size = { width: 100, height: 100 };
    // The port style is written even when missing, so that it is cleared on a model that has one.
    const mapped = elementAttributes({ size, portMap: { out: {} } });
    expect('portStyle' in mapped).toBe(true);
    expect(mapped.portStyle).toBeUndefined();
    // Native ports are not generated from a port map.
    const native = elementAttributes({ size, ports: elementPorts({ out: {} }) });
    expect('portMap' in native).toBe(true);
    expect(native.portMap).toBeUndefined();
    // Nothing is written for an element that does not define its ports.
    const plain = elementAttributes({ size });
    expect('portMap' in plain).toBe(false);
    expect('portStyle' in plain).toBe(false);
  });

  it('caches the port geometry until the port map changes', () => {
    const element = createElement({ out: { width: 20, height: 10 } });
    const geometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(defaultElementGeometry({ model: element, port: 'out' })).toBe(geometry);
    element.set('portMap', { out: { width: 40, height: 10 } });
    const nextGeometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(nextGeometry).not.toBe(geometry);
    expect(bboxOf(nextGeometry)).toBe('-20@-5 20@5');
  });

  it('drops the cached geometry when the shared port style changes', () => {
    const element = createElement({ out: {} }, { width: 20, height: 10 });
    const geometry = defaultElementGeometry({ model: element, port: 'out' });
    element.set('portStyle', { width: 40, height: 10 });
    const nextGeometry = defaultElementGeometry({ model: element, port: 'out' });
    expect(nextGeometry).not.toBe(geometry);
    expect(bboxOf(nextGeometry)).toBe('-20@-5 20@5');
  });

  it('is the geometry of the graph created by the graph store', () => {
    const store = new GraphStore({});
    try {
      const element = createElement({ out: { width: 20, height: 10 } });
      store.graph.addCell(element);
      expect(store.graph.getPortGeometry(element, 'out').type).toBe(g.types.Ellipse);
      expect(store.graph.getElementGeometry(element).type).toBe(g.types.Rect);
    } finally {
      store.destroy(false);
    }
  });
});

const DEFAULT_PORT: ElementPort = { width: 20, height: 20 };

function setup(getElementGeometry?: dia.Graph.ElementGeometryCallback, port = DEFAULT_PORT) {
  const container = document.createElement('div');
  document.body.append(container);
  const graph = new dia.Graph({}, { cellNamespace: shapes, getElementGeometry });
  const paper = new dia.Paper({
    el: container,
    model: graph,
    cellViewNamespace: shapes,
    width: 800,
    height: 600,
    async: false,
    frozen: false,
  });
  const element = createElement({ out: { cx: 100, cy: 50, ...port } });
  const link = new shapes.standard.Link({ source: { id: element.id }, target: { x: 300, y: 300 } });
  graph.addCells([element, link]);
  const elementView = element.findView(paper) as dia.ElementView;
  const linkView = link.findView(paper) as dia.LinkView;
  const portNode = elementView.findPortNode('out', 'port') as SVGElement;
  return {
    elementView,
    linkView,
    portNode,
    cleanup: () => {
      paper.remove();
      container.remove();
    },
  };
}

describe('presets / connection-points — model geometry', () => {
  it('ends on the boundary of the ellipse port', () => {
    const context = setup(defaultElementGeometry);
    try {
      const line = new g.Line(new g.Point(200, 150), new g.Point(100, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('107.07@57.07');
    } finally {
      context.cleanup();
    }
  });

  it('extends the line when it stops short of the path port', () => {
    const context = setup(defaultElementGeometry, { shape: TRIANGLE_PATH });
    try {
      const line = new g.Line(new g.Point(200, 42), new g.Point(100, 42));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('94@42');
    } finally {
      context.cleanup();
    }
  });

  it.each([
    ['a single subpath', 'M -10 -10 L 10 0 L -10 10'],
    ['several subpaths', 'M -10 -10 L 10 0 L -10 10 M 20 -2 L 24 -2 L 24 2'],
  ])('ends on the closing edge of a path port that is not closed (%s)', (_name, shape) => {
    // The fill closes the subpath without `Z`: the edge from (-10, 10) back to (-10, -10).
    const context = setup(defaultElementGeometry, { shape });
    try {
      const line = new g.Line(new g.Point(50, 50), new g.Point(100, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('90@50');
    } finally {
      context.cleanup();
    }
  });

  it('ends on the outer edge of the port outline', () => {
    const context = setup(defaultElementGeometry, { width: 20, height: 20, outlineWidth: 6 });
    try {
      const line = new g.Line(new g.Point(200, 50), new g.Point(100, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('113@50');
    } finally {
      context.cleanup();
    }
  });

  it('ignores an outline that is not set on the port', () => {
    const context = setup(defaultElementGeometry);
    try {
      const line = new g.Line(new g.Point(200, 50), new g.Point(100, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('110@50');
    } finally {
      context.cleanup();
    }
  });

  it('ends on the rotated rectangle of a native port with an angle', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const graph = new dia.Graph({}, { cellNamespace: shapes, getElementGeometry: defaultElementGeometry });
    const paper = new dia.Paper({
      el: container,
      model: graph,
      cellViewNamespace: shapes,
      width: 800,
      height: 600,
      async: false,
      frozen: false,
    });
    try {
      const element = new shapes.standard.Rectangle({
        size: { width: 100, height: 100 },
        ports: {
          groups: { main: { position: { name: 'absolute' } } },
          items: [{
            id: 'out',
            group: 'main',
            size: { width: 20, height: 20 },
            position: { args: { x: 100, y: 50, angle: 45 } },
            markup: [{ tagName: 'rect', selector: 'port' }],
          }],
        },
      });
      const link = new shapes.standard.Link({ source: { id: element.id }, target: { x: 300, y: 300 } });
      graph.addCells([element, link]);
      const elementView = element.findView(paper) as dia.ElementView;
      const linkView = link.findView(paper) as dia.LinkView;
      const portNode = elementView.findPortNode('out', 'port') as SVGElement;
      const line = new g.Line(new g.Point(200, 50), new g.Point(100, 50));
      // The corner of the 20x20 square rotated by 45 degrees, not the side of the unrotated one (110@50).
      const point = boundaryPoint(line, elementView, portNode, {}, 'source', linkView);
      expect(point.round(2).toString()).toBe('114.14@50');
    } finally {
      paper.remove();
      container.remove();
    }
  });

  it('does not extend a line that starts inside the port shape', () => {
    const context = setup(defaultElementGeometry, { width: 40, height: 40 });
    try {
      // Extended, the line would leave the ellipse on its far side (80@50).
      const line = new g.Line(new g.Point(110, 50), new g.Point(100, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.toString()).toBe('100@50');
    } finally {
      context.cleanup();
    }
  });

  it('falls back to the rectangle connection point when the extended line misses the path port', () => {
    const context = setup(defaultElementGeometry, { shape: TRIANGLE_PATH });
    try {
      const line = new g.Line(new g.Point(200, 80), new g.Point(150, 80));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.toString()).toBe('150@80');
    } finally {
      context.cleanup();
    }
  });

  it('does not apply the outline when the link does not meet the port shape', () => {
    const context = setup(defaultElementGeometry, { shape: 'rect', width: 20, height: 20, outlineWidth: 6 });
    try {
      const line = new g.Line(new g.Point(200, 50), new g.Point(150, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.toString()).toBe('150@50');
    } finally {
      context.cleanup();
    }
  });

  it('does not extend the line for a rect port', () => {
    const context = setup(defaultElementGeometry, { shape: 'rect', width: 20, height: 20 });
    try {
      const line = new g.Line(new g.Point(200, 50), new g.Point(150, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.toString()).toBe('150@50');
    } finally {
      context.cleanup();
    }
  });

  it('keeps the connection point between the port and the start of the line', () => {
    const context = setup(defaultElementGeometry, { width: 20, height: 20, outlineWidth: 40 });
    try {
      const line = new g.Line(new g.Point(112, 50), new g.Point(100, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('111@50');
    } finally {
      context.cleanup();
    }
  });

  it('ends on the rectangle of the port when the graph has no geometry option', () => {
    const context = setup();
    try {
      const line = new g.Line(new g.Point(200, 150), new g.Point(100, 50));
      const point = boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('110@60');
    } finally {
      context.cleanup();
    }
  });

  it('ends on the rectangle of the element for the root magnet', () => {
    const context = setup(defaultElementGeometry);
    try {
      const line = new g.Line(new g.Point(200, 50), new g.Point(50, 50));
      const point = boundaryPoint(line, context.elementView, context.elementView.el, {}, 'source', context.linkView);
      expect(point.round(2).toString()).toBe('100@50');
    } finally {
      context.cleanup();
    }
  });

  it('measures the DOM node of a port magnet whose port is not on the model', () => {
    const context = setup(defaultElementGeometry);
    const boundary = jest.spyOn(connectionPoints, 'boundary');
    try {
      const line = new g.Line(new g.Point(200, 50), new g.Point(100, 50));
      boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(boundary).not.toHaveBeenCalled();
      // A node with a `port` attribute the model knows nothing about.
      context.portNode.setAttribute('port', 'unknown');
      boundaryPoint(line, context.elementView, context.portNode, {}, 'source', context.linkView);
      expect(boundary).toHaveBeenCalledTimes(1);
    } finally {
      boundary.mockRestore();
      context.cleanup();
    }
  });

  it('falls back to the rectangle connection point when there is no intersection', () => {
    const context = setup(defaultElementGeometry);
    try {
      const line = new g.Line(new g.Point(200, 50), new g.Point(150, 50));
      const point = boundaryPoint(line, context.elementView, context.elementView.el, {}, 'source', context.linkView);
      expect(point.toString()).toBe('150@50');
    } finally {
      context.cleanup();
    }
  });
});
