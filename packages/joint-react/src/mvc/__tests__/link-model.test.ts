import { dia } from '@joint/core';
import { LinkModel, LINK_MODEL_TYPE } from '../link-model';
import { linkStyle } from '../../presets/link-style';
import { GraphStore } from '../../store/graph-store';

const CUSTOM_MARKUP: dia.MarkupJSON = [
  { tagName: 'path', selector: 'wrapper' },
  { tagName: 'path', selector: 'line' },
];

const CONNECTION_ONLY_ATTRS = {
  line: { connection: true },
  wrapper: { connection: true },
};

const CUSTOM_ATTRS = {
  line: { connection: true, stroke: 'red', strokeWidth: 3 },
  wrapper: { connection: true, stroke: 'blue', strokeWidth: 20 },
};

class DefaultsMarkupLink extends LinkModel {
  defaults() {
    return { ...super.defaults(), markup: CUSTOM_MARKUP };
  }
}

/**
 * Renders one link from its JSON and returns its `line` and `wrapper` nodes.
 * @param cellJSON - The link JSON to load.
 * @returns The rendered nodes.
 */
function renderLinkPath(cellJSON: dia.Cell.JSON): { line: Element | null; wrapper: Element | null } {
  const graph = new dia.Graph({}, { cellNamespace: { link: LinkModel } });
  const paper = new dia.Paper({ model: graph, async: false, frozen: false, cellViewNamespace: {} });
  graph.fromJSON({ cells: [cellJSON] });
  const view = paper.findViewByModel(cellJSON.id);
  const nodes = { line: view.findNode('line'), wrapper: view.findNode('wrapper') };
  paper.remove();
  return nodes;
}

describe('link', () => {
  describe('markup', () => {
    it('should have wrapper and line path markup with structural attributes only', () => {
      const link = new LinkModel();
      expect(link.markup).toEqual([
        {
          tagName: 'path',
          selector: 'wrapper',
          className: 'jj-link-wrapper',
          attributes: {
            fill: 'none',
            cursor: 'pointer',
            strokeLinejoin: 'round',
          },
        },
        {
          tagName: 'path',
          selector: 'line',
          className: 'jj-link-line',
          attributes: {
            fill: 'none',
            pointerEvents: 'none',
            strokeLinejoin: 'round',
          },
        },
      ]);
    });

    it('should expose portalSelector set to "root"', () => {
      const link = new LinkModel();
      expect(link.portalSelector).toBe('root');
    });

    it('should not contain theme-derived visual properties', () => {
      const link = new LinkModel();
      const wrapper = link.markup[0] as { attributes: Record<string, unknown> };
      const line = link.markup[1] as { attributes: Record<string, unknown> };

      // strokeWidth and stroke color come from the mapper, not the model
      expect(wrapper.attributes).not.toHaveProperty('strokeWidth');
      expect(line.attributes).not.toHaveProperty('stroke');
      expect(line.attributes).not.toHaveProperty('strokeWidth');
    });
  });

  describe('defaults', () => {
    it('should have LINK_MODEL_TYPE as type', () => {
      const link = new LinkModel();
      expect(link.get('type')).toBe(LINK_MODEL_TYPE);
    });

    it('should have connection: true attrs for path computation', () => {
      // This is critical for JointJS to compute the link path (d attribute)
      // Without connection: true, the path d attribute will be empty/null
      const link = new LinkModel();
      const attributes = link.get('attrs');

      expect(attributes?.wrapper?.connection).toBe(true);
      expect(attributes?.line?.connection).toBe(true);
    });
  });

  it('should not have a defaultLabel (applied by mapper instead)', () => {
    const link = new LinkModel();
    expect(link.defaultLabel).toBeUndefined();
  });

  describe('default line and wrapper attrs', () => {
    it('should apply the default link style when the default markup is used', () => {
      const link = new LinkModel();
      expect(link.get('attrs')).toEqual(linkStyle());
    });

    it('should not apply the default link style to markup given at construction', () => {
      const link = new LinkModel({ markup: CUSTOM_MARKUP });
      expect(link.attr()).toEqual(CONNECTION_ONLY_ATTRS);
    });

    it('should not apply the default link style to markup given by a subclass defaults()', () => {
      const link = new DefaultsMarkupLink();
      expect(link.get('markup')).toEqual(CUSTOM_MARKUP);
      expect(link.get('attrs')).toEqual(CONNECTION_ONLY_ATTRS);
    });

    it('should keep explicit attrs exactly as given on a custom markup link', () => {
      const link = new LinkModel({ markup: CUSTOM_MARKUP, attrs: CUSTOM_ATTRS });
      expect(link.get('attrs')).toEqual(CUSTOM_ATTRS);
    });

    it('should keep explicit attrs merged over the default style on a default link', () => {
      const link = new LinkModel({ attrs: { line: { stroke: 'red', class: 'my-line' } } });
      expect(link.attr('line/stroke')).toBe('red');
      expect(link.attr('line/class')).toBe('my-line');
      expect(link.attr('line/connection')).toBe(true);
      expect(link.attr('wrapper')).toEqual(linkStyle().wrapper);
    });

    it('should not apply the default link style to a custom markup link record', () => {
      const store = new GraphStore({
        initialCells: [
          { id: 'a', type: 'element', position: { x: 0, y: 0 }, size: { width: 10, height: 10 } },
          { id: 'b', type: 'element', position: { x: 100, y: 0 }, size: { width: 10, height: 10 } },
          { id: 'l', type: LINK_MODEL_TYPE, source: { id: 'a' }, target: { id: 'b' }, markup: CUSTOM_MARKUP, attrs: CUSTOM_ATTRS },
        ],
      });
      expect(store.graph.getCell('l').get('attrs')).toEqual(CUSTOM_ATTRS);
      store.destroy(false);
    });

    it('should not render the default class and wrapper style on custom markup nodes', () => {
      const graph = new dia.Graph({}, { cellNamespace: { link: LinkModel } });
      const paper = new dia.Paper({ model: graph, async: false, frozen: false, cellViewNamespace: {} });
      const defaultLink = new LinkModel({ source: { x: 0, y: 0 }, target: { x: 100, y: 0 } });
      const customLink = new LinkModel({
        source: { x: 0, y: 0 },
        target: { x: 100, y: 0 },
        markup: CUSTOM_MARKUP,
        attrs: CUSTOM_ATTRS,
      });
      graph.addCells([defaultLink, customLink]);

      const defaultView = paper.findViewByModel(defaultLink);
      expect(defaultView.findNode('line')?.classList.contains('jj-link-line')).toBe(true);
      expect(defaultView.findNode('wrapper')?.getAttribute('style')).toContain('stroke: transparent');

      const customView = paper.findViewByModel(customLink);
      const line = customView.findNode('line') as SVGPathElement;
      const wrapper = customView.findNode('wrapper') as SVGPathElement;
      expect(line.classList.contains('jj-link-line')).toBe(false);
      expect(wrapper.classList.contains('jj-link-wrapper')).toBe(false);
      expect(wrapper.getAttribute('style')).toBeNull();
      expect(line.getAttribute('stroke')).toBe('red');
      expect(wrapper.getAttribute('stroke')).toBe('blue');
      paper.remove();
    });

    it('should serialize a default link exactly as before', () => {
      const link = new LinkModel({ id: 'l', attrs: { line: { stroke: 'red' } } });
      expect(link.toJSON()).toEqual({
        id: 'l',
        type: LINK_MODEL_TYPE,
        source: {},
        target: {},
        data: {},
        attrs: { line: { stroke: 'red' } },
      });
      expect(link.toJSON({ ignoreDefaults: false }).attrs).toEqual(
        new LinkModel({ attrs: { line: { stroke: 'red' } } }).get('attrs')
      );
    });

    it.each([undefined, true, ['attrs']])(
      'should round-trip explicit attrs of a custom markup link through toJSON (ignoreDefaults: %p)',
      (ignoreDefaults) => {
        const link = new LinkModel({ markup: CUSTOM_MARKUP, attrs: CUSTOM_ATTRS });
        const json = link.toJSON({ ignoreDefaults });
        expect(json.attrs).toEqual(CUSTOM_ATTRS);
        expect(new LinkModel(json).get('attrs')).toEqual(CUSTOM_ATTRS);
      }
    );

    it('should round-trip a default link switched to custom markup through toJSON', () => {
      const link = new LinkModel();
      link.set('markup', CUSTOM_MARKUP);
      const restored = new LinkModel(link.toJSON({ ignoreDefaults: true }));
      expect(restored.get('attrs')).toEqual(link.get('attrs'));
    });

    it('should keep a custom markup link styled by linkStyle() through toJSON', () => {
      const link = new LinkModel({ markup: CUSTOM_MARKUP, attrs: linkStyle({ color: 'red' }) });
      const restored = new LinkModel(link.toJSON({ ignoreDefaults: true }));
      expect(restored.get('attrs')).toEqual(link.get('attrs'));
    });

    describe('custom markup link path', () => {
      it('should draw a custom markup link saved without connection attrs', () => {
        // `toJSON()` never stores `connection: true`, it equals the default.
        const { line, wrapper } = renderLinkPath({
          id: 'saved',
          type: LINK_MODEL_TYPE,
          source: { x: 0, y: 0 },
          target: { x: 100, y: 0 },
          markup: CUSTOM_MARKUP,
          attrs: { line: { stroke: 'red' }, wrapper: { stroke: 'blue' } },
        });
        expect(line?.getAttribute('d')).toBeTruthy();
        expect(wrapper?.getAttribute('d')).toBeTruthy();
        expect(line?.getAttribute('stroke')).toBe('red');
      });

      it('should draw a custom markup link created without attrs', () => {
        const link = new LinkModel({ id: 'bare', source: { x: 0, y: 0 }, target: { x: 100, y: 0 }, markup: CUSTOM_MARKUP });
        const { line, wrapper } = renderLinkPath(link.toJSON());
        expect(line?.getAttribute('d')).toBeTruthy();
        expect(wrapper?.getAttribute('d')).toBeTruthy();
        expect(line?.getAttribute('class')).toBeNull();
      });
    });
  });
});
