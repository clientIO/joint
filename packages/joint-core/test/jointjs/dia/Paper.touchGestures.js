QUnit.module('joint.dia.Paper touchGestures', function(hooks) {

    const { Paper, Graph } = joint.dia;
    const { Rectangle } = joint.shapes.standard;

    let paper, graph, rect, rectEl, events;

    // `target` is the node the finger landed on, which receives all its events.
    const finger = (id, target, x, y) => new Touch({ identifier: id, target, clientX: x, clientY: y });

    // `down` lists every finger that is on the screen after the event.
    const fire = (type, changed, down) => {
        const evt = new TouchEvent(type, {
            bubbles: true,
            cancelable: true,
            touches: down,
            changedTouches: changed
        });
        changed[0].target.dispatchEvent(evt);
        return evt;
    };

    // An event of a single finger with the identifier 1.
    const touch = (type, target, x, y) => {
        const one = finger(1, target, x, y);
        return fire(type, [one], type === 'touchend' ? [] : [one]);
    };

    const addOutside = () => {
        const outside = document.createElement('div');
        document.getElementById('qunit-fixture').appendChild(outside);
        return outside;
    };

    // Passes the touches that land on `el` to the paper, as a component around the paper does.
    const passToPaper = (el) => {
        el.addEventListener('touchstart', (evt) => {
            paper.pointerdown(new joint.mvc.Event(evt, { data: { guarded: false }}));
        });
    };

    // The end of a press looks up what is under its client point, which is not the
    // element on the test page, so `:mouseleave` is left out.
    const names = () => events.map(([name]) => name).filter((name) => !/^(cell|render):|:mouseleave$/.test(name));

    const createPaper = (options) => {
        const paperEl = document.createElement('div');
        document.getElementById('qunit-fixture').appendChild(paperEl);
        graph = new Graph({}, { cellNamespace: joint.shapes });
        paper = new Paper({
            el: paperEl,
            model: graph,
            width: 800,
            height: 600,
            cellViewNamespace: joint.shapes,
            ...options
        });
        rect = new Rectangle({ position: { x: 100, y: 100 }, size: { width: 100, height: 100 }});
        graph.addCell(rect);
        rectEl = paper.findViewByModel(rect).el.querySelector('rect');
        events = [];
        paper.on('all', (...args) => events.push(args));
    };

    hooks.afterEach(function() {
        paper.remove();
    });

    QUnit.module('one finger', function() {

        QUnit.test('the option is off by default', function(assert) {
            createPaper();
            assert.strictEqual(paper.options.touchGestures, false);
        });

        QUnit.test('with the option off a short move drags', function(assert) {
            createPaper();
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 305, 300);
            touch('touchend', rectEl, 305, 300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove', 'element:pointerup']);
            assert.strictEqual(rect.position().x, 105);
        });

        QUnit.test('the press starts at landing and moves nothing inside dragDistance', function(assert) {
            createPaper({ touchGestures: true });
            touch('touchstart', rectEl, 300, 300);
            assert.deepEqual(names(), ['element:pointerdown']);
            touch('touchmove', rectEl, 305, 300);
            touch('touchmove', rectEl, 300, 308);
            assert.deepEqual(names(), ['element:pointerdown']);
            assert.deepEqual(rect.position().toJSON(), { x: 100, y: 100 });
        });

        QUnit.test('a move past dragDistance drags the element', function(assert) {
            createPaper({ touchGestures: true });
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 320, 300);
            touch('touchmove', rectEl, 330, 300);
            touch('touchend', rectEl, 330, 300);
            assert.deepEqual(names(), [
                'element:pointerdown', 'element:pointermove', 'element:pointermove', 'element:pointerup'
            ]);
            assert.strictEqual(rect.position().x, 130);
        });

        QUnit.test('a finger that came back inside dragDistance keeps dragging', function(assert) {
            createPaper({ touchGestures: true });
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 320, 300);
            touch('touchmove', rectEl, 303, 300);
            assert.strictEqual(rect.position().x, 103);
        });

        QUnit.test('a lift inside dragDistance is a click', function(assert) {
            createPaper({ touchGestures: true });
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 306, 300);
            touch('touchend', rectEl, 306, 300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup', 'element:pointerclick']);
        });

        QUnit.test('clickThreshold counts the moves after dragDistance', function(assert) {
            createPaper({ touchGestures: true, clickThreshold: 1 });
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 305, 300);
            touch('touchmove', rectEl, 320, 300);
            touch('touchend', rectEl, 320, 300);
            assert.ok(names().includes('element:pointerclick'));
        });

        QUnit.test('moveThreshold counts the moves after dragDistance', function(assert) {
            createPaper({ touchGestures: true, moveThreshold: 1 });
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 305, 300);
            touch('touchmove', rectEl, 320, 300);
            assert.deepEqual(names(), ['element:pointerdown']);
            touch('touchmove', rectEl, 330, 300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
        });

        QUnit.test('a blank press is held the same way', function(assert) {
            createPaper({ touchGestures: true });
            const { svg } = paper;
            touch('touchstart', svg, 500, 500);
            touch('touchmove', svg, 505, 500);
            assert.deepEqual(names(), ['blank:pointerdown']);
            touch('touchmove', svg, 520, 500);
            assert.deepEqual(names(), ['blank:pointerdown', 'blank:pointermove']);
        });

        QUnit.test('dragDistance sets the distance', function(assert) {
            createPaper({ touchGestures: { dragDistance: 30 }});
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 320, 300);
            assert.deepEqual(names(), ['element:pointerdown']);
            touch('touchmove', rectEl, 331, 300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
        });

        QUnit.test('a dragDistance of 0 turns the wait off', function(assert) {
            createPaper({ touchGestures: { dragDistance: 0 }});
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 301, 300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
        });

        QUnit.test('an empty options object uses the defaults', function(assert) {
            createPaper({ touchGestures: {}});
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 310, 300);
            assert.deepEqual(names(), ['element:pointerdown']);
            touch('touchmove', rectEl, 311, 300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
        });

        QUnit.test('the mouse is not held', function(assert) {
            createPaper({ touchGestures: true });
            simulate.mousedown({ el: rectEl, clientX: 300, clientY: 300 });
            simulate.mousemove({ el: rectEl, clientX: 305, clientY: 300 });
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
            simulate.mouseup({ el: rectEl, clientX: 305, clientY: 300 });
        });

        QUnit.test('a press passed to the paper from outside is held the same way', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            passToPaper(outside);
            touch('touchstart', outside, 900, 300);
            touch('touchmove', outside, 905, 300);
            assert.deepEqual(names(), ['blank:pointerdown']);
            touch('touchmove', outside, 920, 300);
            assert.deepEqual(names(), ['blank:pointerdown', 'blank:pointermove']);
        });

        QUnit.test('a finger outside the paper does not move the press', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 330, 300);
            fire('touchstart', [finger(2, outside, 900, 500)], [finger(1, rectEl, 330, 300), finger(2, outside, 900, 500)]);
            fire('touchmove', [finger(2, outside, 950, 500)], [finger(1, rectEl, 330, 300), finger(2, outside, 950, 500)]);
            assert.strictEqual(rect.position().x, 130);
        });

        QUnit.test('a finger outside the paper does not end the press', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 330, 300);
            fire('touchstart', [finger(2, outside, 900, 500)], [finger(1, rectEl, 330, 300), finger(2, outside, 900, 500)]);
            fire('touchend', [finger(2, outside, 900, 500)], [finger(1, rectEl, 330, 300)]);
            assert.notOk(names().includes('element:pointerup'));
        });

        QUnit.test('the press reads its own finger when two fingers move in one event', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 330, 300);
            const moved = [finger(2, outside, 950, 500), finger(1, rectEl, 340, 300)];
            fire('touchmove', moved, moved);
            assert.strictEqual(rect.position().x, 140);
        });

        QUnit.test('a link label press is held the same way', function(assert) {
            createPaper({ touchGestures: true });
            const link = new joint.shapes.standard.Link({
                source: { x: 400, y: 400 },
                target: { x: 600, y: 400 },
                labels: [{ attrs: { text: { text: 'label' }}}]
            });
            graph.addCell(link);
            const labelEl = paper.findViewByModel(link).el.querySelector('.label rect');
            events.length = 0;
            touch('touchstart', labelEl, 500, 400);
            touch('touchmove', labelEl, 505, 400);
            assert.deepEqual(names(), ['link:pointerdown']);
            touch('touchmove', labelEl, 520, 400);
            assert.deepEqual(names(), ['link:pointerdown', 'link:pointermove']);
        });

        QUnit.test('a finger that reuses an identifier is held from where it lands', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', () => rect.remove());
            touch('touchstart', rectEl, 300, 300);
            touch('touchend', rectEl, 300, 300);
            events.length = 0;
            touch('touchstart', paper.svg, 500, 500);
            touch('touchmove', paper.svg, 505, 500);
            assert.deepEqual(names(), ['blank:pointerdown']);
        });

        QUnit.test('a passed finger that reuses an identifier is held from where it lands', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            passToPaper(outside);
            paper.on('element:pointerdown', () => rect.remove());
            touch('touchstart', rectEl, 300, 300);
            touch('touchend', rectEl, 300, 300);
            events.length = 0;
            touch('touchstart', outside, 900, 300);
            touch('touchmove', outside, 905, 300);
            assert.deepEqual(names(), ['blank:pointerdown']);
        });
    });
});
