import { render, waitFor } from '@testing-library/react';
import { GraphProvider } from '../graph-provider';
import { GraphStore } from '../../../store';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';

const ELEMENT = {
  type: ELEMENT_MODEL_TYPE,
  position: { x: 0, y: 0 },
  size: { width: 10, height: 10 },
} as const;

const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve));

describe('GraphProvider — store integration', () => {
  it('follows the graph of a supplied store until it unmounts', async () => {
    const externalStore = new GraphStore({});
    const { getByText, unmount } = render(
      <GraphProvider store={externalStore}>
        <span>child</span>
      </GraphProvider>
    );
    await waitFor(() => {
      expect(getByText('child')).toBeDefined();
    });
    externalStore.graph.addCell({ ...ELEMENT, id: 'a' });
    await flush();
    expect(externalStore.graphProjection.cells.has('a')).toBe(true);

    unmount();
    externalStore.graph.addCell({ ...ELEMENT, id: 'b' });
    await flush();
    expect(externalStore.graphProjection.cells.has('b')).toBe(false);
  });
});
