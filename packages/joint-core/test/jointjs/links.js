QUnit.module('links', function(hooks) {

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
        });
    });

    hooks.afterEach(function() {

        this.paper.remove();
        this.graph = null;
        this.paper = null;
    });

    QUnit.module('isElement()', function(hooks) {

        QUnit.test('should be a function', function(assert) {

            assert.equal(typeof joint.dia.Link.prototype.isElement, 'function');
        });

        QUnit.test('should return FALSE', function(assert) {

            var link = new joint.shapes.standard.Link;

            assert.notOk(link.isElement());
        });
    });

    QUnit.module('isLink()', function(hooks) {

        QUnit.test('should be a function', function(assert) {

            assert.equal(typeof joint.dia.Link.prototype.isLink, 'function');
        });

        QUnit.test('should return TRUE', function(assert) {

            var link = new joint.shapes.standard.Link;

            assert.ok(link.isLink());
        });
    });

    QUnit.test('construction', function(assert) {

        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 20, y: 30 }, size: { width: 120, height: 80 }});
        var r2 = r1.clone().translate(300);

        this.graph.addCell([r1, r2]);

        var l0 = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            attrs: { line: { stroke: 'black' }}
        });

        this.graph.addCell(l0);

        assert.strictEqual(l0.constructor, joint.shapes.standard.Link, 'link.constructor === joint.shapes.standard.Link');

        var v0 = this.paper.findViewByModel(l0);

        assert.checkDataPath(v0.findNode('line').getAttribute('d'), 'M 140 70 L 320 70', 'link path data starts at the source right-middle point and ends in the target left-middle point');

        var l1 = new joint.dia.Link({
            type: 'test-link',
            source: { id: r1.id },
            target: { id: r2.id },
            markup: joint.util.svg/*xml*/`
                <path @selector="line" class="connection"/>
            `
        });

        assert.ok(_.isUndefined(l1.get('source').x) && _.isUndefined(l1.get('source').y),
            'Source connected to an element has no x or y.');
        assert.ok(_.isUndefined(l1.get('target').x) && _.isUndefined(l1.get('target').y),
            'Target connected to an element has no x or y.');

        this.graph.addCell(l1);
        var v1 = this.paper.findViewByModel(l1);

        assert.ok(v1, 'link with custom markup (1 child) is rendered.');

        var l2 = new joint.dia.Link({
            type: 'test-link',
            source: { id: r1.id },
            target: { id: r2.id },
            markup: joint.util.svg/*xml*/`
                <path @selector="line" class="connection"/>
                <path @selector="wrapper" class="connection-wrap"/>
            `
        });
        this.graph.addCell(l2);
        var v2 = this.paper.findViewByModel(l2);

        assert.ok(v2, 'link with custom markup (2 children) is rendered.');

        // It should be possible to create empty links and set source/target later.
        var lEmpty = new joint.shapes.standard.Link;
        assert.ok(true, 'creating a link with no source/target does not throw an exception');
        var rEmpty = new joint.shapes.standard.Rectangle;
        var r2Empty = new joint.shapes.standard.Rectangle;

        this.graph.addCells([lEmpty, rEmpty, r2Empty]);

        lEmpty.set('source', { id: rEmpty.id });
        lEmpty.set('target', { id: r2Empty.id });

        assert.equal(lEmpty.get('source').id, rEmpty.id, 'source was set correctly on a blank link');
        assert.equal(lEmpty.get('target').id, r2Empty.id, 'target was set correctly on a blank link');
    });

    QUnit.module('validation', function() {

        QUnit.test('sanity', function(assert) {

            var paper = this.paper;
            var graph = this.graph;

            var r1, r2, l0;
            r1 = new joint.shapes.standard.Rectangle;
            r1.position(0, 0);
            r1.size(100, 100);
            r1.addPort({ id: 'port', attrs: { circle: { magnet: true }}});
            r2 = r1.clone();
            r2.translate(200);
            l0 = new joint.shapes.standard.Link;
            l0.source(r1);
            l0.target(r2);

            graph.addCells([r1, r2, l0]);

            var lv0 = l0.findView(paper);
            var rv1 = r1.findView(paper);
            var rv2 = r2.findView(paper);
            var r1port = rv1.el.querySelector('circle');
            var r2port = rv2.el.querySelector('circle');

            var spy = paper.options.validateConnection = sinon.spy(function() { return true; });
            var evt;

            evt = { type: 'mousemove' };
            lv0.startArrowheadMove('source');
            evt.target = paper.el;
            lv0.pointermove(evt, 1000, 1000);
            evt.target = rv1.el;
            lv0.pointermove(evt, 50, 50);
            lv0.pointerup(evt, 50, 50);

            assert.ok(spy.calledOnce);
            assert.ok(spy.calledWithExactly(rv1, undefined, rv2, undefined, 'source', lv0));
            spy.resetHistory();

            lv0.startArrowheadMove('source');
            evt.target = paper.el;
            lv0.pointermove(evt, 1000, 1000);
            evt.target = r1port;
            lv0.pointermove(evt, 5, 5);
            lv0.pointerup(evt, 50, 50);

            assert.ok(spy.calledOnce);
            assert.ok(spy.calledWithExactly(rv1, r1port, rv2, undefined, 'source', lv0));
            spy.resetHistory();

            lv0.startArrowheadMove('target');
            evt.target = paper.el;
            lv0.pointermove(evt, 1000, 1000);
            evt.target = rv2.el;
            lv0.pointermove(evt, 5, 5);
            lv0.pointerup(evt, 50, 50);

            assert.ok(spy.calledOnce);
            assert.ok(spy.calledWithExactly(rv1, r1port, rv2, undefined, 'target', lv0));
            spy.resetHistory();

            lv0.startArrowheadMove('target');
            evt.target = paper.el;
            lv0.pointermove(evt, 1000, 1000);
            evt.target = r2port;
            lv0.pointermove(evt, 5, 5);
            lv0.pointerup(evt, 50, 50);

            assert.ok(spy.calledOnce);
            assert.ok(spy.calledWithExactly(rv1, r1port, rv2, r2port, 'target', lv0));
            spy.resetHistory();

        });
    });

    QUnit.test('interaction', function(assert) {

        assert.expect(4);

        var event;
        var r1 = new joint.shapes.standard.Rectangle({ position: { x: 20, y: 30 }, size: { width: 120, height: 80 }});
        var r2 = r1.clone().translate(300);
        var r3 = r2.clone().translate(300);

        this.graph.addCell([r1, r2, r3]);

        var vr1 = this.paper.findViewByModel(r1);
        var vr3 = this.paper.findViewByModel(r3);

        var l0 = new joint.shapes.standard.Link({
            source: { id: r1.id },
            target: { id: r2.id },
            attrs: {
                line: {
                    stroke: 'black',
                }
            },
            vertices: [{ x: 300, y: 100 }],
            labels: [
                { position: .5, attrs: { text: { text: 'test label' }}}
            ]
        });

        this.graph.addCell(l0);

        var v0 = this.paper.findViewByModel(l0);
        this.paper.options.validateConnection = function(vs, ms, vt, mt, v) {
            assert.ok(vs === vr1 && vt === vr3, 'connection validation executed');
            return vt instanceof joint.dia.ElementView;
        };

        // arrowheadmove

        var highlighted = false;

        this.paper.on('cell:highlight', function(cellView, el) {

            if (el[0] === vr3.el[0]) {
                highlighted = true;
            }
        });

        this.paper.on('cell:unhighlight', function(cellView, el) {

            if (el[0] === vr3.el[0]) {
                highlighted = false;
            }
        });

        var data = {};
        event = { data };
        simulate.dragLinkView(v0, 'target', { data });
        event.target = vr3.el;
        event.type = 'mousemove';
        v0.pointermove(event, 630, 40);
        assert.ok(highlighted, 'moving pointer over the rectangle makes the rectangle highlighted');

        event.target = this.paper.el;
        v0.pointermove(event, 400, 400);
        assert.notOk(highlighted, 'after moving the pointer to coordinates 400, 400 the rectangle is not highlighted anymore');

        v0.pointerup(event);
        assert.checkDataPath(v0.getConnection().round().serialize(), 'M 140 78 L 300 100 L 400 400', 'link path data starts at the source right-middle point, going through the vertex and ends at the coordinates 400, 400');
    });

    QUnit.test('defaultLink', function(assert) {

        assert.expect(10);

        this.paper.options.defaultLink = new joint.shapes.standard.DoubleLink();

        var link = this.paper.getDefaultLink();

        assert.ok(link instanceof joint.shapes.standard.DoubleLink, 'sanity: defaultLink is cloned');

        this.paper.options.defaultLink = function(v, m) {

            return new joint.shapes.standard.DoubleLink();
        };

        link = this.paper.getDefaultLink();

        assert.ok(link instanceof joint.shapes.standard.DoubleLink, 'sanity: defaultLink is a function');

        var MyLink = joint.shapes.standard.Link.extend({
            isMyLink: true
        });

        var model = new joint.shapes.standard.Rectangle({
            position: { x: 100, y: 100 },
            size: { width: 100, height: 100 },
            attrs: { body: { magnet: true, port: 'myPort' }}
        });

        this.graph.addCell(model);

        var view = this.paper.findViewByModel(model);
        var rect = view.findNode('body');

        this.graph.on('add', function(cell) {

            assert.ok(cell.isMyLink, 'We click the port and a default link was created.');

            // check source of the link
            var source = cell.get('source');
            assert.ok(source.id  === model.id && source.port === 'myPort', 'It starts in the port we clicked.');

            // check target of the link
            var target = cell.get('target');
            assert.ok(typeof target.id === 'undefined', 'It ends in the paper.');

        });

        this.paper.options.defaultLink = new MyLink();

        simulate.mousedown({ el: rect });
        simulate.mouseup({ el: rect });

        link = this.graph.getLinks()[0];
        var linkView = link.findView(this.paper);
        assert.equal(linkView.sourceMagnet, rect);
        link.remove();

        this.paper.options.defaultLink = function(cellView, magnet) {

            assert.ok(cellView === view && magnet === rect, 'We set defaultLink to a function. It was executed with correct parameters.');

            return new MyLink();
        };

        simulate.mousedown({ el: rect });
        simulate.mouseup({ el: rect });

    });

    QUnit.test('source', function(assert) {

        var link = new joint.shapes.standard.Link({
            source: { x: 40, y: 40 },
            target: { x: 100, y: 100 }
        });

        this.graph.addCell(link);

        assert.equal(typeof link.source, 'function', 'should be a function');

        var source;

        source = link.source();

        assert.deepEqual(source, { x: 40, y: 40 }, 'source is a correct point');

        var element = new joint.shapes.standard.Rectangle({
            position: { x: 20, y: 20 },
            size: { width: 60, height: 60 }
        });

        this.graph.addCell(element);

        link.source(element);

        source = link.source();

        assert.deepEqual(source, { id: element.id }, 'source is a correct element');
        assert.equal(source.id, link.getSourceElement().id, 'source element ID is correct');
    });

    QUnit.test('target', function(assert) {

        var link = new joint.shapes.standard.Link({
            source: { x: 40, y: 40 },
            target: { x: 100, y: 100 }
        });

        this.graph.addCell(link);

        assert.equal(typeof link.target, 'function', 'should be a function');

        var target;

        target = link.target();

        assert.deepEqual(target, { x: 100, y: 100 }, 'target is a correct point');

        var element = new joint.shapes.standard.Rectangle({
            position: { x: 20, y: 20 },
            size: { width: 60, height: 60 }
        });

        this.graph.addCell(element);

        link.target({ id: element.id });

        target = link.target();

        assert.deepEqual(target, { id: element.id }, 'target is a correct element');
        assert.equal(target.id, link.getTargetElement().id, 'target element ID is correct');
    });

    QUnit.test('disconnect(), connect()', function(assert) {

        var myrect = new joint.shapes.standard.Rectangle({
            position: { x: 20, y: 30 },
            size: { width: 120, height: 80 },
            attrs: { text: { text: 'my rectangle' }}
        });

        this.graph.addCell(myrect);

        var myrect2 = myrect.clone();
        myrect2.translate(300);
        this.graph.addCell(myrect2);

        var link = new joint.shapes.standard.Link({

            source: { id: myrect.id },
            target: { id: myrect2.id },
            attrs: { link: { stroke: 'black' }}
        });

        this.graph.addCell(link);

        var linkView = this.paper.findViewByModel(link);

        // disconnect:
        link.set('source', linkView.sourcePoint.toJSON());

        assert.notOk(link.get('source').id, 'source of the link became a point');
        assert.ok(link.get('target').id, 'target of the link is still not a point');

        assert.checkDataPath(linkView.findNode('line').getAttribute('d'), 'M 140 70 L 320 70', 'link path data stayed the same after disconnection');
        assert.checkDataPath(linkView.findNode('wrapper').getAttribute('d'), 'M 140 70 L 320 70', 'link connection-wrap path data is the same as the .connection path data');

        myrect.translate(-10);

        assert.checkDataPath(linkView.findNode('line').getAttribute('d'), 'M 140 70 L 320 70', 'link path data stayed the same after the disconnected source moved');

        link.set('source', { id: myrect.id });

        assert.checkDataPath(linkView.findNode('line').getAttribute('d'), 'M 130 70 L 320 70', 'link path data updated after the disconnected source became re-connected again');

        myrect.translate(10);

        assert.checkDataPath(linkView.findNode('line').getAttribute('d'), 'M 140 70 L 320 70', 'link path data updated after the just connected source moved');

        // disconnect:
        link.set('target', linkView.targetPoint.toJSON());

        assert.notOk(link.get('target').id, 'target of the link became a point');
        assert.ok(link.get('source').id, 'source of the link is still not a point');

        link.set('target', { id: myrect2.id });

        assert.ok(link.get('source').id, 'source of the link is still not a point');
        assert.ok(link.get('target').id, 'target of the link stopped being a point');

        myrect.remove({ disconnectLinks: true });

        assert.notOk(link.get('source').id, 'source of the link became a point after the source element has been removed');
        assert.ok(link.get('target').id, 'target of the link is still not a point');
    });

    QUnit.test('getLinks(), clone()', function(assert) {

        var myrect = new joint.shapes.standard.Rectangle;
        var myrect2 = myrect.clone();

        this.graph.addCell(myrect);
        this.graph.addCell(myrect2);

        var link = new joint.shapes.standard.Link({
            source: { id: myrect.id },
            target: { id: myrect2.id }
        });
        var link2 = link.clone();
        this.graph.addCell(link);
        this.graph.addCell(link2);

        assert.deepEqual(_.map(this.graph.getConnectedLinks(myrect), 'id'), [link.id, link2.id], 'getConnectedLinks() returns both links comming out of the source element');
        assert.deepEqual(_.map(this.graph.getConnectedLinks(myrect2), 'id'), [link.id, link2.id], 'getConnectedLinks() returns both links leading to the target element');

        link.disconnect();

        assert.deepEqual(_.map(this.graph.getConnectedLinks(myrect), 'id'), [link2.id], 'getConnectedLinks() returns only one link coming out of it after the other has been disconnected');
        assert.deepEqual(_.map(this.graph.getConnectedLinks(myrect2), 'id'), [link2.id], 'getConnectedLinks() returns only one link leading to it after the other has been disconnected');

        assert.deepEqual(_.map(this.graph.getConnectedLinks(myrect, { outbound: true }), 'id'), [link2.id], 'getConnectedLinks(outbound) returns only the one link coming out the element');
        assert.deepEqual(_.map(this.graph.getConnectedLinks(myrect, { inbound: true }), 'id'), [], 'getConnectedLinks(inbound) returns no link as the element is not source of any link');
    });

    QUnit.test('hasLoop()', function(assert) {

        var myrect = new joint.shapes.standard.Rectangle;
        this.graph.addCell(myrect);
        var link = new joint.shapes.standard.Link({ source: { id: myrect.id }, target: { id: myrect.id }});
        this.graph.addCell(link);
        assert.equal(link.hasLoop(), true, 'link has a loop');

        var myrect2 = new joint.shapes.standard.Rectangle;
        this.graph.addCell(myrect2);
        var link2 = new joint.shapes.standard.Link({ source: { id: myrect2.id }, target: { x: 20, y: 20 }});
        this.graph.addCell(link2);
        assert.equal(link2.hasLoop(), false, 'link pinned to the paper does not have a loop');
        assert.equal(link2.hasLoop({ deep: true }), false, 'link pinned to the paper does not have a loop with deep = true');

        var myrect3 = new joint.shapes.standard.Rectangle;
        var myrect3a = new joint.shapes.standard.Rectangle;
        myrect3.embed(myrect3a);
        this.graph.addCells([myrect3, myrect3a]);
        var link3 = new joint.shapes.standard.Link({ source: { id: myrect3.id }, target: { id: myrect3a.id }});
        this.graph.addCell(link3);
        assert.equal(link3.hasLoop(), false, 'link targetting an embedded element does not have a loop with deep = false');
        assert.equal(link3.hasLoop({ deep: true }), true, 'link targetting an embedded element does have a loop with deep = true');
    });

    QUnit.test('markers', function(assert) {

        const myrect1 = new joint.shapes.standard.Rectangle({
            position: { x: 20, y: 30 },
            size: { width: 120, height: 80 },
            attrs: { text: { text: 'my rectangle' }}
        });

        const myrect2 = myrect1.clone();
        myrect2.translate(300);

        const link = new joint.shapes.standard.Link({
            source: { id: myrect1.id },
            target: { id: myrect2.id },
            attrs: {
                line: {
                    sourceMarker: {
                        d: 'M 10 0 L 0 5 L 10 10 z',
                        testSourceMarker: true
                    },
                    targetMarker: {
                        d: 'M 10 0 L 0 5 L 10 10 z',
                        testTargetMarker: true
                    },
                    vertexMarker: {
                        d: 'M 10 0 L 0 5 L 10 10 z',
                        testMidMarker: true
                    }
                }
            }
        });

        this.graph.addCell(myrect1);
        this.graph.addCell(myrect2);
        this.graph.addCell(link);

        const linkView = this.paper.findViewByModel(link);

        assert.ok(linkView.findNode('line').getAttribute('marker-start'));
        assert.ok(linkView.findNode('line').getAttribute('marker-end'));
        assert.ok(linkView.findNode('line').getAttribute('marker-mid'));

        assert.ok(this.paper.defs.contains(this.paper.el.querySelector('[test-source-marker]')));
        assert.ok(this.paper.defs.contains(this.paper.el.querySelector('[test-target-marker]')));
        assert.ok(this.paper.defs.contains(this.paper.el.querySelector('[test-mid-marker]')));
    });

    QUnit.test('perpendicular links', function(assert) {

        this.paper.options.defaultAnchor = { name: 'perpendicular' };

        const myrect1 = new joint.shapes.standard.Rectangle({
            position: { x: 20, y: 30 },
            size: { width: 120, height: 80 },
            attrs: { text: { text: 'my rectangle' }}
        });
        const myrect2 = myrect1.clone();
        myrect2.translate(300);

        const link = new joint.shapes.standard.Link({
            source: { id: myrect1.id },
            target: { id: myrect2.id },
            vertices: [{ x: 138, y: 150 }, { x: 180, y: 108 }],
        });

        this.graph.addCell(myrect1);
        this.graph.addCell(myrect2);
        this.graph.addCell(link);

        const linkView = this.paper.findViewByModel(link);
        assert.equal(linkView.sourcePoint.toString(), '138@110');
        assert.equal(linkView.targetPoint.toString(), '320@108');
    });

    QUnit.module('Labels', function(assert) {

        QUnit.test('labels', function(assert) {

            var myrect = new joint.shapes.standard.Rectangle;
            var myrect2 = myrect.clone();
            myrect2.translate(300);

            this.graph.addCell(myrect);
            this.graph.addCell(myrect2);

            var link = new joint.shapes.standard.Link({

                source: { id: myrect.id },
                target: { id: myrect2.id },
                labels: [
                    { position: 10, attrs: { text: { text: '1..n' }}},
                    { position: .5, attrs: { text: { text: 'Foo', fill: 'white', 'font-family': 'sans-serif' }, rect: { stroke: '#F39C12', 'stroke-width': 20, rx: 5, ry: 5 }}},
                    { position: -10, attrs: { text: { text: '*' }}}
                ]
            });

            this.graph.addCell(link);

            var linkView = this.paper.findViewByModel(link);

            assert.equal(linkView.$('.label').length, 3, 'label elements were correctly added to the DOM');

            var label1Bbox = V(linkView.$('.label')[0]).bbox();
            var label2Bbox = V(linkView.$('.label')[1]).bbox();
            var label3Bbox = V(linkView.$('.label')[2]).bbox();

            assert.ok(label1Bbox.x < label2Bbox.x, 'second label is positioned after the first one');
            assert.ok(label2Bbox.x < label3Bbox.x, 'third label is positioned after the second one');

            assert.equal(linkView.$('.label')[0].textContent, '1..n', 'first label has correctly set text');
            assert.equal(linkView.$('.label')[1].textContent, 'Foo', 'second label has correctly set text');
            assert.equal(linkView.$('.label')[2].textContent, '*', 'third label has correctly set text');

            link.label(1, { attrs: { text: { text: 'Bar' }}});

            assert.equal(linkView.$('.label')[1].textContent, 'Bar', 'a call to link.label() changed text of the second label correctly');

            link.label(0, { position: -10 });

            label1Bbox = V(linkView.$('.label')[0]).bbox();
            assert.ok(label1Bbox.x > label2Bbox.x, 'second label is positioned before the first one after changing the first one position');
        });

        QUnit.module('built-in default label selectors', function(hooks) {

            hooks.beforeEach(function() {
                this.addLinkWithLabel = (labelAttrs) => {
                    const link = new joint.shapes.standard.Link({
                        source: { x: 100, y: 100 },
                        target: { x: 400, y: 100 },
                        labels: [{ attrs: labelAttrs }]
                    });
                    this.graph.addCell(link);
                    const linkView = link.findView(this.paper);
                    return {
                        textNode: linkView.findLabelNode(0, 'label'),
                        rectNode: linkView.findLabelNode(0, 'background')
                    };
                };
            });

            QUnit.test('`label` and `background` select the same nodes as `text` and `rect`', function(assert) {
                const link = new joint.shapes.standard.Link({
                    source: { x: 100, y: 100 },
                    target: { x: 400, y: 100 },
                    labels: [{}]
                });
                this.graph.addCell(link);
                const linkView = link.findView(this.paper);
                const [textNode] = linkView.findLabelNodes(0, 'text');
                const [rectNode] = linkView.findLabelNodes(0, 'rect');
                assert.ok(textNode instanceof SVGTextElement);
                assert.ok(rectNode instanceof SVGRectElement);
                assert.equal(linkView.findLabelNode(0, 'label'), textNode);
                assert.equal(linkView.findLabelNode(0, 'background'), rectNode);
            });

            QUnit.test('`label` and `text` both set the text, `background` and `rect` both set the background', function(assert) {
                let nodes = this.addLinkWithLabel({ label: { text: 'unique' }, background: { fill: 'red' }});
                assert.equal(nodes.textNode.textContent, 'unique');
                assert.equal(nodes.rectNode.getAttribute('fill'), 'red');

                nodes = this.addLinkWithLabel({ text: { text: 'group' }, rect: { fill: 'blue' }});
                assert.equal(nodes.textNode.textContent, 'group');
                assert.equal(nodes.rectNode.getAttribute('fill'), 'blue');
            });

            QUnit.test('`label` wins over `text`, `background` wins over `rect`', function(assert) {
                const { textNode, rectNode } = this.addLinkWithLabel({
                    text: { text: 'group', fill: 'blue' },
                    label: { text: 'unique', fill: 'red' },
                    rect: { fill: 'blue' },
                    background: { fill: 'red' }
                });
                assert.equal(textNode.textContent, 'unique');
                assert.equal(textNode.getAttribute('fill'), 'red');
                assert.equal(rectNode.getAttribute('fill'), 'red');
            });

            QUnit.test('the built-in default attributes apply with `label` and `background`', function(assert) {
                const { textNode, rectNode } = this.addLinkWithLabel({
                    label: { text: 'unique', fill: 'red' },
                    background: { stroke: 'green' }
                });
                // overridden by `label`
                assert.equal(textNode.getAttribute('fill'), 'red');
                // the built-in defaults of `text` and `rect`
                assert.equal(textNode.getAttribute('font-size'), '14');
                assert.equal(textNode.getAttribute('text-anchor'), 'middle');
                assert.equal(rectNode.getAttribute('fill'), '#ffffff');
                assert.equal(rectNode.getAttribute('stroke'), 'green');
                // the background is sized by the text (`ref`)
                assert.ok(Number(rectNode.getAttribute('width')) > 0);
            });

            QUnit.test('`text` and `rect` are merged with the built-in default attributes', function(assert) {
                const { textNode, rectNode } = this.addLinkWithLabel({
                    text: { text: 'group', fill: 'red' },
                    rect: { stroke: 'green' }
                });
                assert.equal(textNode.getAttribute('fill'), 'red');
                assert.equal(textNode.getAttribute('font-size'), '14');
                assert.equal(rectNode.getAttribute('fill'), '#ffffff');
                assert.equal(rectNode.getAttribute('stroke'), 'green');
            });
        });

        QUnit.module('label properties', function(assert) {

            QUnit.test('label.size - ref', function(assert) {

                assert.expect(22);

                var r1 = new joint.shapes.standard.Rectangle({ position: { x: 20, y: 30 }, size: { width: 120, height: 80 }});
                var r2 = r1.clone().translate(300);
                var r3 = r2.clone().translate(300);

                this.graph.addCell([r1, r2, r3]);

                // test that defaultLabel does not have effect on subelements with a `ref` attribute
                // use joint.shapes.standard.Link, whose built-in `defaultLabel.attrs/rect/ref' = 'text'`
                var l0 = new joint.shapes.standard.Link({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    labels: [{
                        // l0-label0 - expect default dimensions (based on text size)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l0-label1 - expect default dimensions (based on text size)
                        size: { width: 100, height: 30 }, // this should have no effect
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l0]);

                var v0 = l0.findView(this.paper);
                var v0Labels = v0.vel.findOne('.labels');

                // avoid working with text width and height directly because it may differ in different test runner environments
                var v0Label0 = v0Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v0Label0Dimensions = v0Label0.getBBox(this.paper);
                assert.notEqual(v0Label0Dimensions.width, 0, 'l0-label0 does not have width 0 (= we assume it has text width)');
                assert.notEqual(v0Label0Dimensions.height, 0, 'l0-label0 does not have height 0 (= we assume it has text height)');

                var v0Label1 = v0Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v0Label1Dimensions = v0Label1.getBBox(this.paper);
                assert.notEqual(v0Label1Dimensions.width, 100, 'l0-label1 does not have width 100 from local `label.size` (= we assume it has text width)');
                assert.notEqual(v0Label1Dimensions.height, 30, 'l0-label1 does not have height 30 from local `label.size` (= we assume it has text height)');
                assert.equal(v0Label1Dimensions.width, v0Label0Dimensions.width, 'l0-label1 has same width as l0-label0 (= we assume it has text width)');
                assert.equal(v0Label1Dimensions.height, v0Label0Dimensions.height, 'l0-label1 has same height as l0-label0 (= we assume it has text height)');

                // test local `label.size`
                // create a custom link type #1 with defaultLabel where `attrs/rect` doesn't have `ref` attribute
                var NoRefLabelLink = joint.shapes.standard.Link.define('example.NoRefLabelLink', {
                    defaultLabel: {
                        attrs: {
                            rect: {
                                ref: null
                            }
                        }
                    }
                });

                var l1 = new NoRefLabelLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    labels: [{
                        // l1-label0 - expect default dimensions (based on text size)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l1-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l1]);

                var v1 = l1.findView(this.paper);
                var v1Labels = v1.vel.findOne('.labels');

                var v1Label0 = v1Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v1Label0Dimensions = v1Label0.getBBox(this.paper);
                assert.equal(v1Label0Dimensions.width, 0, 'l1-label0 has expected width (= 0)');
                assert.equal(v1Label0Dimensions.height, 0, 'l1-label0 has expected height (= 0)');

                var v1Label1 = v1Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v1Label1Dimensions = v1Label1.getBBox(this.paper);
                assert.equal(v1Label1Dimensions.width, 101, 'l1-label1 has expected width (= local `label.size.width`)');
                assert.equal(v1Label1Dimensions.height, 31, 'l1-label1 has expected height (= local `label.size.height`)');

                // test instance-specific `defaultLabel.size`
                var l2 = new NoRefLabelLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    defaultLabel: {
                        size: { width: 102, height: 32 }
                    },
                    labels: [{
                        // l2-label0 - expect instance-specific `defaultLabel.size` dimensions = (102,32)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l2-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l2]);

                var v2 = l2.findView(this.paper);
                var v2Labels = v2.vel.findOne('.labels');

                var v2Label0 = v2Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v2Label0Dimensions = v2Label0.getBBox(this.paper);
                assert.equal(v2Label0Dimensions.width, 102, 'l2-label0 has expected width (= instance-specific `defaultLabel.size.width`)');
                assert.equal(v2Label0Dimensions.height, 32, 'l2-label0 has expected height (= instance-specific `defaultLabel.size.height`)');

                var v2Label1 = v2Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v2Label1Dimensions = v2Label1.getBBox(this.paper);
                assert.equal(v2Label1Dimensions.width, 101, 'l2-label1 has expected width (= local `label.size.width`)');
                assert.equal(v2Label1Dimensions.height, 31, 'l2-label1 has expected height (= local `label.size.height`)');

                // test class-specific `defaultLabel.size`
                // create a custom link type #2 with defaultLabel where `attrs/rect` doesn't have `ref` attribute, and where `size` is specified
                var DefaultLabelSizeLink = NoRefLabelLink.define('example.DefaultLabelSizeLink', {
                    defaultLabel: {
                        size: { width: 103, height: 33 }
                    }
                });

                var l3 = new DefaultLabelSizeLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    labels: [{
                        // l3-label0 - expect class-specific `defaultLabel.size` dimensions = (103, 33)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l3-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l3]);

                var v3 = l3.findView(this.paper);
                var v3Labels = v3.vel.findOne('.labels');

                var v3Label0 = v3Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v3Label0Dimensions = v3Label0.getBBox(this.paper);
                assert.equal(v3Label0Dimensions.width, 103, 'l3-label0 has expected width (= class-specific `defaultLabel.size.width`)');
                assert.equal(v3Label0Dimensions.height, 33, 'l3-label0 has expected height (= class-specific `defaultLabel.size.height`)');

                var v3Label1 = v3Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v3Label1Dimensions = v3Label1.getBBox(this.paper);
                assert.equal(v3Label1Dimensions.width, 101, 'l3-label1 has expected width (= local `label.size.width`)');
                assert.equal(v3Label1Dimensions.height, 31, 'l3-label1 has expected height (= local `label.size.height`)');

                // test overwriting of class-specific `defaultLabel.size` by instance-specific `defaultLabel.size`
                var l4 = new DefaultLabelSizeLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    defaultLabel: {
                        size: { width: 104, height: 34 }
                    },
                    labels: [{
                        // l4-label0 - expect instance-specific `defaultLabel.size` dimensions = (104,34)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l4-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l4]);

                var v4 = l4.findView(this.paper);
                var v4Labels = v4.vel.findOne('.labels');

                var v4Label0 = v4Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v4Label0Dimensions = v4Label0.getBBox(this.paper);
                assert.equal(v4Label0Dimensions.width, 104, 'l4-label0 has expected width (= instance-specific `defaultLabel.size.width`)');
                assert.equal(v4Label0Dimensions.height, 34, 'l4-label0 has expected height (= instance-specific `defaultLabel.size.height`)');

                var v4Label1 = v4Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v4Label1Dimensions = v4Label1.getBBox(this.paper);
                assert.equal(v4Label1Dimensions.width, 101, 'l4-label1 has expected width (= local `label.size.width`)');
                assert.equal(v4Label1Dimensions.height, 31, 'l4-label1 has expected height (= local `label.size.height`)');
            });

            QUnit.test('label.size - calc()', function(assert) {

                assert.expect(22);

                var r1 = new joint.shapes.standard.Rectangle({ position: { x: 20, y: 30 }, size: { width: 120, height: 80 }});
                var r2 = r1.clone().translate(300);
                var r3 = r2.clone().translate(300);

                this.graph.addCell([r1, r2, r3]);

                // test that defaultLabel does not have effect on subelements with a `ref` attribute
                // use joint.shapes.standard.Link, whose built-in `defaultLabel.attrs/rect/ref' = 'text'`
                var l0 = new joint.shapes.standard.Link({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    labels: [{
                        // l0-label0 - expect default dimensions (based on text size)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l0-label1 - expect default dimensions (based on text size)
                        size: { width: 100, height: 30 }, // this should have no effect
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l0]);

                var v0 = l0.findView(this.paper);
                var v0Labels = v0.vel.findOne('.labels');

                // avoid working with text width and height directly because it may differ in different test runner environments
                var v0Label0 = v0Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v0Label0Dimensions = v0Label0.getBBox(this.paper);
                assert.notEqual(v0Label0Dimensions.width, 0, 'l0-label0 does not have width 0 (= we assume it has text width)');
                assert.notEqual(v0Label0Dimensions.height, 0, 'l0-label0 does not have height 0 (= we assume it has text height)');

                var v0Label1 = v0Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v0Label1Dimensions = v0Label1.getBBox(this.paper);
                assert.notEqual(v0Label1Dimensions.width, 100, 'l0-label1 does not have width 100 from local `label.size` (= we assume it has text width)');
                assert.notEqual(v0Label1Dimensions.height, 30, 'l0-label1 does not have height 30 from local `label.size` (= we assume it has text height)');
                assert.equal(v0Label1Dimensions.width, v0Label0Dimensions.width, 'l0-label1 has same width as l0-label0 (= we assume it has text width)');
                assert.equal(v0Label1Dimensions.height, v0Label0Dimensions.height, 'l0-label1 has same height as l0-label0 (= we assume it has text height)');

                // test local `label.size`
                // create a custom link type #1 with defaultLabel where `attrs/rect` doesn't have `ref` attribute and all `ref_` attributes are replaced by `calc()` operations
                var CalcNoRefLabelLink = joint.shapes.standard.Link.define('example.CalcNoRefLabelLink', {
                    defaultLabel: {
                        attrs: {
                            rect: {
                                ref: null,
                                refWidth: null,
                                refHeight: null,
                                refX: null,
                                refY: null,
                                width: 'calc(w)',
                                height: 'calc(h)',
                                x: 'calc(x)',
                                y: 'calc(y)'
                            }
                        }
                    }
                });

                var l1 = new CalcNoRefLabelLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    labels: [{
                        // l1-label0 - expect default dimensions (based on text size)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l1-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l1]);

                var v1 = l1.findView(this.paper);
                var v1Labels = v1.vel.findOne('.labels');

                var v1Label0 = v1Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v1Label0Dimensions = v1Label0.getBBox(this.paper);
                assert.equal(v1Label0Dimensions.width, 0, 'l1-label0 has expected width (= 0)');
                assert.equal(v1Label0Dimensions.height, 0, 'l1-label0 has expected height (= 0)');

                var v1Label1 = v1Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v1Label1Dimensions = v1Label1.getBBox(this.paper);
                assert.equal(v1Label1Dimensions.width, 101, 'l1-label1 has expected width (= local `label.size.width`)');
                assert.equal(v1Label1Dimensions.height, 31, 'l1-label1 has expected height (= local `label.size.height`)');

                // test instance-specific `defaultLabel.size`
                var l2 = new CalcNoRefLabelLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    defaultLabel: {
                        size: { width: 102, height: 32 }
                    },
                    labels: [{
                        // l2-label0 - expect instance-specific `defaultLabel.size` dimensions = (102,32)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l2-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l2]);

                var v2 = l2.findView(this.paper);
                var v2Labels = v2.vel.findOne('.labels');

                var v2Label0 = v2Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v2Label0Dimensions = v2Label0.getBBox(this.paper);
                assert.equal(v2Label0Dimensions.width, 102, 'l2-label0 has expected width (= instance-specific `defaultLabel.size.width`)');
                assert.equal(v2Label0Dimensions.height, 32, 'l2-label0 has expected height (= instance-specific `defaultLabel.size.height`)');

                var v2Label1 = v2Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v2Label1Dimensions = v2Label1.getBBox(this.paper);
                assert.equal(v2Label1Dimensions.width, 101, 'l2-label1 has expected width (= local `label.size.width`)');
                assert.equal(v2Label1Dimensions.height, 31, 'l2-label1 has expected height (= local `label.size.height`)');

                // test class-specific `defaultLabel.size`
                // create a custom link type #2 with defaultLabel where `attrs/rect` doesn't have `ref` attribute  and all `ref_` attributes are replaced by `calc()` operations, and where `size` is specified
                var CalcDefaultLabelSizeLink = CalcNoRefLabelLink.define('example.CalcDefaultLabelSizeLink', {
                    defaultLabel: {
                        size: { width: 103, height: 33 }
                    }
                });

                var l3 = new CalcDefaultLabelSizeLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    labels: [{
                        // l3-label0 - expect class-specific `defaultLabel.size` dimensions = (103, 33)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l3-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l3]);

                var v3 = l3.findView(this.paper);
                var v3Labels = v3.vel.findOne('.labels');

                var v3Label0 = v3Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v3Label0Dimensions = v3Label0.getBBox(this.paper);
                assert.equal(v3Label0Dimensions.width, 103, 'l3-label0 has expected width (= class-specific `defaultLabel.size.width`)');
                assert.equal(v3Label0Dimensions.height, 33, 'l3-label0 has expected height (= class-specific `defaultLabel.size.height`)');

                var v3Label1 = v3Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v3Label1Dimensions = v3Label1.getBBox(this.paper);
                assert.equal(v3Label1Dimensions.width, 101, 'l3-label1 has expected width (= local `label.size.width`)');
                assert.equal(v3Label1Dimensions.height, 31, 'l3-label1 has expected height (= local `label.size.height`)');

                // test overwriting of class-specific `defaultLabel.size` by instance-specific `defaultLabel.size`
                var l4 = new CalcDefaultLabelSizeLink({
                    source: { id: r1.id },
                    target: { id: r2.id },
                    defaultLabel: {
                        size: { width: 104, height: 34 }
                    },
                    labels: [{
                        // l4-label0 - expect instance-specific `defaultLabel.size` dimensions = (104,34)
                        attrs: { text: { text: 'test' }}
                    },{
                        // l4-label1 - expect `label.size` dimensions = (101,31)
                        size: { width: 101, height: 31 },
                        attrs: { text: { text: 'test' }}
                    }]
                });

                this.graph.addCell([l4]);

                var v4 = l4.findView(this.paper);
                var v4Labels = v4.vel.findOne('.labels');

                var v4Label0 = v4Labels.findOne('.label[label-idx="0"]').findOne('rect');
                var v4Label0Dimensions = v4Label0.getBBox(this.paper);
                assert.equal(v4Label0Dimensions.width, 104, 'l4-label0 has expected width (= instance-specific `defaultLabel.size.width`)');
                assert.equal(v4Label0Dimensions.height, 34, 'l4-label0 has expected height (= instance-specific `defaultLabel.size.height`)');

                var v4Label1 = v4Labels.findOne('.label[label-idx="1"]').findOne('rect');
                var v4Label1Dimensions = v4Label1.getBBox(this.paper);
                assert.equal(v4Label1Dimensions.width, 101, 'l4-label1 has expected width (= local `label.size.width`)');
                assert.equal(v4Label1Dimensions.height, 31, 'l4-label1 has expected height (= local `label.size.height`)');
            });
        });

        QUnit.test('labelMove', function(assert) {

            assert.expect(4);

            var r1 = new joint.shapes.standard.Rectangle({ position: { x: 50, y: 50 }, size: { width: 50, height: 50 }});
            var r2 = r1.clone().translate(250);

            this.graph.addCell([r1, r2]);

            var l0 = new joint.shapes.standard.Link({
                source: { id: r1.id }, // left anchor = (100, 75)
                target: { id: r2.id }, // right anchor = (300, 75)
                labels: [{
                    position: .5, // midpoint = (200, 75)
                    attrs: { text: { text: 'test label' }} // text anchor = center = midpoint
                }]
            });

            this.graph.addCell(l0);

            var v0 = this.paper.findViewByModel(l0);
            v0.options.interactive = { labelMove: true };
            var event = { currentTarget: v0.$('.label')[0], type: 'mousedown' };
            v0.dragLabelStart(event, 200, 75); // mousedown exactly on-center = midpoint
            v0.pointermove(event, 150, 25);
            assert.equal(l0.get('labels')[0].position.offset, -50, 'offset was set during the label drag (on-center pointerdown)');
            assert.equal(l0.get('labels')[0].position.distance, .25, 'distance was set during the label drag (on-center pointerdown');
            v0.pointerup(event);

            var l1 = new joint.shapes.standard.Link({
                source: { id: r1.id }, // left anchor = (100, 75)
                target: { id: r2.id }, // right anchor = (300, 75)
                labels: [{
                    position: .5, // midpoint = (200, 75)
                    attrs: { text: { text: 'test label' }}
                }]
            });

            this.graph.addCell(l1);

            var v1 = this.paper.findViewByModel(l1);
            v1.options.interactive = { labelMove: true };
            event = { currentTarget: v1.$('.label')[0], type: 'mousedown' };
            v1.dragLabelStart(event, 202, 77); // mousedown off-center = midpoint + (2, 2)
            v1.pointermove(event, 152, 27); // same movement as above = same resulting `position` as above
            assert.equal(l1.get('labels')[0].position.offset, -50, 'offset was set during the label drag (off-center pointerdown)');
            assert.equal(l1.get('labels')[0].position.distance, .25, 'distance was set during the label drag (off-center pointerdown)');
            v1.pointerup(event);
        });

        QUnit.test('label - keepGradient', function(assert) {

            assert.expect(2);

            var r1 = new joint.shapes.standard.Rectangle({ position: { x: 50, y: 50 }, size: { width: 50, height: 50 }});
            var r2 = r1.clone().translate(250);

            this.graph.addCell([r1, r2]);

            var l0 = new joint.shapes.standard.Link({
                source: { id: r1.id }, // left anchor = (100, 75)
                target: { id: r2.id }, // right anchor = (300, 75)
                labels: [{
                    position: {
                        distance: .5, // midpoint = (200, 75)
                        args: {
                            keepGradient: true
                        }
                    },
                    attrs: { text: { text: 'test label' }} // text anchor = center = midpoint
                }]
            });

            this.graph.addCell(l0);

            var v0 = this.paper.findViewByModel(l0);
            v0.options.interactive = { labelMove: true };
            var evt0 = { currentTarget: v0.$('.label')[0], type: 'mousedown' };
            v0.dragLabelStart(evt0, 200, 75);
            v0.pointermove(evt0, 200, 25);
            var l0labelRotation = V.decomposeMatrix(v0.el.querySelector('.labels .label').getCTM()).rotation;
            assert.equal(l0labelRotation, 0, 'label angle does not change when label is moved around straight-line link (relative offset)');
            v0.pointerup(evt0);

            var l1 = new joint.shapes.standard.Link({
                source: { id: r1.id }, // left anchor = (100, 75)
                target: { id: r2.id }, // right anchor = (300, 75)
                labels: [{
                    position: {
                        distance: .5, // midpoint = (200, 75)
                        args: {
                            keepGradient: true,
                            absoluteOffset: true,
                        }
                    },
                    attrs: { text: { text: 'test label' }} // text anchor = center = midpoint
                }]
            });

            this.graph.addCell(l1);

            var v1 = this.paper.findViewByModel(l1);
            v1.options.interactive = { labelMove: true };
            var evt1 = { currentTarget: v1.$('.label')[0], type: 'mousedown' };
            v1.dragLabelStart(evt1, 200, 75);
            v1.pointermove(evt1, 200, 25);
            var l1labelRotation = V.decomposeMatrix(v1.el.querySelector('.labels .label').getCTM()).rotation;
            assert.equal(l1labelRotation, 0, 'label angle does not change when label is moved around straight-line link (absolute offset)');
            v1.pointerup(evt1);
        });

        QUnit.test('change:labels', function(assert) {

            var l = new joint.shapes.standard.Link({
                source: { x: 0, y: 0 },
                target: { x: 100, y: 100 }
            }).addTo(this.graph);

            var view = l.findView(this.paper);
            var renderSpy = sinon.spy(view, 'renderLabels');
            var updateSpy = sinon.spy(view, 'updateLabels');

            l.set({
                labels: [
                    { position: 20, attrs: { text: { text: 'label1' }}},
                    { position: -20, attrs: { text: { text: 'label2' }}}
                ]
            });
            assert.ok(renderSpy.calledOnce);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();


            l.prop('labels/0/attrs/text/text', 'label3', { rewrite: true });
            assert.ok(renderSpy.notCalled);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/0', { attrs: { text: { text: 'label4' }}}, { rewrite: true });
            assert.ok(renderSpy.notCalled);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/1', { markup: '<rect/><text/>' }, { rewrite: true });
            assert.ok(renderSpy.calledOnce);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/0/markup', '<rect/><text/>', { rewrite: true });
            assert.ok(renderSpy.calledOnce);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/1', { markup: [{ tagName: 'rect' }, { tagName: 'text' }] }, { rewrite: true });
            assert.ok(renderSpy.calledOnce);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/0/markup', [{ tagName: 'rect' }, { tagName: 'text' }], { rewrite: true });
            assert.ok(renderSpy.calledOnce);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/1', { markup: [{ tagName: 'rect', selector: 'body' }, { tagName: 'text', selector: 'label' }] }, { rewrite: true });
            assert.ok(renderSpy.calledOnce);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/0/markup', [{ tagName: 'rect', selector: 'body' }, { tagName: 'text', selector: 'label' }], { rewrite: true });
            assert.ok(renderSpy.calledOnce);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/0/attrs/label/text', 'label3', { rewrite: true });
            assert.ok(renderSpy.notCalled);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();

            l.prop('labels/0', { attrs: { label: { text: 'label4' }}}, { rewrite: true });
            assert.ok(renderSpy.notCalled);
            assert.ok(updateSpy.calledOnce);
            renderSpy.resetHistory();
            updateSpy.resetHistory();
        });

        QUnit.test('change:labels + change:source', function(assert) {
            var graph = this.graph;
            var paper = this.paper;
            var l = new joint.shapes.standard.Link({
                source: { x: 0, y: 0 },
                target: { x: 100, y: 100 }
            }).addTo(graph);
            var view = l.findView(paper);
            assert.notOk(view.el.querySelector('.labels'));
            paper.freeze();
            l.set({
                source: { x: 20, y: 20 },
                labels: [
                    { position: 20, attrs: { text: { text: 'label1' }}},
                    { position: -20, attrs: { text: { text: 'label2' }}}
                ]
            });
            paper.unfreeze();
            assert.ok(view.el.querySelector('.labels'));
        });


    });

    QUnit.test('magnets & ports', function(assert) {

        var myrect = new joint.shapes.standard.Rectangle;
        var myrect2 = myrect.clone();
        myrect2.translate(300);

        this.graph.addCells([myrect, myrect2]);

        myrect.attr('label', { magnet: true, port: 'port1' });
        myrect2.attr('label', { magnet: true, port: 'port2' });

        var myrectView = this.paper.findViewByModel(myrect);
        var myrect2View = this.paper.findViewByModel(myrect2);

        simulate.mousedown({ el: myrectView.$('text')[0] });
        simulate.mousemove({ el: myrect2View.$('text')[0] });
        simulate.mouseup({ el: myrect2View.$('text')[0] });

        var link = this.graph.getLinks()[0];
        var linkView = link.findView(this.paper);
        assert.equal(link.get('source').port, 'port1', 'port was automatically assigned to the link source');
        assert.equal(link.get('target').port, 'port2', 'port was automatically assigned to the link target');
        assert.equal(linkView.sourceMagnet, myrectView.$('text')[0], 'source selector points to the magnet element');
        assert.equal(linkView.targetMagnet, myrect2View.$('text')[0], 'target selector points to the magnet element');

        // The functionality below is not implemented, hence skipping the test.
        // myrect.attr('text', { port: 'port3' });
        // equal(link.get('source').port, 'port3', 'changing port on an element automatically changes the same port on a link');
    });

    QUnit.test('snap links', function(assert) {

        var link = new joint.shapes.standard.Link({
            source: { x: 0, y: 0 },
            target: { x: 0, y: 0 }
        });

        var myrect = new joint.shapes.standard.Rectangle({
            position: { x: 100, y: 100 }
        });

        this.graph.addCells([myrect, link]);

        var v = this.paper.findViewByModel(link);

        // link target was out of the radius and therefore was not snapped to the element

        this.paper.options.snapLinks = { radius: 5 };
        simulate.dragLinkView(v, 'target', { targetEl: this.paper.el, x: 90, y: 90  });

        assert.deepEqual(link.get('target'), {
            x: 90, y: 90
        }, 'link target was out of the radius and therefore was not snapped to the element');

        // link target was snapped to the element

        this.paper.options.snapLinks = { radius: 50 };
        simulate.dragLinkView(v, 'target', { targetEl: this.paper.el, x: 90, y: 90  });

        assert.ok(link.get('target').id === myrect.id, 'link target was snapped to the element');

        // link target was snapped to the port

        // getBoundingClientRect returns negative values for top and left when paper not visible
        this.paper.options.snapLinks = { radius: Number.MAX_VALUE };

        myrect.attr('root', { magnet: false });
        myrect.attr('label', { magnet: true, port: 'port' });

        this.paper.options.validateConnection = function() { return true; };
        simulate.dragLinkView(v, 'target', { targetEl: this.paper.el, x: 90, y: 90  });

        assert.ok(link.get('target').port === 'port', 'link target was snapped to the port');

        // the validation is taken into account when snapping to port

        this.paper.options.validateConnection = function() { return false; };
        simulate.dragLinkView(v, 'target', { targetEl: this.paper.el, x: 90, y: 90  });

        assert.deepEqual(link.get('target'), {
            x: 90, y: 90
        }, 'the validation is taken into account when snapping to port');
    });

    QUnit.test('mark available', function(assert) {

        var event;
        var link = new joint.shapes.standard.Link({
            source: { x: 0, y: 0 },
            target: { x: 0, y: 0 }
        });

        var myrect1 = new joint.shapes.standard.Rectangle({
            position: { x: 100, y: 100 }
        });

        var myrect2 = new joint.shapes.standard.Rectangle({
            position: { x: 200, y: 200 },
            attrs: {
                '.': { magnet: false },
                body: { magnet: true },
                label: { magnet: true }
            }
        });

        this.graph.addCells([myrect1, myrect2, link]);

        var v = this.paper.findViewByModel(link);

        this.paper.options.markAvailable = true;

        var data = {};
        event = { data };
        simulate.dragLinkView(v, 'target', { data });

        var availableMagnets = this.paper.el.querySelectorAll('.available-magnet');
        var availableCells = this.paper.el.querySelectorAll('.available-cell');

        assert.equal(availableMagnets.length, 3,
            '3 magnets got marked when dragging an arrowhead started.');
        assert.equal(availableCells.length, 2,
            '2 cells got marked when dragging an arrowhead started.');

        event.target = this.paper.el;
        v.pointerup(event, 90, 90);

        availableMagnets = this.paper.el.querySelectorAll('.available-magnet');
        availableCells = this.paper.el.querySelectorAll('.available-cell');

        assert.equal(availableMagnets.length + availableCells.length, 0,
            'When dragging an arrowhead stopped all magnets and cells were unmarked.');
    });

    QUnit.test('defaultRouter', function(assert) {

        assert.expect(1);

        this.paper.options.defaultRouter = function(vertices) {
            assert.ok(vertices.length > 0, 'Default router was used for the model with no router defined.');
        };

        var linkDefaultRouter = new joint.shapes.standard.Link({
            source: { x: 0, y: 0 },
            target: { x: 0, y: 0 },
            vertices: [{ x: 50, y: 50 }]
        });

        var linkOwnRouter = new joint.shapes.standard.Link({
            source: { x: 0, y: 0 },
            target: { x: 0, y: 0 },
            router: { name: 'orthogonal' },
            vertices: []
        });

        this.graph.addCells([linkDefaultRouter, linkOwnRouter]);
    });

    QUnit.test('defaultConnector', function(assert) {

        assert.expect(1);

        this.paper.options.defaultConnector = function(s, t, vertices) {
            assert.ok(vertices.length > 0, 'Default connector was used for the model with no connector defined.');
            return 'M 0 0';
        };

        var linkDefaultConnector = new joint.shapes.standard.Link({
            source: { x: 0, y: 0 },
            target: { x: 0, y: 0 },
            vertices: [{ x: 50, y: 50 }]
        });

        var linkOwnConnector = new joint.shapes.standard.Link({
            source: { x: 0, y: 0 },
            target: { x: 0, y: 0 },
            connector: { name: 'normal' },
            vertices: []
        });

        this.graph.addCells([linkDefaultConnector, linkOwnConnector]);
    });

    QUnit.test('getSourceCell', function(assert) {

        var link = new joint.shapes.standard.Link({
            source: { x: 40, y: 40 },
            target: { x: 100, y: 100 }
        });

        this.graph.addCell(link);

        assert.equal(typeof link.getSourceCell, 'function', 'should be a function');

        var source;

        source = link.getSourceCell();

        assert.equal(source, null, 'without source element');

        var element = new joint.shapes.standard.Rectangle({
            position: { x: 20, y: 20 },
            size: { width: 60, height: 60 }
        });

        this.graph.addCell(element);

        link.set('source', { id: element.id });

        source = link.getSourceCell();

        assert.ok(source && source instanceof joint.dia.Element && source.id === element.id, 'with source element');

        var linkNotInGraph = new joint.shapes.standard.Link({
            source: { id: element.get('id') },
            target: { id: element.get('id') }
        });

        var thrownError;

        try {
            linkNotInGraph.getSourceCell();
        } catch (error) {
            thrownError = error;
        }

        assert.ok(typeof thrownError === 'undefined', 'should not throw an error when link not in graph');
    });

    QUnit.test('getSourceElement', function(assert) {

        var link1 = new joint.shapes.standard.Link();
        var link2 = new joint.shapes.standard.Link();

        this.graph.addCells([link1, link2]);

        assert.equal(typeof link1.getSourceElement, 'function');

        assert.equal(link1.getSourceElement(), null, 'without source element');
        assert.equal(link2.getSourceElement(), null, 'without source element');

        var element = new joint.shapes.standard.Rectangle();
        this.graph.addCell(element);

        link1.source(element);
        link2.source(link1);

        assert.equal(link1.getSourceElement(), element);
        assert.equal(link2.getSourceElement(), element);
    });

    QUnit.test('getTargetCell', function(assert) {

        var link = new joint.shapes.standard.Link({
            source: { x: 40, y: 40 },
            target: { x: 100, y: 100 }
        });

        this.graph.addCell(link);

        assert.equal(typeof link.getTargetCell, 'function', 'should be a function');

        var target;

        target = link.getTargetCell();

        assert.equal(target, null, 'without target element');

        var element = new joint.shapes.standard.Rectangle({
            position: { x: 20, y: 20 },
            size: { width: 60, height: 60 }
        });

        this.graph.addCell(element);

        link.set('target', { id: element.id });

        target = link.getTargetCell();

        assert.ok(target && target instanceof joint.dia.Element && target.id === element.id, 'with target element');

        var linkNotInGraph = new joint.shapes.standard.Link({
            source: { id: element.get('id') },
            target: { id: element.get('id') }
        });

        var thrownError;

        try {
            linkNotInGraph.getTargetCell();
        } catch (error) {
            thrownError = error;
        }

        assert.ok(typeof thrownError === 'undefined', 'should not throw an error when link not in graph');
    });


    QUnit.test('getTargetElement', function(assert) {

        var link1 = new joint.shapes.standard.Link();
        var link2 = new joint.shapes.standard.Link();

        this.graph.addCells([link1, link2]);

        assert.equal(typeof link1.getTargetElement, 'function');

        assert.equal(link1.getTargetElement(), null, 'without source element');
        assert.equal(link2.getTargetElement(), null, 'without source element');

        var element = new joint.shapes.standard.Rectangle();
        this.graph.addCell(element);

        link1.target(element);
        link2.target(link1);

        assert.equal(link1.getTargetElement(), element);
        assert.equal(link2.getTargetElement(), element);
    });

    QUnit.test('getRelationshipAncestor()', function(assert) {

        var a = new joint.shapes.standard.Rectangle({ id: 'a' });
        var b = new joint.shapes.standard.Rectangle({ id: 'b' });
        var c = new joint.shapes.standard.Rectangle({ id: 'c' });
        var l = new joint.shapes.standard.Link({ id: 'l' });

        this.graph.addCells([a, b, c, l]);

        assert.equal(l.getRelationshipAncestor(), null, 'Link has no parent and connects 2 points. No ancestor found.');

        l.set('source', { id: 'a' });
        assert.equal(l.getRelationshipAncestor(), null, 'Link has no parent and connects a point and an element. No ancestor found.');

        l.set('target', { id: 'b' });
        assert.equal(l.getRelationshipAncestor(), null, 'Link has no parent and connects 2 elements. No ancestor found.');

        c.embed(a).embed(b);
        assert.equal(l.getRelationshipAncestor(), null, 'Source and target are embedded. No ancestor found.');

        c.embed(l);
        assert.equal(l.getRelationshipAncestor(), c, 'Source, target and link are embedded. Ancestor found.');

        c.unembed(a).unembed(b);
        assert.equal(l.getRelationshipAncestor(), null, 'Only link is embeded. No ancestor found.');
    });

    QUnit.test('isRelationshipEmbeddedIn()', function(assert) {

        var a = new joint.shapes.standard.Rectangle({ id: 'a' });
        var b = new joint.shapes.standard.Rectangle({ id: 'b' });
        var c = new joint.shapes.standard.Rectangle({ id: 'c' });
        var l = new joint.shapes.standard.Link({ id: 'l' });

        this.graph.addCells([a, b, c, l]);

        assert.notOk(l.isRelationshipEmbeddedIn(c), 'Link has no parent and connects 2 points. The relationship is not embedded.');

        c.embed(l);
        assert.ok(l.isRelationshipEmbeddedIn(c), 'Link is embedded and connects 2 points. The relationship is embedded.');

        l.set('source', { id: 'a' });
        assert.notOk(l.isRelationshipEmbeddedIn(c), 'Link is embedded and connects a point and an element with no parent. The relationship is not embedded.');

        l.set('target', { id: 'b' });
        assert.notOk(l.isRelationshipEmbeddedIn(c), 'Link is embedded and connects 2 elements with no parents. The relationship is not embedded.');

        c.embed(a).embed(b);
        assert.ok(l.isRelationshipEmbeddedIn(c), 'Link is embedded and connects 2 elements also embedded. The relationship is embedded.');
    });

    QUnit.test('update count', function(assert) {

        var a = new joint.shapes.standard.Rectangle({ id: 'a' });
        var b = new joint.shapes.standard.Rectangle({ id: 'b' });
        var c = new joint.shapes.standard.Rectangle({ id: 'c' });
        var l = new joint.shapes.standard.Link({ id: 'l' });
        var l2 = new joint.shapes.standard.Link({ id: 'l2' });

        this.graph.addCells([a, b, c, l, l2]);
        var lv = l.findView(this.paper);
        var l2v = l2.findView(this.paper);

        sinon.spy(lv, 'update');
        sinon.spy(lv, 'translate');
        sinon.spy(lv, 'updateRoute');
        sinon.spy(lv, 'updatePath');
        sinon.spy(lv, 'updateDOM');
        sinon.spy(l2v, 'update');

        l.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link point to point, link translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link point to point, link translated');

        l.set('target', { id: 'a' });
        lv.update.resetHistory();
        l.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link point to element, source translated');

        l.set('target', { x: 0, y: 0 });
        l.set('source', { id: 'a' });
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element to point, source translated');

        lv.update.resetHistory();
        l.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element to point, link translated');

        l.vertices([{ x: 0, y: 0 }]);
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element to point with vertices, link translated');

        // loop
        l.vertices([]);
        l.set('target', { id: 'a' });
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: loop link, source translated');

        // link element-element
        l.set('target', { id: 'b' });
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element, source translated');

        l.set('vertices', [{ x: 0, y: 0 }]);
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element with vertices, source translated');

        l.set('target', { x: 0, y: 0 });
        lv.update.resetHistory();
        l.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link point-element with vertices, link translated');

        // loop + vertices
        l.set('target', { id: 'a' });
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: loop link with vertices, source translated.');

        // embeds

        // loop + vertices + embedded
        a.embed(l);
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: embedded loop link with vertices, source translated.');

        // loop + vertices + embedded (moving container)
        c.embed(a);
        lv.update.resetHistory();
        lv.translate.resetHistory();
        c.translate(10, 10);
        assert.equal(lv.update.callCount, 0, 'update: embedded loop link with vertices, container translated.');
        assert.equal(lv.translate.callCount, 1, 'translate: embedded loop link with vertices, container translated.');

        // loop + vertices + embedded (resizing source)
        lv.update.resetHistory();
        a.resize(100, 100);
        assert.equal(lv.update.callCount, 1, 'update: embedded loop link with vertices, source resized.');

        a.unembed(l);
        lv.update.resetHistory();
        a.resize(99, 99);
        assert.equal(lv.update.callCount, 1, 'update: loop link with vertices, source resized.');

        c.embed(b).embed(l);
        l.set('target', { id: 'b' });

        // source, target and link with vertices are embedded,
        // translating container
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        lv.translate.resetHistory();
        c.translate(10, 10);
        assert.equal(lv.update.callCount, 0, 'update: link element-element with vertices embedded, container translated');
        assert.equal(lv.updateRoute.callCount, 0, 'updateRoute: link element-element with vertices embedded, container translated');
        assert.equal(lv.translate.callCount, 1, 'translate: link element-element with vertices embedded, container translated');

        // translating source
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element with vertices embedded, source translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link element-element with vertices embedded, source translated');

        // translating target
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        b.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element with vertices embedded, target translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link element-element with vertices embedded, target translated');

        // source, target and link are embedded,
        // translating container
        l.set('vertices', []);
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        lv.translate.resetHistory();
        c.translate(10, 10);
        assert.equal(lv.update.callCount, 0, 'update: link element-element embedded, container translated');
        assert.equal(lv.updateRoute.callCount, 0, 'updateRoute: link element-element embedded, container translated');
        assert.equal(lv.translate.callCount, 1, 'translate: link element-element embedded, container translated');

        // translating source
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element embedded, source translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link element-element embedded, source translated');

        // translating target
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        b.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element embedded, target translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link element-element embedded, target translated');

        // loop link and element are embedded
        // translating container
        l.set('target', { id: 'a' });
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        lv.translate.resetHistory();
        c.translate(10, 10);
        assert.equal(lv.update.callCount, 0, 'update: loop link embedded, container translated');
        assert.equal(lv.updateRoute.callCount, 0, 'updateRoute: loop link embedded, container translated');
        assert.equal(lv.translate.callCount, 1, 'translate: loop link embedded, container translated');

        // translating element
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: loop link embedded, source translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: loop link embedded, source translated');

        // link is not embedded, source and target embedded
        // translating container
        c.unembed(l);
        l.set('target', { id: 'b' });
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        c.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element with embedded ends, container translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link element-element with embedded ends, container translated');

        // translating source
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element with embedded ends, source translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link element-element with embedded ends, source translated');

        // translating target
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        b.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: link element-element with embedded ends, source translated');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: link element-element with embedded ends, source translated');

        // adding vertex
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        l.set('vertices', [{ x: 0, y: 0 }]);
        assert.equal(lv.update.callCount, 1, 'update: vertex added');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: vertex added');

        // changing attr
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        l.attr('.connection/stroke', 'red');
        assert.equal(lv.update.callCount, 1, 'update: change attrs');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: change attrs');

        // source resize
        lv.updateRoute.resetHistory();
        lv.update.resetHistory();
        a.resize(20, 20);
        assert.equal(lv.update.callCount, 1, 'update: source resized');
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: source resized');

        // 2 loop links connected to the same element.
        l2.set('source', { id: 'a' }).set('target', { id: 'b' });
        l.set('source', { id: 'a' }).set('target', { id: 'b' });
        lv.update.resetHistory();
        l2v.update.resetHistory();
        a.translate(10, 10);
        assert.equal(lv.update.callCount, 1, 'update: 2 loops link, source translated (first)');
        assert.equal(l2v.update.callCount, 1, 'update: 2 loops link, source translated (second)');

        lv.updateRoute.resetHistory();
        lv.updatePath.resetHistory();
        lv.updateDOM.resetHistory();
        lv.translate.resetHistory();
        lv.requestConnectionUpdate();
        assert.equal(lv.updateRoute.callCount, 1, 'updateRoute: requestUpdate(UPDATE)');
        assert.equal(lv.updatePath.callCount, 1, 'updatePath: requestUpdate(UPDATE)');
        assert.equal(lv.updateDOM.callCount, 1, 'updateDOM: requestUpdate(UPDATE)');
        assert.equal(lv.translate.callCount, 0, 'translate: requestUpdate(UPDATE)');

        lv.updateRoute.resetHistory();
        lv.updatePath.resetHistory();
        lv.updateDOM.resetHistory();
        lv.translate.resetHistory();
        lv.requestUpdate(lv.getFlag(joint.dia.LinkView.Flags.CONNECTOR));
        assert.equal(lv.updateRoute.callCount, 0, 'updateRoute: requestUpdate(CONNECTOR)');
        assert.equal(lv.updatePath.callCount, 1, 'updatePath: requestUpdate(CONNECTOR)');
        assert.equal(lv.updateDOM.callCount, 1, 'updateDOM: requestUpdate(CONNECTOR)');
        assert.equal(lv.translate.callCount, 0, 'translate: requestUpdate(CONNECTOR)');

        lv.update.restore();
        lv.updateRoute.restore();
        lv.updatePath.restore();
        lv.updateDOM.restore();
        lv.translate.restore();
        l2v.update.restore();
    });

    QUnit.module('detect link source/target/port changed', function(hooks) {

        QUnit.test('link changed', function(assert) {
            var previousLinkSource = { id: 'a' };
            var currentLinkSource = { id: 'b' };

            var equals = joint.dia.Link.endsEqual(previousLinkSource, currentLinkSource);
            assert.notOk(equals);
        });

        QUnit.test('link attached', function(assert) {
            var previousLinkSource = { x: 0, y: 0 };
            var currentLinkSource = { id: 'b' };

            var equals = joint.dia.Link.endsEqual(previousLinkSource, currentLinkSource);
            assert.notOk(equals);
        });

        QUnit.test('port attached', function(assert) {
            var previousLinkSource = { id: 'a' };
            var currentLinkSource = { id: 'a', port: 'in' };

            var equals = joint.dia.Link.endsEqual(previousLinkSource, currentLinkSource);
            assert.notOk(equals);
        });

        QUnit.test('not valid port change', function(assert) {
            var previousLinkSource = { id: 'a', port: null };
            var currentLinkSource = { id: 'a', port: undefined };

            var equals = joint.dia.Link.endsEqual(previousLinkSource, currentLinkSource);
            assert.ok(equals);
        });
    });

    QUnit.module('label API', function() {

        QUnit.module('label', function() {

            QUnit.test('getter', function(assert) {
                var link = new joint.shapes.standard.Link({ labels: [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}] });
                assert.deepEqual(link.label(0), { position: { distance: 10, offset: 10 }});
                assert.deepEqual(link.label(1), { position: { distance: 20, offset: 20 }});
                assert.deepEqual(link.label(2), undefined);
            });

            QUnit.test('setter', function(assert) {
                var link = new joint.shapes.standard.Link({ labels: [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}] });
                link.label(0, { position: { distance: 100, offset: 100 }});
                link.label(1, { position: { distance: 200 }});
                link.label(2, { position: { distance: 30, offset: 30 }});
                assert.deepEqual(link.get('labels'), [{ position: { distance: 100, offset: 100 }}, { position: { distance: 200, offset: 20 }}, { position: { distance: 30, offset: 30 }}]);
            });
        });

        QUnit.module('labels', function() {

            QUnit.test('getter', function(assert) {
                var link = new joint.shapes.standard.Link();
                assert.deepEqual(link.labels(), []);
                link.set('labels', [{ position: { distance: 10, offset: 10 }}]);
                assert.notEqual(link.labels(), link.get('labels'), 'Copy');
                assert.deepEqual(link.labels(), [{ position: { distance: 10, offset: 10 }}]);
            });

            QUnit.test('setter', function(assert) {
                var link = new joint.shapes.standard.Link({ labels: [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}] });
                link.labels([{ position: { distance: 30, offset: 30 }}]);
                assert.deepEqual(link.get('labels'), [{ position: { distance: 30, offset: 30 }}]);
            });
        });

        QUnit.module('getComputedLabel/getComputedLabels', function() {

            QUnit.test('resolved against `defaultLabel`/the built-in default - unlike `label`/`labels`', function(assert) {
                var link = new joint.shapes.standard.Link({ labels: [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}] });
                // A label's own `position` wins over the built-in default, `markup`/`attrs`/`size`
                // fall back to the built-in default.
                assert.deepEqual(link.getComputedLabel(0).position, { distance: 10, offset: 10, angle: 0 });
                assert.deepEqual(link.getComputedLabel(1).position, { distance: 20, offset: 20, angle: 0 });
                assert.ok(link.getComputedLabel(0).markup);
                assert.ok(link.getComputedLabel(0).attrs);
                assert.deepEqual(link.getComputedLabel(0).size, { width: 0, height: 0 });
                assert.strictEqual(link.getComputedLabel(2), null);

                assert.deepEqual(link.getComputedLabels()[0].position, { distance: 10, offset: 10, angle: 0 });
                assert.ok(link.getComputedLabels()[0].markup);
            });

            QUnit.test('`position` and `size` are resolved objects (unless `position` is `null`)', function(assert) {
                var link = new joint.shapes.standard.Link({
                    labels: [
                        {},
                        { position: null, size: null },
                        { position: 0.3 },
                        { position: { offset: { x: 5, y: 5 }}, size: { width: 10 }}
                    ]
                });

                var labels = link.getComputedLabels();
                assert.deepEqual(labels[0].position, { distance: 0.5, offset: 0, angle: 0 });
                assert.deepEqual(labels[0].size, { width: 0, height: 0 });
                // `null` is kept - only `undefined` falls back to the defaults.
                assert.strictEqual(labels[1].position, null);
                assert.deepEqual(labels[1].size, { width: 0, height: 0 });
                assert.deepEqual(labels[2].position, { distance: 0.3, offset: 0, angle: 0, args: null });
                assert.deepEqual(labels[3].position, { distance: 0.5, offset: { x: 5, y: 5 }, angle: 0 });
                assert.deepEqual(labels[3].size, { width: 10, height: 0 });

                link.set('defaultLabel', { position: { distance: 0.2, angle: 45 }, size: { width: 20, height: 20 }});
                labels = link.getComputedLabels();
                assert.deepEqual(labels[0].position, { distance: 0.2, offset: 0, angle: 45 });
                assert.deepEqual(labels[0].size, { width: 20, height: 20 });
                // A number position resets `defaultLabel`'s `offset`/`angle`/`args`.
                assert.deepEqual(labels[2].position, { distance: 0.3, offset: 0, angle: 0, args: null });
                assert.deepEqual(labels[3].size, { width: 10, height: 20 });
            });

            QUnit.test('returns new `markup`/`attrs`/`size`/`position` objects', function(assert) {
                var builtinDefaultLabel = joint.util.cloneDeep(joint.dia.Link.prototype._builtins.defaultLabel);
                var ownMarkup = [{ tagName: 'text', selector: 'text' }];
                var defaultMarkup = [{ tagName: 'rect', selector: 'body' }];
                var defaultAttrs = { body: { fill: 'red' }};

                function mutate(label) {
                    label.markup.push({ tagName: 'circle' });
                    label.attrs.mutated = { fill: 'blue' };
                    label.size.width = 100;
                    label.position.distance = 100;
                }

                // Built-in default (shared by all links).
                var link = new joint.shapes.standard.Link({ labels: [{}] });
                mutate(link.getComputedLabel(0));
                assert.deepEqual(link._builtins.defaultLabel, builtinDefaultLabel);
                assert.deepEqual(link.get('labels'), [{}]);

                // `defaultLabel` with a custom markup (attrs are not merged with the built-in ones).
                link.set('defaultLabel', { markup: defaultMarkup, attrs: defaultAttrs });
                mutate(link.getComputedLabel(0));
                assert.deepEqual(defaultMarkup, [{ tagName: 'rect', selector: 'body' }]);
                assert.deepEqual(defaultAttrs, { body: { fill: 'red' }});

                // The label's own markup.
                link.labels([{ markup: ownMarkup }]);
                mutate(link.getComputedLabel(0));
                assert.deepEqual(ownMarkup, [{ tagName: 'text', selector: 'text' }]);
            });

            QUnit.test('pass through custom properties, own value winning over `defaultLabel`\'s', function(assert) {
                var link = new joint.shapes.standard.Link({
                    defaultLabel: { custom: 'default', onlyOnDefault: 'd' },
                    labels: [
                        { custom: 'own', position: 0 },
                        { position: 0 }
                    ]
                });

                assert.equal(link.getComputedLabel(0).custom, 'own');
                assert.equal(link.getComputedLabel(0).onlyOnDefault, 'd');
                assert.equal(link.getComputedLabel(1).custom, 'default');

                assert.equal(link.getComputedLabels()[0].custom, 'own');
                assert.equal(link.getComputedLabels()[1].custom, 'default');

                // Raw storage (and `label`/`labels`) are unaffected - `defaultLabel`'s value
                // isn't baked into either.
                assert.equal(link.get('labels')[1].custom, undefined);
                assert.equal(link.label(1).custom, undefined);
                assert.equal(link.labels()[1].custom, undefined);
            });
        });

        QUnit.module('getComputedLabelPosition', function() {

            QUnit.test('the same `position` as `getComputedLabel()`', function(assert) {
                var link = new joint.shapes.standard.Link({
                    labels: [
                        {},
                        { position: null },
                        { position: 0.3 },
                        { position: { offset: { x: 5, y: 5 }}}
                    ]
                });

                function assertSameAsComputed(message) {
                    for (var i = 0; i < 4; i++) {
                        assert.deepEqual(link.getComputedLabelPosition(i), link.getComputedLabel(i).position, message + ' - label ' + i);
                    }
                }

                assertSameAsComputed('built-in default');
                assert.deepEqual(link.getComputedLabelPosition(0), { distance: 0.5, offset: 0, angle: 0 });
                // `null` is kept - only `undefined` falls back to the defaults.
                assert.strictEqual(link.getComputedLabelPosition(1), null);

                link.set('defaultLabel', { position: { distance: 0.2, angle: 45, args: { keepGradient: true }}});
                assertSameAsComputed('`defaultLabel` attribute');
                assert.deepEqual(link.getComputedLabelPosition(0), { distance: 0.2, offset: 0, angle: 45, args: { keepGradient: true }});
            });

            QUnit.test('negative and missing indices', function(assert) {
                var link = new joint.shapes.standard.Link({ labels: [{ position: 0.1 }, { position: 0.9 }] });

                assert.equal(link.getComputedLabelPosition().distance, 0.1);
                assert.equal(link.getComputedLabelPosition(-1).distance, 0.9);
                assert.strictEqual(link.getComputedLabelPosition(2), null);
                assert.strictEqual(link.getComputedLabelPosition(-3), null);
                assert.strictEqual(new joint.shapes.standard.Link().getComputedLabelPosition(0), null);
            });

            QUnit.test('returns a new object - the stored labels and defaults are unaffected', function(assert) {
                var builtinDefaultPosition = joint.util.cloneDeep(joint.dia.Link.prototype._builtins.defaultLabel.position);
                var defaultPosition = { distance: 0.2 };
                var ownPosition = { offset: 5 };
                var link = new joint.shapes.standard.Link({
                    defaultLabel: { position: defaultPosition },
                    labels: [{ position: ownPosition }]
                });

                var position = link.getComputedLabelPosition(0);
                position.distance = 100;
                position.offset = 100;

                assert.deepEqual(defaultPosition, { distance: 0.2 });
                assert.deepEqual(ownPosition, { offset: 5 });
                assert.deepEqual(joint.dia.Link.prototype._builtins.defaultLabel.position, builtinDefaultPosition);
            });
        });

        QUnit.module('insertLabel', function() {

            QUnit.test('sanity', function(assert) {
                var link = new joint.shapes.standard.Link();

                var error;
                try {
                    link.insertLabel(0);
                } catch (e) {
                    error = e;
                }
                assert.equal(!!error, true);

                link.insertLabel(-1, { position: { distance: 20, offset: 20 }});
                link.insertLabel(0, { position: { distance: 10, offset: 10 }});
                link.insertLabel(100, { position: { distance: 30, offset: 30 }});
                // Raw, as stored (not resolved - see `labels > getter` above) - confirms the
                // insert didn't bake any resolved defaults into the other, untouched labels.
                assert.deepEqual(link.get('labels'), [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}, { position: { distance: 30, offset: 30 }}]);
            });
        });

        QUnit.module('appendLabel', function() {

            QUnit.test('sanity', function(assert) {
                var link = new joint.shapes.standard.Link();

                var error;
                try {
                    link.appendLabel();
                } catch (e) {
                    error = e;
                }
                assert.equal(!!error, true);

                link.appendLabel({ position: { distance: 10, offset: 10 }});
                // Raw, as stored - see `insertLabel > sanity` above.
                assert.deepEqual(link.get('labels'), [{ position: { distance: 10, offset: 10 }}]);
            });
        });

        QUnit.module('removeLabel', function() {

            QUnit.test('sanity', function(assert) {
                var link = new joint.shapes.standard.Link({ labels: [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}, { position: { distance: 30, offset: 30 }}, { position: { distance: 40, offset: 40 }}] });
                // Raw, as stored - see `insertLabel > sanity` above.
                link.removeLabel(100);
                assert.deepEqual(link.get('labels'), [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}, { position: { distance: 30, offset: 30 }}, { position: { distance: 40, offset: 40 }}]);
                link.removeLabel(-1);
                assert.deepEqual(link.get('labels'), [{ position: { distance: 10, offset: 10 }}, { position: { distance: 20, offset: 20 }}, { position: { distance: 30, offset: 30 }}]);
                link.removeLabel(0);
                assert.deepEqual(link.get('labels'), [{ position: { distance: 20, offset: 20 }}, { position: { distance: 30, offset: 30 }}]);
            });
        });
    });

    QUnit.module('vertex API', function() {

        QUnit.module('vertex', function() {

            QUnit.test('getter', function(assert) {
                var link = new joint.shapes.standard.Link();
                link.vertices([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
                assert.deepEqual(link.vertex(0), { x: 0, y: 0 });
                assert.deepEqual(link.vertex(1), { x: 1, y: 1 });
                assert.deepEqual(link.vertex(2), undefined);

                var link2 = new joint.shapes.standard.Link();
                link2.vertices([new g.Point(0, 0), new g.Point(1, 1)]);
                assert.deepEqual(link2.vertex(0), { x: 0, y: 0 });
                assert.deepEqual(link2.vertex(1), { x: 1, y: 1 });
                assert.deepEqual(link2.vertex(2), undefined);
            });

            QUnit.test('setter', function(assert) {
                var link = new joint.shapes.standard.Link();
                link.vertices([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
                link.vertex(0, { x: 10, y: 10 });
                link.vertex(1, { x: 20 });
                link.vertex(2, { x: 3, y: 3 });
                assert.deepEqual(link.get('vertices'), [{ x: 10, y: 10 }, { x: 20, y: 1 }, { x: 3, y: 3 }]);
                assert.deepEqual(link.vertices(), [{ x: 10, y: 10 }, { x: 20, y: 1 }, { x: 3, y: 3 }]);

                var link2 = new joint.shapes.standard.Link();
                link2.vertices([new g.Point(0, 0), new g.Point(1, 1)]);
                link2.vertex(0, { x: 10, y: 10 });
                link2.vertex(1, { x: 20 });
                link2.vertex(2, { x: 3, y: 3 });
                assert.deepEqual(link2.get('vertices'), [{ x: 10, y: 10 }, { x: 20, y: 1 }, { x: 3, y: 3 }]);
                assert.deepEqual(link2.vertices(), [{ x: 10, y: 10 }, { x: 20, y: 1 }, { x: 3, y: 3 }]);
            });
        });

        QUnit.module('vertices', function() {

            QUnit.test('getter', function(assert) {
                var link = new joint.shapes.standard.Link();
                assert.deepEqual(link.get('vertices'), undefined);
                assert.deepEqual(link.vertices(), []);

                var link2 = new joint.shapes.standard.Link();
                link2.vertices([{ x: 0, y: 0 }]);
                assert.deepEqual(link2.get('vertices'), [{ x: 0, y: 0 }]);
                assert.deepEqual(link2.vertices(), [{ x: 0, y: 0 }]);
            });

            QUnit.test('setter', function(assert) {
                var link = new joint.shapes.standard.Link();
                link.vertices([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
                assert.deepEqual(link.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
                assert.deepEqual(link.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
                link.vertices([{ x: 3, y: 3 }]);
                assert.deepEqual(link.get('vertices'), [{ x: 3, y: 3 }]);
                assert.deepEqual(link.vertices(), [{ x: 3, y: 3 }]);

                var link2 = new joint.shapes.standard.Link();
                link2.vertices([new g.Point(0, 0), new g.Point(1, 1)]);
                assert.deepEqual(link2.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
                assert.deepEqual(link2.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
                link2.vertices([new g.Point(3, 3)]);
                assert.deepEqual(link2.get('vertices'), [{ x: 3, y: 3 }]);
                assert.deepEqual(link2.vertices(), [{ x: 3, y: 3 }]);
            });
        });

        QUnit.module('insertVertex', function() {

            QUnit.test('sanity', function(assert) {
                var error;

                var link = new joint.shapes.standard.Link();
                error = null;
                try {
                    link.insertVertex(0);
                } catch (e) {
                    error = e;
                }
                assert.equal(!!error, true);

                link.insertVertex(-1, { x: 1, y: 1 });
                link.insertVertex(0, { x: 0, y: 0 });
                link.insertVertex(100, { x: 2, y: 2 });
                assert.deepEqual(link.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
                assert.deepEqual(link.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);

                var link2 = new joint.shapes.standard.Link();
                error = null;
                try {
                    link2.insertVertex(0);
                } catch (e) {
                    error = e;
                }
                assert.equal(!!error, true);

                link2.insertVertex(-1, new g.Point(1, 1));
                link2.insertVertex(0, new g.Point(0, 0));
                link2.insertVertex(100, new g.Point(2,2));
                assert.deepEqual(link2.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
                assert.deepEqual(link2.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
            });
        });

        QUnit.module('removeVertex', function() {

            QUnit.test('sanity', function(assert) {
                var link = new joint.shapes.standard.Link();
                link.vertices([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]);
                link.removeVertex(100);
                assert.deepEqual(link.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]);
                assert.deepEqual(link.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]);
                link.removeVertex(-1);
                assert.deepEqual(link.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
                assert.deepEqual(link.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
                link.removeVertex(0);
                assert.deepEqual(link.get('vertices'), [{ x: 1, y: 1 }, { x: 2, y: 2 }]);
                assert.deepEqual(link.vertices(), [{ x: 1, y: 1 }, { x: 2, y: 2 }]);

                var link2 = new joint.shapes.standard.Link();
                link2.vertices([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]);
                link2.removeVertex(100);
                assert.deepEqual(link2.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]);
                assert.deepEqual(link2.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]);
                link2.removeVertex(-1);
                assert.deepEqual(link2.get('vertices'), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
                assert.deepEqual(link2.vertices(), [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]);
                link2.removeVertex(0);
                assert.deepEqual(link2.get('vertices'), [{ x: 1, y: 1 }, { x: 2, y: 2 }]);
                assert.deepEqual(link2.vertices(), [{ x: 1, y: 1 }, { x: 2, y: 2 }]);
            });
        });
    });

    QUnit.module('getPolyline()', function() {

        QUnit.test('sanity', function(assert) {
            var el = new joint.shapes.standard.Rectangle({
                size: { width: 200, height: 202 },
                position: { x: 0, y: 0 }
            });
            var link = new joint.shapes.standard.Link();
            link.source({ id: el.id });
            link.vertices([{ x: 200, y: 201 }, { x: 300, y: 301 }]);
            link.target({ x: 400, y: 401 });
            this.graph.resetCells([el, link]);
            var polyline = link.getPolyline();
            assert.ok(polyline instanceof g.Polyline);
            assert.equal(polyline.serialize(), '100,101 200,201 300,301 400,401');
        });

        QUnit.module('getElementGeometry', function() {

            function createGraph(getElementGeometry) {
                return new joint.dia.Graph({}, { cellNamespace: joint.shapes, getElementGeometry });
            }

            function createElement(attributes) {
                return new joint.shapes.standard.Rectangle({
                    position: { x: 0, y: 0 },
                    size: { width: 100, height: 100 },
                    ...attributes
                });
            }

            function createLink(source, target, vertices = []) {
                return new joint.shapes.standard.Link({ source, target, vertices });
            }

            function createPorts(args) {
                return {
                    groups: { abs: { position: { name: 'absolute' }}},
                    items: [{ id: 'p1', group: 'abs', args }]
                };
            }

            function getLocalRect(model) {
                const { width, height } = model.size();
                return new g.Rect(0, 0, width, height);
            }

            const getRectGeometry = ({ model }) => getLocalRect(model);

            QUnit.test('the link ends at the center of the element by default', function(assert) {
                const graph = createGraph();
                const el = createElement();
                const link = createLink({ id: el.id }, { x: 250, y: 50 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().serialize(), '50,50 250,50');
            });

            QUnit.test('the link ends on the rectangle of the element when the callback returns null', function(assert) {
                const graph = createGraph(() => null);
                const el = createElement();
                const link = createLink({ id: el.id }, { x: 250, y: 50 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().serialize(), '100,50 250,50');
            });

            QUnit.test('the link ends on the boundary of a rectangle', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el1 = createElement();
                const el2 = createElement({ position: { x: 300, y: 0 }});
                const link = createLink({ id: el1.id }, { id: el2.id });
                graph.resetCells([el1, el2, link]);
                assert.equal(link.getPolyline().serialize(), '100,50 300,50');
                assert.equal(link.getBBox().toString(), '100@50 300@50');
                assert.ok(link.getSourcePoint().equals({ x: 100, y: 50 }));
                assert.ok(link.getTargetPoint().equals({ x: 300, y: 50 }));
                assert.ok(graph.getLinkEndPoint(link, 'source').equals({ x: 100, y: 50 }));
                assert.ok(graph.getLinkEndPoint(link, 'target').equals({ x: 300, y: 50 }));
                assert.ok(el1.getPointFromConnectedLink(link, 'source').equals({ x: 50, y: 50 }));
                assert.ok(el2.getPointFromConnectedLink(link, 'target').equals({ x: 350, y: 50 }));
            });

            QUnit.test('the link ends on the boundary of an ellipse', function(assert) {
                const graph = createGraph(({ model }) => g.Ellipse.fromRect(getLocalRect(model)));
                const el = createElement({ position: { x: 20, y: 30 }});
                const link = createLink({ id: el.id }, { x: 70, y: 280 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().round().serialize(), '70,130 70,280');
            });

            QUnit.test('the link ends on the boundary of a polygon', function(assert) {
                const graph = createGraph(({ model }) => {
                    const rect = getLocalRect(model);
                    return new g.Polygon([rect.topMiddle(), rect.rightMiddle(), rect.bottomMiddle(), rect.leftMiddle()]);
                });
                const el = createElement();
                const link = createLink({ id: el.id }, { x: 150, y: 150 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().round().serialize(), '75,75 150,150');
            });

            QUnit.test('the rotation of the element is taken into account', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el = createElement({ size: { width: 200, height: 100 }, angle: 90 });
                const link = createLink({ id: el.id }, { x: 100, y: 300 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().round().serialize(), '100,150 100,300');
            });

            QUnit.test('the link ends at the center when the adjacent vertex is inside the shape', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el = createElement();
                const link = createLink({ id: el.id }, { x: 250, y: 50 }, [{ x: 60, y: 50 }]);
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().serialize(), '50,50 60,50 250,50');
            });

            QUnit.test('the adjacent vertex is used to find the boundary point', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el = createElement();
                const link = createLink({ id: el.id }, { x: 250, y: 50 }, [{ x: 50, y: 200 }]);
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().serialize(), '50,100 50,200 250,50');
            });

            QUnit.test('the callback receives the port of the link end', function(assert) {
                const calls = [];
                const graph = createGraph(({ model, port }) => {
                    calls.push({ model, port });
                    if (port === null) return getLocalRect(model);
                    return new g.Rect(-10, -10, 20, 20);
                });
                const el1 = createElement({ ports: createPorts({ x: 100, y: 50 }) });
                const el2 = createElement({ position: { x: 300, y: 0 }});
                const link = createLink({ id: el1.id, port: 'p1' }, { id: el2.id, port: 'unknown' });
                graph.resetCells([el1, el2, link]);
                assert.equal(link.getPolyline().serialize(), '110,50 300,50');
                assert.deepEqual(calls, [{ model: el1, port: 'p1' }, { model: el2, port: null }]);
            });

            QUnit.test('the port of the target end with a numeric id', function(assert) {
                const ports = [];
                const graph = createGraph(({ model, port }) => {
                    ports.push(port);
                    return (port === null) ? getLocalRect(model) : new g.Rect(-10, -10, 20, 20);
                });
                const el1 = createElement();
                const el2 = createElement({
                    position: { x: 300, y: 0 },
                    ports: {
                        groups: { abs: { position: { name: 'absolute' }}},
                        items: [{ id: 5, group: 'abs', args: { x: 0, y: 50 }}]
                    }
                });
                const link = createLink({ id: el1.id }, { id: el2.id, port: 5 }, [{ x: 200, y: 50 }]);
                graph.resetCells([el1, el2, link]);
                assert.equal(link.getPolyline().serialize(), '100,50 200,50 290,50');
                assert.deepEqual(ports, [null, 5]);
            });

            QUnit.test('the port geometry is relative to the port center', function(assert) {
                const graph = createGraph(({ port }) => (port === null) ? null : new g.Rect(-10, -20, 20, 40));
                const el = createElement({ position: { x: 20, y: 30 }, ports: createPorts({ x: 100, y: 50 }) });
                const link = createLink({ id: el.id, port: 'p1' }, { x: 320, y: 80 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().round().serialize(), '130,80 320,80');
                el.rotate(90);
                link.target({ x: 70, y: 300 });
                assert.equal(link.getPolyline().round().serialize(), '70,140 70,300');
            });

            QUnit.test('the angle of the port is taken into account', function(assert) {
                const graph = createGraph(({ port }) => (port === null) ? null : new g.Rect(0, -5, 30, 10));
                const el = createElement({ ports: createPorts({ x: 100, y: 50, angle: 90 }) });
                const link = createLink({ id: el.id, port: 'p1' }, { x: 100, y: 300 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().round().serialize(), '100,80 100,300');
            });

            QUnit.test('the direction of the element rotation is taken into account', function(assert) {
                const graph = createGraph(() => new g.Rect(0, 0, 80, 100));
                const el = createElement({ angle: 90 });
                const link = createLink({ id: el.id }, { x: 50, y: 300 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().round().serialize(), '50,80 50,300');
            });

            QUnit.test('each end uses its adjacent vertex', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el1 = createElement();
                const el2 = createElement({ position: { x: 300, y: 0 }});
                const link = createLink({ id: el1.id }, { id: el2.id }, [{ x: 150, y: 200 }, { x: 350, y: 200 }]);
                graph.resetCells([el1, el2, link]);
                assert.equal(link.getPolyline().round().serialize(), '83,100 150,200 350,200 350,100');
                assert.deepEqual(link.vertices(), [{ x: 150, y: 200 }, { x: 350, y: 200 }]);
            });

            QUnit.test('an end pinned to a point is not changed', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el = createElement({ position: { x: 300, y: 0 }});
                const link = createLink({ x: 10, y: 10 }, { id: el.id });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().round().serialize(), '10,10 300,44');
            });

            QUnit.test('an end connected to a link is not changed', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el1 = createElement();
                const el2 = createElement({ position: { x: 300, y: 0 }});
                const link1 = createLink({ id: el1.id }, { id: el2.id });
                const link2 = createLink({ id: link1.id }, { x: 200, y: 300 });
                graph.resetCells([el1, el2, link1, link2]);
                assert.equal(link2.getPolyline().serialize(), '200,50 200,300');
            });

            QUnit.test('the link ends at the center when the geometry has no boundary', function(assert) {
                const graph = createGraph(() => new g.Point(50, 0));
                const el = createElement();
                const link = createLink({ id: el.id }, { x: 250, y: 50 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().serialize(), '50,50 250,50');
            });

            QUnit.test('graph.getElementGeometry() and graph.getPortGeometry() return the rectangle by default', function(assert) {
                const graph = createGraph();
                const el = createElement({
                    position: { x: 20, y: 30 },
                    size: { width: 200, height: 100 },
                    angle: 90,
                    ports: {
                        groups: { abs: { position: { name: 'absolute' }, size: { width: 20, height: 10 }}},
                        items: [{ id: 'p1', group: 'abs', args: { x: 100, y: 50 }}]
                    }
                });
                graph.resetCells([el]);
                const geometry = graph.getElementGeometry(el);
                assert.equal(geometry.type, g.types.Rect);
                assert.ok(geometry.equals({ x: 0, y: 0, width: 200, height: 100 }));
                const portGeometry = graph.getPortGeometry(el, 'p1');
                assert.equal(portGeometry.type, g.types.Rect);
                assert.ok(portGeometry.equals({ x: -10, y: -5, width: 20, height: 10 }));
            });

            QUnit.test('graph.getElementGeometry() and graph.getPortGeometry() use the callback', function(assert) {
                const ellipse = new g.Ellipse(new g.Point(50, 50), 50, 50);
                const graph = createGraph(({ port }) => (port === null) ? ellipse : null);
                const el = createElement({
                    position: { x: 20, y: 30 },
                    ports: {
                        groups: { abs: { position: { name: 'absolute' }, size: { width: 20, height: 10 }}},
                        items: [{ id: 'p1', group: 'abs', args: { x: 100, y: 50 }}]
                    }
                });
                graph.resetCells([el]);
                assert.equal(graph.getElementGeometry(el), ellipse);
                assert.ok(graph.getPortGeometry(el, 'p1').equals({ x: -10, y: -5, width: 20, height: 10 }));
            });

            QUnit.test('the link ends on the rectangle of the port when the callback returns null', function(assert) {
                const graph = createGraph(() => null);
                const el = createElement({
                    ports: {
                        groups: { abs: { position: { name: 'absolute' }, size: { width: 20, height: 10 }}},
                        items: [{ id: 'p1', group: 'abs', args: { x: 100, y: 50 }}]
                    }
                });
                const link = createLink({ id: el.id, port: 'p1' }, { x: 300, y: 50 });
                graph.resetCells([el, link]);
                assert.equal(link.getPolyline().serialize(), '110,50 300,50');
            });

            QUnit.test('graph.getLinkEndPoints() returns the source and the target point', function(assert) {
                const el1 = createElement();
                const el2 = createElement({ position: { x: 300, y: 0 }});
                const link = createLink({ id: el1.id }, { id: el2.id });
                const graph = createGraph(getRectGeometry);
                graph.resetCells([el1, el2, link]);
                const [sourcePoint, targetPoint] = graph.getLinkEndPoints(link);
                assert.ok(sourcePoint.equals({ x: 100, y: 50 }));
                assert.ok(targetPoint.equals({ x: 300, y: 50 }));
                const defaultGraph = createGraph();
                defaultGraph.resetCells([el1.clone(), el2.clone()]);
                const [el3, el4] = defaultGraph.getElements();
                const defaultLink = createLink({ id: el3.id }, { id: el4.id });
                defaultGraph.addCell(defaultLink);
                const [defaultSourcePoint, defaultTargetPoint] = defaultGraph.getLinkEndPoints(defaultLink);
                assert.ok(defaultSourcePoint.equals({ x: 50, y: 50 }));
                assert.ok(defaultTargetPoint.equals({ x: 350, y: 50 }));
            });

            QUnit.test('the polyline of a connected link is computed once per link', function(assert) {
                const graph = createGraph(getRectGeometry);
                const el1 = createElement();
                const el2 = createElement({ position: { x: 300, y: 0 }});
                const el3 = createElement({ position: { x: 150, y: 300 }});
                const el4 = createElement({ position: { x: 500, y: 300 }});
                const link1 = createLink({ id: el1.id }, { id: el2.id });
                const link2 = createLink({ id: el3.id }, { id: link1.id });
                const link3 = createLink({ id: el4.id }, { id: link2.id });
                graph.resetCells([el1, el2, el3, el4, link1, link2, link3]);
                const calls = { link1: 0, link2: 0 };
                const getPolyline = joint.dia.Link.prototype.getPolyline;
                link1.getPolyline = function() {
                    calls.link1++;
                    return getPolyline.call(this);
                };
                link2.getPolyline = function() {
                    calls.link2++;
                    return getPolyline.call(this);
                };
                assert.equal(link3.getPolyline().round().serialize(), '500,325 200,175');
                assert.deepEqual(calls, { link1: 1, link2: 1 });
            });

            QUnit.test('graph.findLinksInArea() uses the boundary points', function(assert) {
                const area = { x: 10, y: 10, width: 80, height: 80 };
                const cells = () => {
                    const el1 = createElement();
                    const el2 = createElement({ position: { x: 300, y: 0 }});
                    return [el1, el2, createLink({ id: el1.id }, { id: el2.id })];
                };
                const graph1 = createGraph();
                graph1.resetCells(cells());
                assert.equal(graph1.findLinksInArea(area).length, 1);
                const graph2 = createGraph(getRectGeometry);
                graph2.resetCells(cells());
                assert.equal(graph2.findLinksInArea(area).length, 0);
            });
        });
    });

    QUnit.module('getCenter()', function(hooks) {

        QUnit.test('getCenter() returns the center of the link', function(assert) {

            const x1 = 11;
            const y1 = 13;
            const x2 = 99;
            const y2 = 101;

            const link = new joint.shapes.standard.Link({
                source: { x: x1, y: y1 },
                target: { x: x2, y: y2 }
            });

            assert.ok(link.getCenter() instanceof g.Point);
            assert.ok(link.getBBox().center().equals(link.getCenter()));
            assert.equal(link.getCenter().x, (x1 + x2) / 2);
            assert.equal(link.getCenter().y, (y1 + y2) / 2);
        });
    });

    QUnit.test('reparent()', function(assert) {

        var Rectangle = joint.shapes.standard.Rectangle;
        var Link = joint.shapes.standard.Link;

        var a = new Rectangle;
        var aa = new Rectangle;
        var ab = new Rectangle;
        var aaa = new Rectangle;
        var aab = new Rectangle;
        var b = new Rectangle;
        var l = new Link;

        this.graph.resetCells([a, aa, ab, aaa, aab, b, l]);
        a.embed(aa).embed(ab);
        aa.embed(aaa).embed(aab);

        l.reparent();
        assert.equal(l.getParentCell(), null);

        l.source(a);
        l.target({ x: 0, y: 0 });
        l.reparent();
        assert.equal(l.getParentCell(), null, 'only source');

        l.source({ x: 0, y: 0 });
        l.target(a);
        l.reparent();
        assert.equal(l.getParentCell(), null, 'only target');

        l.source(a);
        l.target(b);
        l.reparent();
        assert.equal(l.getParentCell(), null, 'both lvl 1');

        l.source({ x: 0, y: 0 });
        l.target(aa);
        l.reparent();
        assert.equal(l.getParentCell(), null, 'only target lvl 2');

        l.source(ab);
        l.target(aa);
        l.reparent();
        assert.equal(l.getParentCell(), a, 'both lvl 2');

        l.source(ab);
        l.target(aaa);
        l.reparent();
        assert.equal(l.getParentCell(), a, 'lvl 2 & lvl 3');

        l.source(aab);
        l.target(aaa);
        l.reparent();
        assert.equal(l.getParentCell(), aa, 'both lvl 3');

        l.source(aa);
        l.target(aab);
        l.reparent();
        assert.equal(l.getParentCell(), aa, 'lvl 2 & lvl 3 embedded');

        l.source(aab);
        l.target(aa);
        l.reparent();
        assert.equal(l.getParentCell(), aa, 'lvl 3 & lvl 2 embedded');

        l.source(a);
        l.target(a);
        l.reparent();
        assert.equal(l.getParentCell(), a, 'loop');

    });
});
