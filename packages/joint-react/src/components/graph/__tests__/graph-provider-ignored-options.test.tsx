/* eslint-disable react-perf/jsx-no-new-function-as-prop */
import { render, waitFor } from '@testing-library/react';
import { dia } from '@joint/core';
import { GraphProvider } from '../graph-provider';
import { useGraph } from '../../../hooks/use-graph';
import { DEFAULT_CELL_NAMESPACE, GraphStore } from '../../../store/graph-store';

const IGNORED_MESSAGE = 'ignored because a `graph` was passed in';

function GraphProbe({ onGraph }: Readonly<{ onGraph: (graph: dia.Graph) => void }>) {
  const { graph } = useGraph();
  onGraph(graph);
  return null;
}

async function renderProvider(props: Partial<React.ComponentProps<typeof GraphProvider>>) {
  let graph: dia.Graph | null = null;
  const onGraph = (currentGraph: dia.Graph) => {
    graph = currentGraph;
  };
  render(
    <GraphProvider {...props}>
      <GraphProbe onGraph={onGraph} />
    </GraphProvider>
  );
  await waitFor(() => {
    expect(graph).not.toBeNull();
  });
  return graph as unknown as dia.Graph;
}

let warnSpy: jest.SpyInstance;

function ignoredWarnings(): string[] {
  return warnSpy.mock.calls.map(([message]) => String(message)).filter((message) => message.includes(IGNORED_MESSAGE));
}

beforeEach(() => {
  warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warnSpy.mockRestore();
});

describe('GraphProvider — graph options with a graph passed in', () => {
  it('does not warn for a graph passed in alone', async () => {
    const externalGraph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
    expect(await renderProvider({ graph: externalGraph })).toBe(externalGraph);
    expect(ignoredWarnings()).toEqual([]);
  });

  it('does not warn for the options of a graph the provider creates', async () => {
    await renderProvider({ cellNamespace: {}, layerNamespace: {} });
    expect(ignoredWarnings()).toEqual([]);
  });

  it('does not warn when the graph comes from a store passed in', async () => {
    // The hidden `store` prop wins over `graph`, which is then not what the options are ignored for.
    const store = new GraphStore({});
    try {
      const externalGraph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
      const graph = await renderProvider({ store, graph: externalGraph, cellNamespace: {} });
      expect(graph).toBe(store.graph);
      expect(ignoredWarnings()).toEqual([]);
    } finally {
      store.destroy(false);
    }
  });

  it('warns once per ignored option, and does not apply the cell namespace', async () => {
    class CustomElement extends dia.Element {}
    const externalGraph = new dia.Graph({}, { cellNamespace: DEFAULT_CELL_NAMESPACE });
    const cellNamespace = externalGraph.getCellNamespace();
    const props = {
      graph: externalGraph,
      cellNamespace: { custom: { Element: CustomElement } },
      layerNamespace: {},
    };
    expect(await renderProvider(props)).toBe(externalGraph);
    // One warning per prop that is set: `cellModel` is not.
    expect(ignoredWarnings()).toHaveLength(2);
    expect(ignoredWarnings()[0]).toContain('`cellNamespace` is ignored');
    expect(ignoredWarnings()[1]).toContain('`layerNamespace` is ignored');
    // The namespace of the prop is not registered on the graph.
    expect(externalGraph.getCellNamespace()).toBe(cellNamespace);
    expect(() => externalGraph.addCell({ id: 'a', type: 'custom.Element' })).toThrow();

    // A second provider with the same props does not repeat the warnings.
    await renderProvider(props);
    expect(ignoredWarnings()).toHaveLength(2);
  });
});
