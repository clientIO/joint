/**
 * A Suspense boundary above `<GraphProvider>` that suspends AGAIN after the
 * diagram has mounted (e.g. a presence hook that waits for a connection) hides
 * the tree and later reveals it. React runs the layout-effect cleanups of a
 * hidden tree and re-runs them on reveal, while component state survives — so
 * the graph store must survive the hide too: the revealed tree has to render
 * against a live store holding the same graph, with the user's edits intact.
 *
 * Rendered with a plain `createRoot` outside `act()`, like a browser: inside
 * `act()` React flushes the reveal in one synchronous pass, which hides the
 * window where the revealed children render before the provider's effects.
 */
import React, { Component, StrictMode, Suspense, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { dia } from '@joint/core';
import { GraphProvider } from '../graph-provider';
import { Paper } from '../../paper/paper';
import { useGraph } from '../../../hooks/use-graph';
import { useGraphStore } from '../../../hooks/use-graph-store';
import { DEFAULT_CELL_NAMESPACE } from '../../../store/graph-store';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import { LINK_MODEL_TYPE } from '../../../mvc/link-model';
import type { CellRecord } from '../../../types/cell.types';
import type { IncrementalCellsChange } from '../../../store/graph-projection';

const PAPER_STYLE = { width: 400, height: 300 } as const;
const MOVED_POSITION = { x: 120, y: 80 } as const;
const HIDDEN_CELL = {
  type: ELEMENT_MODEL_TYPE,
  position: { x: 300, y: 200 },
  size: { width: 40, height: 40 },
} as const;
const SETTLE_TIMEOUT = 3000;
const POLL_INTERVAL = 10;
const SETTLE_DELAY = 50;
const FLUSH_PROPERTY = 'data/isReportFlushed';

const INITIAL_CELLS: readonly CellRecord[] = [
  { id: 'a', type: 'element', position: { x: 0, y: 0 }, size: { width: 40, height: 40 } },
  { id: 'b', type: 'element', position: { x: 200, y: 0 }, size: { width: 40, height: 40 } },
  { id: 'l', type: 'link', source: { id: 'a' }, target: { id: 'b' } },
];

/** The placeholder resolver, replaced as soon as a pending promise is created. */
function noop() {}

/** The graph the mounted diagram last rendered against. */
let capturedGraph: dia.Graph | null = null;
/** The graph store the mounted diagram last rendered against. */
let capturedStore: unknown = null;
function captureGraph(graph: dia.Graph) {
  capturedGraph = graph;
}

/** The change sets the mounted diagram reported, as cell ids. */
const reportedChanges: Array<{ added: string[]; changed: string[]; removed: string[] }> = [];
function reportChange({ added, changed, removed }: IncrementalCellsChange) {
  reportedChanges.push({
    added: [...added.keys()].map(String),
    changed: [...changed.keys()].map(String),
    removed: [...removed].map(String),
  });
}

/** The papers the `<Paper>` ref was set to, in order. */
const exposedPapers: dia.Paper[] = [];
function recordExposedPaper(paper: dia.Paper | null) {
  if (paper) exposedPapers.push(paper);
}

/** A suspense resource that can go pending again after it resolved once. */
function createConnection() {
  let pending: { promise: Promise<void>; resolve: () => void } | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  const notify = () => {
    version++;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const getVersion = () => version;
  return {
    disconnect() {
      let resolve: () => void = noop;
      const promise = new Promise<void>((done) => {
        resolve = done;
      });
      pending = { promise, resolve };
      notify();
    },
    connect() {
      const current = pending;
      pending = null;
      current?.resolve();
      notify();
    },
    useConnection() {
      useSyncExternalStore(subscribe, getVersion);
      if (pending) throw pending.promise;
    },
  };
}

type Connection = ReturnType<typeof createConnection>;

class ErrorBoundary extends Component<
  { readonly children: ReactNode },
  { readonly error: Error | null }
> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    const { error } = this.state;
    return error ? <b data-testid="error">{String(error)}</b> : this.props.children;
  }
}

function Presence({ connection }: Readonly<{ connection: Connection }>) {
  connection.useConnection();
  return <span data-testid="presence">presence</span>;
}

function GraphCapture({ onGraph }: { readonly onGraph: (graph: dia.Graph) => void }) {
  capturedStore = useGraphStore();
  onGraph(useGraph().graph);
  return null;
}

/** Toggles the `<Activity>` around the diagram; set by the mounted host. */
let setIsDiagramVisible: (isVisible: boolean) => void = noop;

type ActivityComponent = React.ExoticComponent<
  Readonly<{ mode: 'visible' | 'hidden'; children?: ReactNode }>
>;

/**
 * `<Activity>` ships with React 19.2 and, like `Fragment`, is a symbol at
 * runtime. The installed types predate it and the React 18 lane has none.
 * @param value - The `Activity` export read from the running React.
 * @returns Whether the running React provides `<Activity>`.
 */
function isActivityComponent(value: unknown): value is ActivityComponent {
  return typeof value === 'symbol';
}

const activityExport: unknown = Reflect.get(React, 'Activity');
const itWithActivity = isActivityComponent(activityExport) ? it : it.skip;

function ActivityHost({ children }: Readonly<{ children: ReactNode }>) {
  const [isVisible, setIsVisible] = useState(true);
  setIsDiagramVisible = setIsVisible;
  if (!isActivityComponent(activityExport)) return children;
  const Activity = activityExport;
  return <Activity mode={isVisible ? 'visible' : 'hidden'}>{children}</Activity>;
}

type Placement = 'after-paper' | 'before-paper' | 'paper-child';

interface DiagramProps {
  readonly placement: Placement;
  readonly connection: Connection;
  readonly onGraph?: (graph: dia.Graph) => void;
  readonly graph?: dia.Graph;
  readonly onIncrementalCellsChange?: (change: IncrementalCellsChange) => void;
  readonly paperRef?: React.Ref<dia.Paper>;
}

function Diagram({
  placement,
  connection,
  onGraph,
  graph,
  onIncrementalCellsChange,
  paperRef,
}: Readonly<DiagramProps>) {
  const presence = <Presence connection={connection} />;
  const capture = onGraph ? <GraphCapture onGraph={onGraph} /> : null;
  const providerProps = {
    ...(graph ? { graph } : { initialCells: INITIAL_CELLS }),
    onIncrementalCellsChange,
  };
  if (placement === 'paper-child') {
    return (
      <GraphProvider {...providerProps}>
        {capture}
        <Paper style={PAPER_STYLE} ref={paperRef}>
          {presence}
        </Paper>
      </GraphProvider>
    );
  }
  return (
    <GraphProvider {...providerProps}>
      {capture}
      {placement === 'before-paper' && presence}
      <Paper style={PAPER_STYLE} ref={paperRef} />
      {placement === 'after-paper' && presence}
    </GraphProvider>
  );
}

/** A diagram whose cells live in React state, mirrored back through `onCellsChange`. */
function ControlledCellsDiagram({ connection }: Readonly<{ connection: Connection }>) {
  const [cells, setCells] = useState<readonly CellRecord[]>(INITIAL_CELLS);
  return (
    <GraphProvider cells={cells} onCellsChange={setCells}>
      <GraphCapture onGraph={captureGraph} />
      <Paper style={PAPER_STYLE} />
      <Presence connection={connection} />
    </GraphProvider>
  );
}

function renderTree(container: HTMLElement, ui: ReactNode, isStrict: boolean): Root {
  const root = createRoot(container);
  const tree = (
    <ErrorBoundary>
      <Suspense fallback={<i data-testid="fallback">loading</i>}>{ui}</Suspense>
    </ErrorBoundary>
  );
  root.render(isStrict ? <StrictMode>{tree}</StrictMode> : tree);
  return root;
}

/** Polls with real timers until `predicate` holds (a browser-like wait, no act()). */
async function waitUntil(predicate: () => boolean, description: string) {
  const deadline = Date.now() + SETTLE_TIMEOUT;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting until ${description}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }
}

function query(container: HTMLElement, testId: string) {
  return container.querySelector(`[data-testid="${testId}"]`);
}

/** Waits long enough for passive effects and the paper's async render to flush. */
function settle() {
  return new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY));
}

/** Whether React hid the node (`<Activity>` and Suspense hide with `display: none`). */
function isHidden(node: Element | null) {
  return node instanceof HTMLElement && node.style.display === 'none';
}

/**
 * Whether the node is no longer shown: hidden, or removed — a provider hidden
 * by an `<Activity>` disposes its store and renders nothing until it is shown.
 */
function isGone(node: Element | null) {
  return node === null || isHidden(node);
}

function errorText(container: HTMLElement) {
  return query(container, 'error')?.textContent ?? null;
}

async function waitForDiagram(container: HTMLElement) {
  await waitUntil(
    () =>
      errorText(container) !== null ||
      (query(container, 'presence') !== null &&
        query(container, 'fallback') === null &&
        container.querySelector('[model-id="a"]') !== null &&
        container.querySelector('[model-id="l"]') !== null),
    'the diagram and presence are shown'
  );
  expect(errorText(container)).toBeNull();
}

/**
 * Starts the report log from a mounted diagram. The cells the paper mounted are
 * reported together with the first change (#3642), so a throwaway edit flushes
 * them, and its report is dropped.
 * @param graph - The mounted diagram's graph.
 */
async function clearReportedChanges(graph: dia.Graph) {
  graph.getCell('a').prop(FLUSH_PROPERTY, true);
  await waitUntil(() => reportedChanges.length > 0, 'the throwaway edit is reported');
  reportedChanges.length = 0;
}

/** Number of event handlers bound on the graph (Backbone-style `_events` registry). */
function countListeners(graph: dia.Graph): number {
  const registry: unknown = Reflect.get(graph, '_events');
  if (typeof registry !== 'object' || registry === null) return 0;
  let count = 0;
  for (const handlers of Object.values(registry)) {
    if (Array.isArray(handlers)) count += handlers.length;
  }
  return count;
}

/** An external graph holding the diagram's cells, like one an app keeps itself. */
function createExternalGraph() {
  const graph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
  graph.addCells([
    { id: 'a', type: ELEMENT_MODEL_TYPE, position: { x: 0, y: 0 }, size: { width: 40, height: 40 } },
    { id: 'b', type: ELEMENT_MODEL_TYPE, position: { x: 200, y: 0 }, size: { width: 40, height: 40 } },
    { id: 'l', type: LINK_MODEL_TYPE, source: { id: 'a' }, target: { id: 'b' } },
  ]);
  return graph;
}

const PLACEMENTS: readonly Placement[] = ['after-paper', 'before-paper', 'paper-child'];
const STRICT_MODES = [true, false] as const;

describe('GraphProvider inside a Suspense boundary that suspends again', () => {
  let previousActEnvironment: unknown;
  let container: HTMLElement;
  let root: Root | null;

  beforeEach(() => {
    capturedGraph = null;
    capturedStore = null;
    exposedPapers.length = 0;
    previousActEnvironment = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
    container = document.createElement('div');
    document.body.append(container);
    root = null;
  });

  afterEach(() => {
    root?.unmount();
    container.remove();
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousActEnvironment);
  });

  describe.each(STRICT_MODES)('StrictMode %s', (isStrict) => {
    it.each(PLACEMENTS)(
      'keeps the diagram and its edits when presence (%s) suspends after mount',
      async (placement) => {
        const connection = createConnection();
        root = renderTree(
          container,
          <Diagram placement={placement} connection={connection} onGraph={captureGraph} />,
          isStrict
        );
        await waitForDiagram(container);
        const graphBeforeHide = capturedGraph;
        const storeBeforeHide = capturedStore;
        expect(graphBeforeHide).not.toBeNull();
        graphBeforeHide?.getCell('a').set('position', MOVED_POSITION);

        connection.disconnect();
        await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
        connection.connect();
        await waitForDiagram(container);

        // Also under StrictMode, which replays its unmount/remount simulation
        // when the hidden tree reappears.
        expect(capturedStore).toBe(storeBeforeHide);
        expect(capturedGraph).toBe(graphBeforeHide);
        expect(capturedGraph?.getCell('a').get('position')).toEqual(MOVED_POSITION);
      }
    );

    it.each(PLACEMENTS)(
      'renders once presence (%s) first suspends right after the provider mounted',
      async (placement) => {
        const connection = createConnection();
        connection.disconnect();
        root = renderTree(
          container,
          <Diagram placement={placement} connection={connection} />,
          isStrict
        );
        await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
        connection.connect();
        await waitForDiagram(container);
      }
    );
  });

  it.each(STRICT_MODES)(
    'reports the graph changes made while hidden once shown again (StrictMode %s)',
    async (isStrict) => {
      const connection = createConnection();
      root = renderTree(
        container,
        <Diagram
          placement="after-paper"
          connection={connection}
          onGraph={captureGraph}
          onIncrementalCellsChange={reportChange}
        />,
        isStrict
      );
      await waitForDiagram(container);
      const graph = capturedGraph;
      if (!graph) throw new Error('The diagram did not mount');
      await clearReportedChanges(graph);

      connection.disconnect();
      await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
      graph.addCell({ ...HIDDEN_CELL, id: 'x' });
      graph.addCell({ ...HIDDEN_CELL, id: 'y' });
      graph.getCell('y').remove();
      graph.getCell('a').set('position', MOVED_POSITION);
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
      expect(reportedChanges).toEqual([]);

      connection.connect();
      await waitForDiagram(container);
      await waitUntil(() => reportedChanges.length > 0, 'the hidden changes are reported');
      expect(reportedChanges).toEqual([{ added: ['x'], changed: ['a'], removed: [] }]);
    }
  );

  it.each([
    {
      sequence: 'removed and added back',
      edits: [
        (graph: dia.Graph) => graph.getCell('b').remove(),
        (graph: dia.Graph) => graph.addCell(INITIAL_CELLS[1]),
      ],
      expected: { added: [], changed: ['b'], removed: ['l'] },
    },
    {
      sequence: 'removed, added back and removed again',
      edits: [
        (graph: dia.Graph) => graph.getCell('b').remove(),
        (graph: dia.Graph) => graph.addCell(INITIAL_CELLS[1]),
        (graph: dia.Graph) => graph.getCell('b').remove(),
      ],
      expected: { added: [], changed: [], removed: ['l', 'b'] },
    },
    {
      sequence: 'changed and removed',
      edits: [
        (graph: dia.Graph) => graph.getCell('b').set('position', MOVED_POSITION),
        (graph: dia.Graph) => graph.getCell('b').remove(),
      ],
      expected: { added: [], changed: [], removed: ['l', 'b'] },
    },
  ])('reports a cell $sequence while hidden as one change once shown', async ({ edits, expected }) => {
    const connection = createConnection();
    root = renderTree(
      container,
      <Diagram
        placement="after-paper"
        connection={connection}
        onGraph={captureGraph}
        onIncrementalCellsChange={reportChange}
      />,
      false
    );
    await waitForDiagram(container);
    const graph = capturedGraph;
    if (!graph) throw new Error('The diagram did not mount');
    await clearReportedChanges(graph);

    connection.disconnect();
    await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
    // One store flush per edit, so the held change sets are merged.
    for (const edit of edits) {
      edit(graph);
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
    }
    connection.connect();
    await waitUntil(() => reportedChanges.length > 0, 'the hidden changes are reported');

    expect(reportedChanges).toHaveLength(1);
    const [change] = reportedChanges;
    expect(change.added).toEqual(expected.added);
    expect(change.changed).toEqual(expected.changed);
    // Removal order follows the graph's events; the ids are what matters.
    expect(new Set(change.removed)).toEqual(new Set(expected.removed));
  });

  it.each(STRICT_MODES)(
    'keeps a cell added while hidden in controlled mode, without removing it on reveal (StrictMode %s)',
    async (isStrict) => {
      const connection = createConnection();
      root = renderTree(container, <ControlledCellsDiagram connection={connection} />, isStrict);
      await waitForDiagram(container);
      const graph = capturedGraph;
      if (!graph) throw new Error('The diagram did not mount');

      connection.disconnect();
      await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
      const removedIds: string[] = [];
      graph.on('remove', (cell: dia.Cell) => removedIds.push(String(cell.id)));
      graph.addCell({ ...HIDDEN_CELL, id: 'x' });
      const cellAddedWhileHidden = graph.getCell('x');
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
      connection.connect();
      await waitForDiagram(container);
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));

      // The parent got the cell through `onCellsChange`; the old `cells` prop
      // must not be written back over it first.
      expect(removedIds).toEqual([]);
      expect(graph.getCell('x')).toBe(cellAddedWhileHidden);
    }
  );

  it('reports nothing once shown when a cell was added and removed while hidden', async () => {
    const connection = createConnection();
    root = renderTree(
      container,
      <Diagram
        placement="after-paper"
        connection={connection}
        onGraph={captureGraph}
        onIncrementalCellsChange={reportChange}
      />,
      false
    );
    await waitForDiagram(container);
    const graph = capturedGraph;
    if (!graph) throw new Error('The diagram did not mount');
    await clearReportedChanges(graph);

    connection.disconnect();
    await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
    // One store flush per edit, so the held change sets are merged.
    graph.addCell({ ...HIDDEN_CELL, id: 'x' });
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
    graph.getCell('x').remove();
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
    connection.connect();
    await waitForDiagram(container);
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));

    expect(reportedChanges).toEqual([]);
  });

  itWithActivity.each(STRICT_MODES)(
    'keeps the graph and its edits when an <Activity> hides and shows it (StrictMode %s)',
    async (isStrict) => {
      const connection = createConnection();
      root = renderTree(
        container,
        <ActivityHost>
          <Diagram placement="after-paper" connection={connection} onGraph={captureGraph} />
        </ActivityHost>,
        isStrict
      );
      await waitForDiagram(container);
      const graphBeforeHide = capturedGraph;
      expect(graphBeforeHide).not.toBeNull();
      graphBeforeHide?.getCell('a').set('position', MOVED_POSITION);

      setIsDiagramVisible(false);
      await waitUntil(() => isGone(query(container, 'presence')), 'the diagram is hidden');
      setIsDiagramVisible(true);
      await waitForDiagram(container);

      expect(capturedGraph).toBe(graphBeforeHide);
      expect(capturedGraph?.getCell('a').get('position')).toEqual(MOVED_POSITION);
    }
  );

  itWithActivity.each(STRICT_MODES)(
    'keeps the controlled cells when an <Activity> hides and shows it (StrictMode %s)',
    async (isStrict) => {
      const connection = createConnection();
      root = renderTree(
        container,
        <ActivityHost>
          <ControlledCellsDiagram connection={connection} />
        </ActivityHost>,
        isStrict
      );
      await waitForDiagram(container);
      capturedGraph?.getCell('a').set('position', MOVED_POSITION);
      // The parent receives the move through `onCellsChange` before the hide.
      await settle();

      // eslint-disable-next-line @eslint-react/dom/no-flush-sync -- commits the hide synchronously
      flushSync(() => setIsDiagramVisible(false));
      await Promise.resolve();
      // eslint-disable-next-line @eslint-react/dom/no-flush-sync -- shows before the hidden re-render
      flushSync(() => setIsDiagramVisible(true));
      await waitForDiagram(container);
      await settle();

      const graph = capturedGraph;
      expect(new Set(graph?.getCells().map((cell) => cell.id))).toEqual(new Set(['a', 'b', 'l']));
      expect(graph?.getCell('a').get('position')).toEqual(MOVED_POSITION);
    }
  );

  // Without StrictMode: its replay registers a second paper on the live store
  // anyway, so the count would not tell the stale registration apart.
  itWithActivity('exposes only the live paper when an <Activity> shows it again', async () => {
    const connection = createConnection();
    root = renderTree(
      container,
      <ActivityHost>
        <Diagram placement="after-paper" connection={connection} paperRef={recordExposedPaper} />
      </ActivityHost>,
      false
    );
    await waitForDiagram(container);
    const exposedCountOnMount = exposedPapers.length;

    // A quick hide and show, as a user toggling a tab: the store is disposed
    // (sync-lane passive cleanups, then the microtask), and the show commits
    // before React re-renders the hidden tree.
    // eslint-disable-next-line @eslint-react/dom/no-flush-sync -- commits the hide synchronously
    flushSync(() => setIsDiagramVisible(false));
    await Promise.resolve();
    // eslint-disable-next-line @eslint-react/dom/no-flush-sync -- shows before the hidden re-render
    flushSync(() => setIsDiagramVisible(true));
    await waitForDiagram(container);
    await settle();

    // Never a paper registered on the store the hide disposed.
    const papersOnShow = [...new Set(exposedPapers.slice(exposedCountOnMount))];
    expect(papersOnShow).toHaveLength(1);
    expect(papersOnShow[0]?.svg.isConnected).toBe(true);
  });

  it('still disconnects from an external graph when the provider unmounts', async () => {
    const connection = createConnection();
    const graph = createExternalGraph();
    const listenersBeforeMount = countListeners(graph);
    root = renderTree(
      container,
      <Diagram placement="after-paper" connection={connection} graph={graph} />,
      true
    );
    await waitForDiagram(container);
    connection.disconnect();
    await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
    connection.connect();
    await waitForDiagram(container);
    expect(countListeners(graph)).toBeGreaterThan(listenersBeforeMount);

    root.unmount();
    root = null;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
    expect(countListeners(graph)).toBe(listenersBeforeMount);
  });

  it('disconnects from an external graph when the provider unmounts while hidden', async () => {
    const connection = createConnection();
    const graph = createExternalGraph();
    const listenersBeforeMount = countListeners(graph);
    root = renderTree(
      container,
      <Diagram placement="after-paper" connection={connection} graph={graph} />,
      true
    );
    await waitForDiagram(container);
    connection.disconnect();
    await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');

    root.unmount();
    root = null;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
    expect(countListeners(graph)).toBe(listenersBeforeMount);
  });
});
