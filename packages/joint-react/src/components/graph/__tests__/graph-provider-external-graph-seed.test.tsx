import { StrictMode } from 'react';
import { act, render } from '@testing-library/react';
import { dia } from '@joint/core';
import { GraphProvider } from '../graph-provider';
import { useCells } from '../../../hooks/use-cells';
import { DEFAULT_CELL_NAMESPACE } from '../../../store/graph-store';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import type { CellRecord } from '../../../types/cell.types';

const SETTLE_DELAY = 20;
const INITIAL_CELLS: readonly CellRecord[] = [
  {
    id: 'seed',
    type: ELEMENT_MODEL_TYPE,
    position: { x: 0, y: 0 },
    size: { width: 10, height: 10 },
  },
];

/** An external graph that already holds a cell the initial cells replace. */
function createExternalGraph() {
  const graph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
  graph.addCell({ id: 'previous', type: ELEMENT_MODEL_TYPE });
  return graph;
}

/** The cell ids of every render, in order. */
const renderedIds: string[] = [];

function CellIds() {
  const cells = useCells();
  renderedIds.push(cells.map((cell) => String(cell.id)).join(','));
  return null;
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY));
  });
}

describe.each([true, false])('GraphProvider with an external graph (StrictMode %s)', (isStrict) => {
  beforeEach(() => {
    renderedIds.length = 0;
  });

  it('renders its children with the initial cells from their first render', async () => {
    const provider = (
      <GraphProvider graph={createExternalGraph()} initialCells={INITIAL_CELLS}>
        <CellIds />
      </GraphProvider>
    );
    render(isStrict ? <StrictMode>{provider}</StrictMode> : provider);
    await settle();

    expect(new Set(renderedIds)).toEqual(new Set(['seed']));
  });

  it('does not report the initial cells as a change', async () => {
    const onIncrementalCellsChange = jest.fn();
    const onCellsChange = jest.fn();
    const provider = (
      <GraphProvider
        graph={createExternalGraph()}
        initialCells={INITIAL_CELLS}
        onIncrementalCellsChange={onIncrementalCellsChange}
        onCellsChange={onCellsChange}
      />
    );
    render(isStrict ? <StrictMode>{provider}</StrictMode> : provider);
    await settle();

    expect(onIncrementalCellsChange).not.toHaveBeenCalled();
    expect(onCellsChange).not.toHaveBeenCalled();
  });
});
