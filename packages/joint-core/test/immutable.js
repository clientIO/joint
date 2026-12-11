'use strict';

// Runs the `joint` suite with the experimental `immutable` option of the graph
// on by default, to prove that the library works with copy-on-write records.
// A test opts out by passing `immutable: false`.
const { initialize } = joint.dia.Graph.prototype;

const freezeRecord = (model) => {
    if (model._immutable) deepFreeze(model.attributes);
};

joint.dia.Graph.prototype.initialize = function(attributes, options) {
    initialize.call(this, attributes, { immutable: true, ...options });
    freezeRecord(this);
    this.getLayers().forEach(freezeRecord);
    // A cell added or reset silently fires no event of its own.
    this.on('add', freezeRecord);
    this.on('reset', () => this.getCells().forEach(freezeRecord));
};

// Every record of an immutable model (a graph, a layer, a cell) is frozen
// before each of its events and after every write. A model, a view or a tool
// that changes a record in place throws, also when it does so in an event handler.
const { set, trigger } = joint.mvc.Model.prototype;

joint.mvc.Model.prototype.trigger = function(...args) {
    freezeRecord(this);
    return trigger.apply(this, args);
};

joint.mvc.Model.prototype.set = function(...args) {
    const result = set.apply(this, args);
    freezeRecord(this);
    return result;
};

// The tests of a behavior the option changes on purpose. They are skipped here
// and the new behavior is covered by `test/jointjs/immutableGraph.js`.
const INTENDED_DIFFERENCES = {
    // A function passed to `set(key, fn)` is an updater, not a value to store.
    'routers': ['custom routing']
};

const defineTest = QUnit.test;

QUnit.test = Object.assign(function(name, ...args) {
    const skippedTests = INTENDED_DIFFERENCES[QUnit.config.currentModule.name] || [];
    if (skippedTests.includes(name)) return QUnit.skip(name);
    return defineTest.call(this, name, ...args);
}, defineTest);
