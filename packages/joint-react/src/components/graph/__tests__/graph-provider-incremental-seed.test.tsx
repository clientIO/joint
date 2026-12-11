/**
 * The cells a provider gets from its own props — `initialCells`, and the
 * controlled `cells` — are not reported back through `onIncrementalCellsChange`:
 * the app already has them. A `<Paper>` mounting their views must not turn
 * them into `added` entries that ride along with the user's next change.
 */
import { StrictMode, useLayoutEffect } from 'react';
import { act, render, waitFor } from '@testing-library/react';
import type { dia } from '@joint/core';
import { GraphProvider } from '../graph-provider';
import { Paper } from '../../paper/paper';
import { useGraph } from '../../../hooks/use-graph';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import { LINK_MODEL_TYPE } from '../../../mvc/link-model';
import type { IncrementalCellsChange } from '../../../store/graph-projection';
import type { CellRecord } from '../../../types/cell.types';

const PAPER_STYLE = { width: 400, height: 300 } as const;
const MOVED_POSITION = { x: 120, y: 80 } as const;
const LINK_VERTEX = { x: 100, y: 100 } as const;
const SETTLE_DELAY = 50;

const INITIAL_CELLS: readonly CellRecord[] = [
  { id: 'a', type: ELEMENT_MODEL_TYPE, position: { x: 0, y: 0 }, size: { width: 40, height: 40 } },
  { id: 'b', type: ELEMENT_MODEL_TYPE, position: { x: 200, y: 0 }, size: { width: 40, height: 40 } },
  { id: 'l', type: LINK_MODEL_TYPE, source: { id: 'a' }, target: { id: 'b' } },
];
const CELL_C: CellRecord = {
  id: 'c',
  type: ELEMENT_MODEL_TYPE,
  position: { x: 0, y: 200 },
  size: { width: 40, height: 40 },
};
const CELLS_WITH_C: readonly CellRecord[] = [...INITIAL_CELLS, CELL_C];

interface ReportedChange {
  readonly added: string[];
  readonly changed: string[];
  readonly removed: string[];
}

function toReportedChange({ added, changed, removed }: IncrementalCellsChange): ReportedChange {
  return {
    added: [...added.keys()].map(String),
    changed: [...changed.keys()].map(String),
    removed: [...removed].map(String),
  };
}

/** The mounted provider's graph. */
let capturedGraph: dia.Graph | null = null;

function GraphCapture() {
  const { graph } = useGraph();
  useLayoutEffect(() => {
    capturedGraph = graph;
  }, [graph]);
  return null;
}

function currentGraph(): dia.Graph {
  if (!capturedGraph) throw new Error('The provider did not mount');
  return capturedGraph;
}

/** Lets the paper mount its views and the store flush them. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY));
  });
}

const STRICT_MODES = [true, false] as const;

describe.each(STRICT_MODES)('onIncrementalCellsChange (StrictMode %s)', (isStrict) => {
  const reported: ReportedChange[] = [];
  const onIncrementalCellsChange = (change: IncrementalCellsChange) => {
    reported.push(toReportedChange(change));
  };

  function renderTree(ui: React.ReactElement) {
    return render(isStrict ? <StrictMode>{ui}</StrictMode> : ui);
  }

  beforeEach(() => {
    reported.length = 0;
    capturedGraph = null;
  });

  it('does not report the initial cells with the first change', async () => {
    renderTree(
      <GraphProvider initialCells={INITIAL_CELLS} onIncrementalCellsChange={onIncrementalCellsChange}>
        <GraphCapture />
        <Paper style={PAPER_STYLE} />
      </GraphProvider>
    );
    await settle();
    expect(reported).toEqual([]);

    act(() => {
      currentGraph().getCell('a').set('position', MOVED_POSITION);
    });
    await waitFor(() => expect(reported).toHaveLength(1));
    expect(reported[0]).toEqual({ added: [], changed: ['a'], removed: [] });
  });

  it('does not report controlled cells, initial or added later, with the next change', async () => {
    function Diagram({ cells }: Readonly<{ cells: readonly CellRecord[] }>) {
      return (
        <GraphProvider cells={cells} onIncrementalCellsChange={onIncrementalCellsChange}>
          <GraphCapture />
          <Paper style={PAPER_STYLE} />
        </GraphProvider>
      );
    }
    const { rerender } = renderTree(<Diagram cells={INITIAL_CELLS} />);
    await settle();
    rerender(
      isStrict ? (
        <StrictMode>
          <Diagram cells={CELLS_WITH_C} />
        </StrictMode>
      ) : (
        <Diagram cells={CELLS_WITH_C} />
      )
    );
    await settle();
    expect(reported).toEqual([]);

    act(() => {
      currentGraph().getCell('a').set('position', MOVED_POSITION);
    });
    await waitFor(() => expect(reported).toHaveLength(1));
    expect(reported[0]).toEqual({ added: [], changed: ['a'], removed: [] });
  });

  it('still reports a cell added to the graph once its view mounted', async () => {
    renderTree(
      <GraphProvider initialCells={INITIAL_CELLS} onIncrementalCellsChange={onIncrementalCellsChange}>
        <GraphCapture />
        <Paper style={PAPER_STYLE} />
      </GraphProvider>
    );
    await settle();

    act(() => {
      currentGraph().addCell(CELL_C);
    });
    await settle();
    expect(reported).toEqual([{ added: ['c'], changed: [], removed: [] }]);
  });

  it('still reports a link change and a removal made through the graph', async () => {
    renderTree(
      <GraphProvider initialCells={INITIAL_CELLS} onIncrementalCellsChange={onIncrementalCellsChange}>
        <GraphCapture />
        <Paper style={PAPER_STYLE} />
      </GraphProvider>
    );
    await settle();

    act(() => {
      currentGraph().getCell('l').set('vertices', [LINK_VERTEX]);
    });
    await settle();
    expect(reported).toEqual([{ added: [], changed: ['l'], removed: [] }]);

    act(() => {
      currentGraph().getCell('b').remove();
    });
    await settle();
    expect(reported).toHaveLength(2);
    expect(reported[1]?.added).toEqual([]);
    expect(reported[1]?.changed).toEqual([]);
    // Removal order follows the graph's events; the ids are what matters.
    expect(new Set(reported[1]?.removed)).toEqual(new Set(['l', 'b']));
  });
});
