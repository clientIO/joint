import { dia, shapes } from '@joint/core';
import type { ElementJSONInit, LinkJSONInit, CellId } from '../types/cell.types';
import type { AddPaperOptions } from './paper-store';

import { PaperStore, getDefaultPaperState } from './paper-store';
import type { LayerPatch, LayerRecord } from '../types/layer.types';
import { assertLayerRecords, reconcileLayers, withLayerPatch } from './layers';
import { isUpdater } from '../utils/is';
import type { ArrayUpdate } from './state-container';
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
import { defaultElementGeometry } from '../presets/element-geometry';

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
 * seed the graph once on creation.
 * @group Types
 */
export interface GraphStoreOptions<
  Element extends ElementJSONInit = ElementJSONInit,
  Link extends LinkJSONInit = LinkJSONInit,
> {
  readonly graph?: dia.Graph;
  readonly cellNamespace?: unknown;
  readonly cellModel?: typeof dia.Cell;
  /** Layer classes by `type`, merged on top of the JointJS built-ins. */
  readonly layerNamespace?: unknown;
  /**
   * Reference point that stays fixed when an auto-sized element's measured size
   * changes. See {@link AutoSizeOrigin}.
   * @default 'top-left'
   */
  readonly autoSizeOrigin?: AutoSizeOrigin;
  readonly initialCells?: ReadonlyArray<CellInput<Element, Link>>;
  /**
   * Geometry of the elements and ports of the graph the store creates. Returning
   * `null` uses the default geometry. Not applied to a `graph` passed in.
   */
  readonly elementGeometry?: dia.Graph.ElementGeometryCallback;
  /** Layers to declare once at construction, in paint order. See {@link LayerRecord}. */
  readonly initialLayers?: readonly LayerRecord[];
}

/**
 * What a {@link GraphStore.syncControlled} call actually landed. A graph
 * listener can apply another layers declaration in the middle of it.
 */
export interface ControlledSyncResult {
  /** `false` when the cells were skipped: the newer layers dropped one they name. */
  readonly areCellsApplied: boolean;
  /** Whether an outside layer change happened during the call, so the graph's layers may not be the declared ones. */
  readonly hasOutsideLayerChange: boolean;
}

/**
 * Central store for managing graph state, synchronization, and paper instances.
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

  constructor(public readonly config: GraphStoreOptions<Element, Link>) {
    const {
      cellModel,
      cellNamespace = DEFAULT_CELL_NAMESPACE,
      layerNamespace,
      graph,
      autoSizeOrigin = 'top-left',
      initialCells,
      initialLayers,
      elementGeometry,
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
          layerNamespace,
          cellModel,
          getElementGeometry: (params) => elementGeometry?.(params) ?? defaultElementGeometry(params),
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
    // Before the seed below, so the seed cells are tracked.
    this.measurement = createMeasurement({
      graph: this.graph,
      autoSizeOrigin,
      paperStores: this.paperStores,
    });

    // Layers before cells: a seed cell may name a layer declared here, and
    // joint-core throws on a cell whose layer does not exist yet.
    if (initialLayers && initialLayers.length > 0) {
      // Tagged so the layer listeners skip it; the projection is read once, here.
      assertLayerRecords(this.graph, initialLayers);
      reconcileLayers(this.graph, initialLayers, { isUpdateFromReact: true });
      this.graphProjection.syncLayersFromGraph();
    }

    if (initialCells && initialCells.length > 0) {
      // Replace existing graph state with the seed cells. The graph-changes
      // listener handles `reset` synchronously and populates the cells
      // container — no manual `syncFromGraph` needed.
      const models = initialCells.map((cell) => cellInputToModel(cell, this.graph));
      this.graph.resetCells(models);
    } else if (this.graph.getCells().length > 0) {
      // External graph already has cells — populate the cells container
      // directly without calling resetCells(). resetCells() would destroy
      // and recreate all paper element views, breaking external references
      // (e.g. stencil drag's cloneView).
      this.graphProjection.syncFromGraph();
    }
  }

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
  public applyControlled = (
    cells: ReadonlyArray<Element | Link>,
    metadata?: Record<string, unknown>
  ) => {
    this.graphProjection.updateGraph({ cells, flag: 'updateFromReact', metadata });
  };

  /**
   * Apply GraphProvider's controlled `cells` and `layers` in one commit. Layers
   * are added before the cells (a cell may name a new layer) and pruned after
   * them (a layer emptied by this sync is removed now, not next time). Its
   * layer writes are not reported through `layers.subscribeToOutsideChanges`:
   * they are the parent's own declaration.
   * @param cells - controlled cells, or `undefined` to leave the cells untouched
   * @param layers - controlled layers, or `undefined` to leave the layers untouched
   * @returns What actually landed (see {@link ControlledSyncResult})
   */
  public syncControlled = (
    cells: ReadonlyArray<Element | Link> | undefined,
    layers?: readonly LayerRecord[]
  ): ControlledSyncResult => {
    const outsideChangesBefore = this.graphProjection.getOutsideLayerChangeCount();
    const areCellsSkipped = this.graphProjection.updateGraph({
      cells,
      layers,
      flag: 'updateFromReact',
      isControlledSync: true,
    });
    return {
      areCellsApplied: !areCellsSkipped,
      hasOutsideLayerChange: this.graphProjection.getOutsideLayerChangeCount() !== outsideChangesBefore,
    };
  };

  /**
   * Apply a layers snapshot from an imperative setter. Adds, reorders, updates,
   * and removes now-empty layers.
   * @param layers - declared layers in paint order, or an updater of the current ones
   */
  public applyLayers = (layers: ArrayUpdate<LayerRecord>) => {
    const next = isUpdater(layers) ? layers(this.graphProjection.layers.getSnapshot()) : layers;
    this.graphProjection.updateGraph({ layers: next, flag: 'updateFromReact' });
  };

  /**
   * Merge attributes into one layer, adding it on top when it does not exist.
   * @param id - the layer to patch
   * @param patch - attributes to merge
   */
  public applyLayer = (id: string, patch: LayerPatch) => {
    this.applyLayers(withLayerPatch(this.graphProjection.layers.getSnapshot(), id, patch));
  };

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
