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
            assert.deepEqual(names().filter((name) => name.startsWith('blank:')), ['blank:pointerdown']);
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
            assert.deepEqual(names().filter((name) => name.startsWith('blank:')), ['blank:pointerdown']);
        });
    });

    QUnit.module('a second finger', function() {

        // Finger 1 presses the element and drags it to `x`,300.
        const pressAndDrag = (x) => {
            touch('touchstart', rectEl, 300, 300);
            if (x !== 300) touch('touchmove', rectEl, x, 300);
        };

        // Finger 2 lands on the blank paper while finger 1 is at `x`,300.
        const landSecond = (x) => {
            const down = [finger(1, rectEl, x, 300), finger(2, paper.svg, 500, 300)];
            return fire('touchstart', [down[1]], down);
        };

        QUnit.test('ends the press with a pointerup and no click', function(assert) {
            createPaper({ touchGestures: true });
            pressAndDrag(330);
            landSecond(330);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove', 'element:pointerup']);
        });

        QUnit.test('isPressCancelled() is true for that pointerup', function(assert) {
            createPaper({ touchGestures: true });
            let cancelled = null;
            paper.on('element:pointerup', (_view, evt) => { cancelled = paper.isPressCancelled(evt); });
            pressAndDrag(330);
            landSecond(330);
            assert.strictEqual(cancelled, true);
        });

        QUnit.test('the dragged element stays where it is', function(assert) {
            createPaper({ touchGestures: true });
            pressAndDrag(330);
            landSecond(330);
            fire('touchend', [finger(2, paper.svg, 500, 300)], [finger(1, rectEl, 330, 300)]);
            touch('touchend', rectEl, 330, 300);
            assert.strictEqual(rect.position().x, 130);
        });

        QUnit.test('a finger that did not move gets no click either', function(assert) {
            createPaper({ touchGestures: true });
            pressAndDrag(300);
            landSecond(300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
        });

        QUnit.test('a magnet press gets its pointerup and no magnet click', function(assert) {
            createPaper({ touchGestures: true, magnetThreshold: 'onleave' });
            rect.attr('body/magnet', true);
            pressAndDrag(300);
            landSecond(300);
            assert.ok(names().includes('element:magnet:pointerup'));
            assert.notOk(names().includes('element:magnet:pointerclick'));
        });

        QUnit.test('a second finger embeds a dragged element as a lift would', function(assert) {
            createPaper({ touchGestures: true, embeddingMode: true });
            const parent = new Rectangle({ position: { x: 400, y: 100 }, size: { width: 300, height: 300 }});
            graph.addCell(parent);
            const from = paper.localToClientPoint(150, 150);
            const to = paper.localToClientPoint(550, 250);
            touch('touchstart', rectEl, from.x, from.y);
            touch('touchmove', rectEl, to.x, to.y);
            const down = [finger(1, rectEl, to.x, to.y), finger(2, paper.svg, to.x, to.y + 300)];
            fire('touchstart', [down[1]], down);
            assert.strictEqual(rect.parent(), parent.id);
        });

        QUnit.test('a second finger removes a link that linkPinning does not allow', function(assert) {
            createPaper({ touchGestures: true, linkPinning: false });
            rect.attr('body/magnet', true);
            pressAndDrag(400);
            assert.strictEqual(graph.getLinks().length, 1);
            landSecond(400);
            assert.strictEqual(graph.getLinks().length, 0);
        });

        QUnit.test('a second finger asks allowLink once', function(assert) {
            const asked = [];
            createPaper({
                touchGestures: true,
                allowLink: (linkView) => {
                    asked.push(linkView);
                    return true;
                }
            });
            rect.attr('body/magnet', true);
            pressAndDrag(400);
            landSecond(400);
            assert.strictEqual(asked.length, 1);
        });

        QUnit.test('isPressCancelled() is false for the other events of a press', function(assert) {
            createPaper({ touchGestures: true });
            const results = [];
            paper.on('element:pointerdown element:pointermove element:pointerup', (_view, evt) => {
                results.push(paper.isPressCancelled(evt));
            });
            pressAndDrag(330);
            touch('touchend', rectEl, 330, 300);
            assert.deepEqual(results, [false, false, false]);
        });

        QUnit.test('isPressCancelled() is false for a mouse press', function(assert) {
            createPaper({ touchGestures: true });
            const results = [];
            paper.on('element:pointerup', (_view, evt) => results.push(paper.isPressCancelled(evt)));
            simulate.mousedown({ el: rectEl, clientX: 300, clientY: 300 });
            simulate.mouseup({ el: rectEl, clientX: 300, clientY: 300 });
            assert.deepEqual(results, [false]);
        });

        QUnit.test('isPressCancelled() is false with the option off', function(assert) {
            createPaper();
            const results = [];
            paper.on('element:pointerup', (_view, evt) => results.push(paper.isPressCancelled(evt)));
            pressAndDrag(300);
            touch('touchend', rectEl, 300, 300);
            assert.deepEqual(results, [false]);
        });

        QUnit.test('with the option off a second finger ends nothing', function(assert) {
            createPaper();
            pressAndDrag(330);
            landSecond(330);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
            fire('touchend', [finger(2, paper.svg, 500, 300)], [finger(1, rectEl, 330, 300)]);
        });

        QUnit.test('a blank press is ended the same way', function(assert) {
            createPaper({ touchGestures: true });
            const { svg } = paper;
            touch('touchstart', svg, 500, 500);
            let cancelled = null;
            paper.on('blank:pointerup', (evt) => { cancelled = paper.isPressCancelled(evt); });
            fire('touchstart', [finger(2, svg, 600, 500)], [finger(1, svg, 500, 500), finger(2, svg, 600, 500)]);
            assert.deepEqual(names(), ['blank:pointerdown', 'blank:pointerup']);
            assert.strictEqual(cancelled, true);
        });

        QUnit.test('a finger the guard rejects ends nothing', function(assert) {
            createPaper({ touchGestures: true, guard: (evt) => evt.clientX > 400 });
            pressAndDrag(300);
            const second = landSecond(300);
            assert.deepEqual(names(), ['element:pointerdown']);
            assert.notOk(second.defaultPrevented);
        });

        QUnit.test('a finger on HTML inside the paper element counts', function(assert) {
            createPaper({ touchGestures: true });
            const overlay = document.createElement('div');
            paper.el.appendChild(overlay);
            pressAndDrag(300);
            fire('touchstart', [finger(2, overlay, 500, 300)], [finger(1, rectEl, 300, 300), finger(2, overlay, 500, 300)]);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
        });

        QUnit.test('a finger outside the paper element ends nothing', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            pressAndDrag(300);
            fire('touchstart', [finger(2, outside, 900, 300)], [finger(1, rectEl, 300, 300), finger(2, outside, 900, 300)]);
            assert.deepEqual(names(), ['element:pointerdown']);
        });

        QUnit.test('a finger whose touchstart is passed to the paper counts', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            passToPaper(outside);
            pressAndDrag(300);
            const second = fire('touchstart', [finger(2, outside, 900, 300)], [finger(1, rectEl, 300, 300), finger(2, outside, 900, 300)]);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
            assert.ok(second.defaultPrevented);
        });

        QUnit.test('a passed second finger ends the press where the first finger is', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            passToPaper(outside);
            let upEvt = null;
            paper.on('element:pointerup', (_view, evt) => { upEvt = evt; });
            pressAndDrag(330);
            fire('touchstart', [finger(2, outside, 900, 300)], [finger(1, rectEl, 330, 300), finger(2, outside, 900, 300)]);
            assert.strictEqual(upEvt.clientX, 330);
            assert.strictEqual(upEvt.target, rectEl);
        });

        QUnit.test('two passed fingers open one blank press and end it', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            passToPaper(outside);
            touch('touchstart', outside, 900, 300);
            fire('touchstart', [finger(2, outside, 950, 300)], [finger(1, outside, 900, 300), finger(2, outside, 950, 300)]);
            assert.deepEqual(names(), ['blank:pointerdown', 'blank:pointerup']);
        });

        QUnit.test('two fingers landing in one touchstart open no press', function(assert) {
            createPaper({ touchGestures: true });
            const down = [finger(1, rectEl, 300, 300), finger(2, paper.svg, 500, 300)];
            const evt = fire('touchstart', down, down);
            assert.deepEqual(names(), []);
            assert.ok(evt.defaultPrevented);
        });

        QUnit.test('ends a press whose finger lifted unseen', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', (view) => view.model.remove());
            touch('touchstart', rectEl, 300, 300);
            const down = [finger(2, paper.svg, 500, 300), finger(3, paper.svg, 600, 300)];
            fire('touchstart', down, down);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
        });

        QUnit.test('a finger landing alone ends a dragged press whose finger lifted unseen', function(assert) {
            createPaper({ touchGestures: true });
            pressAndDrag(330);
            rect.remove();
            const second = finger(2, paper.svg, 500, 300);
            fire('touchstart', [second], [second]);
            assert.deepEqual(names(), [
                'element:pointerdown', 'element:pointermove', 'element:pointerup', 'blank:pointerdown'
            ]);
        });

        QUnit.test('a passed finger landing alone ends a press whose finger lifted unseen', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            passToPaper(outside);
            paper.on('element:pointerdown', (view) => view.model.remove());
            touch('touchstart', rectEl, 300, 300);
            const second = finger(2, outside, 900, 300);
            fire('touchstart', [second], [second]);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup', 'blank:pointerdown']);
        });

        QUnit.test('a finger on a link label opens no label press', function(assert) {
            createPaper({ touchGestures: true });
            const link = new joint.shapes.standard.Link({
                source: { x: 400, y: 400 },
                target: { x: 600, y: 400 },
                labels: [{ attrs: { text: { text: 'label' }}}]
            });
            graph.addCell(link);
            const labelEl = paper.findViewByModel(link).el.querySelector('.label rect');
            events.length = 0;
            pressAndDrag(300);
            fire('touchstart', [finger(2, labelEl, 500, 400)], [finger(1, rectEl, 300, 300), finger(2, labelEl, 500, 400)]);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
        });

        QUnit.test('a third finger the guard rejects is not prevented', function(assert) {
            createPaper({ touchGestures: true, guard: (evt) => evt.clientX > 400 });
            const down = [finger(1, rectEl, 300, 300), finger(2, paper.svg, 350, 500)];
            fire('touchstart', down, down);
            const third = finger(3, paper.svg, 500, 500);
            const evt = fire('touchstart', [third], [...down, third]);
            assert.notOk(evt.defaultPrevented);
        });

        QUnit.test('a pointerup handler can remove the paper', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerup', () => paper.remove());
            pressAndDrag(330);
            landSecond(330);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove', 'element:pointerup']);
        });
    });
});
