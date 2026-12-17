import { mvc, type dia } from '@joint/core';
import type { IncrementalChange } from '../state/incremental.types';
import { simpleScheduler } from '../utils/scheduler';
import type { ElementJSONInit, LinkJSONInit, CellId } from '../types/cell.types';
import { mapCellToAttributes } from '../state/data-mapping/cell-mapper';
import type { LayerRecord } from '../types/layer.types';
import {
  assertLayerRecords,
  createMissingLayers,
  reconcileLayers,
  removeEmptyLayers,
  retryEmptyLayerRemovals,
} from './layers';
import { isRecord } from '../utils/is';

/** Custom graph event signalling a layout-only update (position/size/angle change). */
export const LAYOUT_UPDATE_EVENT = 'layout:update';

/**
 * Batch option flag (passed to `graph.startBatch(name, opt)`) marking a batch
 * whose container commits should be **deferred** and flushed once on close —
 * how {@link useGraphTransaction} coalesces many edits into one React update.
 *
 * Deferral is opt-in per batch via this flag, NOT the batch name: plain batches
 * (interactive drags, `auto-size`, layout) still commit live, so reactive
 * readers and overlays follow the element in real time.
 */
export const DEFER_COMMIT_BATCH_OPTION = 'reactDeferCommit';

/**
 * Options for applying a React-driven cells snapshot to the graph.
 *
 * A single unified `cells` stream replaces the earlier `elements` / `links`
 * split. Each record is routed internally by `type`:
 *  - {@link ELEMENT_MODEL_TYPE} → mapped via the element mapper
 *  - {@link LINK_MODEL_TYPE} → mapped via the link mapper
 *  - anything else → passed through as raw attributes
 */
export interface UpdateGraphOptions<
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
> {
  /** Cell records to sync. If omitted, the current graph cells are preserved untouched. */
  readonly cells?: ReadonlyArray<Element | Link>;
  /**
   * Layers to reconcile, in paint order. Applied before the cells (so a cell
   * may name a layer declared in the same commit) and pruned after them (so a
   * layer emptied in the same commit is removed in it). Omitted → untouched.
   */
  readonly layers?: readonly LayerRecord[];
  readonly flag?: 'updateFromReact';
  /**
   * Whether this is GraphProvider's controlled sync, whose layer writes are
   * the parent's own declaration rather than an outside change.
   */
  readonly isControlledSync?: boolean;
  /** Extra options forwarded verbatim into the `graph.syncCells` event opt. */
  readonly metadata?: Record<string, unknown>;
}

/**
 * Ids of the cells that were synced to the graph during an `updateGraph` call.
 * Returned so callers can iterate them once instead of re-walking the user input.
 */
export interface UpdateGraphResult {
  /** Empty when no `cells` were provided in the update. */
  readonly cellIds: readonly CellId[];
  /** Whether a layer kept by an earlier declaration was pruned by this update. */
  readonly hasRemovedPendingLayer: boolean;
  /**
   * Whether the cells were not synced: a newer layers declaration, applied by
   * a graph listener midway, dropped a layer they name.
   */
  readonly areCellsSkipped: boolean;
}

interface OnChangeOptions {
  readonly changes: Map<CellId, IncrementalChange<dia.Cell>>;
  readonly isInsideBatch: boolean;
  /** Skip the container commit; the open batch flushes it once, on close. */
  readonly deferCommit: boolean;
  /**
   * The changes are a full bulk `reset`: `changes` holds every surviving cell
   * as an `add`, so the consumer must prune any container cell not present here
   * (a `reset` emits no per-cell `remove` events for the cells it drops).
   */
  readonly isReset?: boolean;
}

interface Options {
  readonly graph: dia.Graph;
  readonly onChanges: (options: OnChangeOptions) => void;
  /** Fired synchronously after any graph-origin layer add / remove / change / reorder. */
  readonly onLayersChange?: () => void;
}

interface JointJSEventOptions {
  readonly isUpdateFromReact?: boolean;
  readonly [key: string]: unknown;
}

/**
 * True when a graph event's trailing `opt` argument carries the React-origin
 * tag. Layer events pass `opt` at differing positions, so callers hand in
 * whatever came last.
 * @param eventOptions - The last argument of a graph event.
 */
function isReactOrigin(eventOptions: unknown): boolean {
  return isRecord(eventOptions) && eventOptions.isUpdateFromReact === true;
}

/**
 * The first cell naming a layer that neither the graph nor the declared
 * `layers` provide, with that layer id. O(n) property reads; the layer lookup
 * is a Map hit.
 * @param graph - The target graph.
 * @param cells - The records about to be synced.
 * @param layers - Layers declared in the same commit, if any.
 */
function findCellWithMissingLayer(
  graph: dia.Graph,
  cells: ReadonlyArray<ElementJSONInit | LinkJSONInit>,
  layers?: readonly LayerRecord[]
): { readonly cell: ElementJSONInit | LinkJSONInit; readonly layer: string } | undefined {
  for (const cell of cells) {
    // Resolved as joint-core does: an empty `layer`, or any layer on a graph
    // that ignores layers, means the default layer.
    const layer = graph.getCellLayerId(cell);
    if (graph.hasLayer(layer)) continue;
    if (layers?.some((record) => record.id === layer)) continue;
    return { cell, layer };
  }
  return undefined;
}

/**
 * Throws when a cell names a layer that neither the graph nor the declared
 * `layers` provide.
 * @param graph - The target graph.
 * @param cells - The records about to be synced.
 * @param layers - Layers declared in the same commit, if any.
 */
function assertLayersExist(
  graph: dia.Graph,
  cells: ReadonlyArray<ElementJSONInit | LinkJSONInit>,
  layers: readonly LayerRecord[] | undefined
): void {
  const missing = findCellWithMissingLayer(graph, cells, layers);
  if (!missing) return;
  throw new Error(
    `GraphProvider: cell "${String(missing.cell.id)}" names layer "${missing.layer}", which does not exist. ` +
      'Declare it in `layers` / `initialLayers`, or add it to the graph first.'
  );
}

/**
 * Sets up listeners for JointJS graph mutations and translates them into incremental change events.
 * Batching is always on: layout changes are immediate, data changes fire on batch:stop.
 * @param options - Graph listener configuration.
 * @returns Controller exposing updateGraph and destroy.
 */
export function graphChanges(options: Options) {
  const { graph, onLayersChange } = options;
  const changes = new Map<CellId, IncrementalChange<dia.Cell>>();

  let batchDepth = 0;
  let deferDepth = 0;
  let pendingLayerRemovals = new Set<string>();
  let isDestroyed = false;
  const pendingRemovalOptions = { isUpdateFromReact: true };

  /** True while a {@link DEFER_COMMIT_BATCH_OPTION} batch is open — commits are deferred. */
  function isDeferring() {
    return deferDepth > 0;
  }

  // Run after the native edit and projection commit: during a layer move,
  // the source collection can be empty before the destination is populated.
  // One identity dedupes a burst; only previously retained ids are inspected.
  const retryPendingLayers = () => {
    if (isDestroyed || isInsideBatch() || pendingLayerRemovals.size === 0) return;
    const pending = pendingLayerRemovals;
    const isCurrent = () => !isDestroyed && pendingLayerRemovals === pending;
    let isBatchStarted = false;
    const removed = retryEmptyLayerRemovals(
      graph,
      pending,
      pendingRemovalOptions,
      () => {
        graph.startBatch('updateFromReact', pendingRemovalOptions);
        isBatchStarted = true;
      },
      isCurrent
    );
    if (isBatchStarted) graph.stopBatch('updateFromReact', pendingRemovalOptions);
    if (removed && !isDestroyed) onLayersChange?.();
  };

  /**
   * Schedules onChanges to fire on next tick.
   * @param data - Change options to pass to the handler.
   */
  function onChanges(data: OnChangeOptions) {
    simpleScheduler(() => {
      options.onChanges(data);
    });
  }

  /**
   * Returns true when inside a batch operation.
   * @returns true when inside a JointJS batch operation.
   */
  function isInsideBatch() {
    return batchDepth > 0;
  }

  /**
   * Records a cell change and notifies the change handler.
   * @param cell - The cell that changed.
   * @param type - Kind of change.
   * @param sync - Notify synchronously instead of coalescing onto a microtask.
   *   Used for `data` edits (`setCellData` / `useSetCell`) so a controlled
   *   input bound to cell data updates in the same tick as the keystroke —
   *   otherwise its caret jumps to the end. High-frequency changes (drags, bulk)
   *   stay coalesced.
   */
  function onCellEvent(cell: dia.Cell, type: 'change' | 'add' | 'remove', sync = false) {
    changes.set(cell.id, { type, data: cell });
    if (sync) {
      options.onChanges({ changes, isInsideBatch: false, deferCommit: isDeferring() });
    } else {
      onChanges({ changes, isInsideBatch: isInsideBatch(), deferCommit: isDeferring() });
    }
    if (pendingLayerRemovals.size > 0) simpleScheduler(retryPendingLayers);
  }

  /**
   * Syncs a React cells snapshot into the graph. Returns the synced ids for the
   * caller's container diff; empty when there was nothing to sync.
   * @param cells - The records to sync, or `undefined` to leave cells untouched.
   * @param syncOptions - Forwarded as the `graph.syncCells` opt.
   */
  function syncCellsFromReact(
    cells: ReadonlyArray<ElementJSONInit | LinkJSONInit> | undefined,
    syncOptions: Record<string, unknown>
  ): readonly CellId[] {
    if (!cells) return [];

    const cellIds: CellId[] = [];
    const cellsToSync: dia.Cell.JSONInit[] = [];
    for (const cell of cells) {
      // Cells without an id are valid input — JointJS will assign one — but
      // they cannot be tracked in `cellIds` (which is used for diffing).
      if (cell.id !== undefined) cellIds.push(cell.id);
      cellsToSync.push(mapCellToAttributes(cell, graph));
    }
    graph.syncCells(cellsToSync, { ...syncOptions, remove: true });
    return cellIds;
  }

  /** Prunes only the declaration that still owns this completed cells sync. */
  function pruneLayersAfterSync(
    layers: readonly LayerRecord[] | undefined,
    hasCells: boolean,
    pending: Set<string>,
    isCurrent: (() => boolean) | undefined,
    syncOptions: Record<string, unknown>
  ): boolean {
    if (!isCurrent?.()) return false;
    if (layers) {
      const retained = removeEmptyLayers(graph, layers, syncOptions, isCurrent);
      if (isCurrent()) pendingLayerRemovals = retained;
      return false;
    }
    if (!hasCells || pending.size === 0) return false;
    return retryEmptyLayerRemovals(graph, pending, syncOptions, undefined, isCurrent);
  }

  const controller = new mvc.Listener();

  controller.listenTo(
    graph,
    'change',
    (cell: dia.Cell, { isUpdateFromReact }: JointJSEventOptions) => {
      if (isUpdateFromReact) return;
      // A `data` edit must notify synchronously (controlled inputs keep their
      // caret); layout/other changes (drags) stay coalesced. Always coalesce
      // inside a batch (a drag or a bulk op groups many changes).
      const sync = cell.hasChanged('data') && !isInsideBatch();
      onCellEvent(cell, 'change', sync);
    }
  );
  controller.listenTo(
    graph,
    'add',
    (
      cell: dia.Cell,
      _collection: mvc.Collection<dia.Cell>,
      { isUpdateFromReact }: JointJSEventOptions
    ) => {
      if (isUpdateFromReact) return;
      onCellEvent(cell, 'add');
    }
  );
  controller.listenTo(
    graph,
    'remove',
    (
      cell: dia.Cell,
      _collection: mvc.Collection<dia.Cell>,
      { isUpdateFromReact }: JointJSEventOptions
    ) => {
      if (isUpdateFromReact) return;
      onCellEvent(cell, 'remove');
    }
  );
  controller.listenTo(
    graph,
    'reset',
    (_collection: mvc.Collection<dia.Cell>, eventOptions: JointJSEventOptions = {}) => {
      if (eventOptions.isUpdateFromReact) return;
      changes.clear();
      // The reset event carries only the default layer's collection for
      // backwards compatibility; the snapshot must include every layer.
      for (const cell of graph.getCells()) {
        changes.set(cell.id, { type: 'add', data: cell });
      }
      // `fromJSON` resets layers too, and joint-core does not forward
      // `layers:reset` to the graph — the cell `reset` is the only signal.
      // Layers first: publishing the cells notifies a controlled provider,
      // which re-applies its arrays at once; it must already know the layers
      // changed, or it re-applies cells onto layers the reset took away.
      onLayersChange?.();
      // Bypass the simpleScheduler wrapper used for normal cell events.
      // `reset` is a one-shot bulk operation and callers (e.g. GraphStore
      // constructor) expect the cells container to be observable
      // synchronously after `graph.resetCells(...)` returns.
      options.onChanges({
        changes,
        isInsideBatch: isInsideBatch(),
        deferCommit: isDeferring(),
        isReset: true,
      });
      if (pendingLayerRemovals.size > 0) simpleScheduler(retryPendingLayers);
    }
  );

  controller.listenTo(graph, LAYOUT_UPDATE_EVENT, ({ changes: layoutChanges }) => {
    onChanges({ changes: layoutChanges, isInsideBatch: true, deferCommit: isDeferring() });
  });

  if (onLayersChange) {
    // Synchronous, not coalesced: a graph-origin layer change followed by a
    // synchronous React commit (flushSync) would otherwise be re-read under the
    // React-origin guard and lost. The read is O(L) and returns the same
    // snapshot when nothing changed, and React-origin bursts are already
    // filtered here, so a graph-origin burst costs a few tiny reads.
    const scheduleLayersChange = (...args: unknown[]) => {
      const eventOptions = args.at(-1);
      if (isReactOrigin(eventOptions)) return;
      onLayersChange();
    };
    controller.listenTo(
      graph,
      'layer:add layer:remove layer:change layers:sort layer:default',
      scheduleLayersChange
    );
  }

  // Always-on batch tracking. A batch flagged with DEFER_COMMIT_BATCH_OPTION
  // defers its container commits until it closes, so a burst of edits (sync or
  // async) flushes as a single React update. Plain batches commit live.
  controller.listenTo(graph, 'batch:start', (batchOptions: JointJSEventOptions = {}) => {
    batchDepth += 1;
    if (batchOptions[DEFER_COMMIT_BATCH_OPTION]) deferDepth += 1;
  });

  controller.listenTo(graph, 'batch:stop', (batchOptions: JointJSEventOptions = {}) => {
    batchDepth -= 1;
    // Decrement before flushing so the deferring batch's own close commits.
    if (batchOptions[DEFER_COMMIT_BATCH_OPTION] && deferDepth > 0) deferDepth -= 1;
    if (batchDepth > 0) return;
    // A React-origin batch has nothing to deliver itself (its own events are
    // skipped), unless a graph listener made untagged cell changes inside it.
    if (batchOptions.isUpdateFromReact && changes.size === 0) return;
    onChanges({ changes, isInsideBatch: false, deferCommit: isDeferring() });
    if (pendingLayerRemovals.size > 0) simpleScheduler(retryPendingLayers);
  });

  return {
    destroy() {
      isDestroyed = true;
      pendingLayerRemovals.clear();
      controller.stopListening();
    },

    updateGraph<
      Element extends ElementJSONInit = ElementJSONInit,
      Link extends LinkJSONInit = LinkJSONInit,
    >(update: UpdateGraphOptions<Element, Link>): UpdateGraphResult {
      const { cells, layers, flag, metadata } = update;
      // Spread metadata first so the required sync flags always win.
      const syncOptions = { ...metadata, isUpdateFromReact: flag === 'updateFromReact' };

      // Tagged batch: every event inside it carries the React-origin flag, so
      // `batch:stop` schedules no redundant (empty) change pass for it.
      // Reject before any batch opens: joint-core throws on an invalid layer
      // record and on a cell naming a layer that does not exist, and a throw
      // inside the batch would leave the graph reported as "inside a batch" for
      // every later change. New layers are constructed here too, so a throwing
      // layer constructor also fails before any write. What can still throw
      // inside the batch is what joint-core's own `syncCells` leaves open too:
      // an unknown cell type and a throwing graph listener.
      if (layers) assertLayerRecords(graph, layers);
      if (cells) assertLayersExist(graph, cells, layers);
      const createdLayers = layers ? createMissingLayers(graph, layers, syncOptions) : undefined;

      // A valid declaration owns pruning before any public mutation event.
      // Nested declarations replace this identity; invalid input never does.
      if (layers) pendingLayerRemovals = new Set<string>();
      const pending = pendingLayerRemovals;
      const isCurrent = layers || pending.size > 0
        ? () => !isDestroyed && pendingLayerRemovals === pending
        : undefined;

      graph.startBatch('updateFromReact', syncOptions);
      // Layers first: a cell may name a layer declared in this same commit.
      if (layers && isCurrent) {
        reconcileLayers(graph, layers, syncOptions, createdLayers, isCurrent);
        // A graph listener applied a newer declaration meanwhile. It owns the
        // layers now; the cells still land unless they name a layer it did not
        // keep, which joint-core would throw on inside the batch.
        if (!isCurrent() && cells && findCellWithMissingLayer(graph, cells)) {
          graph.stopBatch('updateFromReact', syncOptions);
          return { cellIds: [], hasRemovedPendingLayer: false, areCellsSkipped: true };
        }
      }
      const cellIds = syncCellsFromReact(cells, syncOptions);
      // Layers last: joint-core refuses to remove a non-empty layer, so prune
      // only after the cells that left it are gone.
      const hasRemovedPendingLayer = pruneLayersAfterSync(
        layers,
        Boolean(cells),
        pending,
        isCurrent,
        syncOptions
      );
      graph.stopBatch('updateFromReact', syncOptions);
      // Superseded: these cells may have emptied a layer the newer declaration
      // keeps pending, and their tagged events schedule no retry.
      if (isCurrent && !isCurrent() && pendingLayerRemovals.size > 0) {
        simpleScheduler(retryPendingLayers);
      }
      return { cellIds, hasRemovedPendingLayer, areCellsSkipped: false };
    },
  };
}
