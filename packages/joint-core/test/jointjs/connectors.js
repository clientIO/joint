QUnit.module('connectors', function(hooks) {

    hooks.beforeEach(function() {

        const fixtureEl = fixtures.getElement();
        const paperEl = document.createElement('div');
        fixtureEl.appendChild(paperEl);

        this.graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
        this.paper = new joint.dia.Paper({
            el: paperEl,
            gridSize: 10,
            model: this.graph,
            cellViewNamespace: joint.shapes,
            defaultConnectionPoint: { name: 'bbox' },
        });
    });

    hooks.afterEach(function() {

        this.paper.remove();
        this.graph = null;
        this.paper = null;
    });

    QUnit.test('construction', function(assert) {

        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 20, y: 30 }, size: { width: 120, height: 80 }});
        var r2 = r1.clone().translate(300);

        this.graph.addCell([r1, r2]);

        var l0 = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            vertices: [{ x: 150, y: 200 }],
            connector: { name: 'non-existing' }
        });

        assert.throws(function() {
            this.graph.addCell(l0);
        }, /non-existing/, 'Recognize a non-existing connector.');

        l0.set('connector', { name: 'normal' });
        this.graph.addCell(l0);
        assert.equal(this.graph.getLinks().length, 1, 'A link with the normal connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l0).getConnection().round().serialize(), 'M 102 110 L 150 200 L 320 104', 'A link with the normal connector was correctly rendered');

        var l1 = l0.clone().set('connector', { name: 'rounded' });
        this.graph.addCell(l1);
        assert.equal(this.graph.getLinks().length, 2, 'A link with the rounded connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l1).getConnection().round().serialize(), 'M 102 110 L 145 191 C 148 197 153 198 159 195 L 320 104', 'A link with the rounded connector was correctly rendered');

        var l2 = l0.clone().set('connector', { name: 'smooth' });
        this.graph.addCell(l2);
        assert.equal(this.graph.getLinks().length, 3, 'A link with the smooth connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l2).getConnection().round().serialize(), 'M 102 110 C 108 156 114 201 150 200 C 186 199 253 151 320 104', 'A link with the smooth connector was correctly rendered');

        var l3 = l0.clone().set('connector', { name: 'straight', args: { cornerType: 'non-existing' }});
        assert.throws(function() {
            this.graph.addCell(l3);
        }, /Invalid `cornerType` provided to `straight` connector/, 'Recognize invalid corner type of straight connector.');

        l3.set('connector', { name: 'straight' });
        this.graph.addCell(l3);
        assert.equal(this.graph.getLinks().length, 4, 'A link with the (default) straight connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l3).getConnection().round().serialize(), 'M 102 110 L 150 200 L 320 104', 'A link with the (default) straight connector was correctly rendered');
        assert.checkDataPath(this.paper.findViewByModel(l3).getConnection().round(2).serialize(), this.paper.findViewByModel(l0).getConnection().round(2).serialize(), 'A link with the (default) straight connector was rendered same as if it had the normal connector');

        var l4 = l0.clone().set('connector', { name: 'straight', args: { cornerType: 'point' }});
        this.graph.addCell(l4);
        assert.equal(this.graph.getLinks().length, 5, 'A link with the (point) straight connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l4).getConnection().round().serialize(), 'M 102 110 L 150 200 L 320 104', 'A link with the (point) straight connector was correctly rendered');
        assert.checkDataPath(this.paper.findViewByModel(l4).getConnection().round(2).serialize(), this.paper.findViewByModel(l0).getConnection().round(2).serialize(), 'A link with the (point) straight connector was rendered same as if it had the normal connector');

        var l5 = l0.clone().set('connector', { name: 'straight', args: { cornerType: 'cubic', precision: 0 }});
        this.graph.addCell(l5);
        assert.equal(this.graph.getLinks().length, 6, 'A link with the (cubic) straight connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l5).getConnection().round().serialize(), 'M 102 110 L 145 191 C 148 197 153 198 159 195 L 320 104', 'A link with the (cubic) straight connector was correctly rendered');
        assert.checkDataPath(this.paper.findViewByModel(l5).getConnection().round(2).serialize(), this.paper.findViewByModel(l1).getConnection().round(2).serialize(), 'A link with the (cubic) straight connector was rendered same as if it had the rounded connector');

        var l6 = l0.clone().set('connector', { name: 'straight', args: { cornerType: 'line' }});
        this.graph.addCell(l6);
        assert.equal(this.graph.getLinks().length, 7, 'A link with the (line) straight connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l6).getConnection().round().serialize(), 'M 102 110 L 145 191 L 159 195 L 320 104', 'A link with the (line) straight connector was correctly rendered');

        var l7 = l0.clone().set('connector', { name: 'straight', args: { cornerType: 'gap' }});
        this.graph.addCell(l7);
        assert.equal(this.graph.getLinks().length, 8, 'A link with the (gap) straight connector was successfully added to the graph');
        assert.checkDataPath(this.paper.findViewByModel(l7).getConnection().round().serialize(), 'M 102 110 L 145 191 M 159 195 L 320 104', 'A link with the (gap) straight connector was correctly rendered');

        var customCalled = 0;
        var l99 = l0.clone().set('connector', function() {
            customCalled += 1;
            return 'M 0 0';
        });
        this.graph.addCell(l99);
        assert.equal(customCalled, 1, 'A link with the custom connector was successfully added to the graph');
    });

    QUnit.test('curve connector direction auto', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }});
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 400, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: { name: 'curve' }
        });

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 305 270 C 305 343.539 435 326.461 435 400', 'curve auto link was correctly rendered');
    });

    QUnit.test('curve connector direction auto with vertex', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }});
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 400, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: { name: 'curve' }
        });

        link.set('vertices', [{ x: 400, y: 200 }]);

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 340 216.15 C 364.854 216.15 375.389 196.529 400 200 C 482.655 211.657 459.57 316.527 459.57 400', 'curve auto with vertex was correctly rendered');
    });

    QUnit.test('curve connector direction auto no element', function(assert) {
        var link = new joint.shapes.standard.Link({
            source: { x: 200, y: 200 },
            target: { x: 100, y: 300 },
            connector: { name: 'curve' }
        });

        this.graph.addCells([link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 200 200 C 143.431 200 156.569 300 100 300', 'curve auto with no elements was correctly rendered');
    });

    QUnit.test('curve connector with custom directions', function(assert) {
        var link = new joint.shapes.standard.Link({
            source: { x: 200, y: 200 },
            target: { x: 400, y: 400 },
            connector: {
                name: 'curve',
                args: {
                    sourceDirection: { x: 0.5, y: -0.5 },
                    targetDirection: { x: -0.5, y: 0.5 }
                }
            }
        });

        this.graph.addCells([link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 200 200 C 309.619 90.381 290.381 509.619 400 400', 'curve auto with custom directions was correctly rendered');
    });

    QUnit.test('curve connector with custom tangents', function(assert) {
        var link = new joint.shapes.standard.Link({
            source: { x: 200, y: 200 },
            target: { x: 400, y: 400 },
            connector: {
                name: 'curve',
                args: {
                    sourceTangent: { x: 100, y: -50 },
                    targetTangent: { x: 100, y: 100 }
                }
            }
        });

        this.graph.addCells([link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 200 200 C 266.667 166.667 466.667 466.667 400 400', 'curve auto with custom tangents was correctly rendered');
    });

    QUnit.test('curve connector with enum directions (left/right)', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }});
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: {
                name: 'curve',
                args: {
                    sourceDirection: joint.connectors.curve.TangentDirections.RIGHT,
                    targetDirection: joint.connectors.curve.TangentDirections.LEFT
                }
            }
        });

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 270 270 C 363.888 270 176.112 400 270 400');
    });

    QUnit.test('curve connector with horizontal direction', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }});
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: {
                name: 'curve',
                args: {
                    direction: joint.connectors.curve.Directions.HORIZONTAL,
                }
            }
        });

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 270 270 C 363.888 270 363.888 400 270 400');
    });

    QUnit.test('curve connector with vertical direction', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }});
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 400, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: {
                name: 'curve',
                args: {
                    direction: joint.connectors.curve.Directions.VERTICAL,
                }
            }
        });

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 305 270 C 305 343.539 435 326.461 435 400');
    });

    QUnit.test('curve connector with closest point direction', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }});
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 400, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: {
                name: 'curve',
                args: {
                    direction: joint.connectors.curve.Directions.CLOSEST_POINT,
                }
            }
        });

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 305 270 C 357 322 383 348 435 400');
    });

    QUnit.test('curve connector with outwards direction', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }});
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 400, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: {
                name: 'curve',
                args: {
                    direction: joint.connectors.curve.Directions.CLOSEST_POINT,
                }
            }
        });

        link.set('vertices', [{ x: 400, y: 200 }]);

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 340 216.15 C 364 209.69 378.299 187.884 400 200 C 472.884 240.691 435.742 320 459.57 400');
    });

    QUnit.test('curve connector rotate', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }, angle: 30 });
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 400, y: 400 }, size: { width: 140, height: 70 }, angle: 60 });

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: {
                name: 'curve',
                args: {
                    rotate: true
                }
            }
        });

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 335.31 300.31 C 369.299 319.934 385.066 335.701 404.69 369.69', 'curve link with rotate was correctly rendered');
    });

    QUnit.test('curve connector rotate (target is nonrotated)', function(assert) {
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 200, y: 200 }, size: { width: 140, height: 70 }, angle: 30 });
        var r2 = new joint.shapes.standard.Rectangle({ position: { x: 400, y: 400 }, size: { width: 140, height: 70 }});

        var link = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            connector: {
                name: 'curve',
                args: {
                    rotate: true
                }
            }
        });

        this.graph.addCells([r1, r2, link]);

        var linkView = this.paper.findViewByModel(link);
        var pathData = linkView.metrics.data;

        assert.checkDataPath(pathData, 'M 335.31 300.31 C 384.148 328.507 435 343.607 435 400', 'curve link with rotate was correctly rendered');
    });

    QUnit.test('jumpover connector - stacked links do not cause jumps', function(assert) {
        const element1 = new joint.shapes.standard.Rectangle({
            position: { x: 50, y: 50 },
            size: { width: 50, height: 50 },
        });

        const element2 = element1.clone();
        element2.position(50, 150);

        const link1 = new joint.shapes.standard.Link({
            source: { x: 25, y: 300 },
            target: { id: element1.id },
            connector: { name: 'jumpover' },
            vertices: [
                { x: 25, y: 75 }
            ],
        });

        const link2 = new joint.shapes.standard.Link({
            source: { x: 25, y: 300 },
            target: { id: element2.id },
            connector: { name: 'jumpover' },
            vertices: [
                { x: 25, y: 175 }
            ]
        });

        this.graph.addCells([element1, element2, link2, link1]);

        const linkView = link1.findView(this.paper);
        const pathData = linkView.metrics.data;

        // The link consists of two straight lines - no jumps
        assert.checkDataPath(pathData, 'M 25 300 L 25 75 L 50 75');
    });

    QUnit.module('jumpover connector', function(hooks) {

        const JUMP_SIZE = 5;

        hooks.beforeEach(function() {
            this.addLink = (source, target, connectorName = 'jumpover', args = {}) => {
                const link = new joint.shapes.standard.Link({
                    source,
                    target,
                    connector: { name: connectorName, args: { size: JUMP_SIZE, ...args }}
                });
                this.graph.addCell(link);
                return link;
            };
            this.refresh = () => {
                // jumpover links are refreshed when a batch ends
                this.graph.startBatch('test');
                this.graph.stopBatch('test');
            };
            // the x coordinates where the (only) jump starts and ends
            this.jumpExtent = (path) => {
                const { segments } = path;
                const first = segments.findIndex((segment) => segment.type === 'C');
                const last = segments.findLastIndex((segment) => segment.type === 'C');
                return [segments[first - 1].end.x, segments[last].end.x];
            };
        });

        QUnit.test('a jump over a track of close parallel links is a single jump', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 });
            [100, 107, 114, 121].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            const jumpSegments = path.segments.filter((segment) => segment.type === 'C');
            assert.equal(jumpSegments.length, 2, 'one jump (two quarter circles)');
            const bbox = path.bbox();
            assert.equal(Math.round(bbox.y * 1000) / 1000, 100 - JUMP_SIZE, 'the jump bulges by the jump size');
            assert.equal(Math.round(path.start.x), 0);
            assert.equal(Math.round(path.end.x), 300);
        });

        QUnit.test('two close crossings get one jump', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 });
            [100, 107].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 2, 'one jump');
            assert.equal(Math.round(path.bbox().y * 1000) / 1000, 100 - JUMP_SIZE, 'the jump bulges by the jump size');
        });

        QUnit.test('a track ending close to the end of the line is jumped over up to the end', function(assert) {
            // the last crossing is 4px before the end of the line
            const link = this.addLink({ x: 0, y: 100 }, { x: 100, y: 100 });
            [60, 67, 74, 81, 88, 96].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 2, 'one jump');
            const [jumpStart, jumpEnd] = this.jumpExtent(path);
            assert.equal(Math.round(jumpStart), 60 - JUMP_SIZE, 'the jump starts before the first crossing');
            assert.ok(jumpEnd > 96, 'the jump covers the last crossing');
            assert.ok(jumpEnd <= 100, 'the jump does not overshoot the end of the line');
        });

        QUnit.test('a track ending close to a bend is jumped over up to the bend', function(assert) {
            const link = new joint.shapes.standard.Link({
                source: { x: 0, y: 100 },
                target: { x: 120, y: 300 },
                vertices: [{ x: 120, y: 100 }],
                connector: { name: 'jumpover', args: { size: JUMP_SIZE }}
            });
            this.graph.addCell(link);
            // the last crossing is 1px before the bend
            [110, 119].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 2, 'one jump');
            const [jumpStart, jumpEnd] = this.jumpExtent(path);
            assert.equal(Math.round(jumpStart), 110 - JUMP_SIZE);
            assert.ok(jumpEnd > 119, 'the jump covers the crossing next to the bend');
            assert.ok(jumpEnd <= 120, 'the jump does not overshoot the bend');
        });

        QUnit.test('a crossing less than the jump size and padding after a jump is merged into it', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 });
            // 5.5px after the end of the jump over the first link
            [110, 120.5].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 2, 'one jump');
            const [jumpStart, jumpEnd] = this.jumpExtent(path);
            assert.equal(Math.round(jumpStart), 110 - JUMP_SIZE);
            assert.equal(Math.round(jumpEnd * 10) / 10, 120.5 + JUMP_SIZE);
        });

        QUnit.test('a track starting close to the start of the line is jumped over from the start', function(assert) {
            // the first crossing is 4px after the start of the line
            const link = this.addLink({ x: 0, y: 100 }, { x: 100, y: 100 });
            [4, 11, 18, 25, 32].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 2, 'one jump');
            const [jumpStart, jumpEnd] = this.jumpExtent(path);
            assert.ok(jumpStart < 4, 'the jump covers the first crossing');
            assert.ok(jumpStart >= 0, 'the jump does not overshoot the start of the line');
            assert.equal(Math.round(jumpEnd), 32 + JUMP_SIZE);
        });

        QUnit.test('a track starting close to the end of the line is jumped over up to the end', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 100, y: 100 });
            [95, 98].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 2, 'one jump');
            const [jumpStart, jumpEnd] = this.jumpExtent(path);
            assert.equal(Math.round(jumpStart), 95 - JUMP_SIZE);
            assert.ok(jumpEnd > 98, 'the jump covers the last crossing');
            assert.ok(jumpEnd <= 100, 'the jump does not overshoot the end of the line');
        });

        QUnit.test('a single crossing too close to the start or the end of the line gets no jump', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 100, y: 100 });
            [3, 97].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 0);
        });

        QUnit.test('a gap over a track of close parallel links is a single gap', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 }, 'jumpover', { jump: 'gap' });
            [100, 107, 114, 121].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            const moves = path.segments.filter((segment) => segment.type === 'M');
            assert.equal(moves.length, 2, 'one gap');
            const gapStart = path.segments[path.segments.indexOf(moves[1]) - 1].end;
            assert.equal(Math.round(gapStart.x), 100 - JUMP_SIZE, 'the gap starts before the first link');
            assert.equal(Math.round(moves[1].end.x), 121 + JUMP_SIZE, 'the gap ends after the last link');
        });

        QUnit.test('a cubic jump over a track of close parallel links is a single curve', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 }, 'jumpover', { jump: 'cubic' });
            [100, 107, 114, 121].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 1, 'one curve');
            assert.ok(100 - path.bbox().y < JUMP_SIZE * 1.1, 'the curve is about as high as the jump size');
        });

        QUnit.test('a single jump is a semicircle of the jump size', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 });
            this.addLink({ x: 150, y: 0 }, { x: 150, y: 200 }, 'normal');
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 2);
            assert.equal(Math.round(path.bbox().y * 1000) / 1000, 100 - JUMP_SIZE);
        });

        QUnit.test('distant crossings get separate jumps', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 });
            [100, 200].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            this.refresh();
            const path = link.findView(this.paper).getConnection();
            assert.equal(path.segments.filter((segment) => segment.type === 'C').length, 4, 'two jumps');
        });

        QUnit.test('a vertical jump points the same way when the line is a tiny bit off', function(assert) {
            const exact = this.addLink({ x: 100, y: 200 }, { x: 100, y: 0 });
            const offRight = this.addLink({ x: 200, y: 200 }, { x: 200 + 1e-9, y: 0 });
            const exactDown = this.addLink({ x: 300, y: 0 }, { x: 300, y: 200 });
            const offLeftDown = this.addLink({ x: 400, y: 0 }, { x: 400 - 1e-9, y: 200 });
            this.addLink({ x: 0, y: 100 }, { x: 500, y: 100 }, 'normal');
            this.refresh();
            const side = (link, x) => Math.sign(Math.round(link.findView(this.paper).getConnection().bbox().center().x - x));
            assert.notEqual(side(exact, 100), 0, 'the jump is drawn');
            assert.equal(side(offRight, 200), side(exact, 100), 'up');
            assert.equal(side(offLeftDown, 400), side(exactDown, 300), 'down');
        });

        QUnit.test('links outside of the bounding box are not tested for crossings', function(assert) {
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 });
            this.addLink({ x: 150, y: 0 }, { x: 150, y: 200 }, 'normal');
            [400, 500, 600].forEach((x) => this.addLink({ x, y: 0 }, { x, y: 200 }, 'normal'));
            const intersectionSpy = sinon.spy(joint.g.Line.prototype, 'intersection');
            try {
                link.findView(this.paper).requestUpdate(link.findView(this.paper).getFlag('CONNECTOR'));
                // 1 own segment: tested against the crossing link only
                assert.equal(intersectionSpy.callCount, 1);
            } finally {
                intersectionSpy.restore();
            }
            assert.equal(link.findView(this.paper).getConnection().segments.filter((segment) => segment.type === 'C').length, 2, 'the crossing still gets a jump');
        });

        QUnit.test('a link touching the bounding box at its edge is tested', function(assert) {
            // the zero-height box of a horizontal link and a vertical link ending on it
            const link = this.addLink({ x: 0, y: 100 }, { x: 300, y: 100 });
            this.addLink({ x: 150, y: 0 }, { x: 150, y: 100 }, 'normal');
            const intersectionSpy = sinon.spy(joint.g.Line.prototype, 'intersection');
            try {
                link.findView(this.paper).requestUpdate(link.findView(this.paper).getFlag('CONNECTOR'));
                assert.equal(intersectionSpy.callCount, 1);
            } finally {
                intersectionSpy.restore();
            }
        });

        QUnit.module('async paper', function(hooks) {

            let paper;
            let graph;

            function createPaper(options = {}) {
                const paperEl = document.createElement('div');
                fixtures.getElement().appendChild(paperEl);
                graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
                paper = new joint.dia.Paper({
                    el: paperEl,
                    model: graph,
                    cellViewNamespace: joint.shapes,
                    async: true,
                    defaultConnector: { name: 'jumpover', args: { size: JUMP_SIZE }},
                    ...options
                });
            }

            // Wait until all the updates of the paper are rendered.
            async function waitForRender() {
                do {
                    await new Promise((resolve) => paper.once('render:done', resolve));
                } while (paper.hasScheduledUpdates());
            }

            // Wait until the paper has no updates scheduled (also when it renders silently).
            async function waitForUpdates() {
                do {
                    await new Promise((resolve) => requestAnimationFrame(resolve));
                } while (paper.hasScheduledUpdates());
            }

            function getJumpCenters(link) {
                const path = paper.findViewByModel(link).getConnection();
                const jumps = [];
                path.segments.forEach((segment, index) => {
                    // a jump is drawn as two curves, its center is between their ends
                    if (segment.type !== 'C' || path.segments[index - 1].type === 'C') return;
                    const start = path.segments[index - 1].end;
                    const end = path.segments[index + 1].end;
                    jumps.push(new joint.g.Line(start, end).midpoint().round().toJSON());
                });
                return jumps;
            }

            hooks.afterEach(function() {
                paper.remove();
                paper = null;
                graph = null;
            });

            QUnit.test('jumps are drawn at the crossings of the links changed in a batch', async function(assert) {
                createPaper();
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([a, b]);
                await waitForRender();
                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 100 }], 'precondition: the jump at the initial crossing');

                let renderCount = 0;
                paper.on('render:done', () => renderCount++);

                // the links change in a different order than in the graph
                graph.startBatch('route');
                b.vertices([{ x: 200, y: 50 }, { x: 200, y: 350 }]);
                a.vertices([{ x: 50, y: 200 }, { x: 350, y: 200 }]);
                graph.stopBatch('route');
                await new Promise((resolve) => paper.once('render:done', resolve));
                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 200 }]);
                await waitForUpdates();
                assert.equal(renderCount, 1, 'the links are rendered in one update');

                // The jumps are redrawn after every batch, without mounting anything.
                graph.startBatch('route');
                a.vertices([]);
                graph.stopBatch('route');
                await waitForRender();
                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 100 }]);
                assert.deepEqual(paper.getMountedViews(), [paper.getCellView(a), paper.getCellView(b)], 'only the link views are mounted');
            });

            QUnit.test('updateViews() of a frozen paper draws the jumps', async function(assert) {
                createPaper();
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([a, b]);
                await waitForRender();

                paper.freeze();
                graph.startBatch('route');
                b.vertices([{ x: 200, y: 50 }, { x: 200, y: 350 }]);
                a.vertices([{ x: 50, y: 200 }, { x: 350, y: 200 }]);
                graph.stopBatch('route');
                paper.updateViews();

                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 200 }]);
                assert.notOk(paper.hasScheduledUpdates(), 'no updates are left');
            });

            QUnit.test('onViewUpdate() is called for views only', async function(assert) {
                const updatedViews = [];
                createPaper({ onViewUpdate: (view) => updatedViews.push(view) });
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([a, b]);
                await waitForRender();

                graph.startBatch('route');
                a.vertices([{ x: 50, y: 200 }, { x: 350, y: 200 }]);
                graph.stopBatch('route');
                await waitForRender();

                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 200 }]);
                assert.ok(updatedViews.every((view) => view instanceof joint.mvc.View));
            });

            QUnit.test('the jumps are drawn after a reset that drops the scheduled update', async function(assert) {
                createPaper();
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([a, b]);
                await waitForRender();

                graph.startBatch('route');
                b.vertices([{ x: 200, y: 50 }, { x: 200, y: 350 }]);
                graph.stopBatch('route');
                // Before the paper updates the links.
                graph.resetCells([a.clone(), b.clone()]);
                await waitForUpdates();

                const [, newB] = graph.getLinks();
                assert.deepEqual(getJumpCenters(newB), [{ x: 200, y: 100 }]);
            });

            QUnit.test('no views are created for the links that are not visible', async function(assert) {
                createPaper({
                    viewManagement: { lazyInitialize: true },
                    cellVisibility: (cell) => !cell.get('hidden')
                });
                const hiddenLinks = Array.from({ length: 5 }, (_, i) => new joint.shapes.standard.Link({
                    source: { x: 0, y: 10 * i },
                    target: { x: 400, y: 10 * i },
                    hidden: true
                }));
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([...hiddenLinks, a, b]);
                await waitForRender();

                graph.startBatch('route');
                a.vertices([{ x: 50, y: 200 }, { x: 350, y: 200 }]);
                graph.stopBatch('route');
                await waitForRender();

                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 200 }]);
                assert.ok(hiddenLinks.every((link) => paper.getCellView(link) === null), 'the hidden links have no views');
            });

            QUnit.test('a frozen paper draws the jumps once it is unfrozen', async function(assert) {
                createPaper();
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([a, b]);
                await waitForRender();

                paper.freeze();
                graph.startBatch('route');
                b.vertices([{ x: 200, y: 50 }, { x: 200, y: 350 }]);
                a.vertices([{ x: 50, y: 200 }, { x: 350, y: 200 }]);
                graph.stopBatch('route');
                await new Promise((resolve) => requestAnimationFrame(resolve));
                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 100 }], 'nothing is drawn while the paper is frozen');

                paper.unfreeze();
                await waitForUpdates();
                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 200 }]);
            });

            QUnit.test('the jumps are drawn when the paper renders silently', async function(assert) {
                createPaper({ frozen: true });
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([a, b]);
                paper.unfreeze({ silent: true });
                await waitForUpdates();

                graph.startBatch('route');
                b.vertices([{ x: 200, y: 50 }, { x: 200, y: 350 }]);
                a.vertices([{ x: 50, y: 200 }, { x: 350, y: 200 }]);
                graph.stopBatch('route');
                await waitForUpdates();

                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 200 }]);
            });

            QUnit.test('the jumps are redrawn after a batch that only hides a link', async function(assert) {
                createPaper({
                    viewManagement: { disposeHidden: true },
                    cellVisibility: (cell) => !cell.get('hidden')
                });
                const a = new joint.shapes.standard.Link({ source: { x: 0, y: 100 }, target: { x: 400, y: 100 }});
                const b = new joint.shapes.standard.Link({ source: { x: 200, y: 0 }, target: { x: 200, y: 400 }});
                graph.addCells([a, b]);
                await waitForRender();
                assert.deepEqual(getJumpCenters(b), [{ x: 200, y: 100 }], 'precondition: the jump over the visible link');

                graph.startBatch('hide');
                a.set('hidden', true);
                a.vertices([{ x: 50, y: 100 }]);
                graph.stopBatch('hide');
                await waitForUpdates();

                assert.deepEqual(getJumpCenters(b), []);
            });
        });
    });

    QUnit.module('jumpover connector - radius', function(hooks) {

        hooks.beforeEach(function() {
            this.renderLink = (source, vertices, target, radius) => {
                const link = new joint.shapes.standard.Link({
                    source,
                    target,
                    vertices,
                    connector: { name: 'jumpover', args: { radius }}
                });
                this.graph.addCell(link);
                return link.findView(this.paper).getConnection().round(2).serialize();
            };
        });

        QUnit.test('corners are not rounded by default', function(assert) {
            const pathData = this.renderLink({ x: 100, y: 100 }, [{ x: 200, y: 100 }], { x: 200, y: 200 });
            assert.equal(pathData, 'M 100 100 L 200 100 L 200 200');
        });

        QUnit.test('corners are not rounded by a zero radius', function(assert) {
            [0, '0'].forEach((radius) => {
                const pathData = this.renderLink({ x: 100.5, y: 100 }, [{ x: 200.5, y: 100 }], { x: 200.5, y: 200 }, radius);
                assert.equal(pathData, 'M 100.5 100 L 200.5 100 L 200.5 200', `radius: ${JSON.stringify(radius)}`);
                this.graph.clear();
            });
        });

        QUnit.test('corners are rounded by the radius', function(assert) {
            const pathData = this.renderLink({ x: 100, y: 100 }, [{ x: 200, y: 100 }], { x: 200, y: 200 }, 10);
            assert.equal(pathData, 'M 100 100 L 190 100 C 196.67 100 200 103.33 200 110 L 200 200');
        });

        QUnit.test('a corner takes at most a half of a line', function(assert) {
            const pathData = this.renderLink({ x: 100, y: 100 }, [{ x: 110, y: 100 }], { x: 110, y: 200 }, 10);
            assert.equal(pathData, 'M 100 100 L 105 100 C 108.33 100 110 103.33 110 110 L 110 200');
        });

        QUnit.test('every corner of the route is rounded', function(assert) {
            const pathData = this.renderLink(
                { x: 100, y: 100 },
                [{ x: 200, y: 100 }, { x: 200, y: 200 }],
                { x: 300, y: 200 },
                20
            );
            assert.equal(pathData, [
                'M 100 100',
                'L 180 100 C 193.33 100 200 106.67 200 120',
                'L 200 180 C 200 193.33 206.67 200 220 200',
                'L 300 200'
            ].join(' '));
        });

        QUnit.test('a line ending with a jump is not rounded', function(assert) {
            const crossingLink = new joint.shapes.standard.Link({
                source: { x: 150, y: 200 },
                target: { x: 250, y: 200 }
            });
            this.graph.addCell(crossingLink);
            const pathData = this.renderLink({ x: 100, y: 100 }, [{ x: 200, y: 100 }], { x: 200, y: 300 }, 10);
            const segments = pathData.split(/\s(?=[MLC])/);
            assert.deepEqual(segments.slice(0, 4), [
                'M 100 100',
                'L 190 100',
                'C 196.67 100 200 103.33 200 110',
                'L 200 195'
            ], 'the corner is rounded and the line runs straight into the jump');
            assert.equal(segments.filter((segment) => segment.startsWith('C')).length, 3, 'a corner and a jump (two arcs)');
            assert.equal(segments[segments.length - 1], 'L 200 300');
        });
    });
});
