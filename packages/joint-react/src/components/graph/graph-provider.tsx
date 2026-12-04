import type { dia } from '@joint/core';
import React, { useLayoutEffect, useRef } from 'react';
import { useImperativeApi } from '../../hooks/use-imperative-api';
import { GraphStoreContext } from '../../context';
import { GraphStore } from '../../store';
import type { AutoSizeOrigin } from '../../store/measurement';
import type {
  IncrementalCellsChange,
  OnIncrementalCellsChange,
} from '../../store/graph-projection';
import type { ElementJSONInit, LinkJSONInit, CellInput } from '../../types/cell.types';

/**
 * Folds `next` into the changes a hidden provider holds back for its reveal, as
 * the one change set the consumer would have needed. A cell added and removed
 * while hidden is not reported at all; a cell the consumer already had that is
 * removed and added again is reported as changed.
 * @param pending - The changes held so far, or `null` for none.
 * @param next - The change set the store just reported.
 * @returns The merged change set (`pending`, updated, when there was one).
 */
function mergeIncrementalChanges(
  pending: IncrementalCellsChange | null,
  next: IncrementalCellsChange
): IncrementalCellsChange {
  const merged = pending ?? { added: new Map(), changed: new Map(), removed: new Set() };
  for (const id of next.removed) {
    // Only a cell added while hidden is unknown to the consumer.
    if (merged.added.delete(id)) continue;
    merged.changed.delete(id);
    merged.removed.add(id);
  }
  for (const [id, cell] of next.added) {
    if (merged.removed.delete(id)) merged.changed.set(id, cell);
    else merged.added.set(id, cell);
  }
  for (const [id, cell] of next.changed) {
    if (merged.added.has(id)) merged.added.set(id, cell);
    else merged.changed.set(id, cell);
  }
  return merged;
}

/**
 * Whether a change set holds anything; cells added and removed while hidden
 * merge into an empty one.
 * @param change - The change set to check.
 * @returns `true` when any cell was added, changed or removed.
 */
function hasAnyCellChange(change: IncrementalCellsChange): boolean {
  return change.added.size > 0 || change.changed.size > 0 || change.removed.size > 0;
}

/** Cells array accepted by GraphProvider. */
type ProviderCells<Element extends ElementJSONInit, Link extends LinkJSONInit> = ReadonlyArray<
  Element | Link
>;

/**
 * Props for {@link GraphProvider} — pick the graph source (existing
 * instance, initial cells, or a controlled cells array) and subscribe to changes.
 * @template Element - Shape of the element cells stored in the graph.
 * @template Link - Shape of the link cells stored in the graph.
 * @expand
 * @group Types
 */
export interface GraphProviderProps<
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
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
   * @default JointJS `shapes` plus the `@joint/react` cell models
   */
  readonly cellNamespace?: unknown;
  /**
   * Base model class used for every cell the graph constructs from JSON. Maps to
   * the (deprecated) `cellModel` option of `dia.Graph`; prefer `cellNamespace`,
   * which registers shapes by `type` and supports per-type model classes.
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
    cellModel,
    autoSizeOrigin,
    initialCells,
    cells,
  } = props;

  const isControlled = !!cells;

  // `initialCells` seed the graph once. When the store is re-created while this
  // ref survives (an `<Activity>` that hides and shows the provider disposes
  // it), the new store adopts the graph seeded before — external or created
  // here — as it is, so the user's runtime edits stay.
  const seededGraphRef = useRef<dia.Graph | null>(null);
  // False from the moment the provider is hidden or unmounted. The store
  // outlives that (a hide keeps it; an unmount disposes it only in the passive
  // phase, see `useImperativeApi`) and keeps listening to the graph. Until the
  // provider is shown again, its callbacks are not called and it writes no
  // controlled cells into the graph, so a provider swapped in on the same graph
  // is left alone.
  const isAttachedRef = useRef(false);
  // The controlled `cells` last written into the graph, and the store they were
  // written through. Re-applying the same array on a re-run of the wiring effect
  // (a StrictMode replay, a new callback identity) would write it over edits the
  // parent was just told about through `onCellsChange`.
  const lastAppliedCellsRef = useRef<typeof cells>(undefined);
  const appliedStoreRef = useRef<GraphStore<ElementJSONInit, LinkJSONInit> | null>(null);
  // Cell changes the store reported while the provider was hidden, delivered
  // once it is shown again. An unmounted provider drops them with its refs.
  const hiddenChangesRef = useRef<IncrementalCellsChange | null>(null);
  useLayoutEffect(() => {
    isAttachedRef.current = true;
    return () => {
      isAttachedRef.current = false;
    };
  }, []);

  const { instance, ref } = useImperativeApi<GraphStore<ElementJSONInit, LinkJSONInit>>(
    {
      onLoad() {
        const seededGraph = seededGraphRef.current;
        const graphStore =
          store ??
          new GraphStore<ElementJSONInit, LinkJSONInit>({
            graph: graph ?? seededGraph ?? undefined,
            cellNamespace,
            cellModel,
            initialCells: seededGraph ? undefined : (cells ?? initialCells ?? []),
            autoSizeOrigin,
          });
        seededGraphRef.current = graphStore.graph;
        return {
          cleanup() {
            // What was held back describes this store; a re-created one reads
            // the graph as it is.
            hiddenChangesRef.current = null;
            if (store) return;
            // Never clear the graph: a re-created store adopts it (see
            // `seededGraphRef`); after a real unmount it is left to the GC.
            graphStore.destroy(true);
          },
          instance: graphStore,
        };
      },
    },
    []
  );

  // Keyed on the store INSTANCE (not a ready boolean): when the store is
  // re-created while mounted (an `<Activity>` hides and shows the provider),
  // the fresh instance must be re-wired and, in controlled mode, re-synced
  // from the current `cells`.
  useLayoutEffect(() => {
    // In the commit that re-creates the store, `instance` is still the
    // destroyed one (its state lands next render) while `ref` already holds the
    // new one: skip, the re-render wires the live store.
    if (!instance || instance !== ref.current) return;
    const applyCells = (cellsToApply: NonNullable<typeof cells>) => {
      instance.applyControlled(cellsToApply);
      appliedStoreRef.current = instance;
      lastAppliedCellsRef.current = cellsToApply;
    };
    const deliverChanges = (changeSet: IncrementalCellsChange) => {
      onIncrementalCellsChange?.(changeSet);
      if (onCellsChange) {
        onCellsChange([...instance.graphProjection.cells.getAll()]);
        return;
      }
      if (isControlled) {
        applyCells(cells ?? []);
      }
    };
    instance.setOnIncrementalCellsChange((changeSet) => {
      if (isAttachedRef.current) {
        deliverChanges(changeSet);
        return;
      }
      // The store clears its change set after this call: keep a merged copy.
      hiddenChangesRef.current = mergeIncrementalChanges(hiddenChangesRef.current, changeSet);
    });
    // This effect re-runs when the provider is shown again, after the attach.
    const hiddenChanges = hiddenChangesRef.current;
    if (hiddenChanges) {
      hiddenChangesRef.current = null;
      if (hasAnyCellChange(hiddenChanges)) deliverChanges(hiddenChanges);
    }
    // A re-created store has seen none of the controlled cells.
    const hasAppliedCells =
      appliedStoreRef.current === instance && lastAppliedCellsRef.current === cells;
    if (isControlled && !hasAppliedCells) {
      applyCells(cells ?? []);
    }
  }, [instance, onIncrementalCellsChange, onCellsChange, ref, isControlled, cells]);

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
 * @see {@link GraphProviderProps} for the full list of props.
 * @group Components
 */
export const GraphProvider = GraphBase as <
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
>(
  props: GraphProviderProps<Element, Link>
) => ReturnType<typeof GraphBase>;
