import { mvc, type dia } from '@joint/core';
import type { IncrementalChange } from '../state/incremental.types';
import { simpleScheduler } from '../utils/scheduler';
import type { ElementJSONInit, LinkJSONInit, CellId } from '../types/cell.types';
import { mapCellToAttributes } from '../state/data-mapping';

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
  readonly flag?: 'updateFromReact';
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
}

interface JointJSEventOptions {
  readonly isUpdateFromReact?: boolean;
  readonly [key: string]: unknown;
}

/**
 * Sets up listeners for JointJS graph mutations and translates them into incremental change events.
 * Batching is always on: layout changes are immediate, data changes fire on batch:stop.
 * @param options - Graph listener configuration.
 * @returns Controller exposing connect, updateGraph and destroy.
 */
export function graphChanges(options: Options) {
  const { graph } = options;
  let changes = new Map<CellId, IncrementalChange<dia.Cell>>();

  let batchDepth = 0;
  let deferDepth = 0;
  let isSyncedWithReact = true;
  /** How many times it stopped listening: a delivery scheduled before a stop is dropped. */
  let stopCount = 0;

  /** True while a {@link DEFER_COMMIT_BATCH_OPTION} batch is open — commits are deferred. */
  function isDeferring() {
    return deferDepth > 0;
  }

  /**
   * Schedules onChanges to fire on next tick.
   * @param data - Change options to pass to the handler.
   */
  function onChanges(data: OnChangeOptions) {
    const stopCountWhenScheduled = stopCount;
    simpleScheduler(() => {
      // The stop delivered these changes itself, or the next connect syncs them from the graph.
      if (stopCount !== stopCountWhenScheduled) return;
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
      return;
    }
    onChanges({ changes, isInsideBatch: isInsideBatch(), deferCommit: isDeferring() });
  }

  const controller = new mvc.Listener();

  function startListening() {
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
      (collection: mvc.Collection<dia.Cell>, eventOptions: JointJSEventOptions = {}) => {
        if (eventOptions.isUpdateFromReact) return;
        isSyncedWithReact = true;
        changes.clear();
        for (const cell of collection.models) {
          changes.set(cell.id, { type: 'add', data: cell });
        }
        // Bypass the simpleScheduler wrapper used for normal cell events.
        // `reset` is a one-shot bulk operation and callers expect the cells
        // container to be observable synchronously after
        // `graph.resetCells(...)` returns.
        options.onChanges({
          changes,
          isInsideBatch: isInsideBatch(),
          deferCommit: isDeferring(),
          isReset: true,
        });
      }
    );

    controller.listenTo(graph, LAYOUT_UPDATE_EVENT, ({ changes: layoutChanges }) => {
      onChanges({ changes: layoutChanges, isInsideBatch: true, deferCommit: isDeferring() });
    });

    // Always-on batch tracking. A batch flagged with DEFER_COMMIT_BATCH_OPTION
    // defers its container commits until it closes, so a burst of edits (sync or
    // async) flushes as a single React update. Plain batches commit live.
    controller.listenTo(graph, 'batch:start', (batchOptions: JointJSEventOptions = {}) => {
      batchDepth += 1;
      if (batchOptions[DEFER_COMMIT_BATCH_OPTION]) deferDepth += 1;
    });

    controller.listenTo(graph, 'batch:stop', (batchOptions: JointJSEventOptions = {}) => {
      // A batch opened while nothing listened was never counted.
      batchDepth = Math.max(0, batchDepth - 1);
      // Decrement before flushing so the deferring batch's own close commits.
      if (batchOptions[DEFER_COMMIT_BATCH_OPTION] && deferDepth > 0) deferDepth -= 1;
      if (batchDepth > 0) return;
      if (batchOptions.isUpdateFromReact) return;
      onChanges({ changes, isInsideBatch: false, deferCommit: isDeferring() });
    });
  }

  /**
   * Stops listening to the graph. What changed while it listened is delivered
   * at once, also in a batch the stop cuts short: a change waiting for its
   * microtask, or for the batch to close, would otherwise be lost to whoever
   * connects again, who syncs from the graph without reporting. It is ready to
   * connect again before it delivers, should the handler throw.
   */
  function stopListening() {
    controller.stopListening();
    stopCount += 1;
    const isBatchCutShort = isInsideBatch();
    batchDepth = 0;
    deferDepth = 0;
    if (changes.size === 0 && !isBatchCutShort) return;
    const undeliveredChanges = changes;
    changes = new Map();
    options.onChanges({ changes: undeliveredChanges, isInsideBatch: false, deferCommit: false });
  }

  return {
    /**
     * Starts listening to the graph.
     * @returns Stops listening.
     */
    connect() {
      startListening();
      return stopListening;
    },

    destroy: stopListening,

    updateGraph<
      Element extends ElementJSONInit = ElementJSONInit,
      Link extends LinkJSONInit = LinkJSONInit,
    >(update: UpdateGraphOptions<Element, Link>): UpdateGraphResult {
      const { cells, flag, metadata } = update;
      if (!isSyncedWithReact) {
        isSyncedWithReact = true;
        return { cellIds: [] };
      }
      if (!cells) {
        return { cellIds: [] };
      }

      const cellIds: CellId[] = [];
      const cellsToSync: dia.Cell.JSONInit[] = [];

      for (const cell of cells) {
        // Cells without an id are valid input — JointJS will assign one — but
        // they cannot be tracked in `cellIds` (which is used for diffing).
        if (cell.id !== undefined) cellIds.push(cell.id);
        cellsToSync.push(mapCellToAttributes(cell, graph));
      }

      graph.startBatch('updateFromReact');
      // Spread metadata first so the required sync flags always win.
      graph.syncCells(cellsToSync, {
        ...metadata,
        remove: true,
        isUpdateFromReact: flag === 'updateFromReact',
      });
      graph.stopBatch('updateFromReact');

      return { cellIds };
    },
  };
}
