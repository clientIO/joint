/**
 * `<Suspense>` and `<Activity>` hide a tree without unmounting it: React runs
 * the hidden tree's effect cleanups (layout ones for a Suspense boundary that
 * suspends again, all of them for an `<Activity>`) and runs the effects again
 * when it shows the tree, while component state survives. The diagram has to
 * come back from that, whether the boundary is above `<GraphProvider>` or
 * inside it around `<Paper>`: no crash, the same graph store and graph, the
 * user's edits kept, and what changed in the graph while hidden shown. A
 * controlled diagram shows the parent's `cells`.
 *
 * Rendered with a plain `createRoot` outside `act()`, like a browser: inside
 * `act()` React flushes a reveal in one synchronous pass, which hides the
 * window where the revealed children render before the provider's effects.
 */
import React, { Component, StrictMode, Suspense, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { dia } from '@joint/core';
import { GraphProvider } from '../graph-provider';
import { Paper } from '../../paper/paper';
import { useGraph } from '../../../hooks/use-graph';
import { useGraphStore } from '../../../hooks/use-graph-store';
import { useOnElementsMeasured } from '../../../hooks/use-on-elements-measured';
import { DEFAULT_CELL_NAMESPACE, type GraphStore } from '../../../store/graph-store';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import { LINK_MODEL_TYPE } from '../../../mvc/link-model';
import type { CellRecord } from '../../../types/cell.types';

const PAPER_STYLE = { width: 400, height: 300 } as const;
const MOVED_POSITION = { x: 120, y: 80 } as const;
const HIDDEN_CELL = {
  type: ELEMENT_MODEL_TYPE,
  position: { x: 300, y: 200 },
  size: { width: 40, height: 40 },
  data: { label: 'x' },
} as const;
const PARENT_CELL: CellRecord = {
  id: 'p',
  type: ELEMENT_MODEL_TYPE,
  position: { x: 300, y: 100 },
  size: { width: 40, height: 40 },
  data: { label: 'p' },
};
const SETTLE_TIMEOUT = 3000;
const POLL_INTERVAL = 10;
const SETTLE_DELAY = 50;
const HIDE_SHOW_ROUNDS = 3;

const INITIAL_CELLS: readonly CellRecord[] = [
  {
    id: 'a',
    type: 'element',
    position: { x: 0, y: 0 },
    size: { width: 40, height: 40 },
    data: { label: 'a' },
  },
  {
    id: 'b',
    type: 'element',
    position: { x: 200, y: 0 },
    size: { width: 40, height: 40 },
    data: { label: 'b' },
  },
  { id: 'l', type: 'link', source: { id: 'a' }, target: { id: 'b' } },
];

/** The placeholder resolver, replaced as soon as a pending promise is created. */
function noop() {}

/** The graph the mounted diagram last rendered against. */
let capturedGraph: dia.Graph | null = null;
/** The graph store the mounted diagram last rendered against. */
let capturedStore: GraphStore | null = null;

/** The cells the controlled diagram's parent last rendered with. */
let capturedParentCells: readonly CellRecord[] = [];
/** Sets the cells of the controlled diagram's parent. */
let setParentCells: (cells: readonly CellRecord[]) => void = noop;

/** What a click on the hide button does. */
let onHideClick: () => void = noop;

/**
 * A button outside the hiding boundary. A click is a discrete event: React
 * commits the hide it starts in one go, passive cleanups included, on the
 * first microtask after the click.
 */
function handleHideClick() {
  onHideClick();
}

function HideButton() {
  return <button type="button" data-testid="hide" onClick={handleHideClick} />;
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

/** Suspends while its connection is down, like a presence or a data hook. */
function Presence({ connection }: Readonly<{ connection: Connection }>) {
  connection.useConnection();
  return <span data-testid="presence">presence</span>;
}

/** The `isInitial` of each measured event of the mounted diagram, in order. */
const measuredEvents: boolean[] = [];
function MeasuredRecorder() {
  useOnElementsMeasured(({ isInitial }) => {
    measuredEvents.push(isInitial);
  });
  return null;
}

function GraphCapture() {
  capturedStore = useGraphStore();
  capturedGraph = useGraph().graph;
  return null;
}

/** The React content of an element, found by its label. */
function renderNode({ label }: { readonly label?: string }) {
  return <span data-testid={`node-${label}`}>{label}</span>;
}

/** Toggles the `<Activity>` of the mounted host. */
let setIsActivityVisible: (isVisible: boolean) => void = noop;
/** Whether the next `<Activity>` host mounts visible. */
let isActivityInitiallyVisible = true;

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
const describeWithActivity = isActivityComponent(activityExport) ? describe : describe.skip;

function ActivityHost({ children }: Readonly<{ children: ReactNode }>) {
  const [isVisible, setIsVisible] = useState(isActivityInitiallyVisible);
  setIsActivityVisible = setIsVisible;
  if (!isActivityComponent(activityExport)) return children;
  const Activity = activityExport;
  return (
    <>
      <HideButton />
      <Activity mode={isVisible ? 'visible' : 'hidden'}>{children}</Activity>
    </>
  );
}

/** Where the hiding boundary is: around the whole provider, or inside it around the paper. */
type Boundary = 'around-provider' | 'around-paper';

interface DiagramProps {
  readonly boundary: Boundary;
  /** Wraps the hidden part: a `<Suspense>` or an `<Activity>`. */
  readonly hide: (children: ReactNode) => ReactNode;
  readonly connection: Connection;
  readonly graph?: dia.Graph;
  readonly paperRef?: React.Ref<dia.Paper>;
}

function Diagram({ boundary, hide, connection, graph, paperRef }: Readonly<DiagramProps>) {
  const shown = (
    <>
      <Paper style={PAPER_STYLE} renderElement={renderNode} ref={paperRef}>
        <MeasuredRecorder />
      </Paper>
      <Presence connection={connection} />
    </>
  );
  const providerProps = graph ? { graph } : { initialCells: INITIAL_CELLS };
  if (boundary === 'around-provider') {
    return hide(
      <GraphProvider {...providerProps}>
        <GraphCapture />
        {shown}
      </GraphProvider>
    );
  }
  return (
    <GraphProvider {...providerProps}>
      <GraphCapture />
      {hide(shown)}
    </GraphProvider>
  );
}

/** A diagram whose cells live in React state, mirrored back through `onCellsChange`. */
function ControlledCellsDiagram({ connection }: Readonly<{ connection: Connection }>) {
  const [cells, setCells] = useState<readonly CellRecord[]>(INITIAL_CELLS);
  capturedParentCells = cells;
  setParentCells = setCells;
  return (
    <GraphProvider cells={cells} onCellsChange={setCells}>
      <GraphCapture />
      <Paper style={PAPER_STYLE} renderElement={renderNode} />
      <Presence connection={connection} />
    </GraphProvider>
  );
}

function withSuspense(children: ReactNode) {
  return (
    <>
      <HideButton />
      <Suspense fallback={<i data-testid="fallback">loading</i>}>{children}</Suspense>
    </>
  );
}

function withActivity(children: ReactNode) {
  return <ActivityHost>{children}</ActivityHost>;
}

function renderTree(container: HTMLElement, ui: ReactNode, isStrict: boolean): Root {
  const root = createRoot(container);
  const tree = <ErrorBoundary>{ui}</ErrorBoundary>;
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

/**
 * Clicks the hide button.
 * @param container - The container of the rendered tree.
 * @param onClick - What the click does.
 */
function clickHideButton(container: HTMLElement, onClick: () => void) {
  const button = query(container, 'hide');
  if (!(button instanceof HTMLButtonElement)) throw new Error('The hide button is not rendered');
  onHideClick = onClick;
  button.click();
}

/** Waits long enough for passive effects and the paper's async render to flush. */
function settle() {
  return new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY));
}

/** Whether the node is not shown: removed, or inside a tree React hid with `display: none`. */
function isNotShown(node: Element | null) {
  for (let current = node; current; current = current.parentElement) {
    if (current instanceof HTMLElement && current.style.display === 'none') return true;
  }
  return node === null;
}

function errorText(container: HTMLElement) {
  return query(container, 'error')?.textContent ?? null;
}

/**
 * Waits until the diagram is shown: the presence, the element and link views,
 * and the React content of the elements.
 * @param container - The rendered root.
 * @param labels - The labels of the elements whose content must be shown.
 * @param hasLink - Whether the link between `a` and `b` must be shown.
 */
async function waitForDiagram(
  container: HTMLElement,
  labels: readonly string[] = ['a', 'b'],
  hasLink = true
) {
  await waitUntil(
    () =>
      errorText(container) !== null ||
      (!isNotShown(query(container, 'presence')) &&
        query(container, 'fallback') === null &&
        container.querySelector('[model-id="a"]') !== null &&
        (!hasLink || container.querySelector('[model-id="l"]') !== null) &&
        labels.every((label) => !isNotShown(query(container, `node-${label}`)))),
    'the diagram and presence are shown'
  );
  expect(errorText(container)).toBeNull();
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
    {
      id: 'a',
      type: ELEMENT_MODEL_TYPE,
      position: { x: 0, y: 0 },
      size: { width: 40, height: 40 },
      data: { label: 'a' },
    },
    {
      id: 'b',
      type: ELEMENT_MODEL_TYPE,
      position: { x: 200, y: 0 },
      size: { width: 40, height: 40 },
      data: { label: 'b' },
    },
    { id: 'l', type: LINK_MODEL_TYPE, source: { id: 'a' }, target: { id: 'b' } },
  ]);
  return graph;
}

/** Hides the diagram the way each boundary does, and shows it again. */
interface Hider {
  readonly name: string;
  readonly hide: (children: ReactNode) => ReactNode;
  readonly hideDiagram: (connection: Connection, container: HTMLElement) => Promise<void>;
  /** Starts hiding the diagram, for a click handler: React hides it on a later microtask. */
  readonly startHiding: (connection: Connection) => void;
  readonly showDiagram: (connection: Connection) => void;
}

const SUSPENSE_HIDER: Hider = {
  name: '<Suspense>',
  hide: withSuspense,
  async hideDiagram(connection, container) {
    connection.disconnect();
    await waitUntil(() => query(container, 'fallback') !== null, 'the fallback is shown');
  },
  startHiding(connection) {
    connection.disconnect();
  },
  showDiagram(connection) {
    connection.connect();
  },
};

const ACTIVITY_HIDER: Hider = {
  name: '<Activity>',
  hide: withActivity,
  async hideDiagram(_connection, container) {
    setIsActivityVisible(false);
    await waitUntil(() => isNotShown(query(container, 'presence')), 'the diagram is hidden');
  },
  startHiding() {
    setIsActivityVisible(false);
  },
  showDiagram() {
    setIsActivityVisible(true);
  },
};

const BOUNDARIES: readonly Boundary[] = ['around-provider', 'around-paper'];
const STRICT_MODES = [true, false] as const;

/**
 * Runs the shared scenarios for one kind of boundary.
 * @param hider - How the boundary hides and shows the diagram.
 */
function describeHidingBoundary(hider: Hider) {
  let previousActEnvironment: unknown;
  let container: HTMLElement;
  let root: Root | null;

  beforeEach(() => {
    capturedGraph = null;
    capturedStore = null;
    capturedParentCells = [];
    exposedPapers.length = 0;
    measuredEvents.length = 0;
    onHideClick = noop;
    isActivityInitiallyVisible = true;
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
    it.each(BOUNDARIES)(
      `keeps the store, the graph and its edits when ${hider.name} (%s) hides and shows the diagram`,
      async (boundary) => {
        const connection = createConnection();
        root = renderTree(
          container,
          <Diagram boundary={boundary} hide={hider.hide} connection={connection} />,
          isStrict
        );
        await waitForDiagram(container);
        const storeBeforeHide = capturedStore;
        const graphBeforeHide = capturedGraph;
        graphBeforeHide?.getCell('a').set('position', MOVED_POSITION);

        for (let round = 0; round < HIDE_SHOW_ROUNDS; round++) {
          await hider.hideDiagram(connection, container);
          hider.showDiagram(connection);
          await waitForDiagram(container);
        }

        expect(capturedStore).toBe(storeBeforeHide);
        expect(capturedGraph).toBe(graphBeforeHide);
        expect(capturedGraph?.getCell('a').get('position')).toEqual(MOVED_POSITION);
      }
    );

    it.each(BOUNDARIES)(
      `shows the diagram again after ${hider.name} (%s) hid it from a click`,
      async (boundary) => {
        const connection = createConnection();
        root = renderTree(
          container,
          <Diagram boundary={boundary} hide={hider.hide} connection={connection} />,
          isStrict
        );
        await waitForDiagram(container);

        clickHideButton(container, () => hider.startHiding(connection));
        await settle();
        hider.showDiagram(connection);
        await waitForDiagram(container);

        expect(errorText(container)).toBeNull();
      }
    );

    it.each(BOUNDARIES)(
      `shows the cells the graph gained and lost while ${hider.name} (%s) hid the diagram`,
      async (boundary) => {
        const connection = createConnection();
        root = renderTree(
          container,
          <Diagram boundary={boundary} hide={hider.hide} connection={connection} />,
          isStrict
        );
        await waitForDiagram(container);
        const graph = capturedGraph;
        if (!graph) throw new Error('The diagram did not mount');

        await hider.hideDiagram(connection, container);
        graph.addCell({ ...HIDDEN_CELL, id: 'x' });
        graph.getCell('b').remove();
        hider.showDiagram(connection);

        // Removing `b` removed its link too.
        await waitForDiagram(container, ['a', 'x'], false);
        await waitUntil(
          () =>
            container.querySelector('[model-id="b"]') === null &&
            container.querySelector('[model-id="l"]') === null,
          'the removed element and its link are gone'
        );
        expect(query(container, 'node-b')).toBeNull();
      }
    );

    it.each(BOUNDARIES)(
      `measures the elements added after ${hider.name} (%s) showed the diagram again`,
      async (boundary) => {
        const connection = createConnection();
        root = renderTree(
          container,
          <Diagram boundary={boundary} hide={hider.hide} connection={connection} />,
          isStrict
        );
        await waitForDiagram(container);
        await waitUntil(() => measuredEvents.length > 0, 'the diagram is measured');
        const graph = capturedGraph;
        if (!graph) throw new Error('The diagram did not mount');

        await hider.hideDiagram(connection, container);
        hider.showDiagram(connection);
        await waitForDiagram(container);
        await settle();
        const eventsBeforeAdd = measuredEvents.length;

        graph.addCell({ ...HIDDEN_CELL, id: 'x' });
        await waitUntil(
          () => measuredEvents.length > eventsBeforeAdd,
          'the added element is measured'
        );
        expect(measuredEvents.at(-1)).toBe(false);
      }
    );

    it(`applies the parent's cells over a cell added while ${hider.name} hid a controlled diagram`, async () => {
      const connection = createConnection();
      root = renderTree(
        container,
        hider.hide(<ControlledCellsDiagram connection={connection} />),
        isStrict
      );
      await waitForDiagram(container);
      const graph = capturedGraph;
      if (!graph) throw new Error('The diagram did not mount');
      graph.getCell('a').set('position', MOVED_POSITION);
      // The parent receives the move through `onCellsChange` before the hide.
      await settle();

      await hider.hideDiagram(connection, container);
      graph.addCell({ ...HIDDEN_CELL, id: 'x' });
      hider.showDiagram(connection);
      await waitForDiagram(container);
      await settle();

      expect(new Set(graph.getCells().map((cell) => cell.id))).toEqual(new Set(['a', 'b', 'l']));
      expect(capturedParentCells.map((cell) => cell.id)).not.toContain('x');
      expect(graph.getCell('a').get('position')).toEqual(MOVED_POSITION);
    });

    it(`keeps an edit made in the click that hid ${hider.name} around a controlled diagram`, async () => {
      const connection = createConnection();
      root = renderTree(
        container,
        hider.hide(<ControlledCellsDiagram connection={connection} />),
        isStrict
      );
      await waitForDiagram(container);
      const graph = capturedGraph;
      if (!graph) throw new Error('The diagram did not mount');

      clickHideButton(container, () => {
        hider.startHiding(connection);
        graph.getCell('a').set('position', MOVED_POSITION);
      });
      await settle();
      hider.showDiagram(connection);
      await waitForDiagram(container);
      await settle();

      expect(graph.getCell('a').get('position')).toEqual(MOVED_POSITION);
      expect(capturedParentCells.find((cell) => cell.id === 'a')).toMatchObject({
        position: MOVED_POSITION,
      });
    });

    it(`keeps a drag ${hider.name} cut short in a controlled diagram`, async () => {
      const connection = createConnection();
      root = renderTree(
        container,
        hider.hide(<ControlledCellsDiagram connection={connection} />),
        isStrict
      );
      await waitForDiagram(container);
      const graph = capturedGraph;
      if (!graph) throw new Error('The diagram did not mount');

      graph.startBatch('drag');
      graph.getCell('a').set('position', MOVED_POSITION);
      await settle();
      await hider.hideDiagram(connection, container);
      graph.stopBatch('drag');
      hider.showDiagram(connection);
      await waitForDiagram(container);
      await settle();

      expect(graph.getCell('a').get('position')).toEqual(MOVED_POSITION);
      expect(capturedParentCells.find((cell) => cell.id === 'a')).toMatchObject({
        position: MOVED_POSITION,
      });
    });

    it(`keeps the cells the parent set while ${hider.name} hid a controlled diagram`, async () => {
      const connection = createConnection();
      root = renderTree(
        container,
        hider.hide(<ControlledCellsDiagram connection={connection} />),
        isStrict
      );
      await waitForDiagram(container);
      const graph = capturedGraph;
      if (!graph) throw new Error('The diagram did not mount');

      await hider.hideDiagram(connection, container);
      setParentCells([...INITIAL_CELLS, PARENT_CELL]);
      hider.showDiagram(connection);
      await waitForDiagram(container, ['a', 'b', 'p']);
      await settle();

      expect(new Set(graph.getCells().map((cell) => cell.id))).toEqual(
        new Set(['a', 'b', 'l', 'p'])
      );
      expect(capturedParentCells.map((cell) => cell.id)).toContain('p');
    });
  });

  it.each(BOUNDARIES)(
    `renders when ${hider.name} (%s) hides the diagram before it was ever shown`,
    async (boundary) => {
      const connection = createConnection();
      if (hider === SUSPENSE_HIDER) connection.disconnect();
      else isActivityInitiallyVisible = false;
      root = renderTree(
        container,
        <Diagram boundary={boundary} hide={hider.hide} connection={connection} />,
        true
      );
      await settle();
      expect(isNotShown(query(container, 'presence'))).toBe(true);

      hider.showDiagram(connection);
      await waitForDiagram(container);
    }
  );

  // Without StrictMode: its replay registers a second paper anyway, so the
  // count would not tell a stale registration apart.
  it.each(BOUNDARIES)(
    `exposes only a live paper when ${hider.name} (%s) shows the diagram again`,
    async (boundary) => {
      const connection = createConnection();
      root = renderTree(
        container,
        <Diagram
          boundary={boundary}
          hide={hider.hide}
          connection={connection}
          paperRef={recordExposedPaper}
        />,
        false
      );
      await waitForDiagram(container);
      const exposedCountOnMount = exposedPapers.length;

      await hider.hideDiagram(connection, container);
      hider.showDiagram(connection);
      await waitForDiagram(container);
      await settle();

      const papersOnShow = [...new Set(exposedPapers.slice(exposedCountOnMount))];
      expect(papersOnShow.length).toBeLessThanOrEqual(1);
      const livePaper = papersOnShow.at(-1) ?? exposedPapers.at(-1);
      expect(livePaper?.svg.isConnected).toBe(true);
    }
  );

  it(`releases an external graph while ${hider.name} hides the provider and on unmount`, async () => {
    const connection = createConnection();
    const graph = createExternalGraph();
    const listenersBeforeMount = countListeners(graph);
    root = renderTree(
      container,
      <Diagram
        boundary="around-provider"
        hide={hider.hide}
        connection={connection}
        graph={graph}
      />,
      true
    );
    await waitForDiagram(container);
    const listenersWhileShown = countListeners(graph);
    expect(listenersWhileShown).toBeGreaterThan(listenersBeforeMount);

    for (let round = 0; round < HIDE_SHOW_ROUNDS; round++) {
      await hider.hideDiagram(connection, container);
      await settle();
      // Hiding runs the layout effect cleanups: nothing is left on the graph.
      expect(countListeners(graph)).toBe(listenersBeforeMount);
      hider.showDiagram(connection);
      await waitForDiagram(container);
      // Showing again adds no handler the previous show did not have.
      expect(countListeners(graph)).toBe(listenersWhileShown);
    }

    root.unmount();
    root = null;
    await settle();
    expect(countListeners(graph)).toBe(listenersBeforeMount);
    expect(capturedStore?.paperStores.size).toBe(0);
  });

  it(`releases an external graph when the provider unmounts while ${hider.name} hides it`, async () => {
    const connection = createConnection();
    const graph = createExternalGraph();
    const listenersBeforeMount = countListeners(graph);
    root = renderTree(
      container,
      <Diagram
        boundary="around-provider"
        hide={hider.hide}
        connection={connection}
        graph={graph}
      />,
      true
    );
    await waitForDiagram(container);
    await hider.hideDiagram(connection, container);

    root.unmount();
    root = null;
    await settle();
    expect(countListeners(graph)).toBe(listenersBeforeMount);
    expect(capturedStore?.paperStores.size).toBe(0);
  });
}

describe('GraphProvider inside a <Suspense> that suspends again', () => {
  describeHidingBoundary(SUSPENSE_HIDER);
});

describeWithActivity('GraphProvider inside an <Activity> that hides it', () => {
  describeHidingBoundary(ACTIVITY_HIDER);
});
