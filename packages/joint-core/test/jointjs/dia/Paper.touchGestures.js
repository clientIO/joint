QUnit.module('joint.dia.Paper touchGestures', function(hooks) {

    const { Paper, Graph } = joint.dia;
    const { Rectangle } = joint.shapes.standard;

    let paper, graph, rect, rectEl, events;

    // `target` is the node the finger started on, which receives all its events.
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

    // Passes the touches that start on `el` to the paper, as a component around the paper does.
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

        QUnit.test('the press starts at touchstart and moves nothing inside dragDistance', function(assert) {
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

        QUnit.test('a release inside dragDistance is a click', function(assert) {
            createPaper({ touchGestures: true });
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 306, 300);
            touch('touchend', rectEl, 306, 300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup', 'element:pointerclick']);
        });

        QUnit.test('a tap after a tap fires only its own events', function(assert) {
            createPaper({ touchGestures: true });
            const { svg } = paper;
            touch('touchstart', rectEl, 300, 300);
            touch('touchend', rectEl, 300, 300);
            touch('touchstart', svg, 500, 500);
            touch('touchend', svg, 500, 500);
            assert.deepEqual(names(), [
                'element:pointerdown', 'element:pointerup', 'element:pointerclick',
                'blank:pointerdown', 'blank:pointerup', 'blank:pointerclick'
            ]);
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

        QUnit.test('a blank press waits the same way', function(assert) {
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

        QUnit.test('a mouse press does not wait', function(assert) {
            createPaper({ touchGestures: true });
            simulate.mousedown({ el: rectEl, clientX: 300, clientY: 300 });
            simulate.mousemove({ el: rectEl, clientX: 305, clientY: 300 });
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
            simulate.mouseup({ el: rectEl, clientX: 305, clientY: 300 });
        });

        QUnit.test('a press passed to the paper from outside waits the same way', function(assert) {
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

        QUnit.test('the touchcancel of a finger outside the paper does not end the press', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 330, 300);
            fire('touchstart', [finger(2, outside, 900, 500)], [finger(1, rectEl, 330, 300), finger(2, outside, 900, 500)]);
            fire('touchcancel', [finger(2, outside, 900, 500)], [finger(1, rectEl, 330, 300)]);
            assert.notOk(names().includes('element:pointerup'));
        });

        QUnit.test('the release of a finger outside the paper is not prevented', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 330, 300);
            fire('touchstart', [finger(2, outside, 900, 500)], [finger(1, rectEl, 330, 300), finger(2, outside, 900, 500)]);
            const release = fire('touchend', [finger(2, outside, 900, 500)], [finger(1, rectEl, 330, 300)]);
            assert.strictEqual(release.defaultPrevented, false);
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

        QUnit.test('the press reads its own finger when a press on another paper reads the event first', function(assert) {
            createPaper();
            const otherPaper = paper;
            const otherRectEl = rectEl;
            createPaper({ touchGestures: true });
            fire('touchstart', [finger(2, otherRectEl, 300, 300)], [finger(2, otherRectEl, 300, 300)]);
            fire('touchstart', [finger(1, rectEl, 300, 300)], [finger(2, otherRectEl, 300, 300), finger(1, rectEl, 300, 300)]);
            const moved = [finger(2, otherRectEl, 350, 300), finger(1, rectEl, 340, 300)];
            fire('touchmove', moved, moved);
            assert.strictEqual(rect.position().x, 140);
            otherPaper.remove();
        });

        QUnit.test('the press ends at its own finger when two fingers are released in one event', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            let clientX = null;
            paper.on('element:pointerup', (view, evt) => { clientX = evt.clientX; });
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 330, 300);
            fire('touchend', [finger(2, outside, 950, 500), finger(1, rectEl, 330, 300)], []);
            assert.strictEqual(clientX, 330);
        });

        QUnit.test('a tap clicks its element when the release is sent to the node of another finger first', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            touch('touchstart', rectEl, 300, 300);
            const down = [finger(1, rectEl, 300, 300), finger(2, outside, 950, 500)];
            fire('touchstart', [down[1]], down);
            fire('touchend', [down[1], down[0]], []);
            fire('touchend', down, []);
            assert.ok(names().includes('element:pointerclick'));
        });

        QUnit.test('a link label press waits the same way', function(assert) {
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

        QUnit.test('a finger that reuses an identifier waits from where it starts', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', () => rect.remove());
            touch('touchstart', rectEl, 300, 300);
            touch('touchend', rectEl, 300, 300);
            events.length = 0;
            touch('touchstart', paper.svg, 500, 500);
            touch('touchmove', paper.svg, 505, 500);
            assert.deepEqual(names().filter((name) => name.startsWith('blank:')), ['blank:pointerdown']);
        });

        QUnit.test('a passed finger that reuses an identifier waits from where it starts', function(assert) {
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

        // Finger 2 starts on the blank paper while finger 1 is at `x`,300.
        const startSecond = (x) => {
            const down = [finger(1, rectEl, x, 300), finger(2, paper.svg, 500, 300)];
            return fire('touchstart', [down[1]], down);
        };

        QUnit.test('ends the press with a pointerup and no click', function(assert) {
            createPaper({ touchGestures: true });
            pressAndDrag(330);
            startSecond(330);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove', 'element:pointerup']);
        });

        QUnit.test('isPressCancelled() is true for that pointerup', function(assert) {
            createPaper({ touchGestures: true });
            let cancelled = null;
            paper.on('element:pointerup', (_view, evt) => { cancelled = paper.isPressCancelled(evt); });
            pressAndDrag(330);
            startSecond(330);
            assert.strictEqual(cancelled, true);
        });

        QUnit.test('the dragged element stays where it is', function(assert) {
            createPaper({ touchGestures: true });
            pressAndDrag(330);
            startSecond(330);
            const moved = [finger(1, rectEl, 380, 300), finger(2, paper.svg, 550, 300)];
            fire('touchmove', moved, moved);
            fire('touchend', [moved[1]], [moved[0]]);
            touch('touchend', rectEl, 380, 300);
            assert.strictEqual(rect.position().x, 130);
        });

        QUnit.test('a finger that did not move gets no click either', function(assert) {
            createPaper({ touchGestures: true });
            pressAndDrag(300);
            startSecond(300);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
        });

        QUnit.test('ends the press of an element that was removed on press', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', (view) => view.model.remove());
            touch('touchstart', rectEl, 300, 300);
            fire('touchstart', [finger(2, paper.svg, 500, 300)], [finger(1, rectEl, 300, 300), finger(2, paper.svg, 500, 300)]);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
        });

        QUnit.test('a magnet press gets its pointerup and no magnet click', function(assert) {
            createPaper({ touchGestures: true, magnetThreshold: 'onleave' });
            rect.attr('body/magnet', true);
            pressAndDrag(300);
            startSecond(300);
            assert.ok(names().includes('element:magnet:pointerup'));
            assert.notOk(names().includes('element:magnet:pointerclick'));
        });

        QUnit.test('a second finger embeds a dragged element as a release would', function(assert) {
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
            startSecond(400);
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
            startSecond(400);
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

        QUnit.test('with the option off a second finger moves and ends the open press', function(assert) {
            createPaper();
            pressAndDrag(330);
            startSecond(330);
            const second = finger(2, paper.svg, 550, 300);
            fire('touchmove', [second], [finger(1, rectEl, 330, 300), second]);
            fire('touchend', [second], [finger(1, rectEl, 330, 300)]);
            assert.deepEqual(names(), [
                'element:pointerdown', 'element:pointermove', 'element:pointermove', 'element:pointerup'
            ]);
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
            const second = startSecond(300);
            assert.deepEqual(names(), ['element:pointerdown']);
            assert.notOk(second.defaultPrevented);
        });

        QUnit.test('a finger on a cell view that the guard rejects starts no gesture', function(assert) {
            createPaper({ touchGestures: true, guard: (_evt, view) => !!view });
            const { svg } = paper;
            touch('touchstart', svg, 500, 300);
            fire('touchstart', [finger(2, rectEl, 300, 300)], [finger(1, svg, 500, 300), finger(2, rectEl, 300, 300)]);
            const moved = [finger(1, svg, 530, 300), finger(2, rectEl, 330, 300)];
            fire('touchmove', moved, moved);
            assert.deepEqual(names(), ['blank:pointerdown', 'blank:pointermove']);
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

        QUnit.test('a passed finger that the guard rejects does not count', function(assert) {
            createPaper({ touchGestures: true, guard: (evt) => evt.clientX > 800 });
            const outside = addOutside();
            passToPaper(outside);
            pressAndDrag(300);
            fire('touchstart', [finger(2, outside, 900, 300)], [finger(1, rectEl, 300, 300), finger(2, outside, 900, 300)]);
            const moved = [finger(1, rectEl, 330, 300), finger(2, outside, 930, 300)];
            fire('touchmove', moved, moved);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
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

        QUnit.test('two fingers in one touchstart open no press', function(assert) {
            createPaper({ touchGestures: true });
            const down = [finger(1, paper.svg, 300, 300), finger(2, paper.svg, 500, 300)];
            const evt = fire('touchstart', down, down);
            assert.deepEqual(names(), []);
            assert.ok(evt.defaultPrevented);
        });

        QUnit.test('two fingers in one touchstart after a tap end no press', function(assert) {
            createPaper({ touchGestures: true });
            touch('touchstart', rectEl, 300, 300);
            touch('touchend', rectEl, 300, 300);
            events.length = 0;
            const down = [finger(1, paper.svg, 300, 300), finger(2, paper.svg, 500, 300)];
            fire('touchstart', down, down);
            assert.deepEqual(names(), []);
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
            startSecond(330);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove', 'element:pointerup']);
        });
    });

    QUnit.module('two-finger gesture', function() {

        const pair = (x1, y1, x2, y2) => [finger(1, rectEl, x1, y1), finger(2, paper.svg, x2, y2)];

        const start = () => {
            touch('touchstart', rectEl, 300, 300);
            const down = pair(300, 300, 500, 300);
            const evt = fire('touchstart', [down[1]], down);
            events.length = 0;
            return evt;
        };

        const move = (x1, y1, x2, y2) => {
            const down = pair(x1, y1, x2, y2);
            return fire('touchmove', down, down);
        };

        const releaseSecond = (x1, x2) => fire('touchend', [finger(2, paper.svg, x2, 300)], [finger(1, rectEl, x1, 300)]);

        QUnit.test('paper:pan follows the midpoint with the sign of the wheel', function(assert) {
            createPaper({ touchGestures: true });
            start();
            move(320, 310, 520, 310);
            assert.strictEqual(events.length, 1);
            const [name, , deltaX, deltaY] = events[0];
            assert.strictEqual(name, 'paper:pan');
            assert.strictEqual(deltaX, -20);
            assert.strictEqual(deltaY, -10);
        });

        QUnit.test('each paper:pan reports the move since the one before', function(assert) {
            createPaper({ touchGestures: true });
            start();
            move(320, 300, 520, 300);
            move(330, 300, 530, 300);
            assert.deepEqual(events.map(([name, , deltaX]) => [name, deltaX]), [['paper:pan', -20], ['paper:pan', -10]]);
        });

        QUnit.test('a move that keeps the midpoint fires no paper:pan', function(assert) {
            createPaper({ touchGestures: true });
            start();
            move(295, 300, 505, 300);
            assert.deepEqual(names(), []);
        });

        QUnit.test('the events of one gesture share evt.data', function(assert) {
            createPaper({ touchGestures: true });
            start();
            move(320, 300, 520, 300);
            move(340, 300, 540, 300);
            assert.strictEqual(events.length, 2);
            assert.ok(events[0][1].data);
            assert.strictEqual(events[0][1].data, events[1][1].data);
        });

        QUnit.test('each gesture has its own evt.data', function(assert) {
            createPaper({ touchGestures: true });
            const pan = () => {
                start();
                move(320, 300, 520, 300);
                releaseSecond(320, 520);
                touch('touchend', rectEl, 320, 300);
                return events[0][1].data;
            };
            assert.notStrictEqual(pan(), pan());
        });

        QUnit.test('no cell or blank event fires during the gesture or when its fingers are released', function(assert) {
            createPaper({ touchGestures: true });
            start();
            move(320, 300, 520, 300);
            releaseSecond(320, 520);
            touch('touchend', rectEl, 320, 300);
            assert.deepEqual(events.map(([name]) => name), ['paper:pan']);
            assert.strictEqual(rect.position().x, 100);
        });

        QUnit.test('the browser default is prevented for the touches of a gesture', function(assert) {
            createPaper({ touchGestures: true });
            assert.ok(start().defaultPrevented);
            assert.ok(move(320, 300, 520, 300).defaultPrevented);
            assert.ok(releaseSecond(320, 520).defaultPrevented);
        });

        QUnit.test('only the touchend of the finger that was down first reaches document listeners', function(assert) {
            createPaper({ touchGestures: true });
            const released = [];
            const onRelease = (evt) => released.push(evt.changedTouches[0].identifier);
            document.addEventListener('touchend', onRelease);
            start();
            releaseSecond(300, 500);
            touch('touchend', rectEl, 300, 300);
            document.removeEventListener('touchend', onRelease);
            assert.deepEqual(released, [1]);
        });

        QUnit.test('the touchend of a first finger that reuses an identifier reaches document listeners', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', () => rect.remove());
            touch('touchstart', rectEl, 300, 300);
            touch('touchend', rectEl, 300, 300);
            const { svg } = paper;
            const down = [finger(1, svg, 300, 300), finger(2, svg, 500, 300)];
            touch('touchstart', svg, 300, 300);
            fire('touchstart', [down[1]], down);
            fire('touchend', [down[1]], [down[0]]);
            const released = [];
            const onRelease = (evt) => released.push(evt.changedTouches[0].identifier);
            document.addEventListener('touchend', onRelease);
            touch('touchend', svg, 300, 300);
            document.removeEventListener('touchend', onRelease);
            assert.deepEqual(released, [1]);
        });

        QUnit.test('the moves of a gesture do not reach document listeners', function(assert) {
            createPaper({ touchGestures: true });
            const moved = [];
            const onMove = (evt) => moved.push(evt.changedTouches[0].identifier);
            document.addEventListener('touchmove', onMove);
            start();
            move(320, 300, 520, 300);
            document.removeEventListener('touchmove', onMove);
            assert.deepEqual(moved, []);
        });

        QUnit.test('releasing the fingers of a gesture is not a double tap', async function(assert) {
            createPaper({ touchGestures: true });
            const { svg } = paper;
            touch('touchstart', svg, 300, 300);
            touch('touchmove', svg, 320, 300);
            fire('touchstart', [finger(2, svg, 500, 300)], [finger(1, svg, 320, 300), finger(2, svg, 500, 300)]);
            events.length = 0;
            fire('touchend', [finger(2, svg, 500, 300)], [finger(1, svg, 320, 300)]);
            await new Promise((resolve) => setTimeout(resolve, 50));
            touch('touchend', svg, 320, 300);
            assert.deepEqual(events, []);
        });

        QUnit.test('a third finger is ignored', function(assert) {
            createPaper({ touchGestures: true });
            start();
            const down = [...pair(300, 300, 500, 300), finger(3, paper.svg, 600, 500)];
            fire('touchstart', [down[2]], down);
            const moved = [...pair(300, 300, 500, 300), finger(3, paper.svg, 700, 400)];
            fire('touchmove', [moved[2]], moved);
            assert.deepEqual(events, []);
        });

        QUnit.test('a third finger does not take the place of a released one', function(assert) {
            createPaper({ touchGestures: true });
            start();
            const third = finger(3, paper.svg, 700, 500);
            fire('touchstart', [third], [...pair(300, 300, 500, 300), third]);
            fire('touchend', [finger(2, paper.svg, 500, 300)], [finger(1, rectEl, 300, 300), third]);
            const moved = [finger(1, rectEl, 320, 300), third];
            fire('touchmove', [moved[0]], moved);
            assert.deepEqual(events, []);
        });

        QUnit.test('after one finger is released the other does nothing', function(assert) {
            createPaper({ touchGestures: true });
            start();
            releaseSecond(300, 500);
            touch('touchmove', rectEl, 360, 300);
            assert.deepEqual(events, []);
        });

        QUnit.test('a finger that starts again forms a new pair', function(assert) {
            createPaper({ touchGestures: true });
            start();
            releaseSecond(300, 500);
            const down = [finger(1, rectEl, 300, 300), finger(3, paper.svg, 560, 300)];
            fire('touchstart', [down[1]], down);
            const moved = [finger(1, rectEl, 320, 300), finger(3, paper.svg, 580, 300)];
            fire('touchmove', moved, moved);
            assert.deepEqual(events.map(([name, , deltaX]) => [name, deltaX]), [['paper:pan', -20]]);
        });

        QUnit.test('a new pair is the first two of three fingers', function(assert) {
            createPaper({ touchGestures: true });
            start();
            const second = finger(2, paper.svg, 500, 300);
            const third = finger(3, paper.svg, 600, 300);
            const fourth = finger(4, paper.svg, 700, 300);
            fire('touchstart', [third], [finger(1, rectEl, 300, 300), second, third]);
            fire('touchend', [finger(1, rectEl, 300, 300)], [second, third]);
            fire('touchstart', [fourth], [second, third, fourth]);
            fire('touchend', [fourth], [second, third]);
            const moved = [finger(2, paper.svg, 520, 300), finger(3, paper.svg, 620, 300)];
            fire('touchmove', moved, moved);
            assert.deepEqual(events.map(([name, , deltaX]) => [name, deltaX]), [['paper:pan', -20]]);
        });

        QUnit.test('a new touch after every finger was released is a press again', function(assert) {
            createPaper({ touchGestures: true });
            start();
            releaseSecond(300, 500);
            touch('touchend', rectEl, 300, 300);
            fire('touchstart', [finger(4, rectEl, 300, 300)], [finger(4, rectEl, 300, 300)]);
            assert.deepEqual(names(), ['element:pointerdown']);
            fire('touchend', [finger(4, rectEl, 300, 300)], []);
        });

        QUnit.test('a drag after a gesture moves the element', function(assert) {
            createPaper({ touchGestures: true });
            start();
            releaseSecond(300, 500);
            touch('touchend', rectEl, 300, 300);
            touch('touchstart', rectEl, 300, 300);
            touch('touchmove', rectEl, 330, 300);
            assert.strictEqual(rect.position().x, 130);
        });

        QUnit.test('a touchcancel ends the gesture', function(assert) {
            createPaper({ touchGestures: true });
            start();
            fire('touchcancel', pair(300, 300, 500, 300), []);
            assert.notOk(move(320, 300, 520, 300).defaultPrevented);
            assert.deepEqual(events, []);
        });

        QUnit.test('removing the paper unbinds the document listeners', function(assert) {
            createPaper({ touchGestures: true });
            start();
            paper.remove();
            const { body } = document;
            const down = [finger(1, body, 320, 300), finger(2, body, 520, 300)];
            assert.notOk(fire('touchmove', down, down).defaultPrevented);
            createPaper();
        });

        QUnit.test('a finger on a removed node still takes part', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', () => rect.remove());
            touch('touchstart', rectEl, 300, 300);
            const down = pair(300, 300, 500, 300);
            fire('touchstart', [down[1]], down);
            events.length = 0;
            const moved = pair(320, 300, 520, 300);
            fire('touchmove', moved, moved);
            fire('touchmove', [moved[1], moved[0]], moved);
            assert.deepEqual(events.map(([name, , deltaX]) => [name, deltaX]), [['paper:pan', -20]]);
        });

        QUnit.test('a finger released on a removed node pans nothing', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', () => rect.remove());
            touch('touchstart', rectEl, 300, 300);
            const down = pair(300, 300, 500, 300);
            fire('touchstart', [down[1]], down);
            events.length = 0;
            const { svg } = paper;
            fire('touchend', [down[0]], [down[1]]);
            fire('touchmove', [finger(2, svg, 540, 300)], [finger(2, svg, 540, 300)]);
            assert.deepEqual(events, []);
        });

        QUnit.test('a finger outside the paper that reuses a lost identifier is left alone', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('element:pointerdown', () => rect.remove());
            touch('touchstart', rectEl, 300, 300);
            const down = pair(300, 300, 500, 300);
            fire('touchstart', [down[1]], down);
            releaseSecond(300, 500);
            touch('touchend', rectEl, 300, 300);
            const { body } = document;
            touch('touchstart', body, 900, 300);
            assert.notOk(touch('touchmove', body, 950, 300).defaultPrevented);
        });

        QUnit.test('two passed fingers pan', function(assert) {
            createPaper({ touchGestures: true });
            const outside = addOutside();
            passToPaper(outside);
            touch('touchstart', outside, 900, 300);
            fire('touchstart', [finger(2, outside, 950, 300)], [finger(1, outside, 900, 300), finger(2, outside, 950, 300)]);
            events.length = 0;
            const moved = [finger(1, outside, 920, 300), finger(2, outside, 970, 300)];
            fire('touchmove', moved, moved);
            assert.deepEqual(events.map(([name, , deltaX]) => [name, deltaX]), [['paper:pan', -20]]);
        });

        QUnit.test('a finger that does not count is left alone during a gesture', function(assert) {
            createPaper({ touchGestures: true });
            start();
            const { body } = document;
            const down = [...pair(300, 300, 500, 300), finger(3, body, 900, 300)];
            fire('touchstart', [down[2]], down);
            assert.notOk(fire('touchmove', [down[2]], down).defaultPrevented);
        });

        QUnit.test('a finger that does not count is left alone when it moves with the fingers of the gesture', function(assert) {
            createPaper({ touchGestures: true });
            start();
            const third = finger(3, document.body, 900, 300);
            fire('touchstart', [third], [...pair(300, 300, 500, 300), third]);
            const moved = [finger(3, document.body, 910, 300), ...pair(310, 300, 510, 300)];
            assert.notOk(fire('touchmove', moved, moved).defaultPrevented);
        });

        QUnit.test('a press on another paper ends when its finger is released with a finger of the gesture', function(assert) {
            createPaper();
            const otherPaper = paper;
            const otherRectEl = rectEl;
            let ended = false;
            otherPaper.on('element:pointerup', () => { ended = true; });
            createPaper({ touchGestures: true });
            const pressing = finger(0, otherRectEl, 300, 300);
            const [first, second] = pair(300, 300, 500, 300);
            fire('touchstart', [pressing], [pressing]);
            fire('touchstart', [first], [pressing, first]);
            fire('touchstart', [second], [pressing, first, second]);
            fire('touchend', [pressing, second], [first]);
            assert.ok(ended);
            fire('touchend', [second, pressing], [first]);
            otherPaper.remove();
        });
    });

    QUnit.module('pan or zoom', function() {

        // Two fingers start on the blank paper, `gap` px apart around 400,300.
        const startPair = (gap) => {
            const { svg } = paper;
            touch('touchstart', svg, 400 - gap / 2, 300);
            const down = [finger(1, svg, 400 - gap / 2, 300), finger(2, svg, 400 + gap / 2, 300)];
            fire('touchstart', [down[1]], down);
            events.length = 0;
        };

        // Both fingers move so that they are `gap` px apart around `midX`,300.
        const moveTo = (gap, midX = 400) => {
            const { svg } = paper;
            const down = [finger(1, svg, midX - gap / 2, 300), finger(2, svg, midX + gap / 2, 300)];
            fire('touchmove', down, down);
        };

        const scales = () => events.filter(([name]) => name === 'paper:pinch').map((args) => args[4]);

        QUnit.test('a gap change inside pinchDistance does not zoom', function(assert) {
            createPaper({ touchGestures: true });
            startPair(100);
            moveTo(110);
            moveTo(90);
            assert.deepEqual(events, []);
        });

        QUnit.test('a gap change past pinchDistance zooms from the edge of that distance', function(assert) {
            createPaper({ touchGestures: true });
            startPair(100);
            moveTo(140);
            assert.strictEqual(events.length, 1);
            const [name, , , , scale] = events[0];
            assert.strictEqual(name, 'paper:pinch');
            assert.closeTo(scale, 140 / 116, 1e-9);
        });

        QUnit.test('each paper:pinch reports the change since the one before', function(assert) {
            createPaper({ touchGestures: true });
            startPair(100);
            moveTo(140);
            moveTo(168);
            assert.closeTo(scales()[1], 168 / 140, 1e-9);
        });

        QUnit.test('a pinch in scales below 1', function(assert) {
            createPaper({ touchGestures: true });
            startPair(200);
            moveTo(160);
            assert.closeTo(scales()[0], 160 / 184, 1e-9);
        });

        QUnit.test('a pan with the fingers far apart zooms only past 20 % of the starting gap', function(assert) {
            createPaper({ touchGestures: true });
            startPair(300);
            moveTo(300, 420);
            moveTo(330, 440);
            moveTo(270, 460);
            assert.deepEqual(scales(), []);
            moveTo(370, 480);
            assert.strictEqual(scales().length, 1);
            assert.closeTo(scales()[0], 370 / 360, 1e-9);
        });

        QUnit.test('a pan with the fingers close together zooms past pinchDistance', function(assert) {
            createPaper({ touchGestures: true });
            startPair(50);
            moveTo(50, 420);
            moveTo(64, 440);
            assert.deepEqual(scales(), []);
            moveTo(70, 460);
            assert.closeTo(scales()[0], 70 / 66, 1e-9);
        });

        QUnit.test('fingers that travel inside dragDistance still zoom past pinchDistance', function(assert) {
            createPaper({ touchGestures: true });
            startPair(300);
            moveTo(300, 408);
            moveTo(330, 408);
            assert.closeTo(scales()[0], 330 / 316, 1e-9);
        });

        QUnit.test('short moves that add up past dragDistance make a pan', function(assert) {
            createPaper({ touchGestures: true });
            startPair(300);
            moveTo(300, 406);
            moveTo(300, 412);
            moveTo(330, 412);
            assert.deepEqual(scales(), []);
            moveTo(380, 412);
            assert.closeTo(scales()[0], 380 / 360, 1e-9);
        });

        QUnit.test('a pan stays a pan when the fingers come back to where they started', function(assert) {
            createPaper({ touchGestures: true });
            startPair(300);
            moveTo(300, 420);
            moveTo(300, 400);
            moveTo(330, 400);
            assert.deepEqual(scales(), []);
        });

        QUnit.test('when the gap and the midpoint cross in one touch move, the gesture zooms', function(assert) {
            createPaper({ touchGestures: true });
            startPair(100);
            moveTo(140, 430);
            assert.deepEqual(events.map(([name]) => name), ['paper:pan', 'paper:pinch']);
            assert.closeTo(scales()[0], 140 / 116, 1e-9);
        });

        QUnit.test('the pan and the pinch of one touch move share the event', function(assert) {
            createPaper({ touchGestures: true });
            startPair(100);
            moveTo(140, 430);
            assert.strictEqual(events[0][1], events[1][1]);
        });

        QUnit.test('paper:pinch reports the midpoint after the paper:pan handlers ran', function(assert) {
            createPaper({ touchGestures: true });
            paper.on('paper:pan', (_evt, deltaX, deltaY) => {
                const { tx, ty } = paper.translate();
                paper.translate(tx - deltaX, ty - deltaY);
            });
            startPair(100);
            moveTo(140, 430);
            const [, , x, y] = events.find(([name]) => name === 'paper:pinch');
            assert.deepEqual({ x, y }, paper.clientToLocalPoint(430, 300).toJSON());
        });

        QUnit.test('isPressCancelled() is false for paper:pan and paper:pinch', function(assert) {
            createPaper({ touchGestures: true });
            startPair(100);
            moveTo(140, 430);
            assert.deepEqual(events.map(([, evt]) => paper.isPressCancelled(evt)), [false, false]);
        });

        QUnit.test('a zoom lasts while the two fingers stay down', function(assert) {
            createPaper({ touchGestures: true });
            startPair(100);
            moveTo(140);
            moveTo(140, 500);
            moveTo(145, 600);
            assert.closeTo(scales()[1], 145 / 140, 1e-9);
        });

        QUnit.test('a third finger during a pinch does not restart it', function(assert) {
            createPaper({ touchGestures: true });
            const { svg } = paper;
            startPair(100);
            moveTo(140);
            const third = finger(3, svg, 600, 500);
            fire('touchstart', [third], [finger(1, svg, 330, 300), finger(2, svg, 470, 300), third]);
            const spread = [finger(1, svg, 316, 300), finger(2, svg, 484, 300)];
            fire('touchmove', spread, [...spread, third]);
            assert.closeTo(scales()[1], 168 / 140, 1e-9);
        });

        QUnit.test('a new pair is judged again', function(assert) {
            createPaper({ touchGestures: true });
            const { svg } = paper;
            startPair(100);
            moveTo(145, 600);
            fire('touchend', [finger(2, svg, 672.5, 300)], [finger(1, svg, 527.5, 300)]);
            const down = [finger(1, svg, 527.5, 300), finger(3, svg, 727.5, 300)];
            fire('touchstart', [down[1]], down);
            events.length = 0;
            const inside = [finger(1, svg, 527.5, 300), finger(3, svg, 737.5, 300)];
            fire('touchmove', inside, inside);
            assert.deepEqual(scales(), []);
            const past = [finger(1, svg, 527.5, 300), finger(3, svg, 757.5, 300)];
            fire('touchmove', past, past);
            assert.closeTo(scales()[0], 230 / 216, 1e-9);
        });

        QUnit.test('pinchDistance sets the distance', function(assert) {
            createPaper({ touchGestures: { pinchDistance: 40 }});
            startPair(100);
            moveTo(130);
            assert.deepEqual(scales(), []);
            moveTo(150);
            assert.closeTo(scales()[0], 150 / 140, 1e-9);
        });

        QUnit.test('a pinchDistance of 0 zooms from the first change', function(assert) {
            createPaper({ touchGestures: { pinchDistance: 0 }});
            startPair(100);
            moveTo(101);
            assert.closeTo(scales()[0], 1.01, 1e-9);
        });

        QUnit.test('with pinchDistance 0 a pan still needs 20 % of the starting gap', function(assert) {
            createPaper({ touchGestures: { pinchDistance: 0, dragDistance: 0 }});
            startPair(300);
            moveTo(300, 401);
            moveTo(340, 402);
            assert.deepEqual(scales(), []);
            moveTo(366, 403);
            assert.closeTo(scales()[0], 366 / 360, 1e-9);
        });

        QUnit.test('with dragDistance 0 a move that keeps the midpoint is no pan', function(assert) {
            createPaper({ touchGestures: { dragDistance: 0 }});
            startPair(200);
            moveTo(210);
            moveTo(240);
            assert.closeTo(scales()[0], 240 / 216, 1e-9);
        });
    });
});
