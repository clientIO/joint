import type { dia } from '@joint/core';
import React, { memo, useLayoutEffect, useRef } from 'react';
import { useLatestRef } from '../../hooks/use-latest-ref';
import { simpleScheduler } from '../../utils/scheduler';
import { warnIgnoredGraphOption } from '../../utils/dev-warnings';
import { useImperativeApi } from '../../hooks/use-imperative-api';
import { GraphStoreContext } from '../../context';
import { GraphStore } from '../../store';
import type { AutoSizeOrigin } from '../../store/measurement';
import type { ControlledSyncResult } from '../../store/graph-store';
import type { OnIncrementalCellsChange } from '../../store/graph-projection';
import type { ElementJSONInit, LinkJSONInit, CellInput } from '../../types/cell.types';
import type { LayerRecord } from '../../types/layer.types';

/** The result of a controlled sync that had nothing to apply. */
const NOTHING_TO_SYNC: ControlledSyncResult = { areCellsApplied: true, hasOutsideLayerChange: false };

/** Cells array accepted by GraphProvider. */
type ProviderCells<Element extends ElementJSONInit, Link extends LinkJSONInit> = ReadonlyArray<
  Element | Link
>;

/**
 * Props for {@link GraphProvider} — pick the graph source (existing
 * instance, initial cells, or a controlled cells array) and subscribe to changes.
 * @template Element - Shape of the element cells stored in the graph.
 * @template Link - Shape of the link cells stored in the graph.
 * @template LayerId - Union of the layer ids the diagram uses. Include the
 *   default `'cells'` layer: it always exists and `onLayersChange` reports it.
 * @expand
 * @group Types
 */
export interface GraphProviderProps<
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
  LayerId extends string = string,
> {
  /**
   * Pre-existing JointJS graph instance to use. If omitted, GraphProvider
   * creates a fresh `new dia.Graph(...)`.
   * @see [`dia.Graph`](https://docs.jointjs.com/api/dia/Graph)
   */
  readonly graph?: dia.Graph;
  /** React children rendered inside the provider, typically a `<Paper />`. */
  readonly children?: React.ReactNode;
  /**
   * Cell namespace passed to `new dia.Graph`. Your entries are merged on top of
   * the built-ins, so JointJS shapes and the `@joint/react` {@link ElementModel}
   * / {@link LinkModel} stay available even when you register custom shapes.
   *
   * Ignored when a `graph` is passed in (a dev warning is logged on mount):
   * configure that graph instead. Its namespace is used as it is, so it has to
   * contain the built-in entries too - they are merged only into a graph the
   * provider creates.
   * @default JointJS `shapes` plus the `@joint/react` cell models
   */
  readonly cellNamespace?: unknown;
  /**
   * Layer namespace passed to `new dia.Graph`, keyed by layer `type`. Your
   * entries are merged on top of the JointJS built-ins. Declare a layer with a
   * `type` you registered here to use your own `dia.GraphLayer` subclass, and
   * register its view as `<type>View` in the `<Paper>` `layerViewNamespace`
   * (JointJS resolves layer views by that name).
   *
   * Ignored when a `graph` is passed in (a dev warning is logged on mount):
   * set the `layerNamespace` option of that graph instead.
   * @default JointJS built-in layer models
   */
  readonly layerNamespace?: unknown;
  /**
   * Base model class used for every cell the graph constructs from JSON. Maps to
   * the (deprecated) `cellModel` option of `dia.Graph`; prefer `cellNamespace`,
   * which registers shapes by `type` and supports per-type model classes.
   *
   * Ignored when a `graph` is passed in (a dev warning is logged on mount):
   * set the `cellModel` option of that graph instead.
   * @see [`dia.Graph`](https://docs.jointjs.com/api/dia/Graph)
   */
  readonly cellModel?: typeof dia.Cell;
  /**
   * Reference point that stays fixed when an auto-sized element's measured
   * size changes (via {@link useMeasureElement}). Mirrors CSS `transform-origin` semantics.
   * - `'top-left'` (default): element grows right/down.
   * - `'center'`: element grows symmetrically, its geometric center stays put.
   *
   * Only affects measurement-driven writes. Manual `cell.resize()`, interactive
   * resize tools, and direct `cell.set('size', ...)` calls are unaffected.
   * @default 'top-left'
   */
  readonly autoSizeOrigin?: AutoSizeOrigin;
  /**
   * Geometry of the elements and their ports, used to find where a link meets
   * them. Called with the element (`model`) and the id of its port (`port`, or
   * `null` for the element itself); returns a shape from the `g` namespace of
   * `@joint/core`. An element geometry is relative to its top-left corner, a
   * port geometry is relative to the port center.
   *
   * Return `null` to use the default: the shape of a port described by the
   * `portMap` of the element (ellipse, rectangle or path), and the rectangle
   * of everything else.
   *
   * The callback runs whenever a link is updated, so keep it cheap or return
   * cached shapes. The latest callback is read on every use; links are not
   * re-rendered when it changes. Not applied to a `graph` passed in (neither
   * is the default port shape geometry): define the `getElementGeometry`
   * option of that graph instead. A dev warning is logged when both are set.
   * @example
   * ```tsx
   * import { g } from '@joint/core';
   *
   * <GraphProvider
   *   elementGeometry={({ model, port }) => {
   *     if (port !== null || model.get('data')?.shape !== 'ellipse') return null;
   *     const { width, height } = model.size();
   *     return g.Ellipse.fromRect(new g.Rect(0, 0, width, height));
   *   }}
   * />
   * ```
   * @see [`dia.Graph`](https://docs.jointjs.com/api/dia/Graph)
   */
  readonly elementGeometry?: dia.Graph.ElementGeometryCallback;
  /**
   * Pre-built `GraphStore` instance. When provided, GraphProvider does not own its lifecycle.
   * @hidden
   */
  readonly store?: GraphStore<Element, Link>;

  /**
   * Cells used to seed the graph once, at mount, for uncontrolled mode. Later
   * changes to this array are not applied. Ignored when `cells` is provided.
   * @see {@link CellInput}
   */
  readonly initialCells?: ReadonlyArray<CellInput<Element, Link>>;
  /**
   * Controlled cells array. Whenever this array changes, the graph is re-synced
   * to match it (and `initialCells` is ignored); passing the same reference on a
   * re-render does not re-sync. Pair it with `onCellsChange` to mirror user edits
   * back into your own state.
   */
  readonly cells?: ProviderCells<Element, Link>;
  /**
   * Fires after each graph change with the full, updated cells array. Use it to
   * keep external React state in sync with the graph; it is notification only
   * and does not itself write anything back into the graph.
   */
  readonly onCellsChange?: (newCells: ProviderCells<Element, Link>) => void;
  /**
   * Fires after each commit with the granular `added` / `changed` / `removed`
   * delta, so you can apply just the change to an external store (Redux, Zustand,
   * etc.). Works in both controlled and uncontrolled mode.
   * @see {@link IncrementalCellsChange}
   */
  readonly onIncrementalCellsChange?: OnIncrementalCellsChange<Element, Link>;

  /**
   * Layers to declare once, at mount, in paint order (index 0 is painted at the
   * bottom). Cells join a layer through their `layer` field. The default
   * `cells` layer always exists: omit it and it sits at the bottom, name it to
   * position it. Later changes to this array are not applied; use `layers`
   * for that, or `setLayers` / `setLayer` from {@link useGraph}.
   *
   * A cell must name a layer that exists — declared here, in `layers`, or
   * added through the graph — or joint-core throws when the cell is synced.
   * The membership field is always `layer`; a custom `config.layerAttribute`
   * is not supported by the React records.
   * @see {@link LayerRecord}
   */
  readonly initialLayers?: ReadonlyArray<LayerRecord<LayerId>>;
  /**
   * Controlled layers array, in paint order. Whenever this array changes the
   * graph's layers are reconciled to match it — added, reordered, updated, and
   * removed once empty; a layer that still holds cells is kept and a dev warning
   * names them. A new array with the same content is diffed and leaves the graph
   * untouched; passing the same reference does not re-run the diff. Pair it
   * with `onLayersChange`.
   */
  readonly layers?: ReadonlyArray<LayerRecord<LayerId>>;
  /**
   * Fires after any layer change with the full, ordered layers array —
   * including the default `cells` layer. Notification only; it writes nothing
   * back into the graph.
   */
  readonly onLayersChange?: (layers: ReadonlyArray<LayerRecord<LayerId>>) => void;
}

/**
 * Provider props normalised to the unparameterised base shape.
 *
 * Internally GraphProvider stores the `GraphStore` with default generics
 * (`ElementAttributes` / `LinkAttributes`). Each `useGraphStore<E, L>()` call
 * re-binds the generics on read, the runtime instance is the same.
 */
type GraphProviderBaseInternalProps = GraphProviderProps<ElementJSONInit, LinkJSONInit>;

/**
 * Internal base component for GraphProvider.
 *
 * Operates exclusively on the base record shape so the runtime instance can
 * flow into the unparameterised `GraphStoreContext` without a variance cast.
 * The exported {@link GraphProvider} re-types this base to the caller's `<Element,
 * Link>` parameters.
 * @param props - GraphProvider props.
 * @returns The rendered graph context provider or null while loading.
 */
function GraphBase(props: Readonly<GraphProviderBaseInternalProps>): React.ReactNode {
  const {
    children,
    store,
    onIncrementalCellsChange,
    onCellsChange,
    graph,
    cellNamespace,
    layerNamespace,
    cellModel,
    autoSizeOrigin,
    elementGeometry,
    initialCells,
    cells,
    initialLayers,
    layers,
    onLayersChange,
  } = props;

  const isControlled = !!cells;
  const hasControlledLayers = !!layers;
  const onLayersChangeRef = useLatestRef(onLayersChange);
  const layersRef = useLatestRef(layers);
  const cellsRef = useLatestRef(cells);
  const elementGeometryRef = useLatestRef(elementGeometry);
  const lastAppliedCellsRef = useRef<typeof cells>(undefined);
  // Layers are re-reconciled only when their reference changes, so a drag frame
  // in controlled mode does zero layer work. Cleared on a graph-origin change so
  // a parent that ignores it still gets its array re-applied on the next commit.
  const lastAppliedLayersRef = useRef<typeof layers>(undefined);
  // The store the two refs above describe; a new store invalidates them.
  const appliedStoreRef = useRef<GraphStore<ElementJSONInit, LinkJSONInit> | null>(null);

  // `initialCells` seed the graph once. A dev-server Fast Refresh re-runs the
  // mount effect below (destroying and re-creating the store) while this ref
  // survives, so an external `graph` is adopted as it is instead of being
  // re-seeded — the user's runtime edits stay. An internally created graph was
  // cleared by `destroy()` and has to be seeded again.
  const hasSeededExternalGraphRef = useRef(false);

  const { instance, ref } = useImperativeApi<GraphStore<ElementJSONInit, LinkJSONInit>>(
    {
      onLoad() {
        const shouldSeed = !graph || !hasSeededExternalGraphRef.current;
        hasSeededExternalGraphRef.current = !!graph;
        // With a `store`, the store's graph is used and the `graph` prop is not the reason.
        if (graph && !store) {
          if (cellNamespace !== undefined) warnIgnoredGraphOption('cellNamespace');
          if (layerNamespace !== undefined) warnIgnoredGraphOption('layerNamespace');
          if (cellModel !== undefined) warnIgnoredGraphOption('cellModel');
          if (elementGeometry !== undefined) warnIgnoredGraphOption('elementGeometry', 'getElementGeometry');
        }
        const graphStore =
          store ??
          new GraphStore<ElementJSONInit, LinkJSONInit>({
            graph,
            cellNamespace,
            layerNamespace,
            cellModel,
            initialCells: shouldSeed ? (cells ?? initialCells ?? []) : undefined,
            initialLayers: shouldSeed ? (layers ?? initialLayers) : undefined,
            autoSizeOrigin,
            elementGeometry: (params) => elementGeometryRef.current?.(params) ?? null,
          });
        // Subscribe before the ready render exposes children: their layout effects
        // run before this provider's effects and may already change the layers.
        const { syncControlled, graphProjection } = graphStore;
        let isActive = true;
        // One closure per ownership lifetime lets the scheduler dedupe a burst.
        const revert = () => {
          const controlledLayers = layersRef.current;
          if (!isActive || !controlledLayers) return;
          // Controlled cells skipped by a superseded sync are re-applied with the layers.
          const skippedCells = lastAppliedCellsRef.current === undefined ? cellsRef.current : undefined;
          const result = syncControlled(skippedCells, controlledLayers);
          if (!result.areCellsApplied) return;
          if (!result.hasOutsideLayerChange) lastAppliedLayersRef.current = controlledLayers;
          if (skippedCells) lastAppliedCellsRef.current = skippedCells;
        };
        // The parent's own controlled sync is not echoed here.
        const unsubscribeLayers = graphProjection.layers.subscribeToOutsideChanges(() => {
          lastAppliedLayersRef.current = undefined;
          const handler = onLayersChangeRef.current;
          if (handler) {
            handler(graphProjection.layers.getSnapshot());
            return;
          }
          // Defer controlled reverts rather than re-entering the notification loop.
          simpleScheduler(revert);
        });
        return {
          cleanup() {
            // The provider owns the subscription even when it adopts a store.
            // A queued revert must never mutate an external graph after teardown.
            isActive = false;
            unsubscribeLayers();
            if (store) return;
            graphStore.destroy(!!graph);
          },
          instance: graphStore,
        };
      },
    },
    []
  );

  // Keyed on the store INSTANCE (not a ready boolean): when the store is
  // re-created while mounted (e.g. a Fast Refresh re-runs the mount effect),
  // the fresh instance must be re-wired and, in controlled mode, re-seeded
  // from the current `cells`.
  useLayoutEffect(() => {
    // In the commit that re-creates the store, `instance` is still the
    // destroyed one (its state lands next render) while `ref` already holds the
    // new one: skip, the re-render wires the live store.
    if (!instance || instance !== ref.current) return;
    const { setOnIncrementalCellsChange, syncControlled, graphProjection } = instance;
    // A re-created store has seen none of the controlled arrays: re-seed it in full.
    if (appliedStoreRef.current !== instance) {
      appliedStoreRef.current = instance;
      lastAppliedCellsRef.current = undefined;
      lastAppliedLayersRef.current = undefined;
    }
    /** The controlled layers, or `undefined` when the same reference was already applied. */
    const layersToApply = () =>
      hasControlledLayers && layers !== lastAppliedLayersRef.current ? layers : undefined;
    setOnIncrementalCellsChange((changeSet) => {
      onIncrementalCellsChange?.(changeSet);
      if (onCellsChange) {
        onCellsChange(graphProjection.cells.getSnapshot());
        return;
      }
      if (isControlled) {
        // Same React-origin apply as the effect below, recorded so the next
        // commit skips what landed.
        const nextLayers = layersToApply();
        const result = syncControlled(cells, nextLayers);
        if (!result.areCellsApplied) {
          lastAppliedCellsRef.current = undefined;
          lastAppliedLayersRef.current = undefined;
        } else if (nextLayers && !result.hasOutsideLayerChange) {
          lastAppliedLayersRef.current = nextLayers;
        }
      }
    });
    // Controlled layers ride along with controlled cells in ONE commit: joint-core
    // throws on a cell naming a layer that does not exist yet, and refuses to
    // remove a layer until its cells are gone — so the two cannot be applied by
    // separate effects. When the cells reference is unchanged nothing can have
    // left a layer, so a layers-only change skips the O(n) cells diff.
    if (isControlled) {
      const nextLayers = layersToApply();
      const cellsToApply = cells === lastAppliedCellsRef.current ? undefined : (cells ?? []);
      const result =
        cellsToApply || nextLayers ? syncControlled(cellsToApply, nextLayers) : NOTHING_TO_SYNC;
      // A graph listener may replace the layers midway: record only what
      // landed, so the next commit or revert re-applies the rest.
      lastAppliedCellsRef.current = result.areCellsApplied ? cells : undefined;
      lastAppliedLayersRef.current =
        result.areCellsApplied && !result.hasOutsideLayerChange ? layers : undefined;
    }
  }, [
    instance,
    onIncrementalCellsChange,
    onCellsChange,
    ref,
    isControlled,
    hasControlledLayers,
    cells,
    layers,
  ]);

  // With uncontrolled cells nothing else applies controlled layers, so do it here.
  useLayoutEffect(() => {
    if (!instance || instance !== ref.current || isControlled || !hasControlledLayers) return;
    const { hasOutsideLayerChange } = instance.syncControlled(undefined, layers);
    lastAppliedLayersRef.current = hasOutsideLayerChange ? undefined : layers;
  }, [instance, ref, isControlled, hasControlledLayers, layers]);

  if (!instance) {
    return null;
  }

  return <GraphStoreContext.Provider value={instance}>{children}</GraphStoreContext.Provider>;
}

/**
 * Creates (or adopts) a JointJS graph and shares it with every `<Paper>` and
 * graph hook rendered inside it. Mount it near the root of your diagram: hooks
 * like {@link useGraph}, {@link useCells}, and {@link useCell} read the graph
 * from its context and throw when used outside a provider.
 *
 * It works in three modes, depending on which props you pass: pass
 * `initialCells` to let JointJS own the graph after mount (uncontrolled), pass
 * `cells` + `onCellsChange` to drive the graph from React state (controlled), or
 * pass `onIncrementalCellsChange` to forward deltas to an external store.
 * @example Uncontrolled — seed once, JointJS owns the graph
 * ```tsx
 * import { GraphProvider, Paper } from '@joint/react';
 *
 * // `renderElement` receives the element's `data` slice only — not its
 * // geometry. Read position/size with the context hooks (e.g. useCell) when
 * // you need them.
 * <GraphProvider
 *   initialCells={[{ id: '1', type: 'element', position: { x: 20, y: 20 }, size: { width: 80, height: 40 }, data: { label: 'A' } }]}
 * >
 *   <Paper renderElement={(data) => <rect width={80} height={40} rx={4} fill="#4763ff" />} />
 * </GraphProvider>
 * ```
 * @example Controlled — React state owns the cells
 * ```tsx
 * import { useState } from 'react';
 * import { GraphProvider, Paper, type CellRecord } from '@joint/react';
 *
 * const [cells, setCells] = useState<readonly CellRecord[]>([]);
 * <GraphProvider cells={cells} onCellsChange={setCells}>
 *   <Paper />
 * </GraphProvider>
 * ```
 * @example Incremental — forward deltas to an external store
 * ```tsx
 * import { GraphProvider, Paper } from '@joint/react';
 *
 * <GraphProvider
 *   onIncrementalCellsChange={(delta) => {
 *     // forward the { added, changed, removed } delta to your external store
 *     store.apply(delta);
 *   }}
 * >
 *   <Paper />
 * </GraphProvider>
 * ```
 * @example Layers — declare paint order once, or control it from state
 * ```tsx
 * import { useState } from 'react';
 * import { GraphProvider, Paper, type LayerRecord } from '@joint/react';
 *
 * type LayerId = 'background' | 'cells' | 'notes';
 * const [layers, setLayers] = useState<ReadonlyArray<LayerRecord<LayerId>>>([
 *   { id: 'background' },
 *   { id: 'cells' },
 *   { id: 'notes' },
 * ]);
 * // Cells join a layer through their `layer` field: { id: 'n1', type: 'element', layer: 'notes' }
 * <GraphProvider layers={layers} onLayersChange={setLayers} initialCells={cells}>
 *   <Paper />
 * </GraphProvider>
 * ```
 * @see {@link GraphProviderProps} for the full list of props.
 * @group Components
 */
export const GraphProvider = memo(GraphBase) as <
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
  LayerId extends string = string,
>(
  props: GraphProviderProps<Element, Link, LayerId>
) => ReturnType<typeof GraphBase>;
