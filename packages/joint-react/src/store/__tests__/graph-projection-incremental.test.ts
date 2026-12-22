import { dia } from '@joint/core';
import { DEFAULT_CELL_NAMESPACE } from '../graph-store';
import { graphProjection, type IncrementalCellsChange } from '../graph-projection';
import { LAYOUT_UPDATE_EVENT } from '../graph-changes';
import { ELEMENT_MODEL_TYPE } from '../../mvc/element-model';
import { LINK_MODEL_TYPE } from '../../mvc/link-model';
import type { ElementRecord } from '../../types/cell.types';

function createGraph(): dia.Graph {
  return new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
}

function addElement(graph: dia.Graph, id: string, x = 10, y = 20, width = 100, height = 50): void {
  graph.addCell({ id, type: ELEMENT_MODEL_TYPE, position: { x, y }, size: { width, height } });
}

function addLink(graph: dia.Graph, id: string, source: string, target: string): void {
  graph.addCell({
    id,
    type: LINK_MODEL_TYPE,
    source: { id: source },
    target: { id: target },
  });
}

/** Flush pending microtasks so commitChanges callbacks execute. */
const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve));

/** Clone incremental changes to capture snapshot (source maps are cleared after callback). */
function cloneChanges(c: IncrementalCellsChange): IncrementalCellsChange {
  return {
    added: new Map(c.added),
    changed: new Map(c.changed),
    removed: new Set(c.removed),
  };
}

describe('graphProjection onIncrementalCellsChange', () => {
  it('reports again after a batch that was open when it disconnected', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    const disconnect = view.connect();

    graph.startBatch('edit');
    disconnect();
    graph.stopBatch('edit');
    view.connect();

    addElement(graph, 'el-1');
    await flush();
    expect(allChanges.map((change) => [...change.added.keys()])).toEqual([['el-1']]);
    view.destroy();
  });

  it('holds the report of a batch that follows one opened while it was disconnected', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });

    graph.startBatch('edit');
    view.connect();
    graph.stopBatch('edit');
    await flush();

    graph.startBatch('edit');
    addElement(graph, 'el-1');
    await flush();
    expect(allChanges).toHaveLength(0);
    graph.stopBatch('edit');
    await flush();
    expect(allChanges.map((change) => [...change.added.keys()])).toEqual([['el-1']]);
    view.destroy();
  });

  it('reports a change made right before it disconnected, once', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    const disconnect = view.connect();

    addElement(graph, 'el-1');
    disconnect();
    expect(allChanges.map((change) => [...change.added.keys()])).toEqual([['el-1']]);
    await flush();
    expect(allChanges).toHaveLength(1);
  });

  it('reports a batch it disconnected in the middle of, once', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    const disconnect = view.connect();

    graph.startBatch('drag');
    addElement(graph, 'el-1');
    await flush();
    expect(allChanges).toHaveLength(0);
    disconnect();
    expect(allChanges.map((change) => [...change.added.keys()])).toEqual([['el-1']]);
    graph.stopBatch('drag');
    await flush();
    expect(allChanges).toHaveLength(1);
  });

  it('does not report a layout update that waited when it disconnected after it connects again', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    const disconnect = view.connect();
    addElement(graph, 'el-1');
    await flush();
    allChanges.length = 0;

    // A layout update waits for the next report.
    graph.trigger(LAYOUT_UPDATE_EVENT, {
      changes: new Map([['el-1', { type: 'change', data: graph.getCell('el-1') }]]),
    });
    await flush();
    expect(allChanges).toHaveLength(0);
    disconnect();
    view.connect();

    addElement(graph, 'el-2');
    await flush();
    expect(allChanges.map((change) => [...change.added.keys()])).toEqual([['el-2']]);
    expect(allChanges.map((change) => [...change.changed.keys()])).toEqual([[]]);
  });

  it('drops a layout update still waiting for its microtask when it disconnected', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    const disconnect = view.connect();
    addElement(graph, 'el-1');
    await flush();
    allChanges.length = 0;

    graph.trigger(LAYOUT_UPDATE_EVENT, {
      changes: new Map([['el-1', { type: 'change', data: graph.getCell('el-1') }]]),
    });
    disconnect();
    view.connect();
    // The layout update's microtask runs after the connect cleared what waited.
    await flush();

    addElement(graph, 'el-2');
    await flush();
    expect(allChanges.map((change) => [...change.added.keys()])).toEqual([['el-2']]);
    expect(allChanges.map((change) => [...change.changed.keys()])).toEqual([[]]);
  });

  it('fires with added cell when an element is added to the graph', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];

    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    view.connect();

    addElement(graph, 'el-1');
    await flush();

    expect(allChanges.length).toBeGreaterThan(0);
    const last = allChanges.at(-1)!;
    expect(last.added.has('el-1')).toBe(true);

    view.destroy();
  });

  it('fires with removed id when a cell is removed', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];

    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    view.connect();

    addElement(graph, 'el-1');
    await flush();
    allChanges.length = 0;

    (graph.getCell('el-1') as dia.Element).remove();
    await flush();

    expect(allChanges.length).toBeGreaterThan(0);
    const last = allChanges.at(-1)!;
    expect(last.removed.has('el-1')).toBe(true);

    view.destroy();
  });

  it('fires with changed element on position update', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];

    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    view.connect();

    addElement(graph, 'el-1');
    await flush();
    allChanges.length = 0;

    (graph.getCell('el-1') as dia.Element).position(200, 100);
    await flush();

    expect(allChanges.length).toBeGreaterThan(0);
    const last = allChanges.at(-1)!;
    expect(last.changed.has('el-1')).toBe(true);
    const changed = last.changed.get('el-1') as ElementRecord | undefined;
    expect(changed?.position?.x).toBe(200);
    expect(changed?.position?.y).toBe(100);

    view.destroy();
  });

  it('does not throw when no onIncrementalCellsChange is provided', async () => {
    const graph = createGraph();
    const view = graphProjection({ graph });
    view.connect();

    addElement(graph, 'el-1');
    await flush();

    expect(view.cells.get('el-1')).toBeDefined();
    view.destroy();
  });

  it('commits container state before firing onIncrementalCellsChange', async () => {
    const graph = createGraph();
    let containerValueDuringCallback: unknown;

    const view = graphProjection({
      graph,
      onIncrementalCellsChange: () => {
        containerValueDuringCallback = view.cells.get('el-1');
      },
    });
    view.connect();

    addElement(graph, 'el-1');
    await flush();

    expect(containerValueDuringCallback).toBeDefined();
    const captured = containerValueDuringCallback as ElementRecord;
    expect(captured.position?.x).toBe(10);
    view.destroy();
  });

  it('updates the cells container on position change', async () => {
    const graph = createGraph();
    const view = graphProjection({ graph });
    view.connect();

    addElement(graph, 'el-1', 10, 20, 100, 50);
    await flush();

    (graph.getCell('el-1') as dia.Element).position(200, 100);
    await flush();

    const record = view.cells.get('el-1') as ElementRecord | undefined;
    expect(record?.position?.x).toBe(200);
    expect(record?.position?.y).toBe(100);
    view.destroy();
  });

  it('updates the cells container on size change', async () => {
    const graph = createGraph();
    const view = graphProjection({ graph });
    view.connect();

    addElement(graph, 'el-1', 10, 20, 100, 50);
    await flush();

    (graph.getCell('el-1') as dia.Element).resize(200, 100);
    await flush();

    const record = view.cells.get('el-1') as ElementRecord | undefined;
    expect(record?.size?.width).toBe(200);
    expect(record?.size?.height).toBe(100);
    view.destroy();
  });

  it('updates the cells container on attribute change (new reference)', async () => {
    const graph = createGraph();
    const view = graphProjection({ graph });
    view.connect();

    addElement(graph, 'el-1', 10, 20, 100, 50);
    await flush();

    const afterAdd = view.cells.get('el-1');

    (graph.getCell('el-1') as dia.Element).set('data', { label: 'changed' });
    await flush();

    expect(view.cells.get('el-1')).not.toBe(afterAdd);
    view.destroy();
  });

  it('emits added entries for both elements and links in the unified summary', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    view.connect();

    addElement(graph, 'a');
    addElement(graph, 'b', 200, 0);
    addLink(graph, 'l1', 'a', 'b');
    await flush();

    const last = allChanges.at(-1)!;
    expect(last.added.has('a')).toBe(true);
    expect(last.added.has('b')).toBe(true);
    expect(last.added.has('l1')).toBe(true);
    view.destroy();
  });

  it('element removal also removes connected links in the same incremental summary', async () => {
    const graph = createGraph();
    const allChanges: IncrementalCellsChange[] = [];
    const view = graphProjection({
      graph,
      onIncrementalCellsChange: (c) => allChanges.push(cloneChanges(c)),
    });
    view.connect();

    addElement(graph, 'a');
    addElement(graph, 'b', 200, 0);
    addLink(graph, 'l1', 'a', 'b');
    await flush();
    allChanges.length = 0;

    (graph.getCell('a') as dia.Element).remove();
    await flush();

    const last = allChanges.at(-1)!;
    expect(last.removed.has('a')).toBe(true);
    expect(last.removed.has('l1')).toBe(true);
    view.destroy();
  });
});
