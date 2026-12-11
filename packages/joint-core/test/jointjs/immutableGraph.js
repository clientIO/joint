'use strict';

QUnit.module('immutable graph', function(hooks) {

    const createGraph = function(options) {
        return new joint.dia.Graph({}, Object.assign({ cellNamespace: joint.shapes }, options));
    };

    const createRectangle = function(attributes) {
        return new joint.shapes.standard.Rectangle(Object.assign({
            id: 'rect',
            position: { x: 10, y: 20 },
            size: { width: 100, height: 40 },
            attrs: { body: { fill: 'white' }, label: { text: 'a' }}
        }, attributes));
    };

    // The default, stated explicitly: the suite is also run with the option
    // on by default for every graph (see `test/immutable.js`).
    const MUTABLE = { immutable: false };

    const createGraphWithRectangle = function(options, attributes) {
        const graph = createGraph(options);
        const rectangle = createRectangle(attributes);
        graph.addCell(rectangle);
        return { graph, rectangle };
    };

    QUnit.module('default (mutable) graph', function() {

        QUnit.test('a path without a property sets nothing', function(assert) {

            [MUTABLE, { immutable: true }].forEach((options) => {
                const { graph, rectangle } = createGraphWithRectangle(options);
                const keys = Object.keys(rectangle.attributes);
                const spy = sinon.spy();
                graph.on('all', spy);

                rectangle.prop([], 5);
                rectangle.prop([null, 'x'], 5);
                rectangle.prop([undefined], 5);

                assert.ok(spy.notCalled);
                assert.deepEqual(Object.keys(rectangle.attributes), keys);
            });
        });

        QUnit.test('a handler receives the value of the record the write changed', function(assert) {

            const model = new joint.mvc.Model();
            const spy = sinon.spy();
            model.on('change:a', () => {
                model.attributes = Object.assign({}, model.attributes, { b: 'replaced' });
            });
            model.on('change:b', spy);

            model.set({ a: 1, b: 1 });

            assert.equal(spy.firstCall.args[1], 1);
        });

        QUnit.test('writes change the attributes in place', function(assert) {

            const { rectangle } = createGraphWithRectangle(MUTABLE);
            const record = rectangle.attributes;
            const attrs = record.attrs;

            rectangle.attr('body/fill', 'red');

            assert.strictEqual(rectangle.attributes, record, 'the record is the same object');
            assert.notStrictEqual(rectangle.attributes.attrs, attrs, 'the legacy deep merge copies attrs');
            assert.equal(rectangle.attr('body/fill'), 'red');
        });

        QUnit.test('a deep-equal value is not a change', function(assert) {

            const { rectangle } = createGraphWithRectangle(MUTABLE);
            const spy = sinon.spy();
            rectangle.on('change:size', spy);

            rectangle.set('size', { width: 100, height: 40 });

            assert.ok(spy.notCalled);
        });

        QUnit.test('a function value is stored, not called', function(assert) {

            const { rectangle } = createGraphWithRectangle(MUTABLE);
            const fn = function() { return 'called'; };

            rectangle.set('custom', fn);

            assert.strictEqual(rectangle.get('custom'), fn);
        });

        QUnit.test('addCell writes the z-index into the passed attributes', function(assert) {

            const graph = createGraph(MUTABLE);
            const json = { id: 'a', type: 'standard.Rectangle' };

            graph.addCell(json);

            assert.equal(typeof json.z, 'number');
        });

        QUnit.test('adding a cell that is already in the graph changes nothing', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle(MUTABLE);

            graph.addCell({ id: 'rect', type: 'standard.Rectangle', position: { x: 1, y: 2 }});

            assert.deepEqual(rectangle.get('position'), { x: 10, y: 20 });
        });
    });

    QUnit.module('immutable graph', function() {

        QUnit.test('a cell outside of the graph is mutable until it is added', function(assert) {

            const graph = createGraph({ immutable: true });
            const rectangle = createRectangle();
            const record = rectangle.attributes;

            rectangle.set('custom', 1);
            assert.strictEqual(rectangle.attributes, record, 'not added: written in place');

            graph.addCell(rectangle);
            rectangle.set('custom', 2);
            assert.notStrictEqual(rectangle.attributes, record, 'added: the record is replaced');
            assert.equal(record.custom, 1, 'the previous record is untouched');
        });

        QUnit.test('a write replaces the record and keeps the previous one', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const before = rectangle.attributes;

            rectangle.set('position', { x: 1, y: 2 });

            assert.notStrictEqual(rectangle.attributes, before);
            assert.deepEqual(before.position, { x: 10, y: 20 });
            assert.deepEqual(rectangle.attributes.position, { x: 1, y: 2 });
            assert.strictEqual(rectangle.attributes.size, before.size, 'untouched values are shared');
            assert.strictEqual(rectangle.previousAttributes().size, before.size);
            assert.strictEqual(rectangle.previous('position'), before.position);
        });

        QUnit.test('values are compared by reference', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const spy = sinon.spy();
            rectangle.on('change:size', spy);
            const size = rectangle.get('size');

            rectangle.set('size', size);
            assert.ok(spy.notCalled, 'the same reference is not a change');

            rectangle.set('size', { width: 100, height: 40 });
            assert.ok(spy.calledOnce, 'an equal but new object is a change');
        });

        QUnit.test('NaN and -0 do not produce a change', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const spy = sinon.spy();
            rectangle.on('change', spy);

            rectangle.set('value', NaN);
            assert.equal(spy.callCount, 1);
            rectangle.set('value', NaN);
            assert.equal(spy.callCount, 1, 'NaN equals NaN');

            rectangle.set('zero', 0);
            assert.equal(spy.callCount, 2);
            rectangle.set('zero', -0);
            assert.equal(spy.callCount, 2, '-0 equals 0');
        });

        QUnit.test('events and changed attributes', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const changeSpy = sinon.spy();
            const attributeSpy = sinon.spy();
            rectangle.on('change', changeSpy);
            rectangle.on('change:position', attributeSpy);

            rectangle.set({ position: { x: 5, y: 5 }, size: rectangle.get('size') });

            assert.ok(changeSpy.calledOnce);
            assert.ok(attributeSpy.calledOnce);
            assert.deepEqual(Object.keys(rectangle.changed), ['position']);
            assert.ok(rectangle.hasChanged('position'));
            assert.notOk(rectangle.hasChanged('size'));
        });

        QUnit.test('unset removes the attribute from a new record', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true }, { custom: 1 });
            const before = rectangle.attributes;

            rectangle.unset('custom');

            assert.notOk('custom' in rectangle.attributes);
            assert.equal(before.custom, 1);
        });

        QUnit.test('set with an updater function', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });

            rectangle.set('size', (size) => ({ ...size, width: size.width + 1 }));

            assert.deepEqual(rectangle.get('size'), { width: 101, height: 40 });
        });

        QUnit.test('set with an updater of the whole record', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const spy = sinon.spy();
            rectangle.on('change', spy);
            const before = rectangle.attributes;

            rectangle.set((attributes) => attributes);
            assert.strictEqual(rectangle.attributes, before, 'returning the same record changes nothing');
            assert.ok(spy.notCalled);

            rectangle.set((attributes) => ({ ...attributes, angle: 90 }));
            assert.equal(rectangle.angle(), 90);
            assert.strictEqual(rectangle.attributes.size, before.size, 'untouched values are shared');
            assert.ok(spy.calledOnce);
        });

        QUnit.test('a function can be stored with the object form', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const fn = function() {};

            rectangle.set({ custom: fn });
            assert.strictEqual(rectangle.get('custom'), fn);

            rectangle.set('custom', () => fn);
            assert.strictEqual(rectangle.get('custom'), fn);
        });

        QUnit.test('attr() copies only the path it writes', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const before = rectangle.attributes;

            rectangle.attr('body/fill', 'red');

            const after = rectangle.attributes;
            assert.notStrictEqual(after.attrs, before.attrs);
            assert.notStrictEqual(after.attrs.body, before.attrs.body);
            assert.strictEqual(after.attrs.label, before.attrs.label, 'a sibling branch is shared');
            assert.strictEqual(after.size, before.size);
            assert.equal(before.attrs.body.fill, 'white');
            assert.equal(after.attrs.body.fill, 'red');
        });

        QUnit.test('writing the same value keeps the record', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const spy = sinon.spy();
            rectangle.on('change', spy);
            const before = rectangle.attributes;

            rectangle.attr('body/fill', 'white');

            assert.strictEqual(rectangle.attributes, before);
            assert.ok(spy.notCalled);
        });

        QUnit.test('prop() and attr() accept an updater', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });

            rectangle.attr('label/text', (text) => text + 'b');
            rectangle.prop('custom/count', (count) => (count || 0) + 1);
            rectangle.prop(['custom', 'count'], (count) => count + 1);

            assert.equal(rectangle.attr('label/text'), 'ab');
            assert.equal(rectangle.prop('custom/count'), 2);
        });

        QUnit.test('prop() with a path creates arrays for integer segments', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });

            rectangle.prop('custom/list/1/x', 5);

            const list = rectangle.prop('custom/list');
            assert.ok(Array.isArray(list));
            assert.equal(list.length, 2);
            assert.equal(list[1].x, 5);
        });

        QUnit.test('prop() with rewrite replaces instead of merging', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });

            rectangle.attr('body', { stroke: 'red' }, { rewrite: true });

            assert.deepEqual(rectangle.attr('body'), { stroke: 'red' });
        });

        QUnit.test('prop() with an object merges into the current value', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const before = rectangle.attributes;

            rectangle.prop({ attrs: { body: { stroke: 'blue' }}});

            assert.equal(rectangle.attr('body/stroke'), 'blue');
            assert.equal(rectangle.attr('body/fill'), 'white');
            assert.strictEqual(rectangle.attributes.attrs.label, before.attrs.label);
        });

        QUnit.test('removeProp() copies only the path', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const before = rectangle.attributes;

            rectangle.removeProp('attrs/label/text');

            assert.notOk('text' in rectangle.attributes.attrs.label);
            assert.equal(before.attrs.label.text, 'a');
            assert.strictEqual(rectangle.attributes.attrs.body, before.attrs.body);
        });

        QUnit.test('prototype pollution through a path is ignored', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const record = rectangle.attributes;

            rectangle.prop('custom/__proto__/polluted', true);
            rectangle.prop(['__proto__', 'polluted'], true);

            assert.strictEqual({}.polluted, undefined);
            assert.strictEqual(rectangle.attributes, record, 'nothing is written');
            assert.strictEqual(Object.getPrototypeOf(rectangle.attributes), Object.prototype);
        });

        QUnit.test('ports are written without changing the previous record', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const before = rectangle.attributes;

            rectangle.addPort({ id: 'p1' });
            rectangle.addPort({ id: 'p2' });
            const withPorts = rectangle.attributes;
            rectangle.removePort('p1');

            assert.notOk('ports' in before, 'the original record has no ports');
            assert.deepEqual(withPorts.ports.items.map((port) => port.id), ['p1', 'p2']);
            assert.deepEqual(rectangle.prop('ports/items').map((port) => port.id), ['p2']);
        });

        QUnit.test('geometry helpers write new records', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const before = rectangle.attributes;

            rectangle.translate(5, 5);
            rectangle.resize(50, 60);
            rectangle.rotate(30);

            assert.deepEqual(before.position, { x: 10, y: 20 });
            assert.deepEqual(rectangle.get('position'), { x: 15, y: 25 });
            assert.deepEqual(rectangle.size(), { width: 50, height: 60 });
            assert.equal(rectangle.angle(), 30);
        });

        QUnit.test('links write new records', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const link = new joint.shapes.standard.Link({ source: { id: rectangle.id }, target: { x: 100, y: 100 }});
            graph.addCell(link);
            const before = link.attributes;

            link.vertices([{ x: 10, y: 10 }]);
            link.insertVertex(1, { x: 20, y: 20 });
            link.label(0, { attrs: { text: { text: 'hi' }}});
            link.router('manhattan');
            link.connector('rounded', { radius: 5 });

            assert.notOk('vertices' in before);
            assert.equal(link.vertices().length, 2);
            assert.equal(link.router().name, 'manhattan');
            assert.equal(link.connector().name, 'rounded');
            assert.equal(link.label(0).attrs.text.text, 'hi');
            assert.equal(graph.getConnectedLinks(rectangle).length, 1);
        });

        QUnit.test('addCell does not change the passed attributes', function(assert) {

            const graph = createGraph({ immutable: true });
            const json = { id: 'a', type: 'standard.Rectangle' };

            graph.addCell(json);

            assert.notOk('z' in json);
            assert.equal(typeof graph.getCell('a').get('z'), 'number');
        });

        QUnit.test('resetCells keeps the passed attributes', function(assert) {

            const graph = createGraph({ immutable: true });
            const json = deepFreeze({
                id: 'a',
                type: 'standard.Rectangle',
                position: { x: 0, y: 0 },
                data: { list: [1] }
            });

            graph.resetCells([json]);

            const cell = graph.getCell('a');
            assert.strictEqual(cell.get('data'), json.data);
            // A value that equals the default of the class is kept by reference too.
            assert.strictEqual(cell.get('position'), json.position);
        });

        QUnit.test('a cell removed from the graph keeps writing copy-on-write', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const record = rectangle.attributes;
            rectangle.remove();

            rectangle.set('custom', 1);

            assert.notStrictEqual(rectangle.attributes, record);
            assert.notOk('custom' in record, 'the record held before the removal is not changed');
        });

        QUnit.test('a cell that was never in an immutable graph stays mutable', function(assert) {

            const graph = createGraph(MUTABLE);
            const rectangle = createRectangle();
            graph.addCell(rectangle);
            rectangle.remove();
            const record = rectangle.attributes;

            rectangle.set('custom', 1);

            assert.strictEqual(rectangle.attributes, record);
        });

        QUnit.test('link.router() and link.connector() store a function instead of calling it', function(assert) {

            const graph = createGraph({ immutable: true });
            const link = new joint.shapes.standard.Link({ id: 'link' });
            graph.addCell(link);
            const router = sinon.spy(function() { return []; });
            const connector = sinon.spy(function() { return 'M 0 0'; });

            link.router(router);
            link.connector(connector);

            assert.strictEqual(link.get('router'), router);
            assert.strictEqual(link.get('connector'), connector);
            assert.ok(router.notCalled);
            assert.ok(connector.notCalled);
        });

        QUnit.test('a write made inside a change handler is seen by the later change events', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const values = [];
            rectangle.on('change:first', function(cell) {
                cell.set('second', 'from handler');
            });
            rectangle.on('change:second', function(cell, value) {
                values.push(value);
            });

            rectangle.set({ first: 1, second: 'from set' });

            assert.equal(rectangle.get('second'), 'from handler');
            assert.deepEqual(values, ['from handler', 'from handler']);
        });

        QUnit.test('a path through a class instance keeps its prototype', function(assert) {

            class Box {
                constructor() { this.value = 1; }
                read() { return this.value; }
            }
            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const box = new Box();
            rectangle.set('custom', { box });

            rectangle.prop('custom/box/value', 5);

            const next = rectangle.get('custom').box;
            assert.notStrictEqual(next, box);
            assert.ok(next instanceof Box);
            assert.equal(next.read(), 5);
            assert.equal(box.value, 1, 'the instance held before is not changed');
        });

        QUnit.test('undefined is stored and a key is removed only as a change', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const record = rectangle.attributes;

            rectangle.set('custom', undefined);
            assert.strictEqual(rectangle.attributes, record, 'a missing key set to undefined is not a change');

            rectangle.set('custom', 1);
            rectangle.set('custom', undefined);
            assert.ok('custom' in rectangle.attributes, 'a key changed to undefined is stored');

            rectangle.set('custom', 1);
            rectangle.unset('custom');
            assert.notOk('custom' in rectangle.attributes, 'a key holding a value is removed');
        });

        QUnit.test('removing a path that does not exist keeps the record', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const record = rectangle.attributes;
            const spy = sinon.spy();
            rectangle.on('change', spy);

            rectangle.removeProp('attrs/body/missing');
            rectangle.removeProp('missing/nested');

            assert.strictEqual(rectangle.attributes, record);
            assert.ok(spy.notCalled);
        });

        QUnit.test('a __proto__ key inside a merged or written value is ignored', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const payload = JSON.parse('{"__proto__": {"polluted": true}, "safe": 1}');

            rectangle.prop('custom', payload);
            rectangle.prop('custom/nested', payload);
            rectangle.prop('custom/__proto__/polluted', true, { rewrite: true });

            assert.strictEqual({}.polluted, undefined);
            assert.strictEqual(Object.getPrototypeOf(rectangle.get('custom')), Object.prototype);
            assert.equal(rectangle.prop('custom/nested/safe'), 1);
        });

        QUnit.test('a __proto__ key does not change the prototype of the record', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });
            const prototype = Object.getPrototypeOf(rectangle.attributes);

            rectangle.prop('__proto__/polluted', true);
            rectangle.prop(['__proto__', 'polluted'], true);
            rectangle.set(JSON.parse('{"__proto__": {"polluted": true}}'));

            assert.strictEqual(Object.getPrototypeOf(rectangle.attributes), prototype);
            assert.strictEqual(rectangle.attributes.polluted, undefined);
            assert.strictEqual({}.polluted, undefined);
        });

        QUnit.test('the graph attributes are replaced on write as well', function(assert) {

            const graph = createGraph({ immutable: true });
            const record = graph.attributes;

            graph.set('custom', 1);
            graph.set('custom', (custom) => custom + 1);

            assert.notStrictEqual(graph.attributes, record);
            assert.notOk('custom' in record);
            assert.equal(graph.get('custom'), 2);
        });

        QUnit.test('the option applies only to its own graph', function(assert) {

            const immutable = createGraphWithRectangle({ immutable: true });
            const mutable = createGraphWithRectangle(MUTABLE);
            const mutableRecord = mutable.rectangle.attributes;

            immutable.rectangle.set('custom', 1);
            mutable.rectangle.set('custom', 1);

            assert.strictEqual(mutable.rectangle.attributes, mutableRecord);
        });

        QUnit.test('toJSON() does not expose the record', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });

            const json = rectangle.toJSON();
            json.attrs.body.fill = 'changed';

            assert.equal(rectangle.attr('body/fill'), 'white');
        });
    });

    QUnit.module('syncCells()', function() {

        QUnit.test('new JSON that holds the same data changes what it changes in the default graph', function(assert) {

            const run = (options) => {
                const graph = createGraph(options);
                graph.addCells([
                    { id: 'a', type: 'standard.Rectangle', position: { x: 1, y: 2 }, size: { width: 3, height: 4 }},
                    { id: 'b', type: 'standard.Rectangle' },
                    { id: 'link', type: 'standard.Link', source: { id: 'a' }, target: { id: 'b' }, vertices: [{ x: 5, y: 6 }] }
                ]);
                const eventNames = [];
                graph.on('all', (eventName) => eventNames.push(eventName));
                graph.syncCells(JSON.parse(JSON.stringify(graph.toJSON().cells)));
                return eventNames;
            };

            const eventNames = run({ immutable: true });
            assert.deepEqual(eventNames, run(MUTABLE));
            ['change:position', 'change:size', 'change:source', 'change:vertices'].forEach((eventName) => {
                assert.notOk(eventNames.includes(eventName), eventName);
            });
        });

        QUnit.test('an unchanged record is skipped', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const spy = sinon.spy();
            rectangle.on('change', spy);

            graph.syncCells([rectangle.attributes]);

            assert.ok(spy.notCalled);
        });

        QUnit.test('the very same record keeps the record of the cell', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const record = rectangle.attributes;

            graph.syncCells([record]);

            assert.strictEqual(rectangle.attributes, record);
        });

        QUnit.test('only the changed keys of a derived record fire', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const record = rectangle.attributes;
            const positionSpy = sinon.spy();
            const sizeSpy = sinon.spy();
            rectangle.on('change:position', positionSpy);
            rectangle.on('change:size', sizeSpy);

            graph.syncCells([{ ...record, position: { x: 1, y: 2 }}]);

            assert.ok(positionSpy.calledOnce);
            assert.ok(sizeSpy.notCalled);
            assert.deepEqual(rectangle.get('position'), { x: 1, y: 2 });
        });

        QUnit.test('adds and removes cells', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });

            graph.syncCells([rectangle.attributes, { id: 'b', type: 'standard.Rectangle' }], { remove: true });
            assert.equal(graph.getCells().length, 2);

            graph.syncCells([{ id: 'b', type: 'standard.Rectangle' }], { remove: true });
            assert.deepEqual(graph.getCells().map((cell) => cell.id), ['b']);
        });
    });

    QUnit.module('addCell()', function() {

        QUnit.test('the values of the passed attributes are kept by reference', function(assert) {

            const graph = createGraph({ immutable: true });
            const json = {
                id: 'a',
                type: 'standard.Rectangle',
                position: { x: 1, y: 2 },
                size: { width: 3, height: 4 },
                data: { list: [1, 2] }
            };

            graph.addCell(json);

            const cell = graph.getCell('a');
            assert.strictEqual(cell.get('position'), json.position);
            assert.strictEqual(cell.get('size'), json.size);
            assert.strictEqual(cell.get('data'), json.data);
            assert.deepEqual(json.position, { x: 1, y: 2 }, 'the passed attributes are not changed');
        });

        QUnit.test('the defaults of the cell type are not shared with the cell', function(assert) {

            const graph = createGraph({ immutable: true });

            graph.addCell({ id: 'a', type: 'standard.Rectangle', attrs: { body: { fill: 'red' }}});

            const cell = graph.getCell('a');
            const defaults = joint.shapes.standard.Rectangle.prototype.defaults;
            assert.equal(cell.attr('body/fill'), 'red');
            assert.equal(cell.attr('body/stroke'), defaults.attrs.body.stroke, 'the defaults are merged in');
            assert.notStrictEqual(cell.attr('label'), defaults.attrs.label);
        });

        QUnit.test('the very same record of an existing cell changes nothing', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const spy = sinon.spy();
            graph.on('all', spy);
            const record = rectangle.attributes;

            graph.addCell(record);
            graph.addCell(rectangle);

            assert.strictEqual(rectangle.attributes, record);
            assert.equal(graph.getCells().length, 1);
            assert.ok(spy.notCalled);
        });

        QUnit.test('a new record of an existing cell updates the cell', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const positionSpy = sinon.spy();
            const sizeSpy = sinon.spy();
            const addSpy = sinon.spy();
            rectangle.on('change:position', positionSpy);
            rectangle.on('change:size', sizeSpy);
            graph.on('add', addSpy);

            graph.addCell({ ...rectangle.attributes, position: { x: 1, y: 2 }});

            assert.equal(graph.getCells().length, 1);
            assert.strictEqual(graph.getCell('rect'), rectangle, 'the cell model is kept');
            assert.deepEqual(rectangle.get('position'), { x: 1, y: 2 });
            assert.ok(positionSpy.calledOnce);
            assert.ok(sizeSpy.notCalled);
            assert.ok(addSpy.notCalled);
        });
    });

    QUnit.module('resetCells()', function() {

        QUnit.test('the updater receives the records of the cells', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const updater = sinon.spy((cells) => cells);

            graph.resetCells(updater);

            assert.equal(updater.firstCall.args[0].length, 1);
            assert.strictEqual(updater.firstCall.args[0][0], rectangle.attributes);
        });

        QUnit.test('returning the very same array changes nothing', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            const spy = sinon.spy();
            graph.on('all', spy);

            graph.resetCells((cells) => cells);

            assert.strictEqual(graph.getCell('rect'), rectangle);
            assert.ok(spy.notCalled);
        });

        QUnit.test('the updater must return an array', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });

            assert.throws(() => graph.resetCells(() => undefined), /must return an array/);
            assert.strictEqual(graph.getCell('rect'), rectangle);
        });

        QUnit.test('the records of the untouched cells keep their values by reference', function(assert) {

            const { graph, rectangle } = createGraphWithRectangle({ immutable: true });
            graph.addCell({ id: 'b', type: 'standard.Rectangle' });
            const before = rectangle.attributes;

            graph.resetCells((cells) => cells.map((cell) => (cell.id === 'b' ? { ...cell, angle: 30 } : cell)));

            const after = graph.getCell('rect').attributes;
            assert.equal(graph.getCell('b').get('angle'), 30);
            ['position', 'size', 'attrs'].forEach((key) => assert.strictEqual(after[key], before[key], key));
        });

        QUnit.test('a new array resets the cells', function(assert) {

            const { graph } = createGraphWithRectangle({ immutable: true });
            const resetSpy = sinon.spy();
            graph.on('reset', resetSpy);

            graph.resetCells((cells) => [...cells, { id: 'b', type: 'standard.Rectangle', z: 2 }]);
            assert.deepEqual(graph.getCells().map((cell) => cell.id), ['rect', 'b']);
            assert.ok(resetSpy.calledOnce);

            graph.resetCells((cells) => cells.filter((cell) => cell.id !== 'rect'));
            assert.deepEqual(graph.getCells().map((cell) => cell.id), ['b']);
        });
    });

    // Everything passed to the graph and every record it hands out is frozen,
    // so a write that changes any of them in place throws.
    QUnit.module('frozen records', function(hooks) {

        const freezeRecords = function(graph) {
            graph.getCells().forEach((cell) => deepFreeze(cell.attributes));
        };

        hooks.beforeEach(function() {
            this.graph = createGraph({ immutable: true });
            this.graph.on('all', () => freezeRecords(this.graph));
        });

        QUnit.test('adding, resetting and syncing frozen attributes', function(assert) {

            const { graph } = this;
            const createJSON = (id) => deepFreeze({
                id,
                type: 'standard.Rectangle',
                position: { x: 1, y: 2 },
                size: { width: 3, height: 4 },
                attrs: { body: { fill: 'red' }},
                ports: { items: [{ id: 'in' }] },
                data: { list: [1, 2] }
            });

            graph.addCell(createJSON('a'));
            graph.addCells([createJSON('b'), createJSON('c')]);
            graph.syncCells([createJSON('a'), createJSON('d')], { remove: true });
            graph.resetCells([createJSON('e'), createJSON('f')]);
            graph.resetCells((cells) => cells.filter((cell) => cell.id === 'e'));

            assert.deepEqual(graph.getCells().map((cell) => cell.id), ['e']);
            assert.deepEqual(graph.getCell('e').get('data'), { list: [1, 2] });
        });

        QUnit.test('writing to an element', function(assert) {

            const { graph } = this;
            const rectangle = createRectangle({ ports: { items: [{ id: 'in' }] }});
            graph.addCell(rectangle);
            freezeRecords(graph);

            rectangle.set('custom', { a: 1 });
            rectangle.set((attributes) => ({ ...attributes, custom: { a: 2 }}));
            rectangle.prop('custom/b/c', 3);
            rectangle.prop({ custom: { d: [1, 2] }});
            rectangle.removeProp('custom/a');
            rectangle.attr('body/fill', 'red');
            rectangle.attr({ label: { text: 'b' }});
            rectangle.removeAttr('label/text');
            rectangle.position(5, 6);
            rectangle.translate(1, 1);
            rectangle.resize(50, 60);
            rectangle.rotate(30);
            rectangle.scale(2, 2);
            rectangle.addPort({ id: 'out' });
            rectangle.portProp('out', 'attrs/circle/r', 5);
            rectangle.removePort('in');
            rectangle.toFront();
            rectangle.toBack();
            rectangle.unset('custom');

            assert.deepEqual(rectangle.position().toJSON(), { x: 12, y: 14 });
            assert.deepEqual(rectangle.getPorts().map((port) => port.id), ['out']);
            assert.notOk('custom' in rectangle.attributes);
        });

        QUnit.test('writing to a link', function(assert) {

            const { graph } = this;
            const source = createRectangle({ id: 'source' });
            const target = createRectangle({ id: 'target' });
            const link = new joint.shapes.standard.Link({ id: 'link', source: { id: 'source' }, target: { id: 'target' }});
            graph.addCells([source, target, link]);
            freezeRecords(graph);

            link.vertices([{ x: 10, y: 10 }]);
            link.insertVertex(1, { x: 20, y: 20 });
            link.vertex(0, { x: 11, y: 11 });
            link.removeVertex(1);
            link.appendLabel({ attrs: { text: { text: 'a' }}});
            link.label(0, { position: 0.3 });
            link.insertLabel(0, { attrs: { text: { text: 'b' }}});
            link.removeLabel(0);
            link.router('manhattan', { step: 10 });
            link.connector('rounded');
            link.source({ x: 1, y: 2 });
            link.target(target, { anchor: { name: 'center' }});
            link.translate(5, 5);
            link.scale(2, 2);

            assert.deepEqual(link.vertices(), [{ x: 32, y: 32 }]);
            assert.equal(link.labels().length, 1);
            assert.equal(link.target().id, 'target');
        });

        QUnit.test('embedding, fitting and removing cells', function(assert) {

            const { graph } = this;
            const parent = createRectangle({ id: 'parent' });
            const child = createRectangle({ id: 'child', position: { x: 200, y: 200 }});
            const link = new joint.shapes.standard.Link({ id: 'link', source: { id: 'parent' }, target: { id: 'child' }});
            graph.addCells([parent, child, link]);
            freezeRecords(graph);

            parent.embed(child);
            parent.fitToChildren({ padding: 10 });
            parent.translate(10, 10);
            child.fitParent({ padding: 5 });
            parent.unembed(child);
            link.reparent();
            child.remove();

            assert.deepEqual(graph.getCells().map((cell) => cell.id), ['parent']);
            assert.deepEqual(parent.getEmbeddedCells(), []);
        });

        QUnit.test('layers', function(assert) {

            const { graph } = this;
            graph.addLayer({ id: 'back' });
            const layer = graph.getLayer('back');
            const record = deepFreeze(layer.attributes);

            layer.set('custom', 1);
            layer.set('custom', (custom) => custom + 1);

            assert.notStrictEqual(layer.attributes, record);
            assert.notOk('custom' in record);
            assert.equal(layer.get('custom'), 2);
        });

        QUnit.test('rendering and updating views', function(assert) {

            const { graph } = this;
            const paper = new joint.dia.Paper({
                el: fixtures.getElement().appendChild(document.createElement('div')),
                model: graph,
                cellViewNamespace: joint.shapes,
                async: false
            });
            const source = createRectangle({ id: 'source' });
            const target = createRectangle({ id: 'target', position: { x: 300, y: 300 }});
            const link = new joint.shapes.standard.Link({ id: 'link', source: { id: 'source' }, target: { id: 'target' }});
            graph.addCells([source, target, link]);
            freezeRecords(graph);

            source.attr('body/fill', 'red');
            source.position(40, 50);
            source.addPort({ id: 'out', group: 'a' });
            link.router('orthogonal');
            link.appendLabel({ attrs: { text: { text: 'a' }}});
            target.translate(20, 20);

            assert.equal(source.findView(paper).findNode('body').getAttribute('fill'), 'red');
            assert.ok(link.findView(paper).getConnection().length() > 0);
            paper.remove();
        });
    });

    QUnit.module('equivalence with the default graph', function() {

        const operations = [
            (cell) => cell.attr('body/fill', 'red'),
            (cell) => cell.attr({ label: { text: 'b', fill: 'blue' }}),
            (cell) => cell.prop('attrs/body/stroke', 'green'),
            (cell) => cell.prop('custom/list/1/x', 5),
            (cell) => cell.prop('custom/list/0', { a: 1 }, { rewrite: true }),
            (cell) => cell.prop('custom/list/0', { b: 2 }),
            (cell) => cell.removeProp('attrs/label/text'),
            (cell) => cell.removeProp('custom/list/0'),
            (cell) => cell.position(5, 6),
            (cell) => cell.resize(7, 8),
            (cell) => cell.rotate(30),
            (cell) => cell.translate(3, 4),
            (cell) => cell.addPort({ id: 'p1', group: 'a' }),
            (cell) => cell.addPort({ id: 'p2' }),
            (cell) => cell.prop('ports/items/0/attrs/circle/r', 4),
            (cell) => cell.removePort('p1'),
            (cell) => cell.set('z', 9),
            (cell) => cell.prop({ custom: { a: { b: 1 }}}),
            (cell) => cell.prop('custom/a/b', undefined),
            (cell) => cell.attr('body/fill', undefined, { rewrite: true }),
            (cell) => cell.prop('custom/a', { c: [1, 2, 3] }),
            (cell) => cell.prop('custom/a/c', [4]),
            (cell) => cell.prop('custom/a/c', [4, 5], { rewrite: true }),
            (cell) => cell.unset('custom'),
            (cell) => cell.attr('body/fill', 'white'),
        ];

        // The legacy merge leaves a key whose value is `undefined`; the immutable
        // one removes the key. Both read as `undefined`, so compare the JSON.
        const toComparableJSON = (cell) => JSON.parse(JSON.stringify(cell.toJSON()));

        QUnit.test('the same operations give the same attributes', function(assert) {

            const legacy = createGraphWithRectangle(MUTABLE).rectangle;
            const immutable = createGraphWithRectangle({ immutable: true }).rectangle;

            operations.forEach((operation, index) => {
                operation(legacy);
                operation(immutable);
                assert.deepEqual(toComparableJSON(immutable), toComparableJSON(legacy), 'operation #' + index);
            });
        });

        QUnit.test('writing undefined with rewrite removes the key', function(assert) {

            const { rectangle } = createGraphWithRectangle({ immutable: true });

            rectangle.attr('body/fill', undefined, { rewrite: true });

            assert.notOk('fill' in rectangle.attr('body'));
        });

        QUnit.test('a custom merge strategy is applied', function(assert) {

            const strategy = function(objectValue, sourceValue) {
                if (Array.isArray(objectValue)) return sourceValue;
            };
            const previousStrategy = joint.config.cellMergeStrategy;
            joint.config.cellMergeStrategy = strategy;

            try {
                const legacy = createGraphWithRectangle(MUTABLE).rectangle;
                const immutable = createGraphWithRectangle({ immutable: true }).rectangle;
                [legacy, immutable].forEach((cell) => {
                    cell.prop('custom/list', [1, 2, 3]);
                    cell.prop('custom/list', [9]);
                });

                assert.deepEqual(immutable.prop('custom/list'), [9]);
                assert.deepEqual(toComparableJSON(immutable), toComparableJSON(legacy));
            } finally {
                joint.config.cellMergeStrategy = previousStrategy;
            }
        });
    });

    QUnit.module('with a paper', function(hooks) {

        hooks.beforeEach(function() {

            const paperEl = document.createElement('div');
            fixtures.getElement().appendChild(paperEl);
            this.graph = createGraph({ immutable: true });
            this.paper = new joint.dia.Paper({
                el: paperEl,
                model: this.graph,
                cellViewNamespace: joint.shapes,
            });
        });

        hooks.afterEach(function() {

            this.paper.remove();
        });

        QUnit.test('the view follows copy-on-write changes', function(assert) {

            const rectangle = createRectangle();
            this.graph.addCell(rectangle);
            const view = rectangle.findView(this.paper);

            rectangle.attr('body/fill', 'red');
            rectangle.position(40, 50);
            rectangle.addPort({ id: 'p1', group: 'a' });

            assert.equal(view.findNode('body').getAttribute('fill'), 'red');
            assert.equal(view.el.getAttribute('transform'), 'translate(40,50)');
            assert.equal(view.el.querySelectorAll('.joint-port').length, 1);
        });

        QUnit.test('embedding and connected links keep working', function(assert) {

            const parent = createRectangle({ id: 'parent' });
            const child = createRectangle({ id: 'child' });
            this.graph.addCells([parent, child]);
            parent.embed(child);
            const link = new joint.shapes.standard.Link({ source: { id: 'parent' }, target: { id: 'child' }});
            this.graph.addCell(link);

            parent.translate(10, 10);

            assert.deepEqual(parent.getEmbeddedCells().map((cell) => cell.id), ['child']);
            assert.deepEqual(child.get('position'), { x: 20, y: 30 });
            assert.deepEqual(this.graph.getConnectedLinks(parent).map((cell) => cell.id), [link.id]);
        });
    });

    // The number of `change` events the graph fires while `write` runs.
    const countChanges = function(graph, write) {
        const spy = sinon.spy();
        graph.on('change', spy);
        write();
        graph.off('change', spy);
        return spy.callCount;
    };

    const createConnectedGraph = function() {
        const graph = createGraph({ immutable: true });
        graph.addCells([
            { id: 'a', type: 'standard.Rectangle', position: { x: 0, y: 0 }, size: { width: 40, height: 40 }},
            { id: 'b', type: 'standard.Rectangle', position: { x: 200, y: 100 }, size: { width: 40, height: 40 }},
            { id: 'link', type: 'standard.Link', source: { id: 'a' }, target: { id: 'b' }}
        ]);
        return { graph, a: graph.getCell('a'), b: graph.getCell('b'), link: graph.getCell('link') };
    };

    QUnit.module('setters', function() {

        QUnit.test('set() with a new object is a change, even when it holds the same data', function(assert) {

            const { graph, a } = createConnectedGraph();

            const changes = countChanges(graph, () => a.set('position', { x: 0, y: 0 }));

            assert.equal(changes, 1);
        });

        QUnit.test('a handler that derives a value ends when it compares before it writes', function(assert) {

            const { a } = createConnectedGraph();
            const buildSpy = sinon.spy(() => {
                const label = { text: `count: ${a.get('count')}` };
                if (joint.util.isEqual(a.get('label'), label)) return;
                a.set('label', label);
            });
            a.on('change', () => {
                if (a.hasChanged('count')) buildSpy();
            });

            a.set('count', 1);

            assert.deepEqual(a.get('label'), { text: 'count: 1' });
            assert.equal(buildSpy.callCount, 2);
        });

        QUnit.test('an element setter with the current values changes nothing', function(assert) {

            const { graph, a, b } = createConnectedGraph();
            a.embed(b);
            a.fitToChildren();
            const record = a.attributes;

            const changes = countChanges(graph, () => {
                a.position(a.position().x, a.position().y);
                a.resize(a.size().width, a.size().height);
                a.scale(1, 1);
                a.fitToChildren();
                a.embed(b);
                a.translate(10, 10, { restrictedArea: a.getBBox({ deep: true }) });
                b.fitParent();
            });

            assert.equal(changes, 0);
            assert.strictEqual(a.attributes, record);
        });

        QUnit.test('a link setter with the current values changes nothing', function(assert) {

            const { graph, a, b, link } = createConnectedGraph();
            link.source(a, { port: 'out' });
            link.router('manhattan', { step: 20 });
            link.connector('rounded');
            link.vertices([{ x: 50, y: 60 }]);
            link.labels([{ attrs: { text: { text: 'label' }}}]);
            const record = link.attributes;

            const changes = countChanges(graph, () => {
                link.source(a, { port: 'out' });
                link.target(b);
                link.target({ id: 'b' });
                link.router('manhattan', { step: 20 });
                link.connector('rounded');
                link.vertices([{ x: 50, y: 60 }]);
                link.labels([{ attrs: { text: { text: 'label' }}}]);
                link.translate(0, 0);
                link.reparent();
            });

            assert.equal(changes, 0);
            assert.strictEqual(link.attributes, record);
        });

        QUnit.test('a link setter with new values is a change that shares the rest', function(assert) {

            const { a, link } = createConnectedGraph();
            link.vertices([{ x: 50, y: 60 }]);
            const before = link.attributes;

            link.source(a, { port: 'out' });
            link.vertices([{ x: 50, y: 61 }]);

            assert.deepEqual(link.get('source'), { id: 'a', port: 'out' });
            assert.deepEqual(link.get('vertices'), [{ x: 50, y: 61 }]);
            assert.strictEqual(link.get('target'), before.target);
            assert.deepEqual(before.vertices, [{ x: 50, y: 60 }]);
        });

        QUnit.test('disconnecting twice changes the link once', function(assert) {

            const { graph, link } = createConnectedGraph();

            const changes = countChanges(graph, () => {
                link.disconnect();
                link.disconnect();
            });

            assert.equal(changes, 1);
        });

        QUnit.test('a handler that sets the value again ends', function(assert) {

            const { a } = createConnectedGraph();
            const positionSpy = sinon.spy(() => a.position(70, 70));
            const sizeSpy = sinon.spy(() => {
                const { width, height } = a.size();
                a.resize(Math.max(width, 100), Math.max(height, 50));
            });
            a.on('change:position', positionSpy);
            a.on('change:size', sizeSpy);

            a.position(1, 1);
            a.resize(10, 10);

            assert.deepEqual(a.get('position'), { x: 70, y: 70 });
            assert.deepEqual(a.get('size'), { width: 100, height: 50 });
            assert.equal(positionSpy.callCount, 2);
            assert.equal(sizeSpy.callCount, 2);
        });

        QUnit.test('a path write with the current value changes nothing', function(assert) {

            const { graph, a, link } = createConnectedGraph();
            link.prop(['source', 'anchor'], { name: 'top', args: { dx: 1 }}, { rewrite: true });
            a.prop('data/list', [1, 2]);
            const record = link.attributes;

            const changes = countChanges(graph, () => {
                link.prop(['source', 'anchor'], { name: 'top', args: { dx: 1 }}, { rewrite: true });
                a.prop('data/list', [1, 2]);
                a.prop('data/list/1', 2);
                a.prop({ data: { list: [1, 2] }});
                a.attr('body/fill', a.attr('body/fill'));
            });

            assert.equal(changes, 0);
            assert.strictEqual(link.attributes, record);
        });
    });

    QUnit.module('updaters', function() {

        QUnit.test('the updater is called once with the current value', function(assert) {

            const { a } = createConnectedGraph();
            a.prop('data', { list: [1, 2, 3] });
            const list = a.prop('data/list');
            const keyUpdater = sinon.spy((size) => size);
            const pathUpdater = sinon.spy((value) => value);
            const record = a.attributes;

            a.set('size', keyUpdater);
            a.prop('data/list', pathUpdater);

            assert.ok(keyUpdater.calledOnce);
            assert.strictEqual(keyUpdater.firstCall.args[0], record.size);
            assert.ok(pathUpdater.calledOnce);
            assert.strictEqual(pathUpdater.firstCall.args[0], list);
            assert.strictEqual(a.attributes, record, 'returning the current value changes nothing');
        });

        QUnit.test('the result of a path updater replaces the value', function(assert) {

            const { a } = createConnectedGraph();
            a.prop('data', { list: [1, 2, 3], keep: true, drop: true });

            a.prop('data/list', (list) => list.filter((item) => item !== 2));
            a.prop('data', ({ drop, ...rest }) => rest);
            a.attr('label', () => ({ text: 'only' }));

            assert.deepEqual(a.prop('data'), { list: [1, 3], keep: true });
            assert.deepEqual(a.attr('label'), { text: 'only' });
        });

        QUnit.test('the result of a record updater is set like the object form', function(assert) {

            const { a } = createConnectedGraph();
            a.set('custom', 1);

            a.set(() => ({ angle: 30 }));

            assert.equal(a.get('angle'), 30);
            assert.equal(a.get('custom'), 1);
        });

        QUnit.test('a function is stored when an updater returns it', function(assert) {

            const { graph, link } = createConnectedGraph();
            const router = (vertices) => vertices;

            link.set('router', () => router);
            assert.strictEqual(link.get('router'), router);

            link.prop('connector', () => router);
            assert.strictEqual(link.get('connector'), router);

            graph.set('callback', () => router);
            assert.strictEqual(graph.get('callback'), router);
        });

        QUnit.test('the options are passed on', function(assert) {

            const { a } = createConnectedGraph();
            const spy = sinon.spy();
            a.on('change:angle', spy);

            a.set('angle', (angle) => angle + 30, { custom: true });
            a.set('angle', (angle) => angle + 30, { silent: true });

            assert.equal(a.get('angle'), 60);
            assert.ok(spy.calledOnce);
            assert.strictEqual(spy.firstCall.args[0], a);
            assert.equal(spy.firstCall.args[1], 30);
            assert.equal(spy.firstCall.args[2].custom, true);
        });

        QUnit.test('a default cell stores the function', function(assert) {

            const graph = createGraph(MUTABLE);
            const rectangle = createRectangle();
            graph.addCell(rectangle);
            const callback = () => 'called';

            rectangle.set('callback', callback);
            rectangle.prop('data/callback', callback);

            assert.strictEqual(rectangle.get('callback'), callback);
            assert.strictEqual(rectangle.prop('data/callback'), callback);
        });
    });

    QUnit.module('model contract', function() {

        QUnit.test('the handlers receive the cell, the value and the options', function(assert) {

            const { a } = createConnectedGraph();
            const spy = sinon.spy();
            a.on('change:data', spy);

            a.prop('data/count', 5, { custom: true });

            const [cell, value, opt] = spy.firstCall.args;
            assert.strictEqual(cell, a);
            assert.strictEqual(value, a.get('data'));
            assert.equal(opt.custom, true);
            assert.equal(opt.propertyPath, 'data/count');
            assert.equal(opt.propertyValue, 5);
            assert.deepEqual(opt.propertyPathArray, ['data', 'count']);
        });

        QUnit.test('a set nested in a handler joins the change', function(assert) {

            const { a } = createConnectedGraph();
            const changeSpy = sinon.spy();
            a.on('change:angle', () => a.set('custom', 1));
            a.on('change', changeSpy);
            const before = a.attributes;

            a.set('angle', 45);

            assert.ok(changeSpy.calledOnce);
            assert.deepEqual(a.changed, { angle: 45, custom: 1 });
            assert.strictEqual(a.previousAttributes(), before);
            assert.equal(a.previous('angle'), 0);
            assert.notOk('custom' in before);
        });

        QUnit.test('changedAttributes() compares by reference', function(assert) {

            const { a } = createConnectedGraph();
            const size = a.get('size');

            assert.strictEqual(a.changedAttributes({ size }), false);
            assert.deepEqual(a.changedAttributes({ size: { ...size }}), { size });
        });

        QUnit.test('a record is replaced only by a change', function(assert) {

            const { graph, a } = createConnectedGraph();
            const record = a.attributes;

            const changes = countChanges(graph, () => {
                a.set('missing', undefined);
                a.set({ missing: undefined, angle: 0 });
                a.unset('missing');
                a.prop('missing/path', undefined, { rewrite: true });
            });

            assert.equal(changes, 1, 'only the container of the missing path is created');
            assert.deepEqual(a.get('missing'), {});
            assert.strictEqual(a.attributes.size, record.size);
        });

        QUnit.test('setting the record itself resets the changed attributes', function(assert) {

            const { a } = createConnectedGraph();
            a.set('custom', 1);
            const record = a.attributes;

            a.set(a.attributes);

            assert.strictEqual(a.attributes, record);
            assert.notOk(a.hasChanged());
        });

        QUnit.test('silent, unset and clear', function(assert) {

            const { a } = createConnectedGraph();
            const spy = sinon.spy();
            a.on('change', spy);
            const before = a.attributes;

            a.set('custom', 1, { silent: true });
            assert.equal(a.attributes.custom, 1);
            assert.ok(spy.notCalled);

            a.unset('custom');
            assert.notOk('custom' in a.attributes);
            assert.ok(spy.calledOnce);

            a.clear();
            assert.deepEqual(a.attributes, {});
            assert.equal(before.id, 'a');
        });

        QUnit.test('an invalid write leaves the record as it is', function(assert) {

            const { a } = createConnectedGraph();
            a.validate = (attributes) => (attributes.angle > 360 ? 'too much' : undefined);
            const record = a.attributes;

            const result = a.set('angle', 400, { validate: true });

            assert.strictEqual(result, false);
            assert.strictEqual(a.attributes, record);
        });

        QUnit.test('changing the id keeps the cell reachable', function(assert) {

            const { graph, a, link } = createConnectedGraph();

            a.set('id', 'renamed');

            assert.strictEqual(graph.getCell('renamed'), a);
            assert.notOk(graph.getCell('a'));
            assert.equal(link.get('source').id, 'a');
        });
    });

    QUnit.module('path writes', function() {

        QUnit.test('a nested NaN is not a change', function(assert) {

            const { graph, a } = createConnectedGraph();
            a.prop('data/value', NaN);

            assert.equal(countChanges(graph, () => a.prop({ data: { value: NaN }})), 0);
            assert.equal(countChanges(graph, () => a.prop('data/value', NaN)), 0);
        });

        QUnit.test('the very same object is merged in one step, also when it is cyclic', function(assert) {

            const { graph, a } = createConnectedGraph();
            const cyclic = { name: 'cyclic' };
            cyclic.self = cyclic;
            a.prop('data', cyclic);

            assert.equal(countChanges(graph, () => a.prop('data', cyclic)), 0);
            assert.strictEqual(a.get('data'), cyclic);
        });

        QUnit.test('an object is merged into a class instance', function(assert) {

            const { a } = createConnectedGraph();
            const bounds = new joint.g.Rect(1, 2, 3, 4);
            a.set('bounds', bounds);

            a.prop({ bounds: { x: 9 }});

            assert.ok(a.get('bounds') instanceof joint.g.Rect);
            assert.deepEqual(a.get('bounds').toJSON(), { x: 9, y: 2, width: 3, height: 4 });
            assert.equal(bounds.x, 1, 'the instance itself is not changed');
        });

        QUnit.test('the segments of a path are used as they are', function(assert) {

            const { a } = createConnectedGraph();
            a.set('data', { '007': { name: 'bond' }});

            a.prop('data/007/name', (name) => name + '!');
            a.prop('data/list/0', 'first');
            a.prop([], 1);

            assert.deepEqual(a.get('data'), { '007': { name: 'bond!' }, list: ['first'] });
        });

        QUnit.test('the result is the same as in the default graph', function(assert) {

            const writes = [
                (cell) => cell.prop('data/a/b', 1),
                (cell) => cell.prop('data/list', [1, 2, 3]),
                (cell) => cell.prop('data/list', [4]),
                (cell) => cell.prop('data/list/1', 5),
                (cell) => cell.prop('data/list', [6], { rewrite: true }),
                (cell) => cell.prop(['data', 'a'], { c: 2 }),
                (cell) => cell.prop({ data: { a: { d: 3 }}}),
                (cell) => cell.prop('data/a', undefined, { rewrite: true }),
                (cell) => cell.removeProp('data/list/0'),
                (cell) => cell.attr('label/text', 'text'),
                (cell) => cell.attr({ body: { fill: 'red', stroke: undefined }}),
                (cell) => cell.removeAttr('body/fill')
            ];
            const run = (options) => {
                const { rectangle } = createGraphWithRectangle(options);
                // A key holding `undefined` is not a part of the JSON: the default graph
                // stores such a key, the immutable one leaves the record as it is.
                return writes.map((write) => {
                    write(rectangle);
                    return JSON.parse(JSON.stringify(rectangle.toJSON()));
                });
            };

            assert.deepEqual(run({ immutable: true }), run(MUTABLE));
        });

        QUnit.test('a custom merge strategy sees the whole update', function(assert) {

            const previousStrategy = joint.config.cellMergeStrategy;
            joint.config.cellMergeStrategy = (a, b) => (Array.isArray(a) ? b : undefined);
            const run = (options) => {
                const graph = createGraph(options);
                graph.addCell({
                    id: 'link',
                    type: 'standard.Link',
                    labels: [{ position: 0.2, attrs: { text: { text: 'a' }}}, { position: 0.8 }]
                });
                const link = graph.getCell('link');
                link.label(0, { position: 0.9 });
                link.prop({ labels: [{ position: 0.5 }] });
                return link.toJSON();
            };
            try {
                assert.deepEqual(run({ immutable: true }), run(MUTABLE));
            } finally {
                joint.config.cellMergeStrategy = previousStrategy;
            }
        });

        QUnit.test('a custom defaults merge strategy sees the defaults', function(assert) {

            const previousStrategy = joint.config.cellDefaultsMergeStrategy;
            joint.config.cellDefaultsMergeStrategy = (a, b, key) => (key === 'attrs' ? { custom: true } : undefined);
            const run = (options) => {
                const graph = createGraph(options);
                graph.addCell({ id: 'a', type: 'standard.Rectangle', z: 1 });
                return graph.getCell('a').attributes;
            };
            try {
                assert.deepEqual(run({ immutable: true }).attrs, { custom: true });
                assert.deepEqual(run({ immutable: true }), run(MUTABLE));
            } finally {
                joint.config.cellDefaultsMergeStrategy = previousStrategy;
            }
        });
    });

    QUnit.module('ports', function() {

        QUnit.test('a port without an id gets one without changing the passed attributes', function(assert) {

            const graph = createGraph({ immutable: true });
            const json = deepFreeze({
                id: 'a',
                type: 'standard.Rectangle',
                ports: { items: [{ group: 'in' }, { id: 'known' }] }
            });

            graph.addCell(json);

            const [first, second] = graph.getCell('a').get('ports').items;
            assert.equal(typeof first.id, 'string');
            assert.notOk('id' in json.ports.items[0]);
            assert.strictEqual(second, json.ports.items[1]);
        });

        QUnit.test('the handlers of a port change receive the ports with their ids', function(assert) {

            const { graph, a } = createConnectedGraph();
            const spy = sinon.spy((element, ports) => {
                const [{ id }] = ports.items;
                assert.equal(typeof id, 'string');
                assert.strictEqual(ports, element.get('ports'));
                assert.equal(element.changed.ports.items[0].id, id);
                assert.equal(element.changedAttributes().ports.items[0].id, id);
            });
            graph.on('change:ports', spy);

            a.addPort({ group: 'in' });

            assert.ok(spy.calledOnce);
        });

        QUnit.test('the same JSON with ports without ids changes nothing', function(assert) {

            const graph = createGraph({ immutable: true });
            const createJSON = () => ({
                id: 'a',
                type: 'standard.Rectangle',
                ports: { items: [{ group: 'in' }, { group: 'in' }] }
            });
            const json = deepFreeze(createJSON());
            graph.addCell(json);
            const element = graph.getCell('a');
            const ports = element.get('ports');
            graph.addCell({
                id: 'link',
                type: 'standard.Link',
                source: { id: 'a', port: ports.items[0].id },
                target: { x: 10, y: 10 }
            });
            const spy = sinon.spy();
            element.on('all', spy);

            graph.addCell(json);
            graph.addCell(createJSON());
            graph.syncCells([createJSON()]);

            assert.ok(spy.notCalled);
            assert.strictEqual(element.get('ports'), ports);
            assert.ok(graph.getCell('link'), 'the link to the port is kept');
        });

        QUnit.test('a port that equals the current one gets its own id when that id is taken', function(assert) {

            const { a } = createConnectedGraph();
            a.addPort({ group: 'in' });
            const [port] = a.get('ports').items;

            a.prop('ports/items', [{ group: 'in' }, port], { rewrite: true });

            const [first, second] = a.get('ports').items;
            assert.strictEqual(second, port);
            assert.notEqual(first.id, port.id);
            assert.equal(typeof first.id, 'string');
        });

        QUnit.test('the same port object can be added more than once', function(assert) {

            const { a, b } = createConnectedGraph();
            const port = deepFreeze({ group: 'in' });

            a.addPort(port);
            a.addPort(port);
            b.addPorts([port, port]);

            const ids = [...a.getPorts(), ...b.getPorts()].map(({ id }) => id);
            assert.equal(new Set(ids).size, 4);
        });
    });

    QUnit.module('adding a cell that is in the graph', function() {

        const createJSON = () => ({ id: 'a', type: 'standard.Rectangle', attrs: { body: { fill: 'red' }}});

        QUnit.test('the same attributes change nothing', function(assert) {

            const graph = createGraph({ immutable: true });
            const json = createJSON();
            graph.addCell(json);
            const cell = graph.getCell('a');
            const record = cell.attributes;
            const spy = sinon.spy();
            graph.on('all', spy);

            graph.addCell(json);
            graph.addCells([createJSON()]);
            graph.addCell(cell);

            const eventNames = spy.args.map(([eventName]) => eventName);
            assert.deepEqual(eventNames, ['batch:start', 'batch:stop'], 'only the batch of addCells() is reported');
            assert.strictEqual(cell.attributes, record);
            assert.equal(cell.attr('body/stroke'), '#000000', 'the defaults are kept');
        });

        QUnit.test('new attributes update the cell and keep the rest', function(assert) {

            const graph = createGraph({ immutable: true });
            graph.addCell(createJSON());
            const cell = graph.getCell('a');
            cell.position(50, 60);
            const spy = sinon.spy();
            cell.on('change', spy);

            graph.addCell({ id: 'a', type: 'standard.Rectangle', attrs: { body: { fill: 'blue' }}, angle: 30 });

            assert.strictEqual(graph.getCell('a'), cell);
            assert.ok(spy.calledOnce);
            assert.equal(cell.attr('body/fill'), 'blue');
            assert.equal(cell.attr('body/stroke'), '#000000');
            assert.equal(cell.get('angle'), 30);
            assert.deepEqual(cell.get('position'), { x: 50, y: 60 });
        });

        QUnit.test('another type replaces the cell', function(assert) {

            const graph = createGraph({ immutable: true });
            graph.addCell(createJSON());
            const cell = graph.getCell('a');

            graph.addCell({ id: 'a', type: 'standard.Ellipse' });

            assert.notStrictEqual(graph.getCell('a'), cell);
            assert.equal(graph.getCell('a').get('type'), 'standard.Ellipse');
        });

        QUnit.test('an unknown type throws and keeps the cell', function(assert) {

            const graph = createGraph({ immutable: true });
            graph.addCell(createJSON());
            const cell = graph.getCell('a');

            assert.throws(() => graph.addCell({ id: 'a', type: 'standard.Unknown' }), /Could not find cell constructor/);
            assert.throws(() => graph.addCell({ id: 'a', type: 5 }), /cell type must be a string/);
            assert.strictEqual(graph.getCell('a'), cell);
            assert.notOk(graph.hasActiveBatch());
        });

        QUnit.test('the default graph ignores it', function(assert) {

            const graph = createGraph(MUTABLE);
            graph.addCell(createJSON());
            const cell = graph.getCell('a');

            graph.addCell({ id: 'a', type: 'standard.Rectangle', angle: 30 });

            assert.strictEqual(graph.getCell('a'), cell);
            assert.equal(cell.get('angle'), 0);
        });
    });

    QUnit.module('which models are immutable', function() {

        QUnit.test('an option named `immutable` does not make a cell immutable', function(assert) {

            const graph = createGraph(MUTABLE);
            const json = { id: 'a', type: 'standard.Rectangle' };

            graph.addCell(json, { immutable: true });
            graph.resetCells([json], { immutable: true });
            const rectangle = new joint.shapes.standard.Rectangle({}, { immutable: true });

            assert.strictEqual(graph.getCell('a')._immutable, false);
            assert.strictEqual(rectangle._immutable, false);
        });

        QUnit.test('a cell follows the graph it is added to', function(assert) {

            const { a } = createConnectedGraph();
            const mutableGraph = createGraph(MUTABLE);
            const immutableRecord = a.attributes;

            a.remove();
            a.set('angle', 10);
            assert.notStrictEqual(a.attributes, immutableRecord, 'removed, the cell stays immutable');

            mutableGraph.addCell(a);
            const mutableRecord = a.attributes;
            a.set('angle', 20);
            assert.strictEqual(a.attributes, mutableRecord, 'in a default graph, the cell is mutable');
            assert.equal(immutableRecord.angle, 0, 'the record read earlier is not changed');

            mutableGraph.removeCells([a]);
            createGraph({ immutable: true }).addCell(a);
            a.set('angle', 30);
            assert.equal(mutableRecord.angle, 20);
        });

        QUnit.test('the layers', function(assert) {

            const graph = createGraph({ immutable: true });
            graph.addLayer({ id: 'top' });
            const layer = graph.getLayer('top');
            const record = layer.attributes;

            layer.set('custom', 1);

            assert.notStrictEqual(layer.attributes, record);
            assert.notOk('custom' in record);
        });
    });

    QUnit.module('the cells of a layer', function() {

        const getModels = (graph) => graph.getDefaultLayer().cellCollection.models;

        QUnit.test('the array is replaced when a cell is added, removed or moved', function(assert) {

            const { graph, a } = createConnectedGraph();
            const ids = (models) => models.map((cell) => cell.id);

            const initial = getModels(graph);
            graph.addCell({ id: 'c', type: 'standard.Rectangle' });
            const added = getModels(graph);
            a.toFront();
            const moved = getModels(graph);
            a.remove();
            const removed = getModels(graph);
            graph.resetCells([]);

            assert.deepEqual(ids(initial), ['a', 'b', 'link']);
            assert.deepEqual(ids(added), ['a', 'b', 'link', 'c']);
            assert.deepEqual(ids(moved), ['b', 'link', 'c', 'a']);
            assert.deepEqual(ids(removed), ['b', 'c']);
            assert.deepEqual(getModels(graph), []);
        });

        QUnit.test('the array is kept when the cells stay as they are', function(assert) {

            const { graph, a } = createConnectedGraph();
            const models = getModels(graph);

            a.position(5, 5);
            a.set('z', a.get('z'));
            graph.getDefaultLayer().cellCollection.sort();
            graph.syncCells([{ id: 'a', type: 'standard.Rectangle', angle: 30 }]);

            assert.strictEqual(getModels(graph), models);
        });

        QUnit.test('the cells that are in order are not sorted again', function(assert) {

            const { graph } = createConnectedGraph();
            const collection = graph.getDefaultLayer().cellCollection;
            const sortBySpy = sinon.spy(collection, 'sortBy');
            const sortSpy = sinon.spy();
            graph.on('sort', sortSpy);

            graph.addCell({ id: 'c', type: 'standard.Rectangle' });
            assert.ok(sortBySpy.notCalled, 'a cell added to the front');
            assert.ok(sortSpy.calledOnce, 'the sort event is triggered as before');

            graph.addCell({ id: 'd', type: 'standard.Rectangle', z: -1 });
            assert.ok(sortBySpy.calledOnce, 'a cell added to the back');
            assert.deepEqual(graph.getCells().map((cell) => cell.id), ['d', 'a', 'b', 'link', 'c']);
        });

        QUnit.test('the order is the same as in the default graph', function(assert) {

            const run = (options) => {
                const graph = createGraph(options);
                const order = [];
                graph.addCells([
                    { id: 'a', type: 'standard.Rectangle', z: 3 },
                    { id: 'b', type: 'standard.Rectangle', z: 1 },
                    { id: 'c', type: 'standard.Rectangle' },
                    { id: 'd', type: 'standard.Rectangle', z: 3 }
                ]);
                // The cells are left out of order until the next sort.
                graph.getCell('d').set('z', 0, { sort: false });
                order.push(graph.getCells().map((cell) => cell.id));
                graph.addCell({ id: 'e', type: 'standard.Rectangle' });
                order.push(graph.getCells().map((cell) => cell.id));
                graph.addCell({ id: 'f', type: 'standard.Rectangle', z: 2 });
                graph.getCell('a').toBack();
                order.push(graph.getCells().map((cell) => cell.id));
                return order;
            };

            assert.deepEqual(run({ immutable: true }), run(MUTABLE));
        });

        QUnit.test('the array of a collection is kept when a write changes nothing', function(assert) {

            const collection = new joint.mvc.Collection();
            collection._immutable = true;
            collection.add([{ id: 1, z: 1 }, { id: 2, z: 2 }]);
            const models = collection.models;

            collection.remove('missing');
            collection.set(models.slice());
            collection.comparator = (a, b) => a.get('z') - b.get('z');
            collection.sort();
            assert.strictEqual(collection.models, models);

            collection.get(1).set('z', 3);
            collection.sort();
            assert.deepEqual(collection.models.map((model) => model.id), [2, 1]);
            assert.deepEqual(models.map((model) => model.id), [1, 2], 'the array read earlier is not changed');
        });

        QUnit.test('a collection sorts its models as the default one', function(assert) {

            const keySets = [
                [3, 1, 2], [1, 2, 3], [1, 1, 2], [0, -0, 0], [-Infinity, 0, Infinity],
                [2, NaN, 1], [1, 2, NaN], [NaN, 1, 2], [1, undefined, 0], [undefined, 1, 2],
                [1, null, 0], ['b', 'a', 'c'], [1, '1', 0], [1, 2, '3'], [true, false, 1]
            ];
            const comparators = {
                'one argument': (model) => model.get('key'),
                'attribute name': 'key',
                'two arguments': (a, b) => (a.get('key') > b.get('key') ? 1 : -1)
            };
            const run = (keys, comparator, isImmutable) => {
                const collection = new joint.mvc.Collection();
                collection._immutable = isImmutable;
                collection.comparator = comparator;
                const order = [];
                keys.forEach((key, index) => {
                    collection.add({ id: index, key });
                    order.push(collection.map((model) => model.id));
                });
                // Left out of order until the next sort.
                collection.add({ id: 'unsorted', key: keys[0] }, { sort: false });
                collection.add({ id: 'last', key: keys[keys.length - 1] });
                order.push(collection.map((model) => model.id));
                collection.sort();
                order.push(collection.map((model) => model.id));
                return order;
            };

            Object.keys(comparators).forEach((name) => {
                keySets.forEach((keys) => {
                    const comparator = comparators[name];
                    assert.deepEqual(run(keys, comparator, true), run(keys, comparator, false), `${name}: ${keys.map(String)}`);
                });
            });
        });

        QUnit.test('the default graph changes the array in place', function(assert) {

            const graph = createGraph(MUTABLE);
            graph.addCell({ id: 'a', type: 'standard.Rectangle' });
            const models = getModels(graph);

            graph.getCell('a').remove();

            assert.strictEqual(getModels(graph), models);
            assert.equal(models.length, 0);
        });
    });

    QUnit.module('routing', function(hooks) {

        hooks.beforeEach(function() {

            const paperEl = document.createElement('div');
            fixtures.getElement().appendChild(paperEl);
            const { graph, link } = createConnectedGraph();
            this.link = link;
            this.paper = new joint.dia.Paper({
                el: paperEl,
                model: graph,
                cellViewNamespace: joint.shapes
            });
        });

        hooks.afterEach(function() {

            this.paper.remove();
        });

        QUnit.test('a router does not change the directions of the link', function(assert) {

            const { link, paper } = this;
            const directions = deepFreeze([
                { offsetX: 10, offsetY: 0, cost: 10 },
                { offsetX: 0, offsetY: 10, cost: 10 },
                { offsetX: -10, offsetY: 0, cost: 10 },
                { offsetX: 0, offsetY: -10, cost: 10 }
            ]);

            link.router({ name: 'manhattan', args: { directions }});

            assert.strictEqual(link.get('router').args.directions, directions);
            assert.deepEqual(Object.keys(directions[0]), ['offsetX', 'offsetY', 'cost']);
            assert.ok(link.findView(paper).getConnection().segments.length > 1);
        });

        QUnit.test('a router and a connector function are used', function(assert) {

            const { link, paper } = this;
            const router = sinon.spy(() => [{ x: 100, y: 0 }]);
            const connector = sinon.spy(joint.connectors.straight);

            link.router(router);
            link.connector(connector);

            assert.strictEqual(link.get('router'), router);
            assert.ok(router.called);
            assert.ok(connector.called);
            assert.deepEqual(link.findView(paper).route.map(({ x, y }) => ({ x, y })), [{ x: 100, y: 0 }]);
        });
    });
});
