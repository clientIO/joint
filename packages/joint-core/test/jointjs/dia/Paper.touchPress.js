QUnit.module('joint.dia.Paper touch press on a removed node', function(hooks) {

    const { Paper, Graph } = joint.dia;
    const { Rectangle, Link } = joint.shapes.standard;

    let paper, graph, rect, rectEl, hostEl, events;

    // `target` is the node the finger started on, which receives all its events.
    const finger = (id, target, x, y) => new Touch({ identifier: id, target, clientX: x, clientY: y });

    // `down` lists every finger that is on the screen after the event.
    const fire = (type, changed, down) => {
        const evt = new TouchEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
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

    const tap = (target, x, y) => {
        touch('touchstart', target, x, y);
        touch('touchend', target, x, y);
    };

    const names = () => events.map(([name]) => name).filter((name) => !/^(cell|render):|:mouse(enter|leave)$/.test(name));

    const pointerups = () => names().filter((name) => name.endsWith(':pointerup'));

    const pointerclicks = () => events.filter(([name]) => /^(element|link|blank):pointerclick$/.test(name));

    const createPaper = (options, PaperType = Paper) => {
        hostEl = document.createElement('div');
        // The paper is at the corner of the viewport, so a client point is a paper point
        // and `elementFromPoint()` finds the paper's nodes.
        hostEl.style.position = 'fixed';
        hostEl.style.left = '0px';
        hostEl.style.top = '0px';
        fixtures.getElement().appendChild(hostEl);
        graph = new Graph({}, { cellNamespace: joint.shapes });
        paper = new PaperType({
            model: graph,
            width: 800,
            height: 600,
            cellViewNamespace: joint.shapes,
            ...options
        });
        hostEl.appendChild(paper.el);
        rect = new Rectangle({ position: { x: 100, y: 100 }, size: { width: 100, height: 100 }});
        graph.addCell(rect);
        rectEl = paper.findViewByModel(rect).el.querySelector('rect');
        events = [];
        paper.on('all', (...args) => events.push(args));
    };

    hooks.afterEach(function() {
        paper.remove();
        hostEl.remove();
    });

    for (const touchGestures of [false, true]) {

        QUnit.module(`touchGestures: ${touchGestures}`, function() {

            QUnit.test('a press on an element that is removed on press ends at the release', function(assert) {
                createPaper({ touchGestures });
                paper.on('element:pointerdown', (view) => view.model.remove());
                tap(rectEl, 150, 150);
                assert.deepEqual(pointerups(), ['element:pointerup']);
            });

            QUnit.test('a press on an element that is removed on press ends at a touchcancel', function(assert) {
                createPaper({ touchGestures });
                paper.on('element:pointerdown', (view) => view.model.remove());
                touch('touchstart', rectEl, 150, 150);
                fire('touchcancel', [finger(1, rectEl, 150, 150)], []);
                assert.deepEqual(pointerups(), ['element:pointerup']);
            });

            QUnit.test('a press on a node in a shadow tree that is removed on press ends at the release', function(assert) {
                createPaper({ touchGestures });
                const shadowHost = paper.el.appendChild(document.createElement('div'));
                const node = shadowHost.attachShadow({ mode: 'open' }).appendChild(document.createElement('span'));
                paper.on('blank:pointerdown', () => node.remove());
                tap(node, 250, 250);
                assert.deepEqual(pointerups(), ['blank:pointerup']);
            });

            QUnit.test('the tap after it starts a press of its own', function(assert) {
                createPaper({ touchGestures });
                paper.on('element:pointerdown', (view) => view.model.remove());
                tap(rectEl, 150, 150);
                events.length = 0;
                tap(paper.svg, 250, 250);
                assert.deepEqual(names(), ['blank:pointerdown', 'blank:pointerup', 'blank:pointerclick']);
            });

            QUnit.test('the click of a removed element goes to the blank paper', function(assert) {
                createPaper({ touchGestures });
                paper.on('element:pointerdown', (view) => view.model.remove());
                tap(rectEl, 150, 150);
                assert.deepEqual(pointerclicks().map(([name]) => name), ['blank:pointerclick']);
            });

            QUnit.test('the click of a removed element goes to the element under it', function(assert) {
                createPaper({ touchGestures });
                const under = rect.clone();
                graph.addCell(under);
                under.toBack();
                paper.on('element:pointerdown', (view) => view.model.remove());
                tap(rectEl, 150, 150);
                assert.deepEqual(pointerclicks().map(([name, view]) => [name, view.model]), [['element:pointerclick', under]]);
            });

            QUnit.test('the click of an element whose view renders again goes to that element', function(assert) {
                createPaper({ touchGestures });
                paper.on('element:pointerdown', (view) => view.render());
                tap(rectEl, 150, 150);
                assert.deepEqual(pointerclicks().map(([name, view]) => [name, view.model]), [['element:pointerclick', rect]]);
            });

            QUnit.test('a drag goes on after the view renders again', function(assert) {
                createPaper({ touchGestures });
                touch('touchstart', rectEl, 150, 150);
                touch('touchmove', rectEl, 180, 150);
                paper.findViewByModel(rect).render();
                touch('touchmove', rectEl, 210, 150);
                assert.strictEqual(rect.position().x, 160);
            });

            QUnit.test('a press ends at the release after its element is removed during a drag', function(assert) {
                createPaper({ touchGestures });
                touch('touchstart', rectEl, 150, 150);
                touch('touchmove', rectEl, 180, 150);
                rect.remove();
                touch('touchend', rectEl, 180, 150);
                assert.deepEqual(pointerups(), ['element:pointerup']);
            });
        });
    }

    QUnit.test('two open presses end together at the release of the removed one', function(assert) {
        createPaper();
        paper.on('element:pointerdown', (view) => view.model.remove());
        const first = finger(1, rectEl, 150, 150);
        const second = finger(2, paper.svg, 250, 250);
        fire('touchstart', [first], [first]);
        fire('touchstart', [second], [first, second]);
        fire('touchend', [first], [second]);
        assert.deepEqual(pointerups(), ['element:pointerup', 'blank:pointerup']);
    });

    QUnit.test('two open presses move together when the node of one is removed', function(assert) {
        createPaper();
        paper.on('element:pointerdown', (view) => view.model.remove());
        const first = finger(1, rectEl, 150, 150);
        const second = finger(2, paper.svg, 250, 250);
        fire('touchstart', [first], [first]);
        fire('touchstart', [second], [first, second]);
        events.length = 0;
        const moved = finger(1, rectEl, 180, 150);
        fire('touchmove', [moved], [moved, second]);
        assert.deepEqual(names(), ['element:pointermove', 'blank:pointermove']);
    });

    QUnit.test('two presses on one node each move once', function(assert) {
        createPaper();
        const first = finger(1, rectEl, 150, 150);
        const second = finger(2, rectEl, 170, 150);
        fire('touchstart', [first], [first]);
        fire('touchstart', [second], [first, second]);
        paper.findViewByModel(rect).render();
        events.length = 0;
        const moved = finger(1, rectEl, 180, 150);
        fire('touchmove', [moved], [moved, second]);
        assert.deepEqual(names(), ['element:pointermove', 'element:pointermove']);
    });

    QUnit.test('the release of a press on a removed element is not a cancelled press', function(assert) {
        createPaper({ touchGestures: true });
        const cancelled = [];
        paper.on('element:pointerdown', (view) => view.model.remove());
        paper.on('element:pointerup', (view, evt) => cancelled.push(paper.isPressCancelled(evt)));
        tap(rectEl, 150, 150);
        assert.deepEqual(cancelled, [false]);
    });

    QUnit.test('a move whose node leaves the document during the event moves the press once', function(assert) {
        createPaper();
        touch('touchstart', rectEl, 150, 150);
        document.addEventListener('touchmove', () => paper.findViewByModel(rect).render(), { capture: true, once: true });
        touch('touchmove', rectEl, 180, 150);
        assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
    });

    QUnit.test('a release outside the viewport fires no click', function(assert) {
        createPaper();
        paper.on('element:pointerdown', (view) => view.render());
        touch('touchstart', rectEl, 150, 150);
        touch('touchend', rectEl, -20, -20);
        assert.deepEqual(names(), ['element:pointerdown', 'element:pointerup']);
    });

    QUnit.test('a finger that stays on a removed node moves no later press', function(assert) {
        createPaper();
        paper.on('element:pointerdown', (view) => view.model.remove());
        const first = finger(1, rectEl, 150, 150);
        const second = finger(2, paper.svg, 250, 250);
        fire('touchstart', [first], [first]);
        fire('touchstart', [second], [first, second]);
        fire('touchend', [second], [first]);
        const third = finger(3, paper.svg, 300, 300);
        fire('touchstart', [third], [first, third]);
        events.length = 0;
        const moved = finger(1, rectEl, 180, 150);
        fire('touchmove', [moved], [moved, third]);
        assert.deepEqual(names(), []);
    });

    QUnit.module('after an earlier press on a removed element', function(hooks) {

        let otherEl;

        hooks.beforeEach(function() {
            createPaper();
            const other = rect.clone().translate(200, 0);
            graph.addCell(other);
            otherEl = paper.findViewByModel(other).el.querySelector('rect');
            paper.on('element:pointerdown', (view) => view.model.remove());
            tap(rectEl, 150, 150);
            events.length = 0;
        });

        QUnit.test('the next press on a removed element ends at the release', function(assert) {
            tap(otherEl, 350, 150);
            assert.deepEqual(pointerups(), ['element:pointerup']);
        });

        QUnit.test('the next press on a removed element gets each move once', function(assert) {
            touch('touchstart', otherEl, 350, 150);
            touch('touchmove', otherEl, 380, 150);
            assert.deepEqual(names(), ['element:pointerdown', 'element:pointermove']);
        });
    });

    QUnit.test('a document event handler given as a function ends a press on a removed element', function(assert) {
        const FunctionPaper = Paper.extend({
            documentEvents: {
                ...Paper.prototype.documentEvents,
                touchend(evt) {
                    this.pointerup(evt);
                }
            }
        });
        createPaper({}, FunctionPaper);
        paper.on('element:pointerdown', (view) => view.model.remove());
        tap(rectEl, 150, 150);
        assert.deepEqual(pointerups(), ['element:pointerup']);
    });

    QUnit.test('a press on a link label that is removed on press ends at the release', function(assert) {
        createPaper();
        const link = new Link({
            source: { x: 50, y: 250 },
            target: { x: 250, y: 250 },
            labels: [{ attrs: { text: { text: 'label' }}}]
        });
        graph.addCell(link);
        const labelEl = paper.findViewByModel(link).el.querySelector('.label rect');
        paper.on('link:pointerdown', (view) => view.model.remove());
        tap(labelEl, 150, 250);
        assert.deepEqual(pointerups(), ['link:pointerup']);
    });

    QUnit.test('a link pulled from a magnet follows the finger after the view renders again', function(assert) {
        createPaper();
        rect.attr('body/magnet', true);
        touch('touchstart', rectEl, 150, 150);
        touch('touchmove', rectEl, 250, 250);
        paper.findViewByModel(rect).render();
        touch('touchmove', rectEl, 300, 280);
        touch('touchend', rectEl, 300, 280);
        const [link] = graph.getLinks();
        assert.deepEqual(link.target(), { x: 300, y: 280 });
    });
});
