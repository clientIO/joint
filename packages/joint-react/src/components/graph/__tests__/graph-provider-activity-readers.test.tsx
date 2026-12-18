/**
 * Readers shown again by an `<Activity>` render before the provider's store
 * caught up with the graph, and subscribe after it. Rendered without `act`:
 * `act` flushes effects in an order that hides the gap.
 */
import React, { useState, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { dia } from '@joint/core';
import { GraphProvider } from '../graph-provider';
import { useCells } from '../../../hooks/use-cells';
import { DEFAULT_CELL_NAMESPACE } from '../../../store/graph-store';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import type { CellRecord } from '../../../types/cell.types';

type ActivityComponent = ComponentType<{ mode: 'visible' | 'hidden'; children: ReactNode }>;
const Activity = Reflect.get(React, 'Activity') as ActivityComponent | undefined;
const describeWithActivity = Activity ? describe : describe.skip;

const POLL_INTERVAL = 10;
const WAIT_TIMEOUT = 3000;

/** Polls with real timers until `predicate` holds (a browser-like wait, no act()). */
async function waitUntil(predicate: () => boolean, description: string) {
  const deadline = Date.now() + WAIT_TIMEOUT;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting until ${description}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }
}

const INITIAL_CELLS: readonly CellRecord[] = [
  { id: 'a', type: ELEMENT_MODEL_TYPE, position: { x: 0, y: 0 }, size: { width: 10, height: 10 } },
  { id: 'b', type: ELEMENT_MODEL_TYPE, position: { x: 0, y: 0 }, size: { width: 10, height: 10 } },
];

function CellIds() {
  const cells = useCells();
  return <span data-testid="ids">{cells.map((cell) => String(cell.id)).join(',')}</span>;
}

describeWithActivity('readers of a GraphProvider shown again by an <Activity>', () => {
  let previousActEnvironment: unknown;
  beforeAll(() => {
    previousActEnvironment = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
  });
  afterAll(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousActEnvironment);
  });

  it('show what changed in the graph while they were hidden', async () => {
    if (!Activity) return;
    const ActivityBoundary = Activity;
    const graph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
    const container = document.createElement('div');
    document.body.append(container);
    const app: { show?: (mode: 'visible' | 'hidden') => void } = {};
    function App() {
      const [mode, setMode] = useState<'visible' | 'hidden'>('visible');
      app.show = setMode;
      return (
        <ActivityBoundary mode={mode}>
          <GraphProvider graph={graph} initialCells={INITIAL_CELLS}>
            <CellIds />
          </GraphProvider>
        </ActivityBoundary>
      );
    }
    const root = createRoot(container);
    const readIds = () => container.querySelector<HTMLElement>('[data-testid="ids"]');
    const isHidden = () => readIds()?.style.display === 'none';
    root.render(<App />);
    await waitUntil(() => readIds()?.textContent === 'a,b', 'the cells are shown');

    app.show?.('hidden');
    await waitUntil(isHidden, 'the readers are hidden');
    graph.getCell('b').remove();
    app.show?.('visible');

    await waitUntil(() => !isHidden() && readIds()?.textContent !== 'a,b', 'the readers updated');
    expect(readIds()?.textContent).toBe('a');
    root.unmount();
    container.remove();
  });
});
