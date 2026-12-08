import { dia, shapes } from '@joint/core';
import type { ElementJSONInit, LinkJSONInit, CellId } from '../types/cell.types';
import type { AddPaperOptions } from './paper-store';

import { PaperStore, getDefaultPaperState } from './paper-store';
import { createMeasurement, type AutoSizeOrigin, type Measurement } from './measurement';
import { ELEMENT_MODEL_TYPE, ElementModel } from '../mvc/element-model';
import { LINK_MODEL_TYPE, LinkModel } from '../mvc/link-model';
import { isElementType, isLinkType } from '../utils/cell-type';
import { clearConnectedLinkViews } from './clear-view';
import { LAYOUT_UPDATE_EVENT } from './graph-changes';
import { createAtom, type Atom } from './state-container';
import type { IncrementalChange } from '../state/incremental.types';
import type { Feature } from '../types/feature.types';
import {
  graphProjection,
  type GraphProjection,
  type OnIncrementalCellsChange,
} from './graph-projection';
import { cellInputToModel } from '../utils/normalize-cell-input';
import type { CellInput } from '../types/cell.types';
import { warnDuplicatePapers } from '../utils/dev-warnings';

export const DEFAULT_CELL_NAMESPACE: Record<string, unknown> = {
  ...shapes,
  [ELEMENT_MODEL_TYPE]: ElementModel,
  [LINK_MODEL_TYPE]: LinkModel,
};

/**
 * Paper snapshot is a simple version counter.
 * Incremented on every view mount/unmount change to trigger React re-renders.
 * @group Types
 */
export interface PaperStoreState {
  readonly version: number;
  readonly featuresState?: Record<string, unknown>;
}

/**
 * Full internal snapshot of the graph store.
 * @group Types
 */
export interface GraphStoreInternalSnapshot {
  readonly papers: Record<string, PaperStoreState>;
  readonly resetVersion: number;
  readonly graphFeaturesVersion: number;
}

/**
 * Options for constructing a {@link GraphStore}: an optional existing `dia.Graph`,
 * cell namespace/model overrides, the auto-size origin, and `initialCells` used to
 * seed the graph once, on the first connect.
 * @group Types
 */
export interface GraphStoreOptions<
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
> {
  readonly graph?: dia.Graph;
  readonly cellNamespace?: unknown;
  readonly cellModel?: typeof dia.Cell;
  /**
   * Reference point that stays fixed when an auto-sized element's measured size
   * changes. See {@link AutoSizeOrigin}.
   * @default 'top-left'
   */
  readonly autoSizeOrigin?: AutoSizeOrigin;
  readonly initialCells?: ReadonlyArray<CellInput<Element, Link>>;
}

/**
 * Central store for managing graph state, synchronization, and paper instances.
 *
 * Creating one has no side effects, so it can be created during render: it
 * listens to its graph only while connected (see {@link GraphStore.connect}).
 */
export class GraphStore<
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
> {
  public readonly graphProjection: GraphProjection<Element, Link>;
  public readonly internalState: Atom<GraphStoreInternalSnapshot>;
  /** Element measuring and its "sizes are settled" signal. See {@link createMeasurement}. */
  public readonly measurement: Measurement;
  public readonly graph: dia.Graph;
  public paperStores = new Map<string, PaperStore>();
  public features: Record<string, Feature> = {};

  private onIncrementalCellsChange?: OnIncrementalCellsChange<Element, Link>;
  /** Whether the initial cells were already written into the graph. */
  private isSeeded = false;

  constructor(public readonly config: GraphStoreOptions<Element, Link>) {
    const {
      cellModel,
      cellNamespace = DEFAULT_CELL_NAMESPACE,
      graph,
      autoSizeOrigin = 'top-left',
    } = config;

    this.graph =
      graph ??
      new dia.Graph(
        {},
        {
          cellNamespace: {
            ...DEFAULT_CELL_NAMESPACE,
            ...(cellNamespace as Record<string, unknown>),
          },
          cellModel,
        }
      );

    this.internalState = createAtom<GraphStoreInternalSnapshot>({
      papers: {},
      resetVersion: 0,
      graphFeaturesVersion: 1,
    });

    this.graphProjection = graphProjection<Element, Link>({
      graph: this.graph,
      onIncrementalCellsChange: (changes) => {
        this.onIncrementalCellsChange?.(changes);
      },
    });
    this.measurement = createMeasurement({
      graph: this.graph,
      autoSizeOrigin,
      paperStores: this.paperStores,
    });

    // Read what an external graph holds. The initial cells are written on the
    // first connect, from an effect: a render React discards builds nothing.
    this.graphProjection.syncFromGraph();
  }

  /** Replaces the graph's cells with `initialCells`. */
  private seedInitialCells() {
    const { initialCells } = this.config;
    if (!initialCells || initialCells.length === 0) return;
    this.graph.resetCells(initialCells.map((cell) => cellInputToModel(cell, this.graph)));
  }

  /**
   * Starts following the graph: its changes reach the cells, the measuring and
   * `onIncrementalCellsChange` from now on. The first connect writes the
   * initial cells; a later one catches up with what changed while nothing
   * listened. `<GraphProvider>` connects the store it renders from
   * a layout effect, so a store hidden by `<Suspense>` or `<Activity>` stops
   * listening and catches up when it is shown again.
   * @returns Stops following the graph.
   */
  public connect = (): (() => void) => {
    if (!this.isSeeded) {
      // Before anything listens: the seed is the starting point, not a change.
      this.isSeeded = true;
      this.seedInitialCells();
      this.graphProjection.syncFromGraph();
    }
    const disconnectProjection = this.graphProjection.connect();
    const disconnectMeasurement = this.measurement.connect();
    return () => {
      disconnectMeasurement();
      disconnectProjection();
    };
  };

  public setOnIncrementalCellsChange = (callback: OnIncrementalCellsChange<Element, Link>) => {
    this.onIncrementalCellsChange = callback;
  };

  /**
   * Apply a controlled cells snapshot (called by GraphProvider when the
   * parent-owned `cells` prop changes). Equivalent to `graphProjection.updateGraph`
   * with the react-origin flag set.
   * @param cells - new cells snapshot from the parent
   * @param metadata - extra options forwarded to the underlying `graph.syncCells` opt
   */
  public applyControlled(
    cells: ReadonlyArray<Element | Link>,
    metadata?: Record<string, unknown>
  ) {
    this.graphProjection.updateGraph({ cells, flag: 'updateFromReact', metadata });
  }

  /**
   * Type guard: does this cell record resolve to an element?
   *
   * Reads `cell.type` and classifies it via the graph's type registry. Falls
   * back to `graph.getTypeConstructor(type).prototype.isElement()` when the
   * type is not our default {@link ElementModel}, so any `dia.Element` subclass
   * registered in the cell namespace (`standard.Rectangle`, custom shapes,
   * etc.) is correctly recognised.
   * @param cell - the cell record to classify
   * @returns `true` when the resolved type extends `dia.Element`
   */
  public isElement = (cell: Element | Link): cell is Element => {
    const cellType = (cell as { readonly type?: string }).type;
    return cellType !== undefined && isElementType(cellType, this.graph);
  };

  /**
   * Type guard: does this cell record resolve to a link?
   *
   * Reads `cell.type` and classifies it via the graph's type registry. Falls
   * back to `graph.getTypeConstructor(type).prototype.isLink()` when the type
   * is not our default {@link LinkModel}, so any `dia.Link` subclass registered in
   * the cell namespace is correctly recognised.
   * @param cell - the cell record to classify
   * @returns `true` when the resolved type extends `dia.Link`
   */
  public isLink = (cell: Element | Link): cell is Link => {
    const cellType = (cell as { readonly type?: string }).type;
    return cellType !== undefined && isLinkType(cellType, this.graph);
  };

  // --- Public API ---

  public destroy = (isGraphExternal: boolean) => {
    for (const feature of Object.values(this.features)) {
      feature.clean?.();
    }
    this.features = {};

    for (const paperStore of this.paperStores.values()) {
      paperStore.destroy();
    }
    this.paperStores.clear();
    this.graphProjection.destroy();
    this.internalState.clean();
    this.measurement.destroy();
    if (!isGraphExternal) {
      this.graph.clear();
    }
  };

  public updatePaperSnapshot(
    paperId: string,
    updater: (previous: PaperStoreState) => PaperStoreState,
    sync = false
  ) {
    this.internalState.setState((previous) => {
      const currentPaper = previous.papers[paperId];
      const nextPaper = updater(currentPaper);
      if (currentPaper === nextPaper) return previous;
      return { ...previous, papers: { ...previous.papers, [paperId]: nextPaper } };
    }, sync);
  }

  private bumpPaperVersion(paperId: string, sync = false) {
    this.updatePaperSnapshot(
      paperId,
      (previous) => {
        const nextVersion = (previous?.version ?? 0) + 1;
        return { ...previous, version: nextVersion };
      },
      sync
    );
  }

  private bumpGraphFeaturesVersion(sync = false) {
    this.internalState.setState(
      (previous) => ({
        ...previous,
        graphFeaturesVersion: (previous.graphFeaturesVersion ?? 0) + 1,
      }),
      sync
    );
  }

  public setGraphFeature(feature: Feature, sync = false) {
    if (this.features[feature.id] === feature) return;
    this.features[feature.id] = feature;
    this.bumpGraphFeaturesVersion(sync);
  }

  public removeGraphFeature(featureId: string, sync = false) {
    const feature = this.features[featureId];
    if (!feature) return;
    feature.clean?.();
    Reflect.deleteProperty(this.features, featureId);
    this.bumpGraphFeaturesVersion(sync);
  }

  public setPaperFeature(paperId: string, feature: Feature, sync = false) {
    const paperStore = this.paperStores.get(paperId);
    if (!paperStore) {
      throw new Error(`Paper with id ${paperId} not found`);
    }
    if (paperStore.features[feature.id] === feature) return;
    paperStore.features[feature.id] = feature;
    this.bumpPaperVersion(paperId, sync);
  }

  public removePaperFeature(paperId: string, featureId: string, sync = false) {
    const paperStore = this.paperStores.get(paperId);
    if (!paperStore) {
      return;
    }

    const feature = paperStore.features[featureId];
    if (!feature) {
      return;
    }
    feature.clean?.();
    // Self-heal the cellVisibility latch: if the removed feature owned the
    // option, drop ownership so the Paper component resumes managing it
    // (no-op when it wasn't the owner).
    paperStore.releaseCellVisibility(featureId);
    Reflect.deleteProperty(paperStore.features, featureId);
    this.bumpPaperVersion(paperId, sync);
  }

  public setPaperViews(paperId: string, changes: Map<CellId, IncrementalChange<dia.Cell>>) {
    this.bumpPaperVersion(paperId);
    this.graph.trigger(LAYOUT_UPDATE_EVENT, { changes });
  }

  private removePaper = (id: string) => {
    const paperStore = this.paperStores.get(id);
    paperStore?.destroy();
    this.paperStores.delete(id);
    this.measurement.onPaperRemoved();
    this.internalState.setState((previous) => {
      const newPapers: Record<string, PaperStoreState> = {};
      for (const [key, value] of Object.entries(previous.papers)) {
        if (key !== id) newPapers[key] = value;
      }
      return { ...previous, papers: newPapers };
    });
  };

  public addPaper = (id: string, paperOptions: AddPaperOptions) => {
    if (process.env.NODE_ENV !== 'production') {
      warnDuplicatePapers(id, this.paperStores.keys());
    }
    const paperStore = new PaperStore({ ...paperOptions, graphStore: this, id });
    this.paperStores.set(id, paperStore);
    this.updatePaperSnapshot(id, () => getDefaultPaperState());
    return { paperStore, remove: () => this.removePaper(id) };
  };

  public getPaperStore = (id: string) => {
    return this.paperStores.get(id);
  };

  /**
   * Clear the cached view for an element and its connected links on a paper.
   * Forces re-rendering after layout might have changed.
   * @param options - element id, optional link filter, target paper
   * @param options.cellId - id of the element whose view to clear
   * @param options.onValidateLink - optional filter for which connected links to clear
   * @param options.paper - target paper instance
   */
  public clearViewForElementAndLinks = (options: {
    readonly cellId: CellId;
    readonly onValidateLink?: (link: dia.Link) => boolean;
    readonly paper: dia.Paper;
  }) => {
    const { cellId, onValidateLink, paper } = options;
    const elementView = paper.getCellView(cellId);
    if (!elementView) {
      return;
    }

    elementView.cleanNodesCache();
    const linkChanges = clearConnectedLinkViews(paper, this.graph, String(cellId), onValidateLink);
    if (linkChanges?.size) {
      for (const [, store] of this.paperStores) {
        if (store.paper == paper) {
          store.addPendingLinkChanges(linkChanges);
          break;
        }
      }
    }
  };
}
