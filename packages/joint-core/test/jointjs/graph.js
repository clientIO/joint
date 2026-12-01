QUnit.module('graph', function(hooks) {
    hooks.beforeEach(function() {
        this.graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
    });

    hooks.afterEach(function() {
        this.graph = null;
    });

    this.setupTestMixtureGraph = function(graph) {
        // An example graph with many sources, sinks, embedded elements and pinned links.
        var a = new joint.shapes.standard.Rectangle({ id: 'a' }).addTo(graph); // e -> a -> b, c, d; parent of aa(aaa)
        var b = new joint.shapes.standard.Rectangle({ id: 'b' }).addTo(graph); // e -> b
        var c = new joint.shapes.standard.Rectangle({ id: 'c' }).addTo(graph); // a -> c
        var d = new joint.shapes.standard.Rectangle({ id: 'd' }).addTo(graph); // d -> e
        var e = new joint.shapes.standard.Rectangle({ id: 'e' }).addTo(graph); // d -> e -> a, b
        var f = new joint.shapes.standard.Rectangle({ id: 'f' }).addTo(graph); // f ->
        var g = new joint.shapes.standard.Rectangle({ id: 'g' }).addTo(graph); // -> g
        new joint.shapes.standard.Rectangle({ id: 'h' }).addTo(graph);

        new joint.shapes.standard.Link({
            id: 'l1',
            source: { id: a.id },
            target: { id: b.id },
        }).addTo(graph); // a -> b
        new joint.shapes.standard.Link({
            id: 'l2',
            source: { id: a.id },
            target: { id: c.id },
        }).addTo(graph); // a -> c
        new joint.shapes.standard.Link({
            id: 'l3',
            source: { id: a.id },
            target: { id: d.id },
        }).addTo(graph); // a -> d
        new joint.shapes.standard.Link({
            id: 'l4',
            source: { id: d.id },
            target: { id: e.id },
        }).addTo(graph); // d -> e
        new joint.shapes.standard.Link({
            id: 'l5',
            source: { id: e.id },
            target: { id: b.id },
        }).addTo(graph); // e -> b
        new joint.shapes.standard.Link({
            id: 'l6',
            source: { id: e.id },
            target: { id: a.id },
        }).addTo(graph); // e -> a
        new joint.shapes.standard.Link({
            id: 'l7',
            source: { id: f.id },
            target: { x: 50, y: 50 },
        }).addTo(graph); // f ->
        new joint.shapes.standard.Link({
            id: 'l8',
            source: { x: 100, y: 100 },
            target: { id: g.id },
        }).addTo(graph); // -> g
        new joint.shapes.standard.Link({
            id: 'l9',
            source: { x: 200, y: 200 },
            target: { x: 300, y: 300 },
        }).addTo(graph); // ->

        // Add hierarchy.
        var aa = new joint.shapes.standard.Rectangle({ id: 'aa' }).addTo(graph); // top -> aa; child of a, parent of aaa
        a.embed(aa);
        var aaa = new joint.shapes.standard.Rectangle({ id: 'aaa' }).addTo(
            graph,
        ); // top, aa -> aaa -> top; aaa -> aaa (loop); child of a(aa)
        aa.embed(aaa);
        var top = new joint.shapes.standard.Rectangle({ id: 'top' }).addTo(
            graph,
        ); // aaa -> top -> aaa
        new joint.shapes.standard.Link({
            id: 'l10',
            source: { id: top.id },
            target: { id: aa.id },
        }).addTo(graph); // top -> aa
        new joint.shapes.standard.Link({
            id: 'l11',
            source: { id: top.id },
            target: { id: aaa.id },
        }).addTo(graph); // top -> aaa
        new joint.shapes.standard.Link({
            id: 'l12',
            source: { id: aaa.id },
            target: { id: top.id },
        }).addTo(graph); // aaa -> top
        new joint.shapes.standard.Link({
            id: 'l13',
            source: { id: aaa.id },
            target: { id: aaa.id },
        }).addTo(graph); // aaa -> aaa
        new joint.shapes.standard.Link({
            id: 'l14',
            source: { id: aa.id },
            target: { id: aaa.id },
        }).addTo(graph); // aa -> aaa
    };

    this.setupTestTreeGraph = function(graph) {
        // make element
        function me(id) {
            return new joint.shapes.standard.Ellipse({
                id: id,
                name: id,
            }).addTo(graph);
        }

        // make link
        function ml(id, a, b) {
            var source = a.x ? a : { id: a.id };
            var target = b.x ? b : { id: b.id };
            return new joint.shapes.standard.Link({
                id: id,
                source: source,
                target: target,
                name: id,
            }).addTo(graph);
        }

        var a = me('a');
        var b = me('b');
        var c = me('c');
        var d = me('d');
        var e = me('e');
        var f = me('f');
        var g = me('g');
        var h = me('h');
        var i = me('i');
        var j = me('j');
        var k = me('k');
        var l = me('l');
        var m = me('m');
        var n = me('n');
        var o = me('o');
        var p = me('p');

        ml('l1', a, b);
        ml('l2', a, c);
        ml('l3', a, d);

        ml('l4', b, e);
        ml('l5', b, f);
        ml('l6', b, g);

        ml('l7', c, h);
        ml('l8', c, i);
        ml('l9', c, j);

        ml('l10', d, k);
        ml('l11', d, l);
        ml('l12', d, m);

        ml('l13', e, n);
        ml('l14', f, o);
        ml('l15', g, p);

        ml('l16', h, b);
        ml('l17', b, c);
    };

    this.setupTestNestedGraph = function(graph) {
        // make element
        function me(id) {
            return new joint.shapes.standard.Ellipse({
                id: id,
                name: id,
            }).addTo(graph);
        }

        // make link
        function ml(id, a, b) {
            var source = a.x ? a : { id: a.id };
            var target = b.x ? b : { id: b.id };
            return new joint.shapes.standard.Link({
                id: id,
                source: source,
                target: target,
                name: id,
            }).addTo(graph);
        }

        var a = me('a');
        var aa = me('aa');
        a.embed(aa);
        var aaa = me('aaa');
        aa.embed(aaa);
        var c = me('c');
        a.embed(c);
        var d = me('d');

        ml('l1', aa, c);
        var l2 = ml('l2', aa, aaa);
        aa.embed(l2);
        ml('l3', c, d);
    };

    QUnit.module('resetCells()', function(hooks) {
        var cells;

        hooks.beforeEach(function() {
            this.graph = new joint.dia.Graph(
                {},
                { cellNamespace: joint.shapes },
            );

            cells = [
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle(),
            ];
        });

        QUnit.test('should return graph', function(assert) {
            var returned = this.graph.resetCells(cells);

            assert.deepEqual(returned, this.graph);
        });

        QUnit.test('resetCells(cell, cell ..)', function(assert) {
            var args = [].concat(cells);

            this.graph.resetCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });

        QUnit.test('resetCells(cell, cell .., opt)', function(assert) {
            var opt = {
                some: 'option',
            };

            var args = [].concat(cells).concat(opt);

            this.graph.resetCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });

        QUnit.test('resetCells(cells)', function(assert) {
            var args = [cells];

            this.graph.resetCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });

        QUnit.test('resetCells(cells, opt)', function(assert) {
            var opt = {
                some: 'option',
            };

            var args = [cells, opt];

            this.graph.resetCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });

        QUnit.test('should replace all cells', function(assert) {
            this.graph.addCells(cells);

            var newCells = [
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle(),
            ];

            this.graph.resetCells(newCells);

            var cellsAfter = this.graph.getCells();

            var allNewCellsExist = _.every(newCells, function(cell) {
                return !!_.find(cellsAfter, { id: cell.id });
            });

            var noOldCellsExist = _.every(cells, function(cell) {
                return !_.find(cellsAfter, { id: cell.id });
            });

            assert.ok(allNewCellsExist && noOldCellsExist);
        });

        QUnit.module('reset event', function() {

            QUnit.test('passes the cells it replaced as `previousModels`', function(assert) {
                this.graph.addCells(cells);
                const spy = sinon.spy();
                this.graph.on('reset', spy);
                const opt = { some: 'option' };

                this.graph.resetCells([new joint.shapes.standard.Rectangle()], opt);

                assert.ok(spy.calledOnce);
                const options = spy.firstCall.args[1];
                assert.deepEqual(options.previousModels, cells);
                assert.equal(options.some, 'option');
                assert.notOk('previousModels' in opt, 'the caller options are not modified');
            });

            QUnit.test('passes the cells of every layer as `previousModels`', function(assert) {
                this.graph.addLayer({ id: 'layer1' });
                const [cell1, cell2] = cells;
                cell2.set('layer', 'layer1');
                this.graph.addCells([cell1, cell2]);
                const spy = sinon.spy();
                this.graph.on('reset', spy);

                this.graph.resetCells([]);

                assert.ok(spy.calledOnce);
                assert.deepEqual(spy.firstCall.args[1].previousModels, [cell1, cell2]);
            });

            QUnit.test('passes an empty `previousModels` for an empty graph', function(assert) {
                const spy = sinon.spy();
                this.graph.on('reset', spy);

                this.graph.resetCells(cells);

                assert.deepEqual(spy.firstCall.args[1].previousModels, []);
            });

            QUnit.test('fromJSON() passes the cells it replaced as `previousModels`', function(assert) {
                this.graph.addCells(cells);
                const json = this.graph.toJSON();
                const spy = sinon.spy();
                this.graph.on('reset', spy);
                const opt = { some: 'option' };

                this.graph.fromJSON(json, opt);

                assert.ok(spy.calledOnce);
                const options = spy.firstCall.args[1];
                assert.deepEqual(options.previousModels, cells);
                assert.equal(options.some, 'option');
                assert.deepEqual(Object.getOwnPropertySymbols(options), [], 'no internal option is passed');
                assert.notOk('previousModels' in opt, 'the caller options are not modified');
            });

            QUnit.test('fromJSON() with layers passes the cells of every layer as `previousModels`', function(assert) {
                this.graph.addLayer({ id: 'layer1' });
                const [cell1, cell2] = cells;
                cell2.set('layer', 'layer1');
                this.graph.addCells([cell1, cell2]);
                const json = this.graph.toJSON();
                assert.ok(Array.isArray(json.layers), 'precondition: the JSON holds layers');
                const spy = sinon.spy();
                this.graph.on('reset', spy);

                this.graph.fromJSON(json);

                assert.ok(spy.calledOnce);
                const options = spy.firstCall.args[1];
                assert.deepEqual(options.previousModels, [cell1, cell2]);
                assert.deepEqual(Object.getOwnPropertySymbols(options), [], 'no internal option is passed');
            });
        });
    });

    QUnit.module('syncCells()', function(hooks) {

        QUnit.module('remove: false', function() {

            QUnit.test('should synchronize cell attributes', function(assert) {
                const graph = this.graph;
                graph.resetCells([{
                    id: 'a',
                    type: 'standard.Rectangle',
                    test: 'old'
                }, {
                    id: 'b',
                    type: 'standard.Rectangle',
                    test: 'old'
                }]);
                graph.syncCells([
                    { id: 'a', type: 'standard.Rectangle', test: 'new-a' },
                    new joint.shapes.standard.Rectangle({ id: 'c' })
                ]);
                const a = graph.getCell('a');
                assert.equal(a.get('test'), 'new-a');
                const b = graph.getCell('b');
                assert.equal(b.get('test'), 'old');
                const c = graph.getCell('c');
                assert.ok(c);
            });

            QUnit.test('syncing attributes should require an id only', function(assert) {
                const graph = this.graph;
                graph.resetCells([{
                    id: 'a',
                    type: 'standard.Rectangle',
                    test: 'old'
                }]);
                graph.syncCells([
                    { id: 'a', test: 'synced' }
                ]);
                const a = graph.getCell('a');
                assert.equal(a.get('test'), 'synced');
            });

            QUnit.test('should sort the layers that were affected', function(assert) {
                const graph = this.graph;
                graph.fromJSON({
                    layers: [
                        { id: 'l1' },
                        { id: 'l2' },
                        { id: 'l3' },
                        { id: 'l4' },
                        { id: 'l5' }
                    ],
                    cells: []
                });
                graph.resetCells([{
                    id: 'a',
                    type: 'standard.Rectangle',
                    layer: 'l1'
                }, {
                    id: 'b',
                    type: 'standard.Rectangle',
                    layer: 'l2'
                }, {
                    id: 'c',
                    type: 'standard.Rectangle',
                    layer: 'l3'
                }]);
                const sortSpy = sinon.spy();
                graph.on('sort', sortSpy);
                graph.syncCells([
                    { id: 'a', someAttribute: 'someValue' },
                    { id: 'b', z: 1 },
                    { id: 'c', layer: 'l4' },
                    { id: 'd', type: 'standard.Rectangle', layer: 'l5' }
                ]);
                assert.equal(sortSpy.callCount, 3, 'Three layers should be sorted.');
                assert.ok(sortSpy.calledWith(graph.getLayer('l2').cellCollection), 'Layer l2 sorted.');
                assert.ok(sortSpy.calledWith(graph.getLayer('l4').cellCollection), 'Layer l4 sorted.');
                assert.ok(sortSpy.calledWith(graph.getLayer('l5').cellCollection), 'Layer l5 sorted.');
            });

            QUnit.test('should replace link and correctly set a new target', function(assert) {
                const graph = this.graph;
                graph.resetCells([{
                    id: 'source',
                    type: 'standard.Rectangle'
                }, {
                    id: 'target',
                    type: 'standard.Rectangle'
                }, {
                    id: 'new-target',
                    type: 'standard.Rectangle'
                }, {
                    id: 'link1',
                    type: 'standard.Link',
                    source: { id: 'source' },
                    target: { id: 'target' }
                }]);
                graph.syncCells([{
                    id: 'link1',
                    type: 'standard.DoubleLink',
                    target: { id: 'new-target' },
                }]);
                const link = graph.getCell('link1');
                const source = graph.getCell('source');
                const target = graph.getCell('target');
                const newTarget = graph.getCell('new-target');
                assert.equal(link.get('type'), 'standard.DoubleLink');
                assert.equal(link.get('source').id, 'source');
                assert.equal(link.get('target').id, 'new-target');
                assert.equal(graph.getNeighbors(source).length, 1);
                assert.equal(graph.getNeighbors(source)[0].id, 'new-target');
                assert.equal(graph.getNeighbors(target).length, 0);
                assert.equal(graph.getNeighbors(newTarget).length, 1);
                assert.equal(graph.getNeighbors(newTarget)[0].id, 'source');
            });
        });

        QUnit.module('remove: true', function() {

            QUnit.test('should synchronize cell attributes', function(assert) {
                const graph = this.graph;
                graph.resetCells([{
                    id: 'a',
                    type: 'standard.Rectangle',
                    test: 'old'
                }, {
                    id: 'b',
                    type: 'standard.Rectangle',
                    test: 'old'
                }]);
                graph.syncCells([
                    { id: 'a', type: 'standard.Rectangle', test: 'new-a' },
                    { id: 'b', type: 'standard.Rectangle', test: 'new-b' },
                    new joint.shapes.standard.Rectangle({ id: 'c' })
                ], { remove: false });
                const a = graph.getCell('a');
                assert.equal(a.get('test'), 'new-a');
                const b = graph.getCell('b');
                assert.equal(b.get('test'), 'new-b');
                const c = graph.getCell('c');
                assert.ok(c);
                assert.equal(graph.getCells().length, 3);
            });

            QUnit.test('should add new cells', function(assert) {
                const graph = this.graph;
                graph.syncCells([
                    { id: 'a', type: 'standard.Rectangle' },
                    new joint.shapes.standard.Rectangle({ id: 'b' })
                ], { remove: false });
                const a = graph.getCell('a');
                assert.ok(a);
                const b = graph.getCell('b');
                assert.ok(b);
                assert.equal(graph.getCells().length, 2);
            });

            QUnit.test('should remove missing cells', function(assert) {
                const graph = this.graph;
                graph.resetCells([{
                    id: 'a',
                    type: 'standard.Rectangle',
                }]);
                graph.syncCells([], { remove: true });
                const a = graph.getCell('a');
                assert.notOk(a);
                assert.equal(graph.getCells().length, 0);
            });

            QUnit.test('should do all operations in batch mode', function(assert) {
                const graph = this.graph;
                const batchStartSpy = sinon.spy();
                const batchStopSpy = sinon.spy();
                graph.on({
                    'batch:start': batchStartSpy,
                    'batch:stop': batchStopSpy
                });
                graph.syncCells([
                    { id: 'a', type: 'standard.Rectangle' },
                    { id: 'b', type: 'standard.Rectangle' }
                ], { remove: true });
                assert.ok(batchStartSpy.calledOnce, 'Batch start called once');
                assert.ok(batchStopSpy.calledOnce, 'Batch stop called once');
                // batch:start
                assert.ok(batchStartSpy.calledWith(sinon.match({ batchName: 'sync-cells' })));
                // batch:stop
                assert.ok(batchStopSpy.calledWith(sinon.match({ batchName: 'sync-cells' })));
            });

            QUnit.test('should replace the cell if type is changed', function(assert) {
                const graph = this.graph;
                graph.resetCells([
                    { id: 'a', type: 'standard.Rectangle' },
                    new joint.shapes.standard.Rectangle({ id: 'b' })
                ]);
                graph.syncCells([
                    { id: 'a', type: 'standard.Circle' },
                    new joint.shapes.standard.Circle({ id: 'b' })
                ], { remove: true });
                const a = graph.getCell('a');
                assert.equal(a.get('type'), 'standard.Circle');
                const b = graph.getCell('b');
                assert.equal(b.get('type'), 'standard.Circle');
            });

            QUnit.test('should carry over attributes when replacing cells', function(assert) {
                const graph = this.graph;
                graph.resetCells([
                    { id: 'a', type: 'standard.Rectangle', test1: 'old', test2: 'old' }
                ]);
                graph.syncCells([
                    { id: 'a', type: 'standard.Circle', test2: 'new' }
                ]);
                const a = graph.getCell('a');
                assert.equal(a.get('test1'), 'old');
                assert.equal(a.get('test2'), 'new');
            });

            QUnit.test('should not create a new instance when replacing cell with an instance', function(assert) {
                const graph = this.graph;
                graph.resetCells([
                    { id: 'a', type: 'standard.Rectangle', test1: 'old', test2: 'old' }
                ]);
                const replacementCell = new joint.shapes.standard.Circle({ id: 'a', test2: 'new' });
                graph.syncCells([
                    replacementCell
                ]);
                const a = graph.getCell('a');
                assert.equal(a.get('test1'), 'old');
                assert.equal(a.get('test2'), 'new');
                assert.equal(a, replacementCell);
                assert.ok(replacementCell.graph === graph);
            });

            QUnit.test('should preserve the connected links when replacing cells', function(assert) {
                const graph = this.graph;
                graph.resetCells([
                    { id: 'a', type: 'standard.Rectangle' },
                    { id: 'b', type: 'standard.Rectangle' },
                    { id: 'c', type: 'standard.Rectangle' },
                    { id: 'l1', type: 'standard.Link', source: { id: 'a' }, target: { id: 'b' }},
                    { id: 'l2', type: 'standard.Link', source: { id: 'b' }, target: { id: 'c' }}
                ]);
                graph.syncCells([
                    { id: 'a', type: 'standard.Rectangle' },
                    { id: 'b', type: 'standard.Circle' }, // replace b with different type
                    { id: 'c', type: 'standard.Circle' }, // replace c with different type
                    { id: 'l1', type: 'standard.Link', source: { id: 'a' }, target: { id: 'b' }},
                    { id: 'l2', type: 'standard.Link', source: { id: 'b' }, target: { id: 'c' }}
                ], { remove: true });
                // assert that the links are still connected to the correct source/target cells
                const l1 = graph.getCell('l1');
                assert.equal(l1.getSourceCell().id, 'a');
                assert.equal(l1.getTargetCell().id, 'b');
                const l2 = graph.getCell('l2');
                assert.equal(l2.getSourceCell().id, 'b');
                assert.equal(l2.getTargetCell().id, 'c');
                // assert that the elements and links are preserved
                assert.equal(graph.getElements().length, 3);
                assert.equal(graph.getLinks().length, 2);
            });

            QUnit.test('should pass options to each operation', function(assert) {
                const graph = this.graph;
                assert.expect(4);
                const opt = { some: 'option', remove: true };
                graph.on('add', function(cell, _, options) {
                    assert.equal(options.some, 'option', 'add: Option value is correct');
                });
                graph.on('change', function(cell, options) {
                    assert.equal(options.some, 'option', 'change: Option value is correct');
                });
                graph.on('remove', function(cell, _, options) {
                    assert.equal(options.some, 'option', 'remove: Option value is correct');
                });
                graph.on('sort', function(collection, options) {
                    assert.equal(options.some, 'option', 'sort: Option value is correct');
                });
                graph.resetCells([
                    { id: 'a', type: 'standard.Rectangle', test: 'old' },
                    new joint.shapes.standard.Rectangle({ id: 'b' })
                ]);
                graph.syncCells([
                    { id: 'a', type: 'standard.Rectangle', test: 'new' },
                    new joint.shapes.standard.Rectangle({ id: 'c' })
                ], opt);
            });
        });
    });

    QUnit.module('addCells()', function(hooks) {

        var cells;

        hooks.beforeEach(function() {
            this.graph.resetCells([]);

            cells = [
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle(),
            ];
        });

        QUnit.test('should return graph', function(assert) {
            var returned = this.graph.addCells(cells);

            assert.deepEqual(returned, this.graph);
        });

        QUnit.test('addCells(cell, cell ..)', function(assert) {
            var args = [].concat(cells);

            this.graph.addCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });

        QUnit.test('addCells(cell, cell .., opt)', function(assert) {
            var opt = {
                some: 'option',
            };

            var args = [].concat(cells).concat(opt);

            this.graph.addCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });

        QUnit.test('addCells(cells)', function(assert) {
            var args = [cells];

            this.graph.addCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });

        QUnit.test('addCells(cells, opt)', function(assert) {
            var opt = {
                some: 'option',
            };

            var args = [cells, opt];

            this.graph.addCells.apply(this.graph, args);

            assert.equal(this.graph.getCells().length, cells.length);
        });
    });

    QUnit.module('removeCells()', function(hooks) {
        var cells;

        hooks.beforeEach(function() {
            cells = [
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle(),
            ];

            this.graph.resetCells(cells);
        });

        QUnit.test('should return graph', function(assert) {
            var returned = this.graph.removeCells(cells);

            assert.deepEqual(returned, this.graph);
        });

        QUnit.test('removeCells(cell, cell ..)', function(assert) {
            var cellsToRemove = cells.slice(0, cells.length - 1);
            var args = [].concat(cellsToRemove);

            this.graph.removeCells.apply(this.graph, args);

            assert.equal(
                this.graph.getCells().length,
                cells.length - cellsToRemove.length,
            );
        });

        QUnit.test('removeCells(cell, cell .., opt)', function(assert) {
            var cellsToRemove = cells.slice(0, cells.length);
            var opt = {
                some: 'option',
            };

            var args = [].concat(cellsToRemove).concat(opt);

            this.graph.removeCells.apply(this.graph, args);

            assert.equal(
                this.graph.getCells().length,
                cells.length - cellsToRemove.length,
            );
        });

        QUnit.test('removeCells(cells)', function(assert) {
            var cellsToRemove = cells.slice(0, cells.length - 1);
            var args = [cellsToRemove];

            this.graph.removeCells.apply(this.graph, args);

            assert.equal(
                this.graph.getCells().length,
                cells.length - cellsToRemove.length,
            );
        });

        QUnit.test('removeCells(cells, opt)', function(assert) {
            var cellsToRemove = cells.slice(0, cells.length - 1);
            var opt = {
                some: 'option',
            };

            var args = [cellsToRemove, opt];

            this.graph.removeCells.apply(this.graph, args);

            assert.equal(
                this.graph.getCells().length,
                cells.length - cellsToRemove.length,
            );
        });

        QUnit.test('should not fail when removing embedded cells and links', function(assert) {
            const { graph } = this;

            const e1 = new joint.shapes.standard.Rectangle({ id: 'e1' });
            const e2 = new joint.shapes.standard.Rectangle({ id: 'e2' });
            const e3 = new joint.shapes.standard.Rectangle({ id: 'e3' });
            // Link between elements
            const l1 = new joint.shapes.standard.Link({ id: 'l1', source: { id: e2.id }, target: { id: e3.id }});
            // Element-to-link link
            const l2 = new joint.shapes.standard.Link({ id: 'l2' });
            e2.embed(l2);
            const l3 = new joint.shapes.standard.Link({ id: 'l3', source: { id: e1.id }, target: { id: l2.id }});
            // Loop-link
            const l4 = new joint.shapes.standard.Link({ id: 'l4', source: { id: e3.id }, target: { id: e3.id }});

            const cells = [e1, e2, e3, l1, l2, l3, l4];
            // Delete by instances
            graph.resetCells(cells);
            e1.embed(e2);
            e2.embed(e3);
            assert.equal(graph.getCells().length, cells.length);
            graph.removeCells(cells);
            assert.ok(graph.getCells().length === 0);
            // Delete by ids
            graph.resetCells(cells);
            e1.embed(e2);
            e2.embed(e3);
            assert.equal(graph.getCells().length, cells.length);
            graph.removeCells(cells.map(cell => cell.id));
            assert.ok(graph.getCells().length === 0);
        });
    });

    QUnit.module('removeCell()', function(hooks) {

        QUnit.test('throwing errors', function(assert) {
            const graph = this.graph;
            assert.throws(
                function() {
                    graph.removeCell(null);
                }, /dia.Graph: no cell provided./
            );
            assert.throws(
                function() {
                    graph.removeCell('non-existing-id');
                }, /dia.Graph: cell to remove does not exist in the graph./
            );
        });

        QUnit.test('remove by id', function(assert) {
            const graph = this.graph;
            const cell = new joint.shapes.standard.Rectangle();
            graph.addCell(cell);
            assert.ok(graph.getCell(cell.id));
            graph.removeCell(cell.id);
            assert.notOk(graph.getCell(cell.id));
        });

        QUnit.test('remove by instance', function(assert) {
            const graph = this.graph;
            const cell = new joint.shapes.standard.Rectangle();
            graph.addCell(cell);
            assert.ok(graph.getCell(cell.id));
            graph.removeCell(cell);
            assert.notOk(graph.getCell(cell.id));
        });
    });

    QUnit.test('storing reference on models', function(assert) {
        const fromInstance = new joint.shapes.standard.Rectangle({ id: 'a' });
        const fromPlainObject = { id: 'b', type: 'standard.Rectangle' };

        const graph1 = this.graph;
        const graph2 = new joint.dia.Graph({}, { cellNamespace: joint.shapes });

        graph1.addCell(fromInstance);
        graph1.addCell(fromPlainObject);

        assert.equal(
            graph1.getCell('a').graph,
            graph1,
            'The graph reference was stored on the model when created from an instance.',
        );

        assert.equal(
            graph1.getCell('b').graph,
            graph1,
            'The graph reference was stored on the model when created from a plain JS object.',
        );

        const a = graph1.getCell('a');
        const b = graph1.getCell('b');

        a.remove();
        assert.ok(
            a.graph === null,
            'The graph reference is nulled when the model is removed from the graph.',
        );

        graph2.addCell(a);
        assert.equal(
            a.graph,
            graph2,
            'The graph reference was stored after the element was added to a graph.',
        );

        graph2.addCell(b);
        assert.equal(
            b.graph,
            graph1,
            'The graph reference was not stored after the model was added to a graph while it\'s still member of another graph.',
        );

        graph2.resetCells([]);
        assert.ok(
            b.graph === graph1,
            'The graph reference is not nulled when the model is removed from a graph which is not its owner.',
        );
        graph1.resetCells([]);
        assert.ok(
            b.graph === null,
            'The graph reference is nulled when the model is removed from the graph.',
        );
    });

    QUnit.test('dry flag', function(assert) {
        var graph1 = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
        var graph2 = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
        var graph3 = new joint.dia.Graph({}, { cellNamespace: joint.shapes });

        // Dry mode

        var b = new joint.shapes.standard.Rectangle();

        graph1.addCell(b, { dry: true });
        assert.ok(
            b.graph == null,
            'The graph reference is not stored after element added when the `dry` flag is passed.',
        );

        graph1.resetCells([b], { dry: true });
        assert.ok(
            b.graph == null,
            'The graph reference is not stored after graph reset when the `dry` flag is passed.',
        );

        graph1.addCell({ id: 'c', type: 'standard.Rectangle' }, { dry: true });
        var c = graph1.getCell('c');
        assert.ok(c.graph == null);

        var d = new joint.shapes.standard.Rectangle();
        graph2.addCell(d, { dry: true });
        assert.ok(graph2.getCell(d.id));
        graph3.addCell(d, { dry: false });
        assert.ok(graph3.getCell(d.id));
        d.remove();
        assert.notOk(graph3.getCell(d.id));

        var e = new joint.shapes.standard.Rectangle();
        var someCollection = new joint.mvc.Collection();
        someCollection.add(e);
        assert.ok(e.collection === someCollection);
        e.remove();
        assert.notOk(e.collection);
    });

    QUnit.test('graph.clear()', function(assert) {
        var graph = this.graph;
        var r1 = new joint.shapes.standard.Rectangle();
        var r2 = new joint.shapes.standard.Rectangle();
        var r3 = new joint.shapes.standard.Rectangle();
        var r4 = new joint.shapes.standard.Rectangle();
        var l1 = new joint.shapes.standard.Rectangle({
            source: { id: r1.id },
            target: { id: r2.id },
        });
        var l2 = new joint.shapes.standard.Rectangle({
            source: { id: r2.id },
            target: { id: r3.id },
        });
        var l3 = new joint.shapes.standard.Rectangle({
            source: { id: r2.id },
            target: { id: r4.id },
        });

        graph.addCells([r1, r2, l1, r3, l2, r4]);
        r3.embed(r2);
        r3.embed(l3);

        graph.clear();

        assert.equal(
            graph.getCells().length,
            0,
            'all the links and elements (even embeddes) were removed.',
        );
        assert.equal(
            graph.get('cells').length,
            0,
            'collection length is exactly 0.',
        );
    });

    QUnit.test(
        'graph.getCells(), graph.getLinks(), graph.getElements()',
        function(assert) {
            var graph = this.graph;
            var r1 = new joint.shapes.standard.Rectangle({ id: 'r1' });
            var r2 = new joint.shapes.standard.Rectangle({ id: 'r2' });
            var l1 = new joint.shapes.standard.Link({ id: 'l1' });

            graph.addCells([r1, r2, l1]);

            assert.deepEqual(
                _.map(graph.getCells(), 'id'),
                ['r1', 'r2', 'l1'],
                'getCells() returns all the cells in the graph.',
            );
            assert.deepEqual(
                _.map(graph.getLinks(), 'id'),
                ['l1'],
                'getLinks() returns only the link in the graph.',
            );
            assert.deepEqual(
                _.map(graph.getElements(), 'id'),
                ['r1', 'r2'],
                'getElements() returns only the elements in the graph',
            );
        },
    );

    QUnit.test('graph.getElements() cells order', function(assert) {
        var graph = this.graph;
        var r1 = new joint.shapes.standard.Rectangle({ id: 'r1', z: 3 });
        var r2 = new joint.shapes.standard.Rectangle({ id: 'r2', z: 2 });
        var r3 = new joint.shapes.standard.Rectangle({ id: 'r3', z: 1 });

        graph.addCells([r1, r2, r3]);

        assert.deepEqual(_.map(graph.getCells(), 'id'), ['r3', 'r2', 'r1']);
        assert.deepEqual(_.map(graph.getElements(), 'id'), ['r3', 'r2', 'r1']);
    });

    QUnit.test('graph.getLinks() cells order', function(assert) {
        var graph = this.graph;
        var l1 = new joint.shapes.standard.Link({ id: 'l1', z: 3 });
        var l2 = new joint.shapes.standard.Link({ id: 'l2', z: 2 });
        var l3 = new joint.shapes.standard.Link({ id: 'l3', z: 1 });

        graph.addCells([l1, l2, l3]);

        assert.deepEqual(_.map(graph.getCells(), 'id'), ['l3', 'l2', 'l1']);
        assert.deepEqual(_.map(graph.getLinks(), 'id'), ['l3', 'l2', 'l1']);
    });

    QUnit.test('graph.getCommonAncestor()', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle();
        var r2 = new joint.shapes.standard.Rectangle();
        var r3 = new joint.shapes.standard.Rectangle();
        var r4 = new joint.shapes.standard.Rectangle();
        var r5 = new joint.shapes.standard.Rectangle();
        var r6 = new joint.shapes.standard.Rectangle();
        var r7 = new joint.shapes.standard.Rectangle();

        this.graph.addCells([r1, r2, r3, r4, r5, r6, r7]);

        r1.embed(r2.embed(r4).embed(r5)).embed(r3.embed(r6));

        assert.ok(
            !this.graph.getCommonAncestor(),
            'r1 embeds r2 and r3. r2 embeds r4 and r5. r3 embeds r6. r1 and r7 have no parents. Calling getCommonAncestor() returns no common ancestor.',
        );
        assert.equal(
            (this.graph.getCommonAncestor(r2) || {}).id,
            r1.id,
            'Common ancestor for r2 is r1.',
        );
        assert.equal(
            (this.graph.getCommonAncestor(r2, r3) || {}).id,
            r1.id,
            'Common ancestor for r2 and r3 is r1.',
        );
        assert.equal(
            (this.graph.getCommonAncestor(r2, r3, r4) || {}).id,
            r1.id,
            'Common ancestor for r2, r3 and r4 is r1',
        );
        assert.notOk(
            this.graph.getCommonAncestor(r2, r3, r7),
            'There is no common ancestor for r2, r3 and r5',
        );
        assert.notOk(
            this.graph.getCommonAncestor(r2, r3, r1),
            'There is no common ancestor for r2, r3 and r1',
        );
        assert.equal(
            (this.graph.getCommonAncestor(r5, r4) || {}).id,
            r2.id,
            'Common ancestor for r5 and r4 is r2',
        );
        assert.equal(
            (this.graph.getCommonAncestor(r5, r6) || {}).id,
            r1.id,
            'Common ancestor for r5 and r6 is r1',
        );
    });

    QUnit.test('graph.getConnectedLinks() with port/magnet options', function(assert) {
        var graph = this.graph;

        new joint.shapes.standard.Rectangle({
            id: 'a',
            ports: { items: [{ id: 'in' }, { id: 'out' }] },
        }).addTo(graph);
        new joint.shapes.standard.Rectangle({ id: 'b' }).addTo(graph);

        // a.out -> b
        new joint.shapes.standard.Link({
            id: 'l1',
            source: { id: 'a', port: 'out' },
            target: { id: 'b' },
        }).addTo(graph);
        // a.out -> b (second link on the same port)
        new joint.shapes.standard.Link({
            id: 'l2',
            source: { id: 'a', port: 'out' },
            target: { id: 'b' },
        }).addTo(graph);
        // b -> a.in
        new joint.shapes.standard.Link({
            id: 'l3',
            source: { id: 'b' },
            target: { id: 'a', port: 'in' },
        }).addTo(graph);
        // b -> a (no port)
        new joint.shapes.standard.Link({
            id: 'l4',
            source: { id: 'b' },
            target: { id: 'a' },
        }).addTo(graph);
        // a.out -> a.in (self-loop across two ports)
        new joint.shapes.standard.Link({
            id: 'l5',
            source: { id: 'a', port: 'out' },
            target: { id: 'a', port: 'in' },
        }).addTo(graph);
        // a(.body magnet) -> b
        new joint.shapes.standard.Link({
            id: 'l6',
            source: { id: 'a', magnet: '.body' },
            target: { id: 'b' },
        }).addTo(graph);
        // a(out port + .body magnet) -> b
        new joint.shapes.standard.Link({
            id: 'l7',
            source: { id: 'a', port: 'out', magnet: '.body' },
            target: { id: 'b' },
        }).addTo(graph);

        var a = graph.getCell('a');
        var ids = function(links) { return _.sortBy(_.map(links, 'id')); };

        // Port.
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { port: 'out' })),
            ['l1', 'l2', 'l5', 'l7'],
            'port matches links attached to the element at that port, either end.',
        );
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { outbound: true, port: 'out' })),
            ['l1', 'l2', 'l5', 'l7'],
            'outbound + port narrows to links leaving the given port.',
        );
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { inbound: true, port: 'in' })),
            ['l3', 'l5'],
            'inbound + port narrows to links arriving at the given port.',
        );
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { outbound: true, port: 'in' })),
            [],
            'outbound + input port yields no links (outbound attaches at the source end).',
        );
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { port: 'missing' })),
            [],
            'unknown port yields no links.',
        );

        // Magnet.
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { magnet: '.body' })),
            ['l6', 'l7'],
            'magnet matches links attached to the element at that magnet.',
        );

        // Port + magnet (AND).
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { port: 'out', magnet: '.body' })),
            ['l7'],
            'port + magnet requires the end to match both.',
        );
        assert.deepEqual(
            ids(graph.getConnectedLinks(a, { port: 'in', magnet: '.body' })),
            [],
            'port + magnet with no end matching both yields no links.',
        );

        // Unchanged when neither option is given.
        assert.deepEqual(
            ids(graph.getConnectedLinks(a)),
            ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7'],
            'no port/magnet option leaves behavior unchanged.',
        );
    });

    QUnit.test('graph.getConnectedLinks()', function(assert) {
        var graph = this.graph;
        this.setupTestMixtureGraph(graph);

        // SHALLOW LINKS:
        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('a')), 'id')),
            _.sortBy(['l1', 'l2', 'l3', 'l6']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l6']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3']),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l6']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('b')), 'id')),
            _.sortBy(['l1', 'l5']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('b'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l5']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('b'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('b'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l5']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('c')), 'id')),
            _.sortBy(['l2']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('c'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l2']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('c'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('c'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l2']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('d')), 'id')),
            _.sortBy(['l3', 'l4']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('d'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l3', 'l4']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('d'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l4']),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('d'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l3']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('e')), 'id')),
            _.sortBy(['l4', 'l5', 'l6']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('e'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l4', 'l5', 'l6']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('e'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l5', 'l6']),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('e'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l4']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('f')), 'id')),
            _.sortBy(['l7']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('f'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l7']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('f'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l7']),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('f'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('g')), 'id')),
            _.sortBy(['l8']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('g'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l8']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('g'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('g'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l8']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('h')), 'id')),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('h'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('h'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('h'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([]),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        // (include connection to child)
        assert.deepEqual(
            _.sortBy(_.map(graph.getConnectedLinks(graph.getCell('aa')), 'id')),
            _.sortBy(['l10', 'l14']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l14']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l14']),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        // (include shallow loop)
        // (include connection from parent)
        assert.deepEqual(
            _.sortBy(
                _.map(graph.getConnectedLinks(graph.getCell('aaa')), 'id'),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12', 'l13']),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l13', 'l14']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        assert.deepEqual(
            _.sortBy(
                _.map(graph.getConnectedLinks(graph.getCell('top')), 'id'),
            ),
            _.sortBy(['l10', 'l11', 'l12']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('top'), {
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l12']),
            'getConnectedLinks() returns all the connected links to/from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('top'), {
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11']),
            'getConnectedLinks() returns all the connected links from an element.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('top'), {
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12']),
            'getConnectedLinks() returns all the connected links to an element.',
        );

        // DEEP LINKS, EXCEPT COMPLETELY ENCLOSED LINKS:
        // (do not include enclosed parent-child connection)
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), { deep: true }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l6', 'l10', 'l11', 'l12']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l6', 'l10', 'l11', 'l12']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l12']),
            'deep getConnectedLinks() returns all the connected links from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l6', 'l10', 'l11']),
            'deep getConnectedLinks() returns all the connected links to an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: false,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l6', 'l10', 'l11', 'l12']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: false,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l6', 'l10', 'l11', 'l12']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: false,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l12']),
            'deep getConnectedLinks() returns all the connected links from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: false,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l6', 'l10', 'l11']),
            'deep getConnectedLinks() returns all the connected links to an element, except enclosed links.',
        );

        // (include connection to child)
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l12', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l12', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12', 'l14']),
            'deep getConnectedLinks() returns all the connected links from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l14']),
            'deep getConnectedLinks() returns all the connected links to an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: false,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l12', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: false,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l12', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: false,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12', 'l14']),
            'deep getConnectedLinks() returns all the connected links from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: false,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l14']),
            'deep getConnectedLinks() returns all the connected links to an element, except enclosed links.',
        );

        // (include shallow loop)
        // (include connection from parent)
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12', 'l13']),
            'deep getConnectedLinks() returns all the connected links from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: false,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: false,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: false,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12', 'l13']),
            'deep getConnectedLinks() returns all the connected links from an element, except enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: false,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to an element, except enclosed links.',
        );

        // DEEP LINKS, INCLUDING COMPLETELY ENCLOSED LINKS:
        // (include enclosed parent-child connection)
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([
                'l1',
                'l2',
                'l3',
                'l6',
                'l10',
                'l11',
                'l12',
                'l13',
                'l14',
            ]),
            'deep getConnectedLinks() returns all the connected links to/from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: true,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy([
                'l1',
                'l2',
                'l3',
                'l6',
                'l10',
                'l11',
                'l12',
                'l13',
                'l14',
            ]),
            'deep getConnectedLinks() returns all the connected links to/from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l1', 'l2', 'l3', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('a'), {
                        deep: true,
                        includeEnclosed: true,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l6', 'l10', 'l11', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to an element, including enclosed links.',
        );

        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: true,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aa'), {
                        deep: true,
                        includeEnclosed: true,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l10', 'l11', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to an element, including enclosed links.',
        );

        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: true,
                        inbound: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l12', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to/from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: true,
                        outbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l12', 'l13']),
            'deep getConnectedLinks() returns all the connected links from an element, including enclosed links.',
        );
        assert.deepEqual(
            _.sortBy(
                _.map(
                    graph.getConnectedLinks(graph.getCell('aaa'), {
                        deep: true,
                        includeEnclosed: true,
                        inbound: true,
                    }),
                    'id',
                ),
            ),
            _.sortBy(['l11', 'l13', 'l14']),
            'deep getConnectedLinks() returns all the connected links to an element, including enclosed links.',
        );
    });

    QUnit.test(
        'graph.getSources(), graph.getSinks(), isSource(), isSink()',
        function(assert) {
            var graph = this.graph;
            this.setupTestMixtureGraph(graph);

            assert.deepEqual(
                _.sortBy(_.map(graph.getSources(), 'id')),
                _.sortBy(['f', 'h']),
                'getSources() returns all the root elements of the graph.',
            );
            assert.deepEqual(
                _.sortBy(_.map(graph.getSinks(), 'id')),
                _.sortBy(['b', 'c', 'g', 'h']),
                'getSinks() returns all the leaf elements of the graph.',
            );
            assert.equal(
                graph.isSink(graph.getCell('c')),
                true,
                'isSink() returns true for a root element.',
            );
            assert.equal(
                graph.isSink(graph.getCell('a')),
                false,
                'isSink() returns false for a non-root element.',
            );
            assert.equal(
                graph.isSource(graph.getCell('f')),
                true,
                'isSource() returns true for a leaf element.',
            );
            assert.equal(
                graph.isSource(graph.getCell('a')),
                false,
                'isSource() returns false for a non-leaf element.',
            );

            // Test for remove - and if emptiness of the internal _in/_out is checked.
            graph.clear();

            new joint.shapes.standard.Rectangle({ id: 'el1' }).addTo(graph);
            new joint.shapes.standard.Rectangle({ id: 'el2' }).addTo(graph);
            var l1 = new joint.shapes.standard.Link({
                id: 'l1',
                source: { id: 'el1' },
                target: { id: 'el2' },
            }).addTo(graph);

            var sinks = graph.getSinks();
            assert.equal(sinks.length, 1, 'only one sink is in the graph');
            assert.equal(sinks[0].id, 'el2', 'that one sink is what we expect');

            var sources = graph.getSources();
            assert.equal(sources.length, 1, 'only one source is in the graph');
            assert.equal(
                sources[0].id,
                'el1',
                'that one source is what we expect',
            );

            l1.remove();

            sinks = graph.getSinks();
            assert.equal(sinks.length, 2, 'now we have two sinks in the graph');
            assert.deepEqual(
                _.map(sinks, 'id').sort(),
                ['el1', 'el2'],
                'both sinks are what we expect',
            );

            sources = graph.getSources();
            assert.equal(
                sources.length,
                2,
                'now we have two sources in the graph',
            );
            assert.deepEqual(
                _.map(sources, 'id').sort(),
                ['el1', 'el2'],
                'both sources are what we expect',
            );
        },
    );

    QUnit.test('graph.getSuccessors(), graph.isSuccessor()', function(assert) {
        var graph = this.graph;

        this.setupTestTreeGraph(graph);

        assert.deepEqual(
            _.map(graph.getSuccessors(graph.getCell('b')), 'id'),
            ['e', 'n', 'f', 'o', 'g', 'p', 'c', 'h', 'i', 'j'],
            'getSuccessors() returns successors of an element in DFS order by default',
        );
        assert.deepEqual(
            _.map(
                graph.getSuccessors(graph.getCell('b'), { breadthFirst: true }),
                'id',
            ),
            ['e', 'f', 'g', 'c', 'n', 'o', 'p', 'h', 'i', 'j'],
            'getSuccessors() returns successors of an element in BFS order if breadthFirst option is true',
        );
        assert.deepEqual(
            _.map(graph.getSuccessors(graph.getCell('n')), 'id'),
            [],
            'getSuccessors() returns an empty array for a leaf element',
        );
        assert.equal(
            graph.isSuccessor(graph.getCell('b'), graph.getCell('o')),
            true,
            'isSuccessor() returns true if the element in second argument is a successor of the element in the first argument',
        );
        assert.equal(
            graph.isSuccessor(graph.getCell('b'), graph.getCell('a')),
            false,
            'isSuccessor() returns false if the element in second argument is not a successor of the element in the first argument',
        );
        assert.equal(
            graph.isSuccessor(graph.getCell('b'), graph.getCell('b')),
            false,
            'isSuccessor() returns false if the element in second argument is the same as the element in the first argument',
        );
    });

    QUnit.test(
        'graph.getPredecessors(), graph.isPredecessor()',
        function(assert) {
            var graph = this.graph;

            this.setupTestTreeGraph(graph);

            assert.deepEqual(
                _.map(graph.getPredecessors(graph.getCell('g')), 'id'),
                ['b', 'a', 'h', 'c'],
                'getPredecessors() returns predecessors of an element in DFS order by default',
            );
            assert.deepEqual(
                _.map(graph.getPredecessors(graph.getCell('a')), 'id'),
                [],
                'getPredecessors() returns an empty array for a root element',
            );
            assert.equal(
                graph.isPredecessor(graph.getCell('g'), graph.getCell('c')),
                true,
                'isPredecessor() returns true if the element in second argument is a successor of the element in the first argument',
            );
            assert.equal(
                graph.isPredecessor(graph.getCell('g'), graph.getCell('e')),
                false,
                'isPredecessor() returns false if the element in second argument is not a successor of the element in the first argument',
            );
            assert.equal(
                graph.isPredecessor(graph.getCell('g'), graph.getCell('g')),
                false,
                'isPredecessor() returns false if the element in second argument is the same as the element in the first argument',
            );
        },
    );

    QUnit.test('graph.bfs(), graph.dfs()', function(assert) {
        var graph = this.graph;
        var bfs, dfs;

        this.setupTestTreeGraph(graph);

        bfs = [];
        graph.bfs(
            graph.getCell('c'),
            function(element, distance) {
                bfs.push([element.id, distance]);
            },
            { outbound: true },
        );
        dfs = [];
        graph.dfs(
            graph.getCell('c'),
            function(element, distance) {
                dfs.push([element.id, distance]);
            },
            { outbound: true },
        );

        assert.deepEqual(
            bfs,
            [
                ['c', 0],
                ['h', 1],
                ['i', 1],
                ['j', 1],
                ['b', 2],
                ['e', 3],
                ['f', 3],
                ['g', 3],
                ['n', 4],
                ['o', 4],
                ['p', 4],
            ],
            'bfs() returns elements in a correct order with correct distance',
        );
        assert.deepEqual(
            dfs,
            [
                ['c', 0],
                ['h', 1],
                ['b', 2],
                ['e', 3],
                ['n', 4],
                ['f', 3],
                ['o', 4],
                ['g', 3],
                ['p', 4],
                ['i', 1],
                ['j', 1],
            ],
            'dfs() returns elements in a correct order with correct distance',
        );

        bfs = [];
        graph.bfs(
            graph.getCell('c'),
            function(element, distance) {
                if (distance > 1) return false;
                bfs.push([element.id, distance]);
            },
            { outbound: true },
        );
        dfs = [];
        graph.dfs(
            graph.getCell('c'),
            function(element, distance) {
                if (element.id === 'b') return false;
                dfs.push([element.id, distance]);
            },
            { outbound: true },
        );

        assert.deepEqual(
            bfs,
            [
                ['c', 0],
                ['h', 1],
                ['i', 1],
                ['j', 1],
            ],
            'bfs() correctly stopped when iteratee returned false',
        );
        assert.deepEqual(
            dfs,
            [
                ['c', 0],
                ['h', 1],
                ['i', 1],
                ['j', 1],
            ],
            'dfs() correctly stopped when iteratee returned false',
        );
    });

    QUnit.test('graph.cloneCells()', function(assert) {
        var graph = this.graph;
        this.setupTestTreeGraph(graph);

        var clones = graph.cloneCells(
            [graph.getCell('d')].concat(
                graph.getSuccessors(graph.getCell('d')),
            ),
        );
        assert.deepEqual(
            _.map(clones, function(c) {
                return c.get('name');
            }),
            ['d', 'k', 'l', 'm'],
            'cloneCells() returns cloned elements without connected links',
        );
        assert.ok(_.isObject(clones), 'returned clone map is an object');
        assert.equal(
            clones['d'].get('name'),
            'd',
            'returned clone map maps original ID to the clone',
        );
        assert.notEqual(
            clones['d'].id,
            'd',
            'returned clone map maps original ID to the clone',
        );
    });

    QUnit.test('graph.cloneSubgraph()', function(assert) {
        var graph = this.graph;
        this.setupTestTreeGraph(graph);

        var clones = graph.cloneSubgraph(
            [graph.getCell('d')].concat(
                graph.getSuccessors(graph.getCell('d')),
            ),
        );
        assert.deepEqual(
            _.map(clones, function(c) {
                return c.get('name');
            }),
            ['d', 'k', 'l', 'm', 'l10', 'l11', 'l12'],
            'cloneSubgraph() returns cloned elements including connected links',
        );
    });

    QUnit.module('graph.getSubgraph()', function() {
        QUnit.test('link-element', function(assert) {
            var graph = this.graph;
            this.setupTestTreeGraph(graph);

            var subgraph = graph.getSubgraph(
                [graph.getCell('d')].concat(
                    graph.getSuccessors(graph.getCell('d')),
                ),
            );
            assert.deepEqual(
                _.map(subgraph, 'id'),
                ['d', 'k', 'l', 'm', 'l10', 'l11', 'l12'],
                'getSubgraph() returns elements including links that are connected to any element passed as argument',
            );

            graph.clear();
            this.setupTestNestedGraph(graph);

            subgraph = graph.getSubgraph([graph.getCell('a')], { deep: false });
            assert.deepEqual(
                _.map(subgraph, 'id'),
                ['a'],
                'getSubgraph() returns only the one element if deep is false',
            );

            subgraph = graph.getSubgraph([graph.getCell('a')], { deep: true });
            assert.deepEqual(
                _.map(subgraph, 'id'),
                ['a', 'aa', 'l2', 'aaa', 'c', 'l1'],
                'getSubgraph() returns all the embedded elements and all the links that connect these elements',
            );
        });

        /* TODO: implement getSubgraph() for link to link connections
        QUnit.test('link-link', function(assert) {

            var a = new joint.shapes.standard.Rectangle({ id: 'a' });
            var b = new joint.shapes.standard.Rectangle({ id: 'b' });
            var c = new joint.shapes.standard.Rectangle({ id: 'c' });
            var d = new joint.shapes.standard.Rectangle({ id: 'd' });
            var e = new joint.shapes.standard.Rectangle({ id: 'e' });
            var f = new joint.shapes.standard.Rectangle({ id: 'f' });
            var ab = (new joint.shapes.standard.Link({ id: 'ab' })).source(a).target(b);
            var cd = (new joint.shapes.standard.Link({ id: 'cd' })).source(c).target(d);
            var abcd = (new joint.shapes.standard.Link({ id: 'abcd' })).source(ab).target(cd);
            var abcde = (new joint.shapes.standard.Link({ id: 'abcde' })).source(abcd).target(e);
            var fabcd = (new joint.shapes.standard.Link({ id: 'fabcd' })).source(f).target(abcd);
            var graph = this.graph;
            graph.resetCells([a,b,c,d,e,f,ab,cd,abcd,abcde,fabcd]);

            var subgraph;

            subgraph = graph.getSubgraph([graph.getCell('a'), graph.getCell('b')]);
            assert.deepEqual(subgraph.map(function(cell) { return cell.id; }), ['a', 'b', 'ab']);

            subgraph = graph.getSubgraph([graph.getCell('a'), graph.getCell('c')]);
            assert.deepEqual(subgraph.map(function(cell) { return cell.id; }), ['a', 'b', 'c', 'd', 'ab', 'cd', 'abcd']);

            subgraph = graph.getSubgraph([graph.getCell('e'), graph.getCell('f')]);
            assert.deepEqual(subgraph.map(function(cell) { return cell.id; }), ['a', 'b', 'c', 'd', 'e', 'f', 'ab', 'cd', 'abcd', 'fabcd', 'abcde']);
        });
        */
    });

    QUnit.module('graph.getCellsBBox()', function() {
        QUnit.test('sanity', function(assert) {
            var bbox;

            var r1 = new joint.shapes.standard.Rectangle({
                position: { x: 50, y: 50 },
                size: { width: 20, height: 20 },
            });
            var r2 = new joint.shapes.standard.Rectangle({
                position: { x: 100, y: 200 },
                size: { width: 20, height: 20 },
            });
            var r3 = new joint.shapes.standard.Rectangle({
                position: { x: 20, y: 10 },
                size: { width: 20, height: 20 },
            });

            this.graph.resetCells([r1, r2, r3]);

            bbox = this.graph.getCellsBBox([r1, r2, r3]);
            assert.equal(bbox.x, 20, 'bbox.x correct');
            assert.equal(bbox.y, 10, 'bbox.y correct');
            assert.equal(bbox.width, 100, 'bbox.width correct');
            assert.equal(bbox.height, 210, 'bbox.height correct');

            assert.equal(
                this.graph.getCellsBBox([]),
                null,
                'graph.getBBox([]) with empty array returns null',
            );

            var l = new joint.shapes.standard.Link();
            l.source({ x: 10, y: 20 });
            l.target({ x: 110, y: 120 });
            this.graph.addCell(l);
            bbox = this.graph.getCellsBBox([l]);
            assert.deepEqual(
                bbox.toJSON(),
                { x: 10, y: 20, width: 100, height: 100 },
                'graph.getBBox() with link returns correct bounding box',
            );
        });

        QUnit.test('rotated cells', function(assert) {
            var r1 = new joint.shapes.standard.Rectangle({
                position: { x: 50, y: 50 },
                size: { width: 40, height: 20 },
            });
            var r2 = new joint.shapes.standard.Rectangle({
                angle: 90,
                position: { x: 100, y: 100 },
                size: { width: 40, height: 20 },
            });

            this.graph.resetCells([r1, r2]);

            var bbox = this.graph.getCellsBBox([r1, r2]);
            assert.equal(bbox.x, 50, 'bbox.x correct');
            assert.equal(bbox.y, 50, 'bbox.y correct');
            assert.equal(bbox.width, 130 - 50, 'bbox.width correct');
            assert.equal(bbox.height, 130 - 50, 'bbox.height correct');
        });
    });

    QUnit.module('graph.findElementsUnderElement()', function() {
        QUnit.test('sanity', function(assert) {
            var rect = new joint.shapes.standard.Rectangle({
                size: { width: 100, height: 100 },
                position: { x: 100, y: 100 },
            });

            var under = rect.clone();
            var away = rect.clone().translate(200, 200);

            this.graph.addCells([rect, under, away]);

            assert.deepEqual(
                this.graph.findElementsUnderElement(away),
                [],
                'There are no models under the element.',
            );
            assert.deepEqual(
                this.graph.findElementsUnderElement(rect),
                [under],
                'There is a model under the element.',
            );

            under.translate(50, 50);

            assert.deepEqual(
                this.graph.findElementsUnderElement(rect, {
                    searchBy: 'origin',
                }),
                [],
                'There is no model under the element if searchBy origin option used.',
            );
            assert.deepEqual(
                this.graph.findElementsUnderElement(rect, {
                    searchBy: 'corner',
                }),
                [under],
                'There is a model under the element if searchBy corner options used.',
            );

            var embedded = rect.clone().addTo(this.graph);
            rect.embed(embedded);

            assert.deepEqual(
                this.graph.findElementsUnderElement(rect),
                [under],
                'There is 1 model under the element found and 1 embedded element is omitted.',
            );
            assert.deepEqual(
                this.graph.findElementsUnderElement(under),
                [rect, embedded],
                'There are 2 models under the element. Parent and its embed.',
            );
            assert.deepEqual(
                this.graph.findElementsUnderElement(embedded),
                [rect, under],
                'There are 2 models under the element. The element\'s parent and one other element.',
            );
        });

        QUnit.test('rotated elements', function(assert) {
            var graph = this.graph;
            var rect1 = new joint.shapes.standard.Rectangle({
                size: { width: 10, height: 100 },
            });
            var rect2 = rect1.clone().translate(30, 30);
            graph.addCells([rect1, rect2]);
            assert.deepEqual(graph.findElementsUnderElement(rect1), []);
            rect1.set('angle', 90);
            assert.deepEqual(graph.findElementsUnderElement(rect1), [rect2]);
            rect2.set('angle', 90);
            // there is no intersection when both elements are rotated
            assert.deepEqual(graph.findElementsUnderElement(rect1), []);
            rect1.set('angle', 0);
            assert.deepEqual(graph.findElementsUnderElement(rect1), [rect2]);
        });
    });

    QUnit.test('graph.options: cellNamespace', function(assert) {
        const elementJSON = { id: 'a', type: 'elements.Element' };
        const linkJSON = { id: 'b', type: 'links.Link' };
        const nonExistingJSON = { id: 'c', type: 'elements.NonExisting' };

        const graph = new joint.dia.Graph(
            {},
            {
                cellNamespace: {
                    elements: { Element: joint.shapes.standard.Rectangle },
                    links: { Link: joint.shapes.standard.Link },
                },
            },
        );

        graph.addCell(elementJSON);
        const element = graph.getCell('a');
        assert.ok(element.isElement());
        assert.equal(
            element.constructor,
            joint.shapes.standard.Rectangle,
            'The element class was found in the custom namespace based on the type provided.',
        );

        graph.addCell(linkJSON);
        const link = graph.getCell('b');
        assert.ok(link.isLink());
        assert.equal(
            link.constructor,
            joint.shapes.standard.Link,
            'The link class was found in the custom namespace based on the type provided.',
        );

        assert.throws(
            () => graph.addCell(nonExistingJSON),
            new RegExp(`${nonExistingJSON.type}`),
        );
    });

    QUnit.module('graph.options: ignoreLayers', function(assert) {

        QUnit.test('addCell()', function(assert) {
            const graph = new joint.dia.Graph({}, { ignoreLayers: true });
            const elementId = 'element-1';
            const layerId = 'test-layer';
            const element = new joint.shapes.standard.Rectangle({
                id: elementId,
                layer: layerId,
            });
            graph.addCell(element);

            assert.notEqual(graph.getDefaultLayer().id, layerId);
            assert.notOk(graph.hasLayer(layerId));
            assert.equal(graph.getCellLayerId(elementId), graph.getDefaultLayer().id);
            assert.ok(graph.getCell(elementId));
        });

        QUnit.test('resetCells()', function(assert) {
            const graph = new joint.dia.Graph({}, { ignoreLayers: true });
            const element1Id = 'element-1';
            const element2Id = 'element-2';
            const layer1Id = 'test-layer-1';
            const layer2Id = 'test-layer-2';
            const element1 = new joint.shapes.standard.Rectangle({
                id: element1Id,
                layer: layer1Id,
            });
            const element2 = {
                id: element2Id,
                type: 'standard.Rectangle',
                layer: layer2Id,
            };
            graph.resetCells([element1, element2]);

            assert.notEqual(graph.getDefaultLayer().id, layer1Id);
            assert.notEqual(graph.getDefaultLayer().id, layer2Id);
            assert.notOk(graph.hasLayer(layer1Id));
            assert.notOk(graph.hasLayer(layer2Id));
            assert.equal(graph.getCellLayerId(element1Id), graph.getDefaultLayer().id);
            assert.equal(graph.getCellLayerId(element2Id), graph.getDefaultLayer().id);
            assert.ok(graph.getCell(element1Id));
            assert.ok(graph.getCell(element2Id));
            assert.equal(graph.getCells().length, 2);
        });
    });

    QUnit.module('graph.getNeighbors(), graph.isNeighbor()', function() {
        var Element = joint.shapes.standard.Rectangle;
        var Link = joint.shapes.standard.Link;

        function neighbors(graph, cell, opt) {
            return graph
                .getNeighbors(cell, opt)
                .map(function(c) {
                    return c.id;
                })
                .sort();
        }

        QUnit.test(
            'graph.getNeighbors(), graph.isNeighbor()',
            function(assert) {
                var graph = this.graph;

                var r1 = new Element({ id: 'R1' });
                var r2 = new Element({ id: 'R2' });
                var r3 = new Element({ id: 'R3' });
                var r4 = new Element({ id: 'R4' });
                var r5 = new Element({ id: 'R5' });
                var r6 = new Element({ id: 'R6' });
                var l1 = new Link({ id: 'L1' });
                var l2 = new Link({ id: 'L2' });
                var l3 = new Link({ id: 'L3' });
                var l4 = new Link({ id: 'L4' });

                graph.addCells([r1, r2, r3, r4, r5, r6, l1, l2]);
                l1.set('source', { id: 'R1' }).set('target', { id: 'R2' });
                l2.set('source', { id: 'R2' }).set('target', { id: 'R3' });

                //
                // [R1] --L1--> [R2] --L2--> [R3]
                //
                // [R4]
                //

                assert.deepEqual(
                    neighbors(graph, r4),
                    [],
                    'Returns an empty array if the element has no neighbors.',
                );
                assert.deepEqual(
                    neighbors(graph, r1),
                    ['R2'],
                    'Element has only outbound link. The neighbor was found.',
                );
                assert.deepEqual(
                    neighbors(graph, r3),
                    ['R2'],
                    'Element has only inbound link. The neighbor was found.',
                );
                assert.deepEqual(
                    neighbors(graph, r2),
                    ['R1', 'R3'],
                    'Element has both outbound an inbound links. The neighbors were found.',
                );
                assert.equal(
                    graph.isNeighbor(r2, r3),
                    true,
                    'isNeighbor() returns true if the element in the second argument is a neighbor of the element in the first argument',
                );
                assert.equal(
                    graph.isNeighbor(r3, r2),
                    true,
                    'isNeighbor() returns true if the element in the second argument is a neighbor of the element in the first argument',
                );
                assert.equal(
                    graph.isNeighbor(r1, r3),
                    false,
                    'isNeighbor() returns true if the element in the second argument is not a neighbor of the element in the first argument',
                );
                assert.equal(
                    graph.isNeighbor(r3, r1),
                    false,
                    'isNeighbor() returns false if the element in the second argument is not a neighbor of the element in the first argument',
                );
                assert.equal(
                    graph.isNeighbor(r2, r3, { outbound: true }),
                    true,
                    'isNeighbor() with outbound true',
                );
                assert.equal(
                    graph.isNeighbor(r3, r2, { outbound: true }),
                    false,
                    'isNeighbor() with outbound true',
                );
                assert.equal(
                    graph.isNeighbor(r2, r3, { inbound: true }),
                    false,
                    'isNeighbor() with inbound true',
                );
                assert.equal(
                    graph.isNeighbor(r3, r2, { inbound: true }),
                    true,
                    'isNeighbor() with inbound true',
                );

                graph.addCells([l3]);
                l3.set('source', { id: 'R2' }).set('target', { id: 'R4' });
                //
                //                     L2--> [R3]
                //                     |
                // [R1] --L1--> [R2] --|
                //                     |
                //                     L3--> [R4]
                //

                assert.deepEqual(
                    neighbors(graph, r2, { inbound: true }),
                    ['R1'],
                    'The inbound links were found.',
                );
                assert.deepEqual(
                    neighbors(graph, r2, { outbound: true }),
                    ['R3', 'R4'],
                    'The outbound links were found.',
                );

                graph.addCells([l4]);
                l1.set('source', { id: 'R1' }).set('target', { id: 'R2' });
                l2.set('source', { id: 'R2' }).set('target', { id: 'R3' });
                l3.set('source', { id: 'R2' }).set('target', { id: 'R3' });
                l4.set('source', { id: 'R1' }).set('target', { id: 'R2' });
                //
                // [R1] --L1, L4--> [R2] --L2, L3--> [R3]
                //

                assert.deepEqual(
                    neighbors(graph, r2),
                    ['R1', 'R3'],
                    'There are no duplicates in the result.',
                );

                l1.set('source', { id: 'R1' }).set('target', { id: 'R1' });
                l2.remove();
                l3.remove();
                l4.set('source', { id: 'R1' }).set('target', { id: 'R1' });
                //  [R1] <--L1, L4
                //    |       |
                //     -------

                assert.deepEqual(
                    neighbors(graph, r1),
                    ['R1'],
                    'Being a self-neighbor is detected.',
                );
                assert.equal(
                    graph.isNeighbor(r1, r1),
                    true,
                    'Being a self-neighbor is detected in isNeighbor().',
                );

                graph.addCells([l2, l3]);
                r1.embed(r2);
                l1.set('source', { id: 'R1' }).set('target', { id: 'R3' });
                l2.set('source', { id: 'R5' }).set('target', { id: 'R1' });
                l3.set('source', { id: 'R2' }).set('target', { id: 'R4' });
                l4.set('source', { id: 'R6' }).set('target', { id: 'R2' });
                //
                // ░░░░░░░░░░░<-L2-- [R5]
                // ░R1░░░░░░░░--L1-> [R3]
                // ░░░░▓▓▓▓▓▓▓
                // ░░░░▓▓▓R2▓▓--L3-> [R4]
                // ░░░░▓▓▓▓▓▓▓<-L4-- [R6]

                assert.deepEqual(
                    neighbors(graph, r1),
                    ['R3', 'R5'],
                    'Embedded elements are not taken into account by default.',
                );
                assert.deepEqual(
                    neighbors(graph, r2),
                    ['R4', 'R6'],
                    'Parent elements are not taken into account by default.',
                );
                assert.deepEqual(
                    neighbors(graph, r1, { deep: true }),
                    ['R3', 'R4', 'R5', 'R6'],
                    'The neighbours of the element and all its embdes were found in the deep mode. But not the embdes themselves.',
                );
                assert.deepEqual(
                    neighbors(graph, r2, { deep: true }),
                    ['R4', 'R6'],
                    'Parent elements are not taken into account in the deep mode.',
                );
                assert.deepEqual(
                    neighbors(graph, r1, { deep: true, outbound: true }),
                    ['R3', 'R4'],
                    'The outbound neighbours of the element and all its embdes were found in the deep mode.',
                );
                assert.deepEqual(
                    neighbors(graph, r1, { deep: true, inbound: true }),
                    ['R5', 'R6'],
                    'The inbound neighbours of the element and all its embdes were found in the deep mode.',
                );
                assert.equal(
                    graph.isNeighbor(r1, r4, { deep: true }),
                    true,
                    'isNeighbor() with deep true takes into account embedded elements',
                );
                assert.equal(
                    graph.isNeighbor(r1, r4, { deep: true, inbound: true }),
                    false,
                    'isNeighbor() with inbound true and deep true takes into account embedded elements',
                );

                l1.set('source', { id: 'R1' }).set('target', { id: 'R2' });
                l2.remove();
                l3.remove();
                l4.remove();
                //
                // ░░░░░░░░░░░
                // ░R1░░░░░░░░------
                // ░░░░▓▓▓▓▓▓▓   L1|
                // ░░░░▓▓▓R2▓▓<-----
                // ░░░░▓▓▓▓▓▓▓
                assert.deepEqual(
                    neighbors(graph, r1),
                    ['R2'],
                    'A connected embedded elements is found in the shallow mode.',
                );
                assert.deepEqual(
                    neighbors(graph, r1, { deep: true }),
                    ['R1', 'R2'],
                    'All the connected embedded elements are found in the deep mode.',
                );
                assert.deepEqual(
                    neighbors(graph, r1, { deep: true, inbound: true }),
                    ['R1'],
                    'All the inbound connected embedded elements are found in the deep mode.',
                );
                assert.deepEqual(
                    neighbors(graph, r1, { deep: true, outbound: true }),
                    ['R2'],
                    'All the outbound connected embedded elements are found in the deep mode.',
                );
            },
        );

        QUnit.test('getNeighbor(), isNeighbor(), link-link', function(assert) {
            var graph = this.graph;

            var r1 = new Element({ id: 'R1' });
            var r2 = new Element({ id: 'R2' });
            var r3 = new Element({ id: 'R3' });
            var r4 = new Element({ id: 'R4' });
            var l1 = new Link();
            var l2 = new Link();
            var l3 = new Link();
            var l4 = new Link();
            l1.source(r1);
            l1.target(l2);
            l2.source(r2);
            l2.target(r3);
            l3.source(r3);
            l3.target(r4);
            l4.source(r2);
            l4.target(r2);
            graph.addCells(r1, r2, r3, r4, l1, l2, l3, l4);
            //
            //              R3 --l3--> R4
            //              ^
            //              |
            //  R1 --l1--> l2
            //              |
            //              R2 <---
            //              |     |
            //               --l4--
            //
            assert.deepEqual(neighbors(graph, r1, { indirect: true }), [
                'R2',
                'R3',
            ]);
            assert.deepEqual(
                neighbors(graph, r1, { indirect: true, inbound: true }),
                [],
            );
            assert.deepEqual(
                neighbors(graph, r1, { indirect: true, outbound: true }),
                ['R3'],
            );

            assert.ok(graph.isNeighbor(r1, r3, { indirect: true }));
            assert.ok(
                graph.isNeighbor(r1, r3, { indirect: true, outbound: true }),
            );
            assert.notOk(
                graph.isNeighbor(r1, r3, { indirect: true, inbound: true }),
            );

            assert.deepEqual(neighbors(graph, r2, { indirect: true }), [
                'R1',
                'R2',
                'R3',
            ]);
            assert.deepEqual(
                neighbors(graph, r2, { indirect: true, inbound: true }),
                ['R2'],
            );
            assert.deepEqual(
                neighbors(graph, r2, { indirect: true, outbound: true }),
                ['R2', 'R3'],
            );

            assert.deepEqual(neighbors(graph, r3, { indirect: true }), [
                'R1',
                'R2',
                'R4',
            ]);
            assert.deepEqual(
                neighbors(graph, r3, { indirect: true, inbound: true }),
                ['R1', 'R2'],
            );
            assert.deepEqual(
                neighbors(graph, r3, { indirect: true, outbound: true }),
                ['R4'],
            );

            assert.deepEqual(neighbors(graph, r4, { indirect: true }), ['R3']);
            assert.deepEqual(
                neighbors(graph, r4, { indirect: true, inbound: true }),
                ['R3'],
            );
            assert.deepEqual(
                neighbors(graph, r4, { indirect: true, outbound: true }),
                [],
            );

            assert.deepEqual(neighbors(graph, l1, { indirect: true }), [
                'R1',
                'R2',
                'R3',
            ]);
            assert.deepEqual(
                neighbors(graph, l1, { indirect: true, inbound: true }),
                ['R1'],
            );
            assert.deepEqual(
                neighbors(graph, l1, { indirect: true, outbound: true }),
                ['R3'],
            );

            assert.deepEqual(neighbors(graph, l2, { indirect: true }), [
                'R1',
                'R2',
                'R3',
            ]);
            assert.deepEqual(
                neighbors(graph, l2, { indirect: true, inbound: true }),
                ['R1', 'R2'],
            );
            assert.deepEqual(
                neighbors(graph, l2, { indirect: true, outbound: true }),
                ['R3'],
            );

            assert.deepEqual(neighbors(graph, l3, { indirect: true }), [
                'R3',
                'R4',
            ]);
            assert.deepEqual(
                neighbors(graph, l3, { indirect: true, inbound: true }),
                ['R3'],
            );
            assert.deepEqual(
                neighbors(graph, l3, { indirect: true, outbound: true }),
                ['R4'],
            );

            assert.deepEqual(neighbors(graph, l4, { indirect: true }), ['R2']);
            assert.deepEqual(
                neighbors(graph, l4, { indirect: true, inbound: true }),
                ['R2'],
            );
            assert.deepEqual(
                neighbors(graph, l4, { indirect: true, outbound: true }),
                ['R2'],
            );
        });
    });

    QUnit.module('findElementsInArea(rect[, opt])', function(hooks) {
        var cells;

        hooks.beforeEach(function() {
            cells = [
                new joint.shapes.standard.Rectangle({
                    position: { x: 20, y: 20 },
                    size: { width: 20, height: 20 },
                }),
                new joint.shapes.standard.Rectangle({
                    position: { x: 80, y: 80 },
                    size: { width: 40, height: 60 },
                }),
                new joint.shapes.standard.Rectangle({
                    position: { x: 120, y: 180 },
                    size: { width: 40, height: 40 },
                }),
            ];

            this.graph.addCells(cells);
        });

        QUnit.test('rect is instance of g.rect', function(assert) {
            var modelsInArea;

            modelsInArea = this.graph.findElementsInArea(
                new g.rect(0, 0, 10, 10),
            );

            assert.equal(modelsInArea.length, 0, 'area with no elements in it');

            modelsInArea = this.graph.findElementsInArea(
                new g.rect(0, 0, 25, 25),
            );

            assert.equal(modelsInArea.length, 1, 'area with 1 element in it');

            modelsInArea = this.graph.findElementsInArea(
                new g.rect(0, 0, 300, 300),
            );

            assert.equal(modelsInArea.length, 3, 'area with 3 elements in it');

            modelsInArea = this.graph.findElementsInArea(
                new g.rect(0, 0, 100, 100),
                { strict: true },
            );

            assert.equal(
                modelsInArea.length,
                1,
                '[opt.strict = TRUE] should require elements to be completely within rect',
            );
        });

        QUnit.test('rect is object', function(assert) {
            var modelsInArea;

            modelsInArea = this.graph.findElementsInArea({
                x: 0,
                y: 0,
                width: 10,
                height: 10,
            });

            assert.equal(modelsInArea.length, 0, 'area with no elements in it');
        });
    });

    QUnit.test('translate(dx, dy, opt)', function(assert) {
        var rect1 = new joint.shapes.standard.Rectangle({
            id: 'rect1',
            position: { x: 20, y: 20 },
            size: { width: 20, height: 20 },
        });

        var rect2 = new joint.shapes.standard.Rectangle({
            id: 'rect2',
            position: { x: 80, y: 80 },
            size: { width: 40, height: 60 },
        });

        var link1 = new joint.shapes.standard.Link({
            id: 'link1',
            source: { x: 200, y: 200 },
            target: { x: 300, y: 300 },
        });

        var link2 = new joint.shapes.standard.Link({
            id: 'link2',
            source: { id: 'rect1' },
            target: { id: 'rect2' },
            vertices: [{ x: 60, y: 30 }],
        });

        var embeddedElement1 = new joint.shapes.standard.Rectangle({
            id: 'embeddedElement1',
            position: { x: 15, y: 15 },
            size: { width: 20, height: 20 },
        });

        rect1.embed(embeddedElement1);

        var embeddedLink1 = new joint.shapes.standard.Link({
            id: 'embeddedLink1',
            source: { x: 20, y: 20 },
            target: { x: 30, y: 30 },
        });

        rect2.embed(embeddedLink1);

        this.graph.addCells([
            rect1,
            rect2,
            link1,
            link2,
            embeddedElement1,
            embeddedLink1,
        ]);

        var dx;
        var dy;
        var before;
        var after;

        dx = 10;
        dy = 20;

        before = {
            rect1: {
                bbox: rect1.getBBox(),
            },
            link1: {
                source: link1.get('source'),
                target: link1.get('target'),
            },
            link2: {
                vertices: link2.get('vertices'),
            },
            embeddedElement1: {
                bbox: embeddedElement1.getBBox(),
            },
            embeddedLink1: {
                source: embeddedLink1.get('source'),
                target: embeddedLink1.get('target'),
            },
        };

        this.graph.translate(dx, dy);

        after = {
            rect1: {
                bbox: rect1.getBBox(),
            },
            link1: {
                source: link1.get('source'),
                target: link1.get('target'),
            },
            link2: {
                vertices: link2.get('vertices'),
            },
            embeddedElement1: {
                bbox: embeddedElement1.getBBox(),
            },
            embeddedLink1: {
                source: embeddedLink1.get('source'),
                target: embeddedLink1.get('target'),
            },
        };

        assert.equal(
            after.rect1.bbox.x,
            before.rect1.bbox.x + dx,
            'position/x of element',
        );
        assert.equal(
            after.rect1.bbox.y,
            before.rect1.bbox.y + dy,
            'position/y of element',
        );
        assert.equal(
            after.link1.source.x,
            before.link1.source.x + dx,
            'source/x of link',
        );
        assert.equal(
            after.link1.source.y,
            before.link1.source.y + dy,
            'source/y of link',
        );
        assert.equal(
            after.link1.target.x,
            before.link1.target.x + dx,
            'target/x of link',
        );
        assert.equal(
            after.link1.target.y,
            before.link1.target.y + dy,
            'target/y of link',
        );

        _.each(before.link2.vertices, function(vertexBefore, index) {
            var vertexAfter = after.link2.vertices[index];
            assert.equal(
                vertexAfter.x,
                vertexBefore.x + dx,
                'vertex/x of link',
            );
            assert.equal(
                vertexAfter.y,
                vertexBefore.y + dy,
                'vertex/y of link',
            );
        });

        assert.equal(
            after.embeddedElement1.bbox.x,
            before.embeddedElement1.bbox.x + dx,
            'position/x of embedded element',
        );
        assert.equal(
            after.embeddedElement1.bbox.y,
            before.embeddedElement1.bbox.y + dy,
            'position/y of embedded element',
        );
        assert.equal(
            after.embeddedLink1.source.x,
            before.embeddedLink1.source.x + dx,
            'source/x of embedded link',
        );
        assert.equal(
            after.embeddedLink1.source.y,
            before.embeddedLink1.source.y + dy,
            'source/y of embedded link',
        );
        assert.equal(
            after.embeddedLink1.target.x,
            before.embeddedLink1.target.x + dx,
            'target/x of embedded link',
        );
        assert.equal(
            after.embeddedLink1.target.y,
            before.embeddedLink1.target.y + dy,
            'target/y of embedded link',
        );
    });

    QUnit.module('resize()', function(hooks) {
        hooks.beforeEach(function() {
            var graph = this.graph;

            var el = new joint.shapes.standard.Rectangle({
                size: { width: 100, height: 50 },
            });
            var l = new joint.shapes.standard.Link();

            this.ea = el.clone().set('id', 'a').position(100, 100).addTo(graph);
            this.eb = el.clone().set('id', 'b').position(300, 100).addTo(graph);
            this.ec = el.clone().set('id', 'c').position(200, 300).addTo(graph);

            this.l1 = l
                .clone()
                .set({
                    source: { id: 'a' },
                    target: { id: 'b' },
                })
                .addTo(graph);

            this.l2 = l
                .clone()
                .set({
                    source: { id: 'b' },
                    target: { id: 'c' },
                    vertices: [{ x: 300, y: 300 }],
                })
                .addTo(graph);
        });

        QUnit.test('increase size', function(assert) {
            var graph = this.graph;
            graph.resize(600, 500);
            assert.equal(
                graph.getBBox().toString(),
                g.rect(100, 100, 600, 500).toString(),
            );
            assert.equal(
                g.point(this.l2.get('vertices')[0]).toString(),
                g.point(500, 500).toString(),
            );
        });

        QUnit.test('decrease size', function(assert) {
            var graph = this.graph;
            graph.resize(60, 50);
            assert.equal(
                graph.getBBox().toString(),
                g.rect(100, 100, 60, 50).toString(),
            );
            assert.equal(
                g.point(this.l2.get('vertices')[0]).toString(),
                g.point(140, 140).toString(),
            );
        });
    });

    QUnit.module('resizeCells()', function(hooks) {
        hooks.beforeEach(function() {
            var graph = this.graph;

            var el = new joint.shapes.standard.Rectangle({
                size: { width: 100, height: 50 },
            });
            var l = new joint.shapes.standard.Link();

            this.ea = el.clone().set('id', 'a').position(100, 100).addTo(graph);
            this.eb = el.clone().set('id', 'b').position(300, 100).addTo(graph);
            this.ec = el.clone().set('id', 'c').position(200, 300).addTo(graph);

            this.l1 = l
                .clone()
                .set({
                    source: { id: 'a' },
                    target: { id: 'b' },
                })
                .addTo(graph);

            this.l2 = l
                .clone()
                .set({
                    source: { id: 'b' },
                    target: { id: 'c' },
                    vertices: [{ x: 300, y: 300 }],
                })
                .addTo(graph);
        });

        QUnit.test('no cells provided', function(assert) {
            var graph = this.graph;
            graph.resizeCells(300, 400, []);
            assert.equal(
                graph.getBBox().toString(),
                g.rect(100, 100, 300, 250).toString(),
            );
            assert.equal(
                g.point(this.l2.get('vertices')[0]).toString(),
                g.point(300, 300).toString(),
            );
        });

        QUnit.test('elements and links provided', function(assert) {
            var graph = this.graph;
            graph.resizeCells(100, 100, [
                this.ea,
                this.eb,
                this.ec,
                this.l1,
                this.l2,
            ]);
            assert.equal(
                graph.getBBox().toString(),
                g.rect(100, 100, 100, 100).toString(),
            );
            graph.resizeCells(300, 400, graph.getCells());
            assert.equal(
                graph.getBBox().toString(),
                g.rect(100, 100, 300, 400).toString(),
            );
            assert.equal(
                g.point(this.l2.get('vertices')[0]).toString(),
                g.point(300, 420).toString(),
            );
        });

        QUnit.test('only elements provided', function(assert) {
            var graph = this.graph;
            graph.resizeCells(100, 100, [this.ea, this.eb]);
            assert.equal(
                graph.getBBox().toString(),
                g.rect(100, 100, 200, 250).toString(),
            );
            assert.equal(
                graph.getCellsBBox([this.ea, this.eb]).toString(),
                g.rect(100, 100, 100, 100).toString(),
            );
        });

        QUnit.test('only links provided', function(assert) {
            var graph = this.graph;
            graph.resizeCells(100, 100, [this.l1, this.l2]);
            assert.equal(
                graph.getBBox().toString(),
                g.rect(100, 100, 300, 250).toString(),
            );
        });

        QUnit.test('event options', function(assert) {
            var graph = this.graph;
            graph.on('change', function(cell, opt) {
                assert.ok(opt.resizeOption);
            });
            graph.resize(100, 100, { resizeOption: true });
        });
    });

    QUnit.module('graph.fromJSON()', function() {
        var json = JSON.parse(
            '{"cells":[{"type":"standard.Ellipse","size":{"width":100,"height":60},"position":{"x":110,"y":480},"id":"bbb9e641-9756-4f42-997a-f4818b89f374","embeds":"","z":0},{"type":"standard.Link","source":{"id":"bbb9e641-9756-4f42-997a-f4818b89f374"},"target":{"id":"cbd1109e-4d34-4023-91b0-f31bce1318e6"},"id":"b4289c08-07ea-49d2-8dde-e67eb2f2a06a","z":1},{"type":"standard.Rectangle","position":{"x":420,"y":410},"size":{"width":100,"height":60},"id":"cbd1109e-4d34-4023-91b0-f31bce1318e6","embeds":"","z":2}]}',
        );

        QUnit.test('triggers a single "reset" event', function(assert) {

            this.graph.fromJSON(json); // Warm-up

            const graphEventSpy = sinon.spy();
            this.graph.on('all', graphEventSpy);

            this.graph.fromJSON({
                layers: [
                    { id: 'layer1' },
                    { id: 'layer2' },
                ],
                defaultLayer: 'layer2',
                cells: [{ id: 'rect3', type: 'standard.Rectangle'  }],
                testAttribute: 42,
            }, { testOption: true });

            assert.equal(graphEventSpy.callCount, 1, 'Only one event is triggered');
            assert.ok(
                graphEventSpy.calledWithExactly(
                    'reset',
                    // Backward compatibility
                    // in v5.x this should be the graph itself
                    this.graph.getDefaultLayer().cellCollection,
                    sinon.match({ testOption: true })
                ),
                '"reset" event is triggered'
            );
        });

        QUnit.test(
            'should reconstruct graph data from JSON object',
            function(assert) {
                this.graph.fromJSON(json);

                var cells = this.graph.get('cells').models;

                assert.ok(_.isArray(cells));
                assert.equal(cells.length, 3);

                _.each(cells, function(cell) {
                    assert.ok(cell instanceof joint.dia.Cell);
                });
            },
        );

        QUnit.test('z attribute should inherit correctly', function(assert) {
            joint.shapes.Custom = joint.shapes.standard.Rectangle.extend({
                defaults: {
                    z: 47,
                },
            });

            this.graph.fromJSON({
                cells: [
                    {
                        id: 'some-cell',
                        type: 'Custom',
                    },
                ],
            });

            assert.equal(
                this.graph.getCell('some-cell').get('z'),
                joint.shapes.Custom.prototype.defaults.z,
                '',
            );

            // Clean-up.
            delete joint.shapes.Custom;
        });
    });

    QUnit.module('graph.toJSON()', function(hooks) {
        var json = JSON.parse(
            '{"cells":[{"type":"standard.Ellipse","size":{"width":100,"height":60},"position":{"x":110,"y":480},"id":"bbb9e641-9756-4f42-997a-f4818b89f374","embeds":"","z":0},{"type":"standard.Link","source":{"id":"bbb9e641-9756-4f42-997a-f4818b89f374"},"target":{"id":"cbd1109e-4d34-4023-91b0-f31bce1318e6"},"id":"b4289c08-07ea-49d2-8dde-e67eb2f2a06a","z":1},{"type":"standard.Rectangle","position":{"x":420,"y":410},"size":{"width":100,"height":60},"id":"cbd1109e-4d34-4023-91b0-f31bce1318e6","embeds":"","z":2}]}',
        );

        hooks.beforeEach(function() {
            this.graph.fromJSON(json);
        });

        QUnit.test(
            'should return graph data as JSON object',
            function(assert) {
                var json = this.graph.toJSON();

                assert.ok(_.isObject(json));
                assert.ok(_.isArray(json.cells));
                assert.equal(json.cells.length, 3);
            },
        );

        QUnit.test(
            'should take in account `opt.ignoreDefaults` = false',
            function(assert) {
                const rect = new joint.shapes.standard.Rectangle();

                this.graph.resetCells([rect]);
                const json = this.graph.toJSON({
                    cellAttributes: { ignoreDefaults: false },
                });

                assert.deepEqual(json.cells[0], {
                    id: rect.id,
                    ...joint.shapes.standard.Rectangle.prototype.defaults,
                });
            },
        );

        QUnit.test(
            'should take in account `opt.ignoreDefaults` = false, `opt.ignoreEmptyAttributes` = true',
            function(assert) {
                const El = joint.dia.Element.extend({
                    defaults: {
                        type: 'test.Element',
                    },
                });

                const el = new El({
                    foo: {},
                });

                this.graph.resetCells([el]);
                const json = this.graph.toJSON({
                    cellAttributes: {
                        ignoreDefaults: false,
                        ignoreEmptyAttributes: true,
                    },
                });

                const expected = joint.util.cloneDeep(el.attributes);
                delete expected.foo;

                assert.deepEqual(json.cells[0], expected);
            },
        );

        QUnit.test(
            'should take in account `opt.ignoreDefaults` = true',
            function(assert) {
                const rect = new joint.shapes.standard.Rectangle();

                this.graph.resetCells([rect]);
                const json = this.graph.toJSON({
                    cellAttributes: { ignoreDefaults: true },
                });

                assert.deepEqual(json.cells[0], {
                    type: joint.shapes.standard.Rectangle.prototype.defaults
                        .type,
                    id: rect.id,
                    size: {},
                    position: {},
                    attrs: {},
                });
            },
        );

        QUnit.test(
            'should take in account `opt.ignoreDefaults` = true, `opt.ignoreEmptyAttributes` = true',
            function(assert) {
                const rect = new joint.shapes.standard.Rectangle();

                this.graph.resetCells([rect]);
                const json = this.graph.toJSON({
                    cellAttributes: {
                        ignoreDefaults: true,
                        ignoreEmptyAttributes: true,
                    },
                });

                assert.deepEqual(json.cells[0], {
                    type: joint.shapes.standard.Rectangle.prototype.defaults
                        .type,
                    id: rect.id,
                });
            },
        );

        QUnit.test(
            '`opt.ignoreDefaults` should accept an array of keys to differentiate',
            function(assert) {
                const rect = new joint.shapes.standard.Rectangle();

                this.graph.resetCells([rect]);
                const json = this.graph.toJSON({
                    cellAttributes: { ignoreDefaults: ['attrs', 'size'] },
                });

                assert.deepEqual(json.cells[0], {
                    id: rect.id,
                    ...joint.shapes.standard.Rectangle.prototype.defaults,
                    attrs: {},
                    size: {},
                });
            },
        );
    });

    QUnit.module('graph.hasActiveBatch()', function() {
        QUnit.test('w/o parameters', function(assert) {
            var graph = this.graph;
            assert.notOk(graph.hasActiveBatch());
            this.graph.startBatch('test1');
            assert.ok(graph.hasActiveBatch());
            this.graph.startBatch('test2');
            assert.ok(graph.hasActiveBatch());
            this.graph.stopBatch('test2');
            assert.ok(graph.hasActiveBatch());
            this.graph.stopBatch('test1');
            assert.notOk(graph.hasActiveBatch());
        });
    });

    QUnit.module('batch events options', function() {

        QUnit.test('clear() passes opt to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            const rect = new joint.shapes.standard.Rectangle();
            graph.addCell(rect);

            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const opt = { customOption: 'test-value' };
            graph.clear(opt);

            assert.ok(batchStartSpy.calledOnce);
            assert.ok(batchStopSpy.calledOnce);
            assert.ok(batchStartSpy.calledWith(sinon.match({ batchName: 'clear', customOption: 'test-value' })));
            assert.ok(batchStopSpy.calledWith(sinon.match({ batchName: 'clear', customOption: 'test-value' })));
        });

        QUnit.test('addCells() passes opt to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const opt = { customOption: 'test-value' };
            graph.addCells([
                new joint.shapes.standard.Rectangle(),
                new joint.shapes.standard.Rectangle()
            ], opt);

            assert.ok(batchStartSpy.calledOnce);
            assert.ok(batchStopSpy.calledOnce);
            assert.ok(batchStartSpy.calledWith(sinon.match({ batchName: 'add', customOption: 'test-value' })));
            assert.ok(batchStopSpy.calledWith(sinon.match({ batchName: 'add', customOption: 'test-value' })));
        });

        QUnit.test('removeCells() passes options to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            const rect1 = new joint.shapes.standard.Rectangle();
            const rect2 = new joint.shapes.standard.Rectangle();
            graph.addCells([rect1, rect2]);

            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const options = { customOption: 'test-value' };
            graph.removeCells([rect1, rect2], options);

            assert.ok(batchStartSpy.calledOnce);
            assert.ok(batchStopSpy.calledOnce);
            assert.ok(batchStartSpy.calledWith(sinon.match({ batchName: 'remove', customOption: 'test-value' })));
            assert.ok(batchStopSpy.calledWith(sinon.match({ batchName: 'remove', customOption: 'test-value' })));
        });

        QUnit.test('removeCell() passes options to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            const rect = new joint.shapes.standard.Rectangle();
            graph.addCell(rect);

            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const options = { customOption: 'test-value' };
            graph.removeCell(rect, options);

            assert.ok(batchStartSpy.calledOnce);
            assert.ok(batchStopSpy.calledOnce);
            assert.ok(batchStartSpy.calledWith(sinon.match({ batchName: 'remove', customOption: 'test-value' })));
            assert.ok(batchStopSpy.calledWith(sinon.match({ batchName: 'remove', customOption: 'test-value' })));
        });

        QUnit.test('syncCells() passes opt to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const opt = { customOption: 'test-value' };
            graph.syncCells([
                { id: 'a', type: 'standard.Rectangle' }
            ], opt);

            assert.ok(batchStartSpy.calledOnce);
            assert.ok(batchStopSpy.calledOnce);
            assert.ok(batchStartSpy.calledWith(sinon.match({ batchName: 'sync-cells', customOption: 'test-value' })));
            assert.ok(batchStopSpy.calledWith(sinon.match({ batchName: 'sync-cells', customOption: 'test-value' })));
        });

        QUnit.test('syncCells() with type change passes opt to batch:start and batch:stop for replace-cell batch', function(assert) {
            const graph = this.graph;
            graph.resetCells([
                { id: 'a', type: 'standard.Rectangle' }
            ]);

            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const opt = { customOption: 'test-value' };
            graph.syncCells([
                { id: 'a', type: 'standard.Circle' }
            ], opt);

            // Should have sync-cells and replace-cell batches
            const replaceCellStartCall = batchStartSpy.getCalls().find(call => call.args[0].batchName === 'replace-cell');
            const replaceCellStopCall = batchStopSpy.getCalls().find(call => call.args[0].batchName === 'replace-cell');

            assert.ok(replaceCellStartCall, 'batch:start called for replace-cell');
            assert.ok(replaceCellStopCall, 'batch:stop called for replace-cell');
            assert.equal(replaceCellStartCall.args[0].customOption, 'test-value', 'batch:start has customOption');
            assert.equal(replaceCellStopCall.args[0].customOption, 'test-value', 'batch:stop has customOption');
        });

        QUnit.test('transferCellEmbeds() passes opt to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            const parent = new joint.shapes.standard.Rectangle();
            const child = new joint.shapes.standard.Rectangle();
            const newParent = new joint.shapes.standard.Rectangle();
            parent.embed(child);
            graph.addCells([parent, child, newParent]);

            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const opt = { customOption: 'test-value' };
            graph.transferCellEmbeds(parent, newParent, opt);

            const transferEmbedsStartCall = batchStartSpy.getCalls().find(call => call.args[0].batchName === 'transfer-embeds');
            const transferEmbedsStopCall = batchStopSpy.getCalls().find(call => call.args[0].batchName === 'transfer-embeds');

            assert.ok(transferEmbedsStartCall, 'batch:start called for transfer-embeds');
            assert.ok(transferEmbedsStopCall, 'batch:stop called for transfer-embeds');
            assert.equal(transferEmbedsStartCall.args[0].customOption, 'test-value', 'batch:start has customOption');
            assert.equal(transferEmbedsStopCall.args[0].customOption, 'test-value', 'batch:stop has customOption');
        });

        QUnit.test('transferCellConnectedLinks() passes opt to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            const source = new joint.shapes.standard.Rectangle();
            const target = new joint.shapes.standard.Rectangle();
            const newSource = new joint.shapes.standard.Rectangle();
            const link = new joint.shapes.standard.Link({ source: { id: source.id }, target: { id: target.id }});
            graph.addCells([source, target, newSource, link]);

            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const opt = { customOption: 'test-value' };
            graph.transferCellConnectedLinks(source, newSource, opt);

            const transferLinksStartCall = batchStartSpy.getCalls().find(call => call.args[0].batchName === 'transfer-connected-links');
            const transferLinksStopCall = batchStopSpy.getCalls().find(call => call.args[0].batchName === 'transfer-connected-links');

            assert.ok(transferLinksStartCall, 'batch:start called for transfer-connected-links');
            assert.ok(transferLinksStopCall, 'batch:stop called for transfer-connected-links');
            assert.equal(transferLinksStartCall.args[0].customOption, 'test-value', 'batch:start has customOption');
            assert.equal(transferLinksStopCall.args[0].customOption, 'test-value', 'batch:stop has customOption');
        });

        QUnit.test('setDefaultLayer() passes options to batch:start and batch:stop', function(assert) {
            const graph = this.graph;
            graph.addLayer({ id: 'layer1' });

            const batchStartSpy = sinon.spy();
            const batchStopSpy = sinon.spy();
            graph.on('batch:start', batchStartSpy);
            graph.on('batch:stop', batchStopSpy);

            const options = { customOption: 'test-value' };
            graph.setDefaultLayer('layer1', options);

            const defaultLayerStartCall = batchStartSpy.getCalls().find(call => call.args[0].batchName === 'default-layer-change');
            const defaultLayerStopCall = batchStopSpy.getCalls().find(call => call.args[0].batchName === 'default-layer-change');

            assert.ok(defaultLayerStartCall, 'batch:start called for default-layer-change');
            assert.ok(defaultLayerStopCall, 'batch:stop called for default-layer-change');
            assert.equal(defaultLayerStartCall.args[0].customOption, 'test-value', 'batch:start has customOption');
            assert.equal(defaultLayerStopCall.args[0].customOption, 'test-value', 'batch:stop has customOption');
        });
    });

    QUnit.module('graph.transferCellEmbeds()', function() {
        QUnit.test(
            'should transfer embeds from one element to another',
            function(assert) {
                const originalElement = new joint.shapes.standard.Rectangle();
                const child = new joint.shapes.standard.Rectangle();
                const replacementElement =
                    new joint.shapes.standard.Rectangle();

                originalElement.embed(child);

                this.graph.addCells([
                    originalElement,
                    child,
                    replacementElement,
                ]);
                this.graph.transferCellEmbeds(
                    originalElement,
                    replacementElement,
                );

                assert.equal(replacementElement.getEmbeddedCells()[0], child);
                assert.equal(originalElement.getEmbeddedCells().length, 0);
            },
        );

        QUnit.test(
            'should transfer embeds from an element to a link',
            function(assert) {
                const link = new joint.shapes.standard.Link();
                const child = new joint.shapes.standard.Rectangle();
                const element = new joint.shapes.standard.Rectangle();

                element.embed(child);

                this.graph.addCells([link, child, element]);
                this.graph.transferCellEmbeds(element, link);

                assert.equal(link.getEmbeddedCells()[0], child);
                assert.equal(element.getEmbeddedCells().length, 0);
            },
        );
    });

    QUnit.module('graph.transferCellConnectedLinks()', function() {
        QUnit.test('should transfer links of an element', function(assert) {
            const originalElement = new joint.shapes.standard.Rectangle();
            const link1 = new joint.shapes.standard.Link({
                source: { id: originalElement.id },
            });
            const link2 = new joint.shapes.standard.Link({
                target: { id: originalElement.id },
            });
            const replacementElement = new joint.shapes.standard.Rectangle();

            this.graph.addCells([
                originalElement,
                link1,
                link2,
                replacementElement,
            ]);
            this.graph.transferCellConnectedLinks(
                originalElement,
                replacementElement,
            );

            assert.equal(link1.source().id, replacementElement.id);
            assert.equal(link2.target().id, replacementElement.id);
        });

        QUnit.test('should transfer links of a link', function(assert) {
            const originalLink = new joint.shapes.standard.Link();
            const link1 = new joint.shapes.standard.Link({
                source: { id: originalLink.id },
            });
            const link2 = new joint.shapes.standard.Link({
                target: { id: originalLink.id },
            });
            const replacementLink = new joint.shapes.standard.Link();

            this.graph.addCells([originalLink, link1, link2, replacementLink]);
            this.graph.transferCellConnectedLinks(
                originalLink,
                replacementLink,
            );

            assert.equal(link1.source().id, replacementLink.id);
            assert.equal(link2.target().id, replacementLink.id);
        });

        QUnit.test(
            'should work when transferring links from a link to an element',
            function(assert) {
                const originalLink = new joint.shapes.standard.Link();
                const link1 = new joint.shapes.standard.Link({
                    source: { id: originalLink.id },
                });
                const link2 = new joint.shapes.standard.Link({
                    target: { id: originalLink.id },
                });
                const element = new joint.shapes.standard.Rectangle();

                this.graph.addCells([originalLink, link1, link2, element]);
                this.graph.transferCellConnectedLinks(originalLink, element);

                assert.equal(link1.source().id, element.id);
                assert.equal(link2.target().id, element.id);
            },
        );

        QUnit.test(
            'should work when transferring links from an element to a link',
            function(assert) {
                const originalElement = new joint.shapes.standard.Rectangle();
                const link1 = new joint.shapes.standard.Link({
                    source: { id: originalElement.id },
                });
                const link2 = new joint.shapes.standard.Link({
                    target: { id: originalElement.id },
                });
                const replacementLink = new joint.shapes.standard.Link();

                this.graph.addCells([
                    originalElement,
                    link1,
                    link2,
                    replacementLink,
                ]);
                this.graph.transferCellConnectedLinks(
                    originalElement,
                    replacementLink,
                );

                assert.equal(link1.source().id, replacementLink.id);
                assert.equal(link2.target().id, replacementLink.id);
            },
        );

        QUnit.test('should work with loop links', function(assert) {
            const originalElement = new joint.shapes.standard.Rectangle();
            const link = new joint.shapes.standard.Link({
                source: { id: originalElement.id },
                target: { id: originalElement.id },
            });
            const replacementElement = new joint.shapes.standard.Rectangle();

            this.graph.addCells([originalElement, link, replacementElement]);
            this.graph.transferCellConnectedLinks(
                originalElement,
                replacementElement,
            );

            assert.equal(link.source().id, replacementElement.id);
            assert.equal(link.target().id, replacementElement.id);
        });
    });

    QUnit.module('layer API', function() {

        QUnit.test('layerAttribute config option', function(assert) {
            const graph = new joint.dia.Graph(
                {},
                { cellNamespace: joint.shapes },
            );

            joint.config.layerAttribute = '_layerId';

            const rect = new joint.shapes.standard.Rectangle();
            graph.addCell(rect);

            assert.equal(graph.getCellLayerId(rect), 'cells', 'layer id is "cells"');

            graph.addLayer({ id: 'my-layer' });

            rect.layer('my-layer');

            assert.equal(
                rect.get('_layerId'),
                'my-layer',
                'layer attribute is changed accordingly',
            );

            graph.addLayer({ id: 'another-layer' });

            rect.set('_layerId', 'another-layer');

            assert.equal(
                rect.layer(),
                'another-layer',
                'layer() reflects changes in the layer attribute',
            );

            // Clean up.
            joint.config.layerAttribute = 'layer';
        });

        QUnit.module('addLayer()', function() {

            QUnit.test('no options', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                assert.notOk(graph.hasLayer('my-layer'));

                graph.addLayer({ id: 'my-layer' });
                assert.ok(graph.hasLayer('my-layer'), '\'my-layer\' added');
            });

            QUnit.test('throwing errors', function(assert) {

                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                assert.throws(
                    () => {
                        graph.addLayer({});
                    },
                    /Layer to add is invalid./,
                    'throws when adding a layer without id',
                );

                graph.addLayer({ id: 'my-layer' });
                assert.throws(
                    () => {
                        graph.addLayer({ id: 'my-layer' });
                    },
                    /Layer "my-layer" already exists./,
                    'throws when adding a layer with an existing id',
                );

                assert.throws(
                    () => {
                        graph.addLayer({ id: 'my-other-layer' }, { before: 'non-existing-layer' });
                    },
                    /Layer "non-existing-layer" does not exist/,
                    'throws when \'before\' option refers to non-existing layer',
                );

            });

            QUnit.test('events', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                const eventSpy = sinon.spy();
                graph.on('all', eventSpy);

                graph.addLayer({ id: 'my-layer' }, { testOption: true });
                assert.ok(eventSpy.calledTwice, 'two events are triggered');
                assert.ok(
                    eventSpy.calledWithExactly('layer:add', graph.getLayer('my-layer'), graph.layerCollection, sinon.match({ testOption: true })),
                    'options are passed to \'add\' event'
                );
                assert.ok(eventSpy.calledWithMatch('layers:update'), 'layers:update event is triggered');
            });
        });

        QUnit.module('moveLayer()', function() {

            QUnit.test('before option', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                graph.addLayer({ id: 'layer1' });
                graph.addLayer({ id: 'layer2' });
                graph.addLayer({ id: 'layer3' });

                // Move at the end.
                graph.moveLayer('layer1', { before: null });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['cells', 'layer2', 'layer3', 'layer1'],
                    '\'layer1\' moved at the end',
                );

                // Move at the beginning.
                graph.moveLayer('layer1', { before: 'cells' });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['layer1', 'cells', 'layer2', 'layer3'],
                    '\'layer1\' moved to the beginning',
                );

                // Move in the middle.
                graph.moveLayer('layer1', { before: 'layer3' });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['cells', 'layer2', 'layer1', 'layer3'],
                    '\'layer1\' moved in the middle',
                );

            });

            QUnit.test('index option', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                graph.addLayer({ id: 'layer1' });
                graph.addLayer({ id: 'layer2' });
                graph.addLayer({ id: 'layer3' });

                // Move to index 0.
                graph.moveLayer('layer2', { index: 0 });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['layer2', 'cells', 'layer1', 'layer3'],
                    '\'layer2\' moved to index 0',
                );

                // Move before the last index.
                graph.moveLayer('layer2', { index: 3 });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['cells', 'layer1', 'layer3', 'layer2'],
                    '\'layer2\' moved at the index 3',
                );

                // Move to middle index.
                graph.moveLayer('layer2', { index: 2 });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['cells', 'layer1', 'layer2', 'layer3'],
                    '\'layer2\' moved to middle index',
                );

                // Use negative index.
                graph.moveLayer('layer1', { index: -1 });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['layer1', 'cells', 'layer2', 'layer3'],
                    '\'layer1\' moved to the beginning using negative index',
                );

                // Move to last index using infinity.
                graph.moveLayer('layer1', { index: Infinity });
                assert.deepEqual(
                    graph.getLayers().map((layer) => layer.id),
                    ['cells', 'layer2', 'layer3', 'layer1'],
                    '\'layer1\' moved to the end using infinity',
                );
            });

            QUnit.test('throwing errors', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                graph.addLayer({ id: 'layer1' });
                graph.addLayer({ id: 'layer2' });

                assert.throws(
                    () => {
                        graph.moveLayer('non-existing-layer', { index: 0 });
                    },
                    /Layer to move does not exist./,
                    'throws when moving non-existing layer',
                );

                assert.throws(
                    () => {
                        graph.moveLayer('layer1', { before: 'non-existing-layer' });
                    },
                    /Layer "non-existing-layer" does not exist/,
                    'throws when \'before\' option refers to non-existing layer',
                );

                assert.throws(
                    () => {
                        graph.moveLayer('layer1', { before: 'layer2', index: 0 });
                    },
                    /Options "before" and "index" are mutually exclusive./,
                    'throws when both \'before\' and \'index\' options are specified',
                );
            });

            QUnit.test('events', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                graph.addLayer({ id: 'layer1' });
                graph.addLayer({ id: 'layer2' });

                const eventSpy = sinon.spy();
                graph.on('all', eventSpy);

                graph.moveLayer('layer1', { index: 1, testOption: true });
                assert.notOk(eventSpy.called);

                graph.moveLayer('layer1', { index: 2, testOption: true });
                assert.ok(
                    eventSpy.calledWithMatch('layers:sort', sinon.match.any, { testOption: true }),
                    'options are passed to \'sort\' event'
                );

            });
        });

        QUnit.module('removeLayer()', function() {

            QUnit.test('remove by id', function(assert) {

                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                graph.addLayer({ id: 'layer1' });
                graph.addLayer({ id: 'layer2' });

                assert.ok(graph.hasLayer('layer1'), '\'layer1\' exists');
                assert.ok(graph.hasLayer('layer2'), '\'layer2\' exists');

                graph.removeLayer('layer1');
                assert.notOk(graph.hasLayer('layer1'), '\'layer1\' removed');
                assert.ok(graph.hasLayer('layer2'), '\'layer2\' still exists');

                graph.removeLayer('layer2');
                assert.notOk(graph.hasLayer('layer2'), '\'layer2\' removed');
            });

            QUnit.test('remove by instance', function(assert) {

                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                graph.addLayer({ id: 'layer1' });
                graph.addLayer({ id: 'layer2' });

                assert.ok(graph.hasLayer('layer1'), '\'layer1\' exists');
                assert.ok(graph.hasLayer('layer2'), '\'layer2\' exists');

                graph.removeLayer(graph.getLayer('layer1'));
                assert.notOk(graph.hasLayer('layer1'), '\'layer1\' removed');
                assert.ok(graph.hasLayer('layer2'), '\'layer2\' still exists');

                graph.removeLayer(graph.getLayer('layer2'));
                assert.notOk(graph.hasLayer('layer2'), '\'layer2\' removed');
            });

            QUnit.test('throwing errors', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                assert.throws(
                    () => {
                        graph.removeLayer('non-existing-layer');
                    },
                    /Layer "non-existing-layer" does not exist./,
                    'throws when removing non-existing layer',
                );

                assert.throws(
                    () => {
                        graph.removeLayer('cells');
                    },
                    /default layer cannot be removed./,
                    'throws when removing the default \'cells\' layer',
                );
            });

            QUnit.test('events', function(assert) {
                const graph = new joint.dia.Graph(
                    {},
                    { cellNamespace: joint.shapes },
                );

                graph.addLayer({ id: 'layer1' });

                const eventSpy = sinon.spy();
                graph.on('all', eventSpy);

                const layer1 = graph.getLayer('layer1');
                graph.removeLayer('layer1', { testOption: true });
                assert.ok(
                    eventSpy.calledWithExactly('layer:remove', layer1, graph.layerCollection, sinon.match({ testOption: true })),
                    'layerId and options are passed to \'remove\' event'
                );
                assert.ok(eventSpy.calledWithMatch('layers:update'), 'layers:update event is triggered');
                assert.equal(eventSpy.callCount, 2);
            });
        });

    });

    QUnit.module('graph.hierarchyIndex', function() {

        QUnit.test('tracks parent-child relationships on embed/unembed', function(assert) {
            const graph = this.graph;
            const parent = new joint.shapes.standard.Rectangle();
            const child = new joint.shapes.standard.Rectangle();
            graph.addCells([parent, child]);

            assert.notOk(graph.hierarchyIndex.hasChildren(parent.id), 'no children initially');

            parent.embed(child);
            assert.ok(graph.hierarchyIndex.hasChildren(parent.id), 'has children after embed');
            assert.deepEqual(graph.hierarchyIndex.getChildrenIds(parent.id), [child.id]);

            parent.unembed(child);
            assert.notOk(graph.hierarchyIndex.hasChildren(parent.id), 'no children after unembed');
        });

        QUnit.test('updates on reparent', function(assert) {
            const graph = this.graph;
            const parent1 = new joint.shapes.standard.Rectangle();
            const parent2 = new joint.shapes.standard.Rectangle();
            const child = new joint.shapes.standard.Rectangle();
            graph.addCells([parent1, parent2, child]);

            parent1.embed(child);
            assert.ok(graph.hierarchyIndex.hasChildren(parent1.id));
            assert.notOk(graph.hierarchyIndex.hasChildren(parent2.id));

            parent2.embed(child, { reparent: true });
            assert.notOk(graph.hierarchyIndex.hasChildren(parent1.id));
            assert.ok(graph.hierarchyIndex.hasChildren(parent2.id));
        });

        QUnit.test('cleans up on cell removal', function(assert) {
            const graph = this.graph;
            const parent = new joint.shapes.standard.Rectangle();
            const child = new joint.shapes.standard.Rectangle();
            graph.addCells([parent, child]);
            parent.embed(child);

            assert.ok(graph.hierarchyIndex.hasChildren(parent.id));
            child.remove();
            assert.notOk(graph.hierarchyIndex.hasChildren(parent.id));
        });

        QUnit.test('rebuilds on graph.resetCells()', function(assert) {
            const graph = this.graph;
            graph.resetCells([
                { id: 'parent', type: 'standard.Rectangle' },
                { id: 'child', type: 'standard.Rectangle', parent: 'parent' }
            ]);

            assert.deepEqual(graph.hierarchyIndex.getChildrenIds('parent'), ['child']);
        });

        QUnit.test('getEmbeddedCells() uses index, not embeds attribute', function(assert) {
            const graph = this.graph;
            const parent = new joint.shapes.standard.Rectangle();
            const child = new joint.shapes.standard.Rectangle();
            graph.addCells([parent, child]);
            parent.embed(child);

            // Silently clear embeds attribute
            parent.set('embeds', [], { silent: true });

            // getEmbeddedCells should still return the child via index
            const embedded = parent.getEmbeddedCells();
            assert.equal(embedded.length, 1);
            assert.equal(embedded[0].id, child.id);
        });

        QUnit.test('distinguishes numeric and string IDs', function(assert) {
            const graph = this.graph;

            // Create cells with numeric ID 1 and string ID "1"
            const parent = new joint.shapes.standard.Rectangle({ id: 'parent' });
            const childNumeric = new joint.shapes.standard.Rectangle({ id: 1 });
            const childString = new joint.shapes.standard.Rectangle({ id: '1' });

            graph.addCells([parent, childNumeric, childString]);

            parent.embed(childNumeric);
            parent.embed(childString);

            // Both should be tracked as separate children
            const childrenIds = graph.hierarchyIndex.getChildrenIds('parent');
            assert.equal(childrenIds.length, 2, 'both children tracked separately');
            assert.ok(childrenIds.includes(1), 'numeric ID 1 is in children');
            assert.ok(childrenIds.includes('1'), 'string ID "1" is in children');

            // Verify they are different
            assert.notStrictEqual(1, '1', 'numeric 1 and string "1" are different');

            // Unembed numeric ID - string should remain
            parent.unembed(childNumeric);
            const remainingIds = graph.hierarchyIndex.getChildrenIds('parent');
            assert.equal(remainingIds.length, 1, 'one child remaining after unembed');
            assert.strictEqual(remainingIds[0], '1', 'string ID "1" remains');

            // Unembed string ID
            parent.unembed(childString);
            assert.notOk(graph.hierarchyIndex.hasChildren('parent'), 'no children after both unembedded');
        });
    });

    QUnit.module('config.storeEmbeds', function() {

        QUnit.test('when false, embeds attribute is not set', function(assert) {
            const originalValue = joint.config.storeEmbeds;
            joint.config.storeEmbeds = false;

            try {
                const graph = this.graph;
                const parent = new joint.shapes.standard.Rectangle();
                const child = new joint.shapes.standard.Rectangle();
                graph.addCells([parent, child]);

                const changeSpy = sinon.spy();
                parent.on('change:embeds', changeSpy);

                parent.embed(child);

                assert.notOk(parent.get('embeds'), 'embeds attribute not set on embed');
                assert.notOk(changeSpy.called, 'change:embeds event not fired');

                // getEmbeddedCells still works
                assert.equal(parent.getEmbeddedCells().length, 1);

                parent.unembed(child);
                assert.notOk(parent.get('embeds'), 'embeds attribute not set on unembed');
                assert.equal(parent.getEmbeddedCells().length, 0);
            } finally {
                joint.config.storeEmbeds = originalValue;
            }
        });

        QUnit.test('when true (default), embeds attribute is set', function(assert) {
            const graph = this.graph;
            const parent = new joint.shapes.standard.Rectangle();
            const child = new joint.shapes.standard.Rectangle();
            graph.addCells([parent, child]);

            const changeSpy = sinon.spy();
            parent.on('change:embeds', changeSpy);

            parent.embed(child);

            assert.ok(parent.get('embeds'), 'embeds attribute is set');
            assert.deepEqual(parent.get('embeds'), [child.id]);
            assert.ok(changeSpy.called, 'change:embeds event fired');
        });

        QUnit.test('cloneCells preserves embeddings when storeEmbeds is false', function(assert) {
            const originalValue = joint.config.storeEmbeds;
            joint.config.storeEmbeds = false;

            try {
                const graph = this.graph;
                const parent = new joint.shapes.standard.Rectangle({ id: 'parent' });
                const child1 = new joint.shapes.standard.Rectangle({ id: 'child1' });
                const child2 = new joint.shapes.standard.Rectangle({ id: 'child2' });
                graph.addCells([parent, child1, child2]);

                parent.embed(child1);
                parent.embed(child2);

                // Verify embeds attribute is not set
                assert.notOk(parent.get('embeds'), 'embeds attribute not set when storeEmbeds is false');

                // Clone all cells
                const cloneMap = graph.cloneCells([parent, child1, child2]);

                // Verify clones have correct parent-child relationships
                const clonedParent = cloneMap['parent'];
                const clonedChild1 = cloneMap['child1'];
                const clonedChild2 = cloneMap['child2'];

                assert.equal(clonedChild1.get('parent'), clonedParent.id, 'cloned child1 has correct parent');
                assert.equal(clonedChild2.get('parent'), clonedParent.id, 'cloned child2 has correct parent');

                // Verify cloned parent has embeds set (cloneCells should always set embeds on clones)
                const clonedEmbeds = clonedParent.get('embeds');
                assert.ok(clonedEmbeds, 'cloned parent has embeds attribute');
                assert.equal(clonedEmbeds.length, 2, 'cloned parent has 2 embedded cells');
                assert.ok(clonedEmbeds.includes(clonedChild1.id), 'cloned parent embeds child1');
                assert.ok(clonedEmbeds.includes(clonedChild2.id), 'cloned parent embeds child2');
            } finally {
                joint.config.storeEmbeds = originalValue;
            }
        });
    });

    QUnit.module('getCellNamespace()', function() {

        QUnit.test('should return the cell namespace', function(assert) {
            var graph = this.graph;
            assert.equal(graph.getCellNamespace(), joint.shapes);
        });
    });

    QUnit.module('setCellNamespace()', function() {

        QUnit.test('should set the cell namespace', function(assert) {
            var graph = this.graph;
            var customNamespace = { custom: { MyShape: joint.shapes.standard.Rectangle }};
            graph.setCellNamespace(customNamespace);
            assert.equal(graph.getCellNamespace(), customNamespace);
        });

        QUnit.test('should invalidate the type defaults cache', function(assert) {
            var graph = this.graph;
            var defaults1 = graph.getTypeDefaults('standard.Rectangle');
            assert.ok(defaults1.type === 'standard.Rectangle');
            // Change namespace to one without standard.Rectangle
            graph.setCellNamespace({});
            var defaults2 = graph.getTypeDefaults('standard.Rectangle');
            assert.deepEqual(defaults2, {});
        });
    });

    QUnit.module('getTypeConstructor()', function() {

        QUnit.test('should return the constructor for a valid type', function(assert) {
            var graph = this.graph;
            var Ctor = graph.getTypeConstructor('standard.Rectangle');
            assert.equal(Ctor, joint.shapes.standard.Rectangle);
        });

        QUnit.test('should return null for an unknown type', function(assert) {
            var graph = this.graph;
            var Ctor = graph.getTypeConstructor('nonexistent.Shape');
            assert.equal(Ctor, null);
        });

        QUnit.test('should return null for empty type', function(assert) {
            var graph = this.graph;
            assert.equal(graph.getTypeConstructor(''), null);
            assert.equal(graph.getTypeConstructor(null), null);
            assert.equal(graph.getTypeConstructor(undefined), null);
        });

        QUnit.test('should throw when cellNamespace is not set', function(assert) {
            var graph = this.graph;
            graph.setCellNamespace(null);
            assert.throws(function() {
                graph.getTypeConstructor('standard.Rectangle');
            }, /cellNamespace is required/);
        });
    });

    QUnit.module('getTypeDefaults()', function() {

        QUnit.test('should return frozen defaults for a valid type', function(assert) {
            var graph = this.graph;
            var defaults = graph.getTypeDefaults('standard.Rectangle');
            assert.equal(defaults.type, 'standard.Rectangle');
            assert.ok(Object.isFrozen(defaults));
        });

        QUnit.test('should cache the result', function(assert) {
            var graph = this.graph;
            var defaults1 = graph.getTypeDefaults('standard.Rectangle');
            var defaults2 = graph.getTypeDefaults('standard.Rectangle');
            assert.strictEqual(defaults1, defaults2);
        });

        QUnit.test('should return empty object for unknown type', function(assert) {
            var graph = this.graph;
            assert.deepEqual(graph.getTypeDefaults('nonexistent.Shape'), {});
        });
    });

});
