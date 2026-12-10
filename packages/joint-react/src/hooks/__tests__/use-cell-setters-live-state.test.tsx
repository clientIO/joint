import { renderHook, act, waitFor } from '@testing-library/react';
import { graphProviderWrapper } from '../../utils/test-wrappers';
import { useSetCell, useSetCellData } from '../use-cell-setters';
import { useGraphTransaction } from '../use-graph-transaction';
import { useGraphStore } from '../use-graph-store';
import { useOnGraphEvents } from '../use-on-graph-events';
import { ELEMENT_MODEL_TYPE } from '../../mvc/element-model';
import type { AnyCellRecord, CellRecord, ElementRecord } from '../../types/cell.types';

const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve));

const initialCells: readonly CellRecord[] = [
  {
    id: 'a',
    type: ELEMENT_MODEL_TYPE,
    position: { x: 0, y: 0 },
    size: { width: 10, height: 10 },
    data: { label: 'a', count: 1 },
  } as CellRecord,
];

const wrapper = graphProviderWrapper({ initialCells });

let seenPreviousPosition: unknown;
let seenPreviousSize: unknown;

const resizeViaSetCell = (previous: AnyCellRecord): CellRecord => {
  const element = previous as ElementRecord;
  seenPreviousPosition = element.position;
  seenPreviousSize = element.size;
  return { ...element, size: { width: 99, height: 99 } } as CellRecord;
};

const moveViaSetCell = (previous: AnyCellRecord): CellRecord => {
  const element = previous as ElementRecord;
  seenPreviousSize = element.size;
  return { ...element, position: { x: 777, y: 777 } } as CellRecord;
};

const incrementCount = (previous: Record<string, unknown>): Record<string, unknown> => ({
  ...previous,
  count: Number(previous.count) + 1,
});

beforeEach(() => {
  seenPreviousPosition = undefined;
  seenPreviousSize = undefined;
});

describe('useSetCell/useSetCellData — live diaCell state (#3639 Bug 1)', () => {
  it('updater form inside transaction() sees earlier writes, not the pre-transaction snapshot', async () => {
    const { result } = renderHook(
      () => ({
        setCell: useSetCell(),
        transaction: useGraphTransaction(),
        store: useGraphStore(),
      }),
      { wrapper }
    );
    await waitFor(() => expect(result.current).toBeDefined());
    const { graph } = result.current.store;

    act(() => {
      result.current.transaction(() => {
        graph.getCell('a')!.set('position', { x: 100, y: 100 });
        result.current.setCell('a', resizeViaSetCell);
      });
    });
    await act(async () => flush());

    expect(seenPreviousPosition).toEqual({ x: 100, y: 100 });
    expect(graph.getCell('a')?.get('position')).toEqual({ x: 100, y: 100 });
    expect(graph.getCell('a')?.get('size')).toEqual({ width: 99, height: 99 });
  });

  it('direct form inside transaction() does not revert earlier writes on the same cell', async () => {
    const { result } = renderHook(
      () => ({
        setCell: useSetCell(),
        transaction: useGraphTransaction(),
        store: useGraphStore(),
      }),
      { wrapper }
    );
    await waitFor(() => expect(result.current).toBeDefined());
    const { graph } = result.current.store;

    act(() => {
      result.current.transaction(() => {
        graph.getCell('a')!.set('position', { x: 100, y: 100 });
        result.current.setCell({
          id: 'a',
          type: ELEMENT_MODEL_TYPE,
          size: { width: 55, height: 55 },
        } as CellRecord);
      });
    });
    await act(async () => flush());

    expect(graph.getCell('a')?.get('position')).toEqual({ x: 100, y: 100 });
    expect(graph.getCell('a')?.get('size')).toEqual({ width: 55, height: 55 });
  });

  it('setCell/setCellData on a cell added earlier in the same transaction() apply instead of no-op', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(
      () => ({
        setCell: useSetCell(),
        setCellData: useSetCellData(),
        transaction: useGraphTransaction(),
        store: useGraphStore(),
      }),
      { wrapper }
    );
    await waitFor(() => expect(result.current).toBeDefined());
    const { graph } = result.current.store;

    act(() => {
      result.current.transaction(() => {
        result.current.setCell({
          id: 'n',
          type: ELEMENT_MODEL_TYPE,
          position: { x: 1, y: 1 },
          size: { width: 10, height: 10 },
          data: { count: 0 },
        } as CellRecord);
        result.current.setCellData('n', incrementCount);
        result.current.setCell('n', resizeViaSetCell);
      });
    });
    await act(async () => flush());

    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('[setCell'));
    expect(graph.getCell('n')?.get('data')).toEqual({ count: 1 });
    expect(graph.getCell('n')?.get('size')).toEqual({ width: 99, height: 99 });
    expect(graph.getCell('n')?.get('position')).toEqual({ x: 1, y: 1 });
    warn.mockRestore();
  });

  it('setCell inside a change:size handler does not overwrite the size that just changed', async () => {
    const { result } = renderHook(
      () => {
        const store = useGraphStore();
        const setCell = useSetCell();
        useOnGraphEvents({
          'change:size': (cell) => setCell(cell.id, moveViaSetCell),
        });
        return { store };
      },
      { wrapper }
    );
    await waitFor(() => expect(result.current).toBeDefined());
    const { graph } = result.current.store;

    act(() => {
      graph.getCell('a')!.set('size', { width: 42, height: 42 });
    });
    await act(async () => flush());

    expect(seenPreviousSize).toEqual({ width: 42, height: 42 });
    expect(graph.getCell('a')?.get('size')).toEqual({ width: 42, height: 42 });
    expect(graph.getCell('a')?.get('position')).toEqual({ x: 777, y: 777 });
  });

  it('setCellData inside a change:size handler reads the data changed in the same set()', async () => {
    const { result } = renderHook(
      () => {
        const store = useGraphStore();
        const setCellData = useSetCellData();
        useOnGraphEvents({
          'change:size': (cell) => setCellData(cell.id, incrementCount),
        });
        return { store };
      },
      { wrapper }
    );
    await waitFor(() => expect(result.current).toBeDefined());
    const { graph } = result.current.store;

    act(() => {
      graph.getCell('a')!.set({
        size: { width: 42, height: 42 },
        data: { label: 'a', count: 10 },
      });
    });
    await act(async () => flush());

    expect(graph.getCell('a')?.get('data')).toEqual({ label: 'a', count: 11 });
    expect(graph.getCell('a')?.get('size')).toEqual({ width: 42, height: 42 });
  });
});
