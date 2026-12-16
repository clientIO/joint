import { dia, util } from '@joint/core';
import { linkStyle } from '../presets/link-style';
import type { PortalHostCell } from './paper.types';

/**
 * The `type` value `@joint/react` stamps on every {@link LinkModel} (`'link'`).
 * Match it against a cell's `type` to single out React links when iterating the
 * graph.
 * @group MVC
 */
export const LINK_MODEL_TYPE = 'link';

const defaultLinkStyle: dia.Link.Attributes['attrs'] = linkStyle();

/**
 * Default attrs of a link with a custom `markup`: only the functional
 * `connection: true` of the default link style, which draws the link path into
 * the markup's `line` and `wrapper` nodes (core ignores a selector the markup
 * lacks). Links saved before custom markup dropped the default styling rely on
 * it, since `toJSON()` never stored an attribute equal to its default.
 */
const customMarkupLinkAttributes: dia.Link.Attributes['attrs'] = {
  line: { connection: true },
  wrapper: { connection: true },
};

/**
 * Links constructed with a custom `markup`. Their `defaults()` leave out the
 * presentational part of the default link style (classes, style, markers),
 * which targets the default markup.
 */
const linksWithCustomMarkup = new WeakSet<dia.Link>();

/**
 * Whether a link renders a custom `markup` while its defaults carry the default
 * link style untouched. A subclass that sets its own `attrs` in `defaults()`
 * decides the styling of its markup itself, so its attrs are kept.
 * @param markup - The link's `markup` attribute.
 * @param defaults - The link's default attributes.
 * @returns `true` when the default link style must not apply to the link.
 */
function rendersCustomMarkup(markup: unknown, defaults: Partial<dia.Link.Attributes>): boolean {
  return Boolean(markup) && defaults.attrs === defaultLinkStyle;
}

/**
 * The `ignoreDefaults` export option without the `attrs` key, for a link the
 * default link style does not apply to.
 * @param ignoreDefaults - The `ignoreDefaults` option passed to `toJSON()`.
 * @param defaults - The link's default attributes.
 * @returns The option value that still omits every default except `attrs`.
 */
function ignoreDefaultsExceptAttributes(
  ignoreDefaults: dia.Cell.ExportOptions['ignoreDefaults'],
  defaults: Partial<dia.Link.Attributes>
): boolean | string[] {
  if (ignoreDefaults === false) return false;
  // `undefined` is the `['attrs']` fallback of `dia.Cell.toJSON()`.
  const keys = ignoreDefaults === true ? Object.keys(defaults) : (ignoreDefaults ?? []);
  return keys.filter((key) => key !== 'attrs');
}

/**
 * The link class `@joint/react` registers and uses by default for every link you
 * add to the graph. Its markup has two paths, a wide transparent `wrapper` that
 * widens the pointer hit area and the visible `line`, and it mounts the
 * experimental {@link RenderLink} output into the link's root `<g>`. Extend it to
 * customize the markup or default attributes, or supply any `dia.Link` subclass
 * that implements {@link PortalHostCell} to host React content yourself.
 *
 * The default `line` and `wrapper` styling (see {@link linkStyle}) applies only
 * to the default markup. A link given a custom `markup` attribute (in its
 * attributes, its record or a subclass's `defaults()`) gets only
 * `connection: true` on its `line` and `wrapper` nodes, which draws the link
 * path into them, so your own markup does not inherit the default classes,
 * style or markers. This is decided when the link is created: changing `markup`
 * later keeps the current `attrs`, and a subclass that overrides the `markup`
 * property keeps the default styling.
 * @group MVC
 * @example
 * ```ts
 * import { LinkModel } from '@joint/react';
 *
 * const link = new LinkModel({
 *   id: 'link-1',
 *   source: { id: '1' },
 *   target: { id: '2' },
 * });
 * ```
 */
export class LinkModel<
  Attributes extends dia.Link.Attributes = dia.Link.Attributes
> extends dia.Link<Attributes> implements PortalHostCell {
  /**
   * Selector of the node in this cell's view where `@joint/react` mounts React
   * content, the link's root `<g>` (`'root'`). The markup keeps no dedicated
   * portal group so React-less links stay lean; the experimental
   * {@link RenderLink} mounts here when enabled.
   */
  portalSelector = 'root';

  /**
   * Markup with two paths: a wide, transparent `wrapper` that widens the pointer
   * hit area, and the visible `line`. React content (if any) mounts into the
   * link's root `<g>` via {@link RenderLink}.
   */
  markup: dia.MarkupJSON = [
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
  ];

  /**
   * Records whether the link is created with a custom `markup`, before
   * {@link LinkModel.defaults} is read.
   * @param attributes - The attributes the link is created with.
   */
  preinitialize(attributes?: Attributes): void {
    // The defaults of LinkModel itself carry no markup: no need to read them.
    if (!attributes?.markup && this.defaults === LinkModel.prototype.defaults) return;
    const defaults: Partial<Attributes> = util.result(this, 'defaults');
    if (rendersCustomMarkup(attributes?.markup ?? defaults.markup, defaults)) {
      linksWithCustomMarkup.add(this);
    }
  }

  /**
   * Default attributes for every LinkModel: the `'link'` type, the default link
   * styling, and an empty `data` object. The styling sets `connection: true` on
   * the `line`/`wrapper` paths, which JointJS needs to compute the link path.
   * A link created with a custom `markup` gets only `connection: true` on its
   * `line` and `wrapper` nodes, without the default styling.
   * @returns The default attributes.
   */
  defaults(): Attributes {
    const hasDefaultStyle = !linksWithCustomMarkup.has(this);
    // @ts-expect-error super.defaults is not a function in JS, but
    // `defaults` must be a function according to `joint-core/types/mvc.d.ts`.
    return {
      ...super.defaults,
      type: LINK_MODEL_TYPE,
      attrs: hasDefaultStyle ? defaultLinkStyle : customMarkupLinkAttributes,
      // Explicitly set attributes to avoid triggering `change` events.
      // See `link-mapper.ts` to see the values representing "no value"
      data: {},
    };
  }

  /**
   * Serializes the link like `dia.Cell.toJSON()`. A link with a custom `markup`
   * gets no default styling when it is created, so its `attrs` are not diffed
   * against it: attrs equal to the default styling (e.g. the `jj-link-line`
   * class or the wrapper style that `linkStyle()` produces) stay in the JSON
   * and the link is restored with them.
   * @param options - The export options.
   * @returns The JSON representation of the link.
   */
  toJSON(options?: dia.Cell.ExportOptions): ReturnType<dia.Link<Attributes>['toJSON']> {
    const markup = this.get('markup');
    if (!markup) return super.toJSON(options);
    const defaults: Partial<Attributes> = util.result(this.constructor.prototype, 'defaults');
    if (!rendersCustomMarkup(markup, defaults)) return super.toJSON(options);
    return super.toJSON({
      ...options,
      ignoreDefaults: ignoreDefaultsExceptAttributes(options?.ignoreDefaults, defaults),
    });
  }
}
