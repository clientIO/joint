/**
 * Readers that render as an `<Activity>` shows the provider again read the
 * records as they were when it hid them: the provider syncs the records with
 * the graph in its layout effect, after they rendered, and React does not
 * compare a snapshot when it subscribes them again. Rendered without `act`,
 * with real timers, the way a browser runs them.
 */
import React, { useState, type ComponentType, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { dia } from '@joint/core';
import { GraphProvider } from '../graph-provider';
import { useCells } from '../../../hooks/use-cells';
import { useCell } from '../../../hooks/use-cell';
import { DEFAULT_CELL_NAMESPACE, GraphStore } from '../../../store/graph-store';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import type { CellRecord } from '../../../types/cell.types';

type ActivityComponent = ComponentType<{ mode: 'visible' | 'hidden'; children: ReactNode }>;
const Activity = Reflect.get(React, 'Activity') as ActivityComponent | undefined;
const describeWithActivity = Activity ? describe : describe.skip;

const POLL_INTERVAL = 10;
const WAIT_TIMEOUT = 3000;
/** Long enough for the effects of a show to run, and short of anything that wakes readers later. */
const SETTLE_DELAY = 50;

/** Polls with real timers until `predicate` holds (a browser-like wait, no act()). */
async function waitUntil(predicate: () => boolean, description: string) {
  const deadline = Date.now() + WAIT_TIMEOUT;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting until ${description}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }
}

const INITIAL_CELLS: readonly CellRecord[] = [
  {
    id: 'a',
    type: ELEMENT_MODEL_TYPE,
    position: { x: 0, y: 0 },
    size: { width: 10, height: 10 },
    data: { label: 'first' },
  },
  { id: 'b', type: ELEMENT_MODEL_TYPE, position: { x: 0, y: 0 }, size: { width: 10, height: 10 } },
];

function CellIds() {
  const cells = useCells();
  return <span data-testid="reader">{cells.map((cell) => String(cell.id)).join(',')}</span>;
}

/**
 * The label in the data of a cell record.
 * @param cell - The record.
 * @returns The label, or `undefined` when the data has none.
 */
function selectLabel(cell: CellRecord): unknown {
  const { data } = cell;
  return typeof data === 'object' && data !== null ? Reflect.get(data, 'label') : undefined;
}

function LabelOfA() {
  const label = useCell('a', selectLabel);
  return <span data-testid="reader">{String(label)}</span>;
}

describeWithActivity('readers of a GraphProvider shown again by an <Activity>', () => {
  let previousActEnvironment: unknown;
  let container: HTMLElement;
  let root: Root;
  const app: { show?: (mode: 'visible' | 'hidden') => void } = {};

  beforeAll(() => {
    previousActEnvironment = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
  });
  afterAll(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousActEnvironment);
  });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(() => {
    root.unmount();
    container.remove();
  });

  /**
   * Renders the provider inside an `<Activity>` that `app.show` hides and shows.
   * The tree is created on each render of its parent, as in an app, so the readers
   * render again when they are shown.
   * @param renderProvider - Creates the provider and its readers.
   */
  function render(renderProvider: () => ReactNode) {
    if (!Activity) return;
    const ActivityBoundary = Activity;
    function App() {
      const [mode, setMode] = useState<'visible' | 'hidden'>('visible');
      app.show = setMode;
      return <ActivityBoundary mode={mode}>{renderProvider()}</ActivityBoundary>;
    }
    root.render(<App />);
  }

  const reader = () => container.querySelector<HTMLElement>('[data-testid="reader"]');
  const isHidden = () => reader()?.style.display === 'none';

  /**
   * Hides the readers, runs `change` while they are hidden, and shows them again.
   * @param change - What happens to the graph while the readers are hidden.
   */
  async function changeWhileHidden(change: () => void) {
    app.show?.('hidden');
    await waitUntil(isHidden, 'the readers are hidden');
    change();
    app.show?.('visible');
  }

  it('show what changed in the graph while they were hidden', async () => {
    const graph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
    render(() => (
      <GraphProvider graph={graph} initialCells={INITIAL_CELLS}>
        <CellIds />
      </GraphProvider>
    ));
    await waitUntil(() => reader()?.textContent === 'a,b', 'the cells are shown');

    await changeWhileHidden(() => graph.getCell('b').remove());

    await waitUntil(() => !isHidden(), 'the readers are shown');
    await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY));
    expect(reader()?.textContent).toBe('a');
  });

  it('show a change to the one cell they read', async () => {
    const graph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
    render(() => (
      <GraphProvider graph={graph} initialCells={INITIAL_CELLS}>
        <LabelOfA />
      </GraphProvider>
    ));
    await waitUntil(() => reader()?.textContent === 'first', 'the label is shown');

    await changeWhileHidden(() => graph.getCell('a').set('data', { label: 'second' }));

    await waitUntil(() => !isHidden(), 'the reader is shown');
    await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY));
    expect(reader()?.textContent).toBe('second');
  });

  it('are woken when shown again, not on mount', async () => {
    const store = new GraphStore({ initialCells: INITIAL_CELLS });
    const notifyReaders = jest.spyOn(store.graphProjection, 'notifyReaders');
    render(() => (
      <GraphProvider store={store}>
        <CellIds />
      </GraphProvider>
    ));
    await waitUntil(() => reader()?.textContent === 'a,b', 'the cells are shown');
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
    expect(notifyReaders).not.toHaveBeenCalled();

    await changeWhileHidden(() => {});
    await waitUntil(() => notifyReaders.mock.calls.length > 0, 'the readers are woken');
    expect(notifyReaders).toHaveBeenCalledTimes(1);
  });
});
