/**
 * The graph store outlives its provider by one microtask (see
 * `useImperativeApi`): an unmount disposes it only from the passive phase.
 * Until then it still listens to the graph, so graph changes in that window —
 * including those of a provider swapped in on the same graph — must not reach
 * the old provider's callbacks, nor make it write its cells back.
 */
import { dia } from '@joint/core';
import { act, render } from '@testing-library/react';
import { GraphProvider } from '../graph-provider';
import { DEFAULT_CELL_NAMESPACE } from '../../../store/graph-store';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import type { CellRecord } from '../../../types/cell.types';

function element(id: string): CellRecord {
  return { id, type: ELEMENT_MODEL_TYPE, position: { x: 0, y: 0 }, size: { width: 10, height: 10 } };
}

function createGraph() {
  return new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
}

function cellIds(cells: Iterable<{ readonly id?: dia.Cell.ID }>) {
  return Array.from(cells, (cell) => String(cell.id));
}

async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

const DOCUMENTS: Readonly<Record<string, readonly CellRecord[]>> = {
  a: [element('a1')],
  b: [element('b1'), element('b2')],
};
const SINGLE_CELL: readonly CellRecord[] = [element('x')];

/** The cell ids each document's provider last reported, keyed by document. */
const savedDocuments: Record<string, string[]> = {};
const saveDocument: Readonly<Record<string, (cells: Iterable<{ readonly id?: dia.Cell.ID }>) => void>> = {
  a: (cells) => {
    savedDocuments.a = cellIds(cells);
  },
  b: (cells) => {
    savedDocuments.b = cellIds(cells);
  },
};

describe('GraphProvider after it unmounts', () => {
  beforeEach(() => {
    for (const key of Object.keys(savedDocuments)) Reflect.deleteProperty(savedDocuments, key);
  });

  it('does not report the cells of the provider replacing it on the same graph', async () => {
    const graph = createGraph();
    function Document({ documentId }: Readonly<{ documentId: string }>) {
      return (
        <GraphProvider
          key={documentId}
          graph={graph}
          initialCells={DOCUMENTS[documentId]}
          onCellsChange={saveDocument[documentId]}
        />
      );
    }
    const { rerender } = render(<Document documentId="a" />);
    rerender(<Document documentId="b" />);
    await flushMicrotasks();
    expect(savedDocuments.a).toBeUndefined();
    expect(cellIds(graph.getCells())).toEqual(['b1', 'b2']);
  });

  it('does not write its controlled cells into the graph of the provider replacing it', async () => {
    const graph = createGraph();
    function Document({ documentId }: Readonly<{ documentId: string }>) {
      return <GraphProvider key={documentId} graph={graph} cells={DOCUMENTS[documentId]} />;
    }
    const { rerender } = render(<Document documentId="a" />);
    const addedIds: string[] = [];
    graph.on('add', (cell: dia.Cell) => addedIds.push(String(cell.id)));
    rerender(<Document documentId="b" />);
    await flushMicrotasks();
    expect(addedIds).not.toContain('a1');
    expect(cellIds(graph.getCells())).toEqual(['b1', 'b2']);
  });

  it('does not call its callbacks for graph changes right after the unmount', async () => {
    const graph = createGraph();
    const onCellsChange = jest.fn();
    const onIncrementalCellsChange = jest.fn();
    const { unmount } = render(
      <GraphProvider
        graph={graph}
        initialCells={SINGLE_CELL}
        onCellsChange={onCellsChange}
        onIncrementalCellsChange={onIncrementalCellsChange}
      />
    );
    onCellsChange.mockClear();
    onIncrementalCellsChange.mockClear();

    unmount();
    graph.resetCells([{ ...element('y') }]);
    graph.addCell({ ...element('z') });
    await flushMicrotasks();

    expect(onCellsChange).not.toHaveBeenCalled();
    expect(onIncrementalCellsChange).not.toHaveBeenCalled();
  });
});
