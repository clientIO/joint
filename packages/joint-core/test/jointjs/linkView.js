'use strict';

QUnit.module('linkView', function(hooks) {

    var paper;
    var link;
    var linkView;
    var link2;
    var linkView2;

    hooks.beforeEach(function() {

        paper = new joint.dia.Paper({
            el: $('<div/>').appendTo('#qunit-fixture'),
            model: new joint.dia.Graph,
            width: 300,
            height: 300
        });

        link = new joint.shapes.standard.Link({
            source: { x: 100, y: 100 },
            target: { x: 200, y: 100 }
        });
        link.addTo(paper.model);
        linkView = link.findView(paper);

        link2 = new joint.shapes.standard.Link({
            source: { x: 100, y: 100 },
            target: { x: 100, y: 100 }
        });
        link2.addTo(paper.model);
        linkView2 = link2.findView(paper);
    });

    hooks.afterEach(function() {

        paper.remove();
        paper = null;
    });

    QUnit.module('extensibility', function() {

        QUnit.test('noop', function(assert) {
            var graph = paper.model;
            paper.options.linkView = joint.dia.LinkView.extend({
                initialize: joint.util.noop,
                render: joint.util.noop,
                update: joint.util.noop
            });
            graph.fromJSON(graph.toJSON());
            assert.equal(link.findView(paper).el.childNodes.length, 0);
            assert.equal(link.findView(paper).el.parentNode, null);
        });
    });

    QUnit.module('labels', function() {

        QUnit.test('SVGGroup container', function(assert) {
            link.labels([{}]);
            assert.ok(linkView.el.querySelector('.labels'));
            link.labels([]);
            assert.notOk(linkView.el.querySelector('.labels'));
        });

        QUnit.test('Selectors', function(assert) {
            link.labels([{
                markup: [{
                    tagName: 'circle',
                    selector: 'c',
                    groupSelector: 'cr'
                }, {
                    tagName: 'rect',
                    selector: 'r',
                    groupSelector: 'cr'
                }],
                attrs: {
                    root: { rootTest: true },
                    c: { circleTest: true },
                    r: { rectTest: true },
                    cr: { groupTest: true }
                }
            }]);
            var rootNode = linkView.el.querySelector('[root-test]');
            var circleNode = linkView.el.querySelector('[circle-test]');
            var rectNode = linkView.el.querySelector('[rect-test]');
            var group = linkView.el.querySelectorAll('[group-test]');
            assert.ok(rootNode instanceof SVGGElement);
            assert.ok(circleNode instanceof SVGCircleElement);
            assert.ok(rectNode instanceof SVGRectElement);
            assert.equal(group.length, 2);
            assert.equal(group[0], circleNode);
            assert.equal(group[1], rectNode);
        });

        QUnit.test('change label position', function(assert) {

            link.labels([{
                position: { distance: 0.5, offset: 0 },
                attrs: { rect: { x: -10, y: -10, width: 20, height: 20 }}
            }]);

            const Y = 3;

            const linkBBoxBefore = linkView.getNodeBBox(linkView.el);
            assert.deepEqual(linkBBoxBefore.toJSON(), { x: 100, y: 90, width: 100, height: 20 });

            link.label(0, { position: { distance: 0.5, offset: Y }});

            const linkBBoxAfter = linkView.getNodeBBox(linkView.el);
            assert.deepEqual(linkBBoxAfter.toJSON(), { x: 100, y: 90 + Y, width: 100, height: 20 });

            assert.notOk(linkBBoxBefore.equals(linkBBoxAfter));
        });
    });

    QUnit.module('addLabel', function(hooks) {

        QUnit.test('default args', function(assert) {

            linkView.addLabel(100, 100);
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0, offset: 0 }});
            link.removeLabel(0);

            linkView.addLabel(150, 100);
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0.5, offset: 0 }});
            link.removeLabel(0);

            linkView.addLabel(200, 100);
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: 0 }});
            link.removeLabel(0);

            linkView.addLabel(175, 50);
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0.75, offset: -50 }});
            link.removeLabel(0);

            linkView.addLabel(250, 100);
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: 0 }});
            link.removeLabel(0);

            linkView2.addLabel(100, 100);
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 0, y: 0 }}});
            link2.removeLabel(0);

            linkView2.addLabel(150, 50);
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 50, y: -50 }}});
            link2.removeLabel(0);
        });

        QUnit.test('absolute distance', function(assert) {

            linkView.addLabel(100, 100, { absoluteDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0, offset: 0, args: { absoluteDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(150, 100, { absoluteDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 50, offset: 0, args: { absoluteDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(200, 100, { absoluteDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 100, offset: 0, args: { absoluteDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(175, 50, { absoluteDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 75, offset: -50, args: { absoluteDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(250, 100, { absoluteDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 100, offset: 0, args: { absoluteDistance: true }}});
            link.removeLabel(0);

            linkView2.addLabel(100, 100, { absoluteDistance: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { absoluteDistance: true }}});
            link2.removeLabel(0);

            linkView2.addLabel(150, 50, { absoluteDistance: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 50, y: -50 }, args: { absoluteDistance: true }}});
            link2.removeLabel(0);
        });

        QUnit.test('reverse distance', function(assert) {

            linkView.addLabel(100, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: -100, offset: 0, args: { absoluteDistance: true, reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(150, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: -50, offset: 0, args: { absoluteDistance: true, reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(200, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: 0, args: { absoluteDistance: true, reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(175, 50, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: -25, offset: -50, args: { absoluteDistance: true, reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(250, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: 0, args: { absoluteDistance: true, reverseDistance: true }}});
            link.removeLabel(0);

            linkView2.addLabel(100, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true }}});
            link2.removeLabel(0);

            linkView2.addLabel(150, 50, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 1, offset: { x: 50, y: -50 }, args: { absoluteDistance: true, reverseDistance: true }}});
            link2.removeLabel(0);
        });

        QUnit.test('reverse distance without absolute distance (no effect)', function(assert) {

            linkView.addLabel(100, 100, { reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0, offset: 0, args: { reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(150, 100, { reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0.5, offset: 0, args: { reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(200, 100, { reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: 0, args: { reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(175, 50, { reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0.75, offset: -50, args: { reverseDistance: true }}});
            link.removeLabel(0);

            linkView.addLabel(250, 100, { reverseDistance: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: 0, args: { reverseDistance: true }}});
            link.removeLabel(0);

            linkView2.addLabel(100, 100, { reverseDistance: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { reverseDistance: true }}});
            link2.removeLabel(0);

            linkView2.addLabel(150, 50, { reverseDistance: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 50, y: -50 }, args: { reverseDistance: true }}});
            link2.removeLabel(0);
        });

        QUnit.test('absolute offset', function(assert) {

            linkView.addLabel(100, 100, { absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(150, 100, { absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0.5, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(200, 100, { absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(175, 50, { absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 0.75, offset: { x: 0, y: -50 }, args: { absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(250, 100, { absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: { x: 50, y: 0 }, args: { absoluteOffset: true }}});
            link.removeLabel(0);

            linkView2.addLabel(100, 100, { absoluteOffset: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }}});
            link2.removeLabel(0);

            linkView2.addLabel(150, 50, { absoluteOffset: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 0, offset: { x: 50, y: -50 }, args: { absoluteOffset: true }}});
            link2.removeLabel(0);
        });

        QUnit.test('all args', function(assert) {

            linkView.addLabel(100, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: -100, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(150, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: -50, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(200, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(175, 50, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: -25, offset: { x: 0, y: -50 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }}});
            link.removeLabel(0);

            linkView.addLabel(250, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(link.label(0), { position: { angle: 0, distance: 1, offset: { x: 50, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }}});
            link.removeLabel(0);

            linkView2.addLabel(100, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }}});
            link2.removeLabel(0);

            linkView2.addLabel(150, 50, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(link2.label(0), { position: { angle: 0, distance: 1, offset: { x: 50, y: -50 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }}});
            link2.removeLabel(0);
        });
    });

    QUnit.module('addVertex', function(hooks) {

        QUnit.test('add vertex', function(assert) {

            assert.deepEqual(link.vertices(), []);

            linkView.addVertex(150, 100);
            assert.deepEqual(link.vertices(), [{ x: 150, y: 100 }]);

            linkView.addVertex(175, 50);
            assert.deepEqual(link.vertices(), [{ x: 150, y: 100 }, { x: 175, y: 50 }]);

            linkView.addVertex(250, 100);
            assert.deepEqual(link.vertices(), [{ x: 150, y: 100 }, { x: 175, y: 50 }, { x: 250, y: 100 }]);

            linkView.addVertex(150, 50);
            assert.deepEqual(link.vertices(), [{ x: 150, y: 100 }, { x: 150, y: 50 }, { x: 175, y: 50 }, { x: 250, y: 100 }]);
        });
    });

    QUnit.module('findLabelNode', function(hooks) {

        QUnit.test('root', function(assert) {
            link.labels([{ }, { }]);
            assert.equal(linkView.findLabelNode(0).getAttribute('label-idx'), '0');
            assert.equal(linkView.findLabelNode(1).getAttribute('label-idx'), '1');
            assert.equal(linkView.findLabelNode(2), null);
        });

        QUnit.test('by selector', function(assert) {
            link.labels([{ }, { }]);
            var rect0 = linkView.findLabelNode(0, 'rect');
            assert.ok(rect0 instanceof SVGRectElement);
            assert.equal(rect0.parentNode.getAttribute('label-idx'), '0');
            var text1 = linkView.findLabelNode(1, 'text');
            assert.ok(text1 instanceof SVGTextElement);
            assert.equal(text1.parentNode.getAttribute('label-idx'), '1');
            // Edge Cases
            assert.equal(linkView.findLabelNode(1, 'invalid-selector'), null);
            assert.equal(linkView.findLabelNode(2, 'rect'), null);
        });
    });

    QUnit.module('getLabelPosition', function(hooks) {

        QUnit.test('default args', function(assert) {

            var labelPosition;

            labelPosition = linkView.getLabelPosition(100, 100);
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: 0 });

            labelPosition = linkView.getLabelPosition(150, 100);
            assert.deepEqual(labelPosition, { angle: 0, distance: 0.5, offset: 0 });
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(200, 100);
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: 0 });
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(175, 50);
            assert.deepEqual(labelPosition, { angle: 0, distance: 0.75, offset: -50 });
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(250, 100);
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: 0 });
            link.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(100, 100);
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 0, y: 0 }});
            link2.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(150, 50);
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 50, y: -50 }});
            link2.removeLabel(0);
        });

        QUnit.test('absolute distance', function(assert) {

            var labelPosition;

            labelPosition = linkView.getLabelPosition(100, 100, { absoluteDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: 0, args: { absoluteDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(150, 100, { absoluteDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 50, offset: 0, args: { absoluteDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(200, 100, { absoluteDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 100, offset: 0, args: { absoluteDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(175, 50, { absoluteDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 75, offset: -50, args: { absoluteDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(250, 100, { absoluteDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 100, offset: 0, args: { absoluteDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(100, 100, { absoluteDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { absoluteDistance: true }});
            link2.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(150, 50, { absoluteDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 50, y: -50 }, args: { absoluteDistance: true }});
            link2.removeLabel(0);
        });

        QUnit.test('reverse distance', function(assert) {

            var labelPosition;

            labelPosition = linkView.getLabelPosition(100, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: -100, offset: 0, args: { absoluteDistance: true, reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(150, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: -50, offset: 0, args: { absoluteDistance: true, reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(200, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: 0, args: { absoluteDistance: true, reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(175, 50, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: -25, offset: -50, args: { absoluteDistance: true, reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(250, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: 0, args: { absoluteDistance: true, reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(100, 100, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true }});
            link2.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(150, 50, { absoluteDistance: true, reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 50, y: -50 }, args: { absoluteDistance: true, reverseDistance: true }});
            link2.removeLabel(0);
        });

        QUnit.test('reverse distance without absolute distance (no effect)', function(assert) {

            var labelPosition;

            labelPosition = linkView.getLabelPosition(100, 100, { reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: 0, args: { reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(150, 100, { reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0.5, offset: 0, args: { reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(200, 100, { reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: 0, args: { reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(175, 50, { reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0.75, offset: -50, args: { reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(250, 100, { reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: 0, args: { reverseDistance: true }});
            link.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(100, 100, { reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { reverseDistance: true }});
            link2.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(150, 50, { reverseDistance: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 50, y: -50 }, args: { reverseDistance: true }});
            link2.removeLabel(0);
        });

        QUnit.test('absolute offset', function(assert) {

            var labelPosition;

            labelPosition = linkView.getLabelPosition(100, 100, { absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(150, 100, { absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0.5, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(200, 100, { absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(175, 50, { absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0.75, offset: { x: 0, y: -50 }, args: { absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(250, 100, { absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 50, y: 0 }, args: { absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(100, 100, { absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 0, y: 0 }, args: { absoluteOffset: true }});
            link2.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(150, 50, { absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 0, offset: { x: 50, y: -50 }, args: { absoluteOffset: true }});
            link2.removeLabel(0);
        });

        QUnit.test('all args', function(assert) {

            var labelPosition;

            labelPosition = linkView.getLabelPosition(100, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: -100, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(150, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: -50, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(200, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(175, 50, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: -25, offset: { x: 0, y: -50 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView.getLabelPosition(250, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 50, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }});
            link.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(100, 100, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 0, y: 0 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }});
            link2.removeLabel(0);

            labelPosition = linkView2.getLabelPosition(150, 50, { absoluteDistance: true, reverseDistance: true, absoluteOffset: true });
            assert.deepEqual(labelPosition, { angle: 0, distance: 1, offset: { x: 50, y: -50 }, args: { absoluteDistance: true, reverseDistance: true, absoluteOffset: true }});
            link2.removeLabel(0);
        });
    });

    QUnit.module('updateLabelPositions', function() {

        QUnit.test('resolves only the labels\' positions, not the whole labels', function(assert) {

            link.labels([
                { position: 0.25, attrs: { text: { text: 'a' }}},
                { position: { distance: 0.75, offset: 10 }}
            ]);

            var getComputedLabelSpy = sinon.spy(link, 'getComputedLabel');
            var getComputedLabelsSpy = sinon.spy(link, 'getComputedLabels');
            var getComputedLabelPositionSpy = sinon.spy(link, 'getComputedLabelPosition');
            try {
                // Moving an end re-routes the link, and with it moves its labels.
                link.target({ x: 300, y: 100 });

                assert.ok(getComputedLabelSpy.notCalled);
                assert.ok(getComputedLabelsSpy.notCalled);
                assert.ok(getComputedLabelPositionSpy.calledWith(0));
                assert.ok(getComputedLabelPositionSpy.calledWith(1));
            } finally {
                getComputedLabelSpy.restore();
                getComputedLabelsSpy.restore();
                getComputedLabelPositionSpy.restore();
            }

            // Each label is placed at its resolved position on the new route.
            [0, 1].forEach(function(index) {
                var labelNode = linkView.el.querySelector('[label-idx="' + index + '"]');
                var matrix = V(labelNode).transform();
                var coords = linkView.getLabelCoordinates(link.getComputedLabelPosition(index));
                assert.deepEqual({ x: matrix.e, y: matrix.f }, { x: coords.x, y: coords.y }, 'label ' + index);
            });
        });
    });

    QUnit.module('getLabelCoordinates', function(hooks) {

        QUnit.test('invalid position', function(assert) {

            assert.throws(function() {
                linkView.getLabelCoordinates(null);
            }, /invalid label position/);

            assert.throws(function() {
                linkView.getLabelCoordinates({ distance: null });
            }, /invalid label position distance/);

            // A label's own `null` position is kept by `getComputedLabel()` - it isn't
            // replaced by the default position.
            assert.throws(function() {
                link.appendLabel({ position: null });
            }, /invalid label position/);
            link.removeLabel(-1);
        });

        QUnit.test('default', function(assert) {

            var labelCoordinates;

            labelCoordinates = linkView.getLabelCoordinates({ distance: 0, offset: 0 });
            assert.equal(labelCoordinates.toString(), '100@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 0.5, offset: 0 });
            assert.equal(labelCoordinates.toString(), '150@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: 0 });
            assert.equal(labelCoordinates.toString(), '200@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 0.75, offset: -50 });
            assert.equal(labelCoordinates.toString(), '175@50');

            // unreachable region
            /*labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: 0 });
            assert.equal(labelCoordinates.toString(), '250@100');*/

            labelCoordinates = linkView2.getLabelCoordinates({ distance: 0, offset: 0 });
            assert.equal(labelCoordinates.toString(), '100@100');

            // offset coerced to absolute
            /*labelCoordinates = linkView2.getLabelCoordinates({ distance: 0, offset: { x: 50, y: -50 } });
            assert.equal(labelCoordinates.toString(), '150@50');*/
        });

        QUnit.test('absolute', function(assert) {

            var labelCoordinates;

            labelCoordinates = linkView.getLabelCoordinates({ distance: 0, offset: 0 });
            assert.equal(labelCoordinates.toString(), '100@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 50, offset: 0 });
            assert.equal(labelCoordinates.toString(), '150@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 100, offset: 0 });
            assert.equal(labelCoordinates.toString(), '200@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 75, offset: -50 });
            assert.equal(labelCoordinates.toString(), '175@50');

            // unreachable region
            /*labelCoordinates = linkView.getLabelCoordinates({ distance: 100, offset: 0 });
            assert.equal(labelCoordinates.toString(), '250@100');*/

            labelCoordinates = linkView2.getLabelCoordinates({ distance: 0, offset: 0 });
            assert.equal(labelCoordinates.toString(), '100@100');

            // offset coerced to absolute
            /*labelCoordinates = linkView2.getLabelCoordinates({ distance: 0, offset: { x: 50, y: -50 } });
            assert.equal(labelCoordinates.toString(), '150@50');*/
        });

        QUnit.test('reverse absolute', function(assert) {

            var labelCoordinates;

            labelCoordinates = linkView.getLabelCoordinates({ distance: -100, offset: 0 });
            assert.equal(labelCoordinates.toString(), '100@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: -50, offset: 0 });
            assert.equal(labelCoordinates.toString(), '150@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: 0 });
            assert.equal(labelCoordinates.toString(), '200@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: -25, offset: -50 });
            assert.equal(labelCoordinates.toString(), '175@50');

            // unreachable region
            /*labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: 0 });
            assert.equal(labelCoordinates.toString(), '250@100');*/

            labelCoordinates = linkView2.getLabelCoordinates({ distance: 1, offset: 0 });
            assert.equal(labelCoordinates.toString(), '100@100');

            // offset coerced to absolute
            /*labelCoordinates = linkView2.getLabelCoordinates({ distance: 0, offset: { x: 50, y: -50 } });
            assert.equal(labelCoordinates.toString(), '150@50');*/
        });

        QUnit.test('absolute offset', function(assert) {

            var labelCoordinates;

            labelCoordinates = linkView.getLabelCoordinates({ distance: 0, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '100@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 0.5, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '150@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '200@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 0.75, offset: { x: 0, y: -50 }});
            assert.equal(labelCoordinates.toString(), '175@50');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: { x: 50, y: 0 }});
            assert.equal(labelCoordinates.toString(), '250@100');

            labelCoordinates = linkView2.getLabelCoordinates({ distance: 0, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '100@100');

            labelCoordinates = linkView2.getLabelCoordinates({ distance: 0, offset: { x: 50, y: -50 }});
            assert.equal(labelCoordinates.toString(), '150@50');
        });

        QUnit.test('all', function(assert) {

            var labelCoordinates;

            labelCoordinates = linkView.getLabelCoordinates({ distance: -100, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '100@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: -50, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '150@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '200@100');

            labelCoordinates = linkView.getLabelCoordinates({ distance: -25, offset: { x: 0, y: -50 }});
            assert.equal(labelCoordinates.toString(), '175@50');

            labelCoordinates = linkView.getLabelCoordinates({ distance: 1, offset: { x: 50, y: 0 }});
            assert.equal(labelCoordinates.toString(), '250@100');

            labelCoordinates = linkView2.getLabelCoordinates({ distance: 1, offset: { x: 0, y: 0 }});
            assert.equal(labelCoordinates.toString(), '100@100');

            labelCoordinates = linkView2.getLabelCoordinates({ distance: 1, offset: { x: 50, y: -50 }});
            assert.equal(labelCoordinates.toString(), '150@50');
        });
    });

    QUnit.module('getVertexIndex', function(hooks) {

        QUnit.test('get vertex index', function(assert) {

            var vertexIndex;

            vertexIndex = linkView.getVertexIndex(150, 100);
            assert.equal(vertexIndex, 0);
            linkView.addVertex(150, 100);

            vertexIndex = linkView.getVertexIndex(175, 50);
            assert.equal(vertexIndex, 1);
            linkView.addVertex(175, 50);

            vertexIndex = linkView.getVertexIndex(250, 100);
            assert.equal(vertexIndex, 2);
            linkView.addVertex(250, 100);

            vertexIndex = linkView.getVertexIndex(150, 50);
            assert.equal(vertexIndex, 1);
            linkView.addVertex(150, 50);
        });
    });

    QUnit.module('linkAnchors', function() {

        QUnit.test('sanity', function(assert) {
            // Source Anchor
            var sourceAnchor = new g.Point(1, -1);
            var sourceAnchorSpy = joint.linkAnchors.test1 = sinon.spy(function() {
                return sourceAnchor;
            });
            linkView.model.source(link2, {
                anchor: {
                    name: 'test1',
                    args: {
                        testArg1: true
                    }
                }
            });
            assert.ok(sourceAnchorSpy.calledOnce);
            assert.ok(sourceAnchorSpy.calledWithExactly(
                linkView2,
                linkView2.el,
                sinon.match.instanceOf(g.Point),
                sinon.match({ testArg1: true }),
                'source',
                linkView
            ));
            assert.ok(sourceAnchorSpy.calledOn(linkView));
            assert.deepEqual(linkView.sourceBBox.toJSON(), (new g.Rect(sourceAnchor)).toJSON());


            // // Target Anchor
            var targetAnchor = new g.Point(-1, 1);
            var targetAnchorSpy = joint.linkAnchors.test2 = sinon.spy(function() {
                return targetAnchor;
            });
            linkView.model.target(link2, {
                anchor: {
                    name: 'test2',
                    args: {
                        testArg2: true
                    }
                }
            });
            assert.ok(targetAnchorSpy.calledOnce);
            assert.ok(targetAnchorSpy.calledWithExactly(
                linkView2,
                linkView2.el,
                sinon.match.instanceOf(g.Point),
                sinon.match({ testArg2: true }),
                'target',
                linkView
            ));
            assert.ok(targetAnchorSpy.calledOn(linkView));
            assert.deepEqual(linkView.targetBBox.toJSON(), (new g.Rect(targetAnchor)).toJSON());

            // // Changing target updates both anchors
            assert.ok(sourceAnchorSpy.calledTwice);

            // // Source Magnet
            sourceAnchorSpy.resetHistory();
            var sourceMagnetAnchorSpy = joint.anchors.test1 = sinon.spy(function() {
                return sourceAnchor;
            });
            linkView.model.prop('source/magnet', 'line');
            assert.ok(sourceAnchorSpy.notCalled);
            assert.ok(sourceMagnetAnchorSpy.calledWithExactly(
                linkView2,
                linkView2.findNode('line'),
                sinon.match(function(value) {
                    return value instanceof SVGElement;
                }), // requires resolving
                sinon.match({ testArg1: true }),
                'source',
                linkView
            ));
            assert.ok(sourceMagnetAnchorSpy.calledOnce);

            // // Target Magnet
            targetAnchorSpy.resetHistory();
            var targetMagnetAnchorSpy = joint.anchors.test2 = sinon.spy(function() {
                return targetAnchor;
            });
            linkView.model.prop('target/magnet', 'line');
            assert.ok(targetAnchorSpy.notCalled);

            assert.ok(targetMagnetAnchorSpy.calledWithExactly(
                linkView2,
                linkView2.findNode('line'),
                sinon.match.instanceOf(g.Point),
                sinon.match({ testArg2: true }),
                'target',
                linkView
            ));
            assert.ok(targetMagnetAnchorSpy.calledOnce);

            assert.ok(sourceAnchor.equals(linkView.sourceAnchor));
            assert.ok(targetAnchor.equals(linkView.targetAnchor));

            // // Link connected by source to a point does not use anchors
            sourceAnchorSpy.resetHistory();
            sourceMagnetAnchorSpy.resetHistory();
            linkView.model.removeProp('source/id');
            assert.ok(sourceAnchorSpy.notCalled);
            assert.ok(sourceMagnetAnchorSpy.notCalled);

            // Link connected by target to a point does not use anchors
            targetAnchorSpy.resetHistory();
            targetMagnetAnchorSpy.resetHistory();
            linkView.model.removeProp('target/id');
            assert.ok(targetAnchorSpy.notCalled);
            assert.ok(targetMagnetAnchorSpy.notCalled);
        });

        QUnit.test('joint.linkAnchors - source', function(assert) {

            link2.source({ x: 100, y: 100 });
            link2.target({ x: 200, y: 100 });
            link.source({ x: 160, y: 200 });
            // RATIO
            link.target(link2, { anchor: { name: 'connectionRatio', args: { ratio: 0.2 }}});
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 120, y: 100 });
            // LENGTH
            link.target(link2, { anchor: { name: 'connectionLength', args: { length: 40 }}});
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 140, y: 100 });
            // CLOSEST
            link.target(link2, { anchor: { name: 'connectionClosest' }});
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 160, y: 100 });
            // PERPENDICULAR
            link.target(link2, { anchor: { name: 'connectionPerpendicular', args: { fallbackAt: '30%' }}});
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 160, y: 100 });
            link.source({ x: 0, y: 200 });
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 130, y: 100 });
            link.target(link2, { anchor: { name: 'connectionPerpendicular', args: { fallbackAt: 40 }}});
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 140, y: 100 });
            link.removeProp('target/anchor/args');
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 100, y: 100 });
            link2.target({ x: 100, y: 300 });
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 100, y: 200 });
            link.prop('target/anchor/args', { fixedAt: '40%' });
            link.source(link2, { anchor: { name: 'connectionRatio', args: { ratio: 0.9 }}});
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 100, y: 280 });
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 100, y: 280 }); // perpendicular
            link.prop('target/priority', true);
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 100, y: 280 });
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 100, y: 180 }); // fixedAt
            // Multiple intersections
            link2.target({ x: 200, y: 100 });
            link2.vertices([{ x: 100, y: 300 }, { x: 200, y: 300 }]);
            link.source(link2, { anchor: { name: 'connectionPerpendicular' }});
            link.target({ x: 0, y: 150 });
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 100, y: 150 });
        });

        QUnit.test('joint.linkAnchors - target', function(assert) {

            link2.source({ x: 100, y: 100 });
            link2.target({ x: 200, y: 100 });
            link.target({ x: 160, y: 200 });
            // RATIO
            link.source(link2, { anchor: { name: 'connectionRatio', args: { ratio: 0.2 }}});
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 120, y: 100 });
            // LENGTH
            link.source(link2, { anchor: { name: 'connectionLength', args: { length: 40 }}});
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 140, y: 100 });
            // CLOSEST
            link.source(link2, { anchor: { name: 'connectionClosest' }});
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 160, y: 100 });
            // PERPENDICULAR
            link.source(link2, { anchor: { name: 'connectionPerpendicular', args: { fallbackAt: '30%' }}});
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 160, y: 100 });
            link.target({ x: 0, y: 200 });
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 130, y: 100 });
            link.source(link2, { anchor: { name: 'connectionPerpendicular', args: { fallbackAt: 40 }}});
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 140, y: 100 });
            link.removeProp('source/anchor/args');
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 100, y: 100 });
            link2.target({ x: 100, y: 300 });
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 100, y: 200 });
            link.prop('source/anchor/args', { fixedAt: '40%' });
            link.target(link2, { anchor: { name: 'connectionRatio', args: { ratio: 0.9 }}});
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 100, y: 180 }); // fixedAt
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 100, y: 280 });
            link.prop('target/priority', true);
            assert.deepEqual(linkView.sourceAnchor.toJSON(), { x: 100, y: 280 }); // perpendicular
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 100, y: 280 });
            // Multiple intersections
            link2.target({ x: 200, y: 100 });
            link2.vertices([{ x: 100, y: 300 }, { x: 200, y: 300 }]);
            link.target(link2, { anchor: { name: 'connectionPerpendicular' }});
            link.source({ x: 0, y: 150 });
            assert.deepEqual(linkView.targetAnchor.toJSON(), { x: 100, y: 150 });
        });

    });

    QUnit.module('anchors', function(hooks) {

        var r1, r2, rv1, rv2;

        hooks.beforeEach(function() {
            r1 = new joint.shapes.standard.Rectangle();
            r2 = new joint.shapes.standard.Rectangle();
            r1.addTo(paper.model);
            r2.addTo(paper.model);
            rv1 = r1.findView(paper);
            rv2 = r2.findView(paper);
        });

        QUnit.test('sanity', function(assert) {
            // Source Anchor
            var sourceAnchor = new g.Point(1, -1);
            var sourceAnchorSpy = joint.anchors.test1 = sinon.spy(function() {
                return sourceAnchor;
            });
            linkView.model.source(r1, {
                anchor: {
                    name: 'test1',
                    args: {
                        testArg1: true
                    }
                }
            });
            assert.ok(sourceAnchorSpy.calledOnce);
            assert.ok(sourceAnchorSpy.calledWithExactly(
                rv1,
                rv1.el,
                sinon.match.instanceOf(g.Point),
                sinon.match({ testArg1: true }),
                'source',
                linkView
            ));
            assert.ok(sourceAnchorSpy.calledOn(linkView));

            // Target Anchor
            var targetAnchor = new g.Point(-1, 1);
            var targetAnchorSpy = joint.anchors.test2 = sinon.spy(function() {
                return targetAnchor;
            });
            linkView.model.target({
                id: r2.id,
                anchor: { name: 'test2', args: { testArg2: true }}
            });
            assert.ok(targetAnchorSpy.calledOnce);
            assert.ok(targetAnchorSpy.calledWithExactly(
                rv2,
                rv2.el,
                sinon.match.instanceOf(g.Point),
                sinon.match({ testArg2: true }),
                'target',
                linkView
            ));
            assert.ok(targetAnchorSpy.calledOn(linkView));

            // Changing target updates both anchors
            assert.ok(sourceAnchorSpy.calledTwice);

            // Source Magnet
            sourceAnchorSpy.resetHistory();
            linkView.model.prop('source/magnet', 'body');
            assert.ok(sourceAnchorSpy.calledWithExactly(
                rv1,
                rv1.el.querySelector('rect'),
                sinon.match(function(value) {
                    return value instanceof SVGElement;
                }), // requires resolving
                sinon.match({ testArg1: true }),
                'source',
                linkView
            ));

            // Target Magnet
            targetAnchorSpy.resetHistory();
            linkView.model.prop('target/magnet', 'body');
            assert.ok(targetAnchorSpy.calledWithExactly(
                rv2,
                rv2.el.querySelector('rect'),
                sinon.match.instanceOf(g.Point),
                sinon.match({ testArg2: true }),
                'target',
                linkView
            ));

            assert.ok(sourceAnchor.equals(linkView.sourceAnchor));
            assert.ok(targetAnchor.equals(linkView.targetAnchor));

            // Link connected by source to a point does not use anchors
            sourceAnchorSpy.resetHistory();
            linkView.model.removeProp('source/id');
            assert.ok(sourceAnchorSpy.notCalled);

            // Link connected by target to a point does not use anchors
            targetAnchorSpy.resetHistory();
            linkView.model.removeProp('target/id');
            assert.ok(targetAnchorSpy.notCalled);
        });

        QUnit.module('snapToGrid', function(hooks) {

            hooks.beforeEach(function() {
                paper.options.gridSize = 10;
                r1.position(5, 0);
                r1.size(100, 70);
            });

            function getAnchor(name, args) {
                linkView.model.source(r1, { anchor: { name, args }});
                return linkView.sourceAnchor.toString();
            }

            [false, true].forEach(function(useModelGeometry) {

                QUnit.test(`snaps along the side (useModelGeometry: ${useModelGeometry})`, function(assert) {
                    const args = { useModelGeometry, snapToGrid: true };
                    assert.equal(getAnchor('topLeft', { ...args, dy: '25%' }), '5@20', 'left side');
                    assert.equal(getAnchor('topLeft', { ...args, dx: '100%', dy: '25%' }), '105@20', 'right side');
                    assert.equal(getAnchor('topLeft', { ...args, dx: '37%' }), '40@0', 'top side');
                    assert.equal(getAnchor('bottomRight', { ...args, dx: -33 }), '70@70', 'bottom side');
                    assert.equal(getAnchor('right', args), '105@40', 'middle of a side');
                    assert.equal(getAnchor('topLeft', args), '5@0', 'corner');
                    assert.equal(getAnchor('topLeft', { ...args, dx: 28, dy: 33 }), '30@30', 'inside');
                });
            });

            QUnit.test('is off by default', function(assert) {
                assert.equal(getAnchor('topLeft', { dy: 17 }), '5@17');
                assert.equal(getAnchor('topLeft', { dy: 17, snapToGrid: false }), '5@17');
                assert.equal(getAnchor('topLeft', { dy: 17, snapToGrid: 0 }), '5@17');
            });

            QUnit.test('accepts a grid size', function(assert) {
                assert.equal(getAnchor('topLeft', { dy: 17, snapToGrid: 25 }), '5@25');
            });

            QUnit.test('keeps an offset outside of the element', function(assert) {
                assert.equal(getAnchor('right', { dx: 13, snapToGrid: true }), '118@40');
            });

            QUnit.test('does not leave the element', function(assert) {
                r1.position(4, 0);
                assert.equal(getAnchor('topLeft', { dx: 0.5, snapToGrid: true }), '10@0', 'start of the side');
                r1.position(6, 0);
                assert.equal(getAnchor('topLeft', { dx: 99.5, snapToGrid: true }), '100@0', 'end of the side');
                r1.position(5, 12);
                r1.size(100, 6);
                assert.equal(getAnchor('topLeft', { dy: 2, snapToGrid: true }), '5@14', 'no grid line on the side');
            });

            QUnit.test('stays on the grid when the element is resized', function(assert) {
                getAnchor('topLeft', { dy: '25%', snapToGrid: true });
                r1.size(100, 110);
                assert.equal(linkView.sourceAnchor.toString(), '5@30');
            });

            QUnit.test('rotated element', function(assert) {
                // rotated by 90 degrees, the bbox is (20, -15, 70, 100)
                r1.rotate(90, true);
                assert.equal(getAnchor('topLeft', { dy: '25%', snapToGrid: true }), '20@10', 'rotate: false');
                assert.equal(getAnchor('topLeft', { dy: '25%', rotate: true, snapToGrid: true }), '70@-15', 'rotate: true, 90');
                r1.rotate(180, true);
                assert.equal(getAnchor('topLeft', { dy: '25%', rotate: true, snapToGrid: true }), '105@50', 'rotate: true, 180');
                r1.rotate(30, true);
                const args = { dy: '25%', rotate: true };
                assert.equal(getAnchor('topLeft', { ...args, snapToGrid: true }), getAnchor('topLeft', args), 'rotate: true, 30');
            });

            QUnit.test('rotated element with the edges on the grid', function(assert) {
                // The edges of the rotated bbox are off the grid by a rounding error.
                r1.position(0, 0);
                r1.size(100, 60);
                const args = { dy: 3, rotate: true, snapToGrid: 20 };
                r1.rotate(180, true);
                assert.equal(getAnchor('topLeft', args), '100@60', '180');
                r1.rotate(270, true);
                assert.equal(getAnchor('topLeft', args), '20@80', '270');
            });

            QUnit.test('port', function(assert) {
                r1.prop('ports/groups/g1', {
                    position: { name: 'absolute', args: { x: 0, y: 28 }},
                    size: { width: 20, height: 30 }
                });
                r1.addPort({ id: 'p1', group: 'g1' });
                // the bbox of the port is (-5, 13, 20, 30)
                linkView.model.source({
                    id: r1.id,
                    port: 'p1',
                    anchor: { name: 'left', args: { useModelGeometry: true, snapToGrid: true }}
                });
                assert.equal(linkView.sourceAnchor.toString(), '-5@30');
            });
        });
    });

    QUnit.module('connectionPoints', function() {

        var r1, r2, rv1, rv2;

        hooks.beforeEach(function() {
            r1 = new joint.shapes.standard.Rectangle();
            r2 = new joint.shapes.standard.Rectangle();
            r1.addTo(paper.model);
            r2.addTo(paper.model);
            rv1 = r1.findView(paper);
            rv2 = r2.findView(paper);
        });

        QUnit.test('sanity', function(assert) {
            // Source connectionPoint
            var sourcePoint = new g.Point(1, -1);
            var sourceConnectionPointSpy = joint.connectionPoints.test1 = sinon.spy(function() {
                return sourcePoint;
            });
            linkView.model.source(r1, {
                connectionPoint: {
                    name: 'test1',
                    args: {
                        testArg1: true
                    }
                }
            });
            assert.ok(sourceConnectionPointSpy.calledOnce);
            assert.ok(sourceConnectionPointSpy.calledWithExactly(
                sinon.match.instanceOf(g.Line),
                rv1,
                rv1.el,
                sinon.match({ testArg1: true }),
                'source',
                linkView
            ));
            assert.ok(sourceConnectionPointSpy.calledOn(linkView));
            // Target connectionPoint
            var targetPoint = new g.Point(-1, 1);
            var targetConnectionPointSpy = joint.connectionPoints.test2 = sinon.spy(function() {
                return targetPoint;
            });
            linkView.model.target({
                id: r2.id,
                connectionPoint: { name: 'test2', args: { testArg2: true }}
            });
            assert.ok(targetConnectionPointSpy.calledOnce);
            assert.ok(targetConnectionPointSpy.calledWithExactly(
                sinon.match.instanceOf(g.Line),
                rv2,
                rv2.el,
                sinon.match({ testArg2: true }),
                'target',
                linkView
            ));
            assert.ok(targetConnectionPointSpy.calledOn(linkView));

            // Changing target updates both connectionPoints
            assert.ok(sourceConnectionPointSpy.calledTwice);

            // Source Magnet
            sourceConnectionPointSpy.resetHistory();
            linkView.model.prop('source/magnet', 'body');
            assert.ok(sourceConnectionPointSpy.calledWithExactly(
                sinon.match.instanceOf(g.Line),
                rv1,
                rv1.el.querySelector('rect'),
                sinon.match({ testArg1: true }),
                'source',
                linkView
            ));

            // Target Magnet
            targetConnectionPointSpy.resetHistory();
            linkView.model.prop('target/magnet', 'body');
            assert.ok(targetConnectionPointSpy.calledWithExactly(
                sinon.match.instanceOf(g.Line),
                rv2,
                rv2.el.querySelector('rect'),
                sinon.match({ testArg2: true }),
                'target',
                linkView
            ));

            assert.ok(sourcePoint.equals(linkView.sourcePoint));
            assert.ok(targetPoint.equals(linkView.targetPoint));

            // Link connected by source to a point does not use connectionPoints
            sourceConnectionPointSpy.resetHistory();
            linkView.model.removeProp('source/id');
            assert.ok(sourceConnectionPointSpy.notCalled);

            // Link connected by target to a point does not use connectionPoints
            targetConnectionPointSpy.resetHistory();
            linkView.model.removeProp('target/id');
            assert.ok(targetConnectionPointSpy.notCalled);
        });
    });

    QUnit.module('connectionStrategy', function(hooks) {

        var r1, rv1;

        hooks.beforeEach(function() {
            r1 = new joint.shapes.standard.Rectangle();
            r1.addTo(paper.model);
            rv1 = r1.findView(paper);
        });

        QUnit.test('sanity', function(assert) {

            var strategySpy = paper.options.connectionStrategy = sinon.spy(function(end) {
                end.test = true;
            });

            // Source
            simulate.dragLinkView(linkView, 'source', { targetEl: rv1.el, x: 50, y: 50 });

            assert.ok(strategySpy.calledOnce);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: r1.id }),
                rv1,
                rv1.el,
                sinon.match(function(coords) { return coords.equals(new g.Point(50, 50)); }),
                linkView.model,
                'source',
                paper
            ));
            assert.ok(strategySpy.calledOn(paper));
            assert.equal(linkView.model.attributes.source.test, true);

            // Target
            simulate.dragLinkView(linkView, 'target', { targetEl: rv1.el, x: 40, y: 40 });

            assert.ok(strategySpy.calledTwice);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: r1.id }),
                rv1,
                rv1.el,
                sinon.match(function(coords) { return coords.equals(new g.Point(40, 40)); }),
                linkView.model,
                'target',
                paper
            ));
            assert.ok(strategySpy.alwaysCalledOn(paper));
            assert.equal(linkView.model.attributes.target.test, true);
        });

        QUnit.test('pinRelative', function(assert) {

            r1.size(100, 45);

            var size = r1.size();
            var end;

            end = {};
            joint.connectionStrategies.pinRelative(end, rv1, rv1.el, new g.Point({ x: 0, y: 0 }));
            assert.equal(end.anchor.args.dx, '0%');
            assert.equal(end.anchor.args.dy, '0%');

            end = {};
            joint.connectionStrategies.pinRelative(end, rv1, rv1.el, new g.Point({ x: size.width, y: size.height }));
            assert.equal(end.anchor.args.dx, '100%');
            assert.equal(end.anchor.args.dy, '100%');

            end = {};
            joint.connectionStrategies.pinRelative(end, rv1, rv1.el, new g.Point({ x: size.width / 2, y: size.height / 2 }));
            assert.equal(end.anchor.args.dx, '50%');
            assert.equal(end.anchor.args.dy, '50%');

            joint.connectionStrategies.pinRelative(end, rv1, rv1.el, new g.Point({ x: 13.1 }));
            assert.equal(end.anchor.args.dx, '13.1%');

            joint.connectionStrategies.pinRelative(end, rv1, rv1.el, new g.Point({ x: 13.12 }));
            assert.equal(end.anchor.args.dx, '13.12%');

            joint.connectionStrategies.pinRelative(end, rv1, rv1.el, new g.Point({ x: 13.123 }));
            assert.equal(end.anchor.args.dx, '13.123%');

            joint.connectionStrategies.pinRelative(end, rv1, rv1.el, new g.Point({ x: 13.1234 }));
            assert.equal(end.anchor.args.dx, '13.123%');
        });

        QUnit.module('pin()', function() {

            QUnit.test('defaults to absolute offsets of the rendered magnet', function(assert) {

                r1.position(0, 0);
                r1.size(100, 50);
                const end = {};
                joint.connectionStrategies.pin()(end, rv1, rv1.el, new g.Point(30, 20));
                assert.deepEqual(end.anchor, {
                    name: 'topLeft',
                    args: { dx: 30, dy: 20, rotate: true }
                });
            });

            QUnit.test('relative', function(assert) {

                r1.position(0, 0);
                r1.size(100, 50);
                const end = {};
                joint.connectionStrategies.pin({ relative: true })(end, rv1, rv1.el, new g.Point(30, 20));
                assert.equal(end.anchor.args.dx, '30%');
                assert.equal(end.anchor.args.dy, '40%');
            });

            QUnit.test('reads the options once, when the strategy is created', function(assert) {

                r1.position(0, 0);
                r1.size(100, 50);
                const opt = { relative: true };
                const strategy = joint.connectionStrategies.pin(opt);
                opt.relative = false;
                opt.clamp = true;
                const end = {};
                strategy(end, rv1, rv1.el, new g.Point(130, 20));
                assert.equal(end.anchor.args.dx, '130%');
            });

            QUnit.test('does not modify the coordinates passed in', function(assert) {

                r1.position(0, 0);
                r1.size(100, 50);
                r1.rotate(45);
                const coords = new g.Point(30, 20);
                joint.connectionStrategies.pin()({}, rv1, rv1.el, coords);
                assert.ok(coords.equals(new g.Point(30, 20)));
            });

            QUnit.test('clamp', function(assert) {

                r1.position(0, 0);
                r1.size(100, 50);
                let end;

                end = {};
                joint.connectionStrategies.pin({ relative: true })(end, rv1, rv1.el, new g.Point(-10, 60));
                assert.equal(end.anchor.args.dx, '-10%');
                assert.equal(end.anchor.args.dy, '120%');

                end = {};
                joint.connectionStrategies.pin({ relative: true, clamp: true })(end, rv1, rv1.el, new g.Point(-10, 60));
                assert.equal(end.anchor.args.dx, '0%');
                assert.equal(end.anchor.args.dy, '100%');

                end = {};
                joint.connectionStrategies.pin({ clamp: true })(end, rv1, rv1.el, new g.Point(130, -5));
                assert.equal(end.anchor.args.dx, 100);
                assert.equal(end.anchor.args.dy, 0);
            });

            QUnit.test('useModelGeometry measures the model, not the magnet', function(assert) {

                r1.position(0, 0);
                r1.size(100, 50);
                r1.attr('label/text', 'label');
                const labelNode = rv1.findNode('label');
                let end;

                end = {};
                joint.connectionStrategies.pin({ relative: true })(end, rv1, labelNode, new g.Point(30, 20));
                assert.notEqual(end.anchor.args.dx, '30%', 'the offsets are relative to the label');

                end = {};
                joint.connectionStrategies.pin({ relative: true, useModelGeometry: true })(end, rv1, labelNode, new g.Point(30, 20));
                assert.deepEqual(end.anchor, {
                    name: 'topLeft',
                    args: { dx: '30%', dy: '40%', rotate: true, useModelGeometry: true }
                });
            });

            QUnit.test('useModelGeometry measures the port', function(assert) {

                r1.position(0, 0);
                r1.size(100, 50);
                r1.addPort({ id: 'p1', group: 'g1' }, { silent: true });
                r1.prop('ports/groups/g1', {
                    position: { name: 'absolute', args: { x: 50, y: 0 }},
                    size: { width: 20, height: 10 },
                    attrs: { portBody: { magnet: true, width: 'calc(w)', height: 'calc(h)' }},
                    markup: [{ tagName: 'rect', selector: 'portBody' }]
                });
                // the port is centered at (50, 0): its bbox is (40, -5, 20, 10)
                const end = { id: r1.id, port: 'p1' };
                joint.connectionStrategies.pin({ relative: true, useModelGeometry: true })(end, rv1, rv1.findPortNode('p1'), new g.Point(45, 0));
                assert.equal(end.anchor.args.dx, '25%');
                assert.equal(end.anchor.args.dy, '50%');
            });

            QUnit.test('snapToGrid', function(assert) {

                paper.options.gridSize = 10;
                r1.position(0, 0);
                r1.size(100, 50);
                const coords = new g.Point(100, 23);
                [[true, '100@20'], [15, '100@30']].forEach(function([snapToGrid, expected]) {
                    const end = { id: r1.id };
                    joint.connectionStrategies.pin({ snapToGrid })(end, rv1, rv1.el, coords);
                    assert.deepEqual(end.anchor.args, { dx: 100, dy: 23, rotate: true, snapToGrid });
                    linkView.model.target(end);
                    assert.equal(linkView.targetAnchor.toString(), expected);
                });
            });

            [false, true].forEach(function(useModelGeometry) {

                QUnit.test(`the anchor resolves to the dropped point on a rotated element (useModelGeometry: ${useModelGeometry})`, function(assert) {

                    r1.position(100, 100);
                    r1.size(100, 50);
                    r1.rotate(30);
                    const coords = new g.Point(150, 140);
                    [false, true].forEach(function(relative) {
                        const end = rv1.getLinkEnd(rv1.el, coords.x, coords.y, linkView.model, 'target');
                        joint.connectionStrategies.pin({ relative, useModelGeometry })(end, rv1, rv1.el, coords);
                        linkView.model.target(end);
                        assert.ok(linkView.targetAnchor.round(6).equals(coords), `relative: ${relative}`);
                    });
                });
            });
        });

        QUnit.test('with snapLinks=true', function(assert) {

            var data;
            var strategySpy = paper.options.connectionStrategy = sinon.spy();
            paper.options.snapLinks = { radius: 1000 };
            r1.translate(10,0);
            // Source
            data = {};
            simulate.dragLinkView(linkView, 'source', { data });
            // the first move
            linkView.pointermove({
                target: rv1.el,
                type: 'mousemove',
                data: data
            }, 50, 50);
            assert.equal(strategySpy.callCount, 1);
            linkView.pointermove({
                target: rv1.el,
                type: 'mousemove',
                data: data
            }, 50, 50);
            assert.equal(strategySpy.callCount, 1);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: r1.id }),
                rv1,
                rv1.el,
                sinon.match(function(coords) { return coords.equals(new g.Point(50, 50)); }),
                linkView.model,
                'source',
                paper
            ));
            // change coordinates
            strategySpy.resetHistory();
            linkView.pointermove({
                target: rv1.el,
                type: 'mousemove',
                data: data
            }, 51, 51);
            assert.equal(strategySpy.callCount, 1);
            linkView.pointermove({
                target: rv1.el,
                type: 'mousemove',
                data: data
            }, 51, 51);
            assert.equal(strategySpy.callCount, 1);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: r1.id }),
                rv1,
                rv1.el,
                sinon.match(function(coords) { return coords.equals(new g.Point(51, 51)); }),
                linkView.model,
                'source',
                paper
            ));
            // change magnet
            strategySpy.resetHistory();
            r1.attr('label', {
                magnet: true,
                refX: 10 // move the label closer to the pointer at 51,51
            });
            linkView.pointermove({
                target: rv1.el,
                type: 'mousemove',
                data: data
            }, 51, 51);
            assert.equal(strategySpy.callCount, 1);
            linkView.pointermove({
                target: rv1.el,
                type: 'mousemove',
                data: data
            }, 51, 51);
            assert.equal(strategySpy.callCount, 1);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: r1.id }),
                rv1,
                rv1.el.querySelector('text'),
                sinon.match(function(coords) { return coords.equals(new g.Point(51, 51)); }),
                linkView.model,
                'source',
                paper
            ));
        });

        QUnit.test('with snapLinks=true - link to link snapping', function(assert) {

            paper.model.resetCells([link, link2]);
            paper.options.validateConnection = () => true;
            const data = {};
            const strategySpy = paper.options.connectionStrategy = sinon.spy();
            paper.options.snapLinks = { radius: 40 };

            const linkView = link.findView(paper);
            const linkView2 = link2.findView(paper);

            simulate.dragLinkView(linkView2, 'source', { data });
            // the move
            linkView2.pointermove({
                target: linkView,
                action: 'arrowhead-move',
                data: data
            }, 120, 120);

            assert.equal(strategySpy.callCount, 1);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: link.id }),
                linkView,
                linkView.el,
                sinon.match(function(coords) { return coords.equals(new g.Point(120, 120)); }),
                link2,
                'source',
                paper
            ));
            assert.equal(link2.get('source').id, link.id);
        });

        QUnit.test('with snapLinks=true - magnet priority over element/link', function(assert) {

            const rect = new joint.shapes.standard.Rectangle({
                position: { x: 160, y: 80 },
                size: { width: 40, height: 40 },
                ports: {
                    groups: {
                        left: {
                            attrs: {
                                circle: {
                                    r: 10,
                                    magnet: true,
                                }
                            }
                        }
                    }
                }
            });

            rect.addPort({
                group: 'left',
                id: 'rect-port-left'
            });

            paper.model.resetCells([link, rect]);

            paper.options.validateConnection = () => true;
            const data = {};
            const strategySpy = paper.options.connectionStrategy = sinon.spy();
            paper.options.snapLinks = { radius: 100 };

            const linkView = link.findView(paper);
            const rectView = rect.findView(paper);

            simulate.dragLinkView(linkView, 'source', { data });

            // Move pointer near both the first link and the rectangle magnet; the link path is closer
            // (distance smaller) but rectangle magnet should win due to higher priority.
            linkView.pointermove({
                target: rectView.el,
                action: 'arrowhead-move',
                data
            }, 170, 100);

            assert.equal(strategySpy.callCount, 1, 'connectionStrategy called once');
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: rect.id }), // The snapped element should be the rectangle
                rectView,
                rectView.el.querySelector('[magnet]'),
                sinon.match.any,
                link,
                'source',
                paper
            ), 'snapped to magnet');
            assert.equal(link.source().id, rect.id, 'link attached to magnet');
        });

        QUnit.test('with snapLinks=true - does not snap to magnet outside of snap radius', function(assert) {

            const rect = new joint.shapes.standard.Rectangle({
                position: { x: 100, y: 0 },
                size: { width: 100, height: 40 },
                attrs: {
                    root: {
                        magnet: false // doesn't snap to rectangle itself
                    }
                },
                ports: {
                    groups: {
                        left: {
                            attrs: {
                                circle: {
                                    r: 10,
                                    magnet: true,
                                }
                            }
                        }
                    }
                }
            });

            rect.addPort({
                group: 'left',
                id: 'port-left'
            });

            paper.model.resetCells([link, rect]);

            paper.options.validateConnection = () => true;
            const data = {};
            const strategySpy = paper.options.connectionStrategy = sinon.spy();
            paper.options.snapLinks = { radius: 50 };

            const linkView = link.findView(paper);
            const rectView = rect.findView(paper);

            simulate.dragLinkView(linkView, 'target', { data });

            // Move pointer just outside of the radius of the magnet
            // but inside the radius of the rectangle
            linkView.pointermove({
                target: rectView.el,
                action: 'arrowhead-move',
                data
            }, 161, 20);

            assert.equal(strategySpy.callCount, 0, 'Link did not snap to the magnet, since it was outside of the radius of the magnet');

            // Move pointer inside the search radius of the magnet
            linkView.pointermove({
                target: rectView.el,
                action: 'arrowhead-move',
                data
            }, 160, 20);

            assert.equal(strategySpy.callCount, 1, 'Link snapped to the magnet');
            assert.equal(link.target().id, rect.id, 'Link attached to the rectangle magnet');
            assert.equal(link.target().port, 'port-left', 'Link attached to the rectangle magnet');
        });

        QUnit.test('snapLinks=true - overlapping magnets', function(assert) {

            const rect = new joint.shapes.standard.Rectangle({
                position: { x: 100, y: 0 },
                size: { width: 100, height: 40 },
                attrs: {
                    root: {
                        magnet: false // doesn't snap to rectangle itself
                    }
                },
                ports: {
                    groups: {
                        small: {
                            position: {
                                name: 'absolute',
                                args: {
                                    x: 25,
                                    y: 20
                                }
                            },
                            attrs: {
                                circle: {
                                    r: 25,
                                    magnet: true,
                                }
                            }
                        },
                        big: {
                            position: {
                                name: 'absolute',
                                args: {
                                    x: 0,
                                    y: 20
                                }
                            },
                            attrs: {
                                circle: {
                                    r: 50,
                                    magnet: true,
                                }
                            }
                        }
                    }
                }
            });

            rect.addPort({
                group: 'big',
                id: 'port-big'
            });

            rect.addPort({
                group: 'small',
                id: 'port-small'
            });

            paper.model.resetCells([link, rect]);

            paper.options.validateConnection = () => true;
            const data = {};
            const strategySpy = paper.options.connectionStrategy = sinon.spy();
            paper.options.snapLinks = { radius: 50 };

            const linkView = link.findView(paper);
            const rectView = rect.findView(paper);

            simulate.dragLinkView(linkView, 'target', { data });

            // Move pointer inside the `big` magnet
            linkView.pointermove({
                target: rectView.el,
                action: 'arrowhead-move',
                data
            }, 99, 20);

            assert.equal(strategySpy.callCount, 1);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: rect.id }),
                rectView,
                rectView.el.querySelector('[magnet]'),
                sinon.match.any,
                link,
                'target',
                paper
            ), 'snapped to big magnet');

            assert.equal(link.target().id, rect.id, 'link attached to magnet');
            assert.equal(link.target().port, 'port-big', 'link attached to magnet');

            // Move pointer inside the `small` magnet
            linkView.pointermove({
                target: rectView.el,
                action: 'arrowhead-move',
                data
            }, 100, 20);

            assert.equal(strategySpy.callCount, 2);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: rect.id }),
                rectView,
                rectView.el.querySelector('[magnet]'),
                sinon.match.any,
                link,
                'target',
                paper
            ), 'snapped to small magnet');

            assert.equal(link.target().id, rect.id, 'link attached to magnet');
            assert.equal(link.target().port, 'port-small', 'link attached to magnet');
        });

        QUnit.test('snapLinks=true - respecting priority in embedded cells when distance to center is 0', function(assert) {

            const container = new joint.shapes.standard.Rectangle({
                size: {
                    width: 400,
                    height: 400
                }
            });

            const child = new joint.shapes.standard.Rectangle({
                size: {
                    width: 100,
                    height: 100
                },
                position: {
                    x: 150,
                    y: 150
                }
            });

            const link = new joint.shapes.standard.Link({
                source: { x: 0, y: 500 },
                target: { x: 100, y: 500 }
            });

            container.embed(child);

            paper.model.resetCells([container, child, link]);

            const linkView = link.findView(paper);
            const childView = child.findView(paper);

            paper.options.validateConnection = () => true;
            paper.options.snapLinks = { radius: 50 };
            const data = {};
            const strategySpy = paper.options.connectionStrategy = sinon.spy();

            simulate.dragLinkView(linkView, 'target', { data });

            const center = container.getCenter();

            linkView.pointermove({
                target: childView.el,
                action: 'arrowhead-move',
                data
            }, center.x, center.y);

            assert.equal(strategySpy.callCount, 1);
            assert.ok(strategySpy.calledWithExactly(
                sinon.match({ id: child.id }),
                childView,
                childView.el,
                sinon.match.any,
                link,
                'target',
                paper
            ), 'snapped to embedded element');

            assert.equal(link.target().id, child.id, 'link attached to embedded element');
        });

        QUnit.test('with snapLinksSelf=true', function(assert) {

            var data;
            paper.options.snapLinksSelf = { radius: 40 };
            // Source
            data = {};
            simulate.dragLinkView(linkView, 'source', { data });
            // the move
            linkView.pointermove({
                target: paper,
                type: 'mousemove',
                data: data
            }, 50, 70);

            assert.equal(linkView.model.get('source').x, 50);
            assert.equal(linkView.model.get('source').y, 100);
        });

        QUnit.test('snapToPoints test', function(assert) {

            var snapPoint = { x: 0, y: 0 };
            var points = [
                { x: 20, y: 30 },
                { x: 100, y: 100 }
            ];

            var result = linkView._snapToPoints(snapPoint, points, 10);
            assert.deepEqual(result, snapPoint);

            result = linkView._snapToPoints(snapPoint, points, 25);
            assert.deepEqual(result, { x: 20, y: 0 });

            result = linkView._snapToPoints(snapPoint, points, 40);
            assert.deepEqual(result, { x: 20, y: 30 });

            points = [
                { x: 100, y: 30 },
                { x: 100, y: 100 }
            ];
            result = linkView._snapToPoints(snapPoint, points, 40);
            assert.deepEqual(result, { x: 0, y: 30 });
        });
    });

    QUnit.module('linkTools', function(hooks) {

        QUnit.module('joint.dia.ToolView', function() {

            QUnit.test('sanity', function(assert) {
                assert.ok(joint.dia.ToolView);
            });

            QUnit.test('visibility', function(assert) {
                var toolView = new joint.dia.ToolView();
                toolView.hide();
                assert.notOk(toolView.isVisible());
                toolView.show();
                assert.ok(toolView.isVisible());
            });
        });

        QUnit.module('joint.dia.ToolsView', function() {

            QUnit.test('sanity', function(assert) {
                assert.ok(joint.dia.ToolsView);
            });

            QUnit.test('name', function(assert) {

                var toolView = new joint.dia.ToolView();
                var toolsView = new joint.dia.ToolsView({
                    name: 'testName',
                    tools: [toolView]
                });

                assert.equal(toolsView.getName(), 'testName');
            });

            QUnit.test('focus(), blur()', function(assert) {

                var toolView1 = new joint.dia.ToolView();
                var toolView2 = new joint.dia.ToolView();
                var toolsView = new joint.dia.ToolsView({
                    tools: [toolView1, toolView2]
                });

                linkView.addTools(toolsView);

                assert.ok(toolView1.isVisible());
                assert.ok(toolView2.isVisible());
                toolsView.focusTool(toolView1);
                assert.ok(toolView1.isVisible());
                assert.notOk(toolView2.isVisible());
                toolsView.blurTool(toolView1);
                assert.ok(toolView1.isVisible());
                assert.ok(toolView2.isVisible());
            });
        });

        QUnit.test('addTools(), removeTools()', function(assert) {

            assert.ok(paper.tools instanceof SVGElement);
            assert.ok(V(paper.svg).contains(paper.tools));

            var toolView = new joint.dia.ToolView();
            var toolsView = new joint.dia.ToolsView({
                tools: [toolView]
            });

            linkView.addTools(toolsView);
            assert.ok(V(paper.tools).contains(toolsView.el));
            assert.ok(toolsView.vel.contains(toolView.el));
            assert.equal(paper.findView(toolView.el), linkView);

            linkView.removeTools();
            assert.notOk(V(paper.svg).contains(toolsView.el));
        });

        QUnit.test('hasTools()', function(assert) {

            var toolView = new joint.dia.ToolView();
            var toolsView = new joint.dia.ToolsView({
                name: 'testName',
                tools: [toolView]
            });

            assert.notOk(linkView.hasTools());
            linkView.addTools(toolsView);
            assert.ok(linkView.hasTools());
            assert.ok(linkView.hasTools('testName'));
            assert.notOk(linkView.hasTools('badName'));
        });

        QUnit.module('events', function(hooks) {

            var toolView1, toolsView1, toolView2, toolsView2;

            hooks.beforeEach(function() {

                toolView1 = new joint.dia.ToolView();
                toolsView1 = new joint.dia.ToolsView({
                    tools: [toolView1]
                });

                toolView2 = new joint.dia.ToolView();
                toolsView2 = new joint.dia.ToolsView({
                    tools: [toolView2]
                });

                linkView.addTools(toolsView1);
                linkView2.addTools(toolsView2);
            });

            QUnit.test('tools:event -> remove', function(assert) {
                paper.trigger('tools:event', 'remove');
                assert.notOk(linkView.hasTools());
                assert.notOk(linkView2.hasTools());
            });

            QUnit.test('tools:event -> show', function(assert) {
                paper.trigger('tools:event', 'hide');
                assert.notOk(toolView1.isVisible());
                assert.notOk(toolView2.isVisible());
            });

            QUnit.test('tools:event -> hide', function(assert) {
                toolsView1.hide();
                toolsView2.hide();
                paper.trigger('tools:event', 'show');
                assert.ok(toolView1.isVisible());
                assert.ok(toolView2.isVisible());
            });
        });
    });

    QUnit.module('link:connect', function(hooks) {

        ['source', 'target'].forEach(function(end) {

            QUnit.test(`it updates correctly when the ${end} element size changes during reconnecting`, function(assert) {
                const done  = assert.async();
                const { model: graph } = paper;
                const rect = new joint.shapes.standard.Rectangle({
                    position: { x: 2, y: 3 },
                    size: { width: 5, height: 7 },
                });
                const rectView = rect.addTo(graph).findView(paper);
                // Do not let any highlighter to request an update
                paper.options.highlighting = false;
                paper.options.async = true;
                paper.unfreeze();
                paper.on({
                    'render:done': (stats) => {
                        if (paper.hasScheduledUpdates()) {
                            // Wait for the next render:done event. This is the synchronous
                            // element view size update caused by the `checkMouseleave` method.
                            return;
                        }
                        // The link is connected to the center of the resized rectangle.
                        assert.ok(linkView.getEndAnchor(end).equals(rect.getBBox().center()));
                        done();
                    },
                    'link:connect': () => {
                        // Resize the rectangle just after the link is connected.
                        rect.resize(11, 13);
                    }
                });
                const evt = {};
                linkView.startArrowheadMove(end);
                evt.target = paper.el;
                linkView.pointermove(evt, 0, 0);
                evt.target = rectView.el;
                linkView.pointermove(evt, 0, 0);
                linkView.pointerup(evt, 0, 0);
            });
        });
    });

    QUnit.module('getEndMagnet()', function(hooks) {

        var r1, r2, rv1, rv2;

        hooks.beforeEach(function() {
            r1 = new joint.shapes.standard.Rectangle();
            r2 = new joint.shapes.standard.Rectangle();
            r1.addTo(paper.model);
            r2.addTo(paper.model);
            rv1 = r1.findView(paper);
            rv2 = r2.findView(paper);
        });

        QUnit.test('sanity', function(assert) {
            assert.equal(linkView.getEndMagnet('source'), null);
            assert.equal(linkView.getEndMagnet('target'), null);
            link.source(r1);
            assert.equal(linkView.getEndMagnet('source'), rv1.el);
            assert.equal(linkView.getEndMagnet('target'), null);
            link.target(r2);
            assert.equal(linkView.getEndMagnet('source'), rv1.el);
            assert.equal(linkView.getEndMagnet('target'), rv2.el);
        });

        QUnit.test('returns correct magnet element', function(assert) {

            // Note: legacyMode is set on paper initialization.
            // We need to set it to `false` here manually.
            paper.legacyMode = false;
            paper.options.viewManagement = {
                lazyInitialize: false,
                disposeHidden: true
            };

            paper.options.cellVisibility = () => true; // disable viewport

            ['source', 'target'].forEach(function(end) {
                const rv1a = r1.findView(paper);
                linkView.model.set(`${end}`, { id: r1.id });
                assert.equal(linkView.getEndMagnet(end), rv1a.el);
                linkView.model.set(`${end}`, { id: r1.id, selector: 'body' });
                assert.equal(linkView.getEndMagnet(end), rv1a.el.querySelector('rect'));
                // If we dispose the end view and then reinitialize it,
                // the linkView should return the new end magnet.
                paper.checkViewVisibility(rv1a, { cellVisibility: () => false });

                const rv1b = r1.findView(paper);
                assert.notOk(rv1a.el.isConnected);
                assert.notEqual(rv1a.el, rv1b.el);
                paper.checkViewVisibility(rv1b, { cellVisibility: () => true });
                paper.dumpView(rv1b);
                assert.equal(linkView.getEndMagnet(end), rv1b.el.querySelector('rect'));
            });
        });

        QUnit.test('is re-evaluated when connected element updates', function(assert) {
            link.source(r1);
            link.target(r2);
            const r1EvalMagnetSpy = sinon.spy(rv1, 'getMagnetFromLinkEnd');
            const r2EvalMagnetSpy = sinon.spy(rv2, 'getMagnetFromLinkEnd');

            r1.translate(10, 0);
            linkView.getEndMagnet('source');
            assert.ok(r1EvalMagnetSpy.calledOnce, 'Magnet is evaluated on first call');
            assert.ok(r1EvalMagnetSpy.calledOn(rv1));
            assert.ok(r1EvalMagnetSpy.calledWithExactly(link.source()));
            assert.notOk(r2EvalMagnetSpy.called);
            linkView.getEndMagnet('source');
            assert.ok(r1EvalMagnetSpy.calledOnce, 'Cache is used on second call');
            assert.notOk(r2EvalMagnetSpy.called);

            r1EvalMagnetSpy.resetHistory();

            r2.translate(0, 10);
            linkView.getEndMagnet('target');
            assert.notOk(r1EvalMagnetSpy.called);
            assert.ok(r2EvalMagnetSpy.calledOnce, 'Magnet is evaluated on first call');
            assert.ok(r2EvalMagnetSpy.calledOn(rv2));
            assert.ok(r2EvalMagnetSpy.calledWithExactly(link.target()));
            linkView.getEndMagnet('target');
            assert.notOk(r1EvalMagnetSpy.called);
            assert.ok(r2EvalMagnetSpy.calledOnce, 'Cache is used on second call');

            r2EvalMagnetSpy.resetHistory();
        });
    });
});
