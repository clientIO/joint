import { dia, shapes } from '../../';

const graph = new dia.Graph({}, {
    cellNamespace: shapes,
    immutable: true
});

const rectangle = new shapes.standard.Rectangle({ id: 'rectangle' });
graph.addCell(rectangle);

// An updater of a single attribute receives the current value.
rectangle.set('size', (size) => ({ width: (size?.width ?? 0) + 1, height: size?.height ?? 0 }));
// The type of an attribute that is not declared is not known, so the updater declares it.
rectangle.set('custom', (custom: number) => custom + 1);
rectangle.set('z', (z) => (z ?? 0) + 1, { silent: true });

// An updater of the whole record receives the current attributes.
rectangle.set((attributes) => ({ ...attributes, angle: (attributes.angle ?? 0) + 90 }));
rectangle.set((attributes) => attributes);

// An updater of a nested value.
rectangle.prop('custom/count', (count) => (count || 0) + 1);
rectangle.attr('body/fill', (fill) => fill + '!');

// The updaters of the attributes of the graph and of a layer.
graph.set('custom', (custom: number) => custom + 1);
graph.set((attributes) => attributes);
graph.getLayer(graph.getDefaultLayer().id).set('custom', (custom: number) => custom + 1);

// An updater of the cells of the graph.
graph.resetCells((cells) => cells.filter((cell) => cell.id !== 'rectangle'));
graph.resetCells((cells) => cells);
graph.resetCells((cells) => [...cells, { id: 'another', type: 'standard.Rectangle' }]);
// @ts-expect-error The updater must return the cells.
graph.resetCells((cells) => cells.length);

// The existing forms are unchanged.
rectangle.set('size', { width: 1, height: 1 });
rectangle.set({ angle: 90 }, { silent: true });
// @ts-expect-error The value must match the attribute.
rectangle.set('z', 'top');

// A function passed as the value of an attribute is typed as before.
const link = new shapes.standard.Link();
link.set('router', (vertices, _opt, _linkView) => vertices);
link.set('connector', (sourcePoint, targetPoint, _routePoints) => `M ${sourcePoint.x} ${sourcePoint.y} L ${targetPoint.x} ${targetPoint.y}`);

class CallbackGraph extends dia.Graph<{ callback: (count: number) => number }> {}
new CallbackGraph().set('callback', (count) => count + 1);

// A subclass can still override the methods with their previous signatures.
class CustomGraph extends dia.Graph {
    resetCells(cells: Array<dia.Graph.CellInit>, opt?: dia.Graph.Options): this {
        return super.resetCells(cells, opt);
    }
}

class CustomElement extends dia.Element {
    set(key: string | Record<string, unknown>, value?: unknown, opt?: dia.ModelSetOptions): this {
        if (typeof key === 'string') return super.set(key, value, opt);
        return super.set(key, opt);
    }
}

new CustomGraph().resetCells([]);
new CustomElement().set('angle', 90);

// A typed wrapper of the methods keeps the value signature.
const setArguments: Parameters<dia.Cell['set']> = ['z', 1, { silent: true }];
const resetArguments: Parameters<dia.Graph['resetCells']> = [[{ id: 'a', type: 'standard.Rectangle' }], {}];
rectangle.set(...setArguments);
graph.resetCells(...resetArguments);
