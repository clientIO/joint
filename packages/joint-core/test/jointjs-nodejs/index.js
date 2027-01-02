'use strict';

const { expect } = require('chai');
const joint = require('../../build/joint');

describe('Sanity check', () => {
    describe('require', () => {
        it('should return a non-empty object', () => {
            expect(joint).to.be.an('object');
            expect(joint).to.not.be.empty;
        });

        it('should contain Graph constructor', () => {
            expect(joint).to.exist;
            expect(joint.dia).to.exist;
            expect(joint.dia.Graph).to.exist;
            expect(joint.dia.Graph).to.be.a('function');
        });
    });
});

describe('Graph', () => {
    describe('#addCell()', () => {
        it('should add a cell to the graph cells collection', () => {
            const graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
            const cell = new joint.shapes.standard.Rectangle({
                attrs: { label: { fill: 'yellow' }}
            });

            graph.addCell(cell);

            expect(graph.get('cells')).to.have.lengthOf(1);
            expect(graph.get('cells').at(0)).to.be.an.instanceOf(joint.shapes.standard.Rectangle);
        });
    });

    describe('events', () => {
        it('should trigger add event when new cell has been added', () => {
            const graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
            const cell = new joint.shapes.standard.Rectangle({
                attrs: { label: { fill: 'yellow' }}
            });
            let eventTriggered = false;

            graph.on('add', () => { eventTriggered = true; });
            graph.addCell(cell);

            expect(eventTriggered).to.be.true;
        });
    });
});

describe('util.setByPath()', () => {
    it('should not replace the prototype with the last path segment', () => {
        const proto = { polluted: true };
        const obj = { a: {}};
        joint.util.setByPath(obj, 'a/__proto__', proto);
        joint.util.setByPath(obj, '__proto__', proto);
        joint.util.setByPath(obj, ['__proto__'], proto);
        expect(Object.getPrototypeOf(obj.a)).to.equal(Object.prototype);
        expect(Object.getPrototypeOf(obj)).to.equal(Object.prototype);
        expect({}.polluted).to.be.undefined;
    });

    it('should set `constructor` as the last path segment as an own property', () => {
        const obj = {};
        joint.util.setByPath(obj, 'data/constructor', 1);
        expect(obj).to.deep.equal({ data: { constructor: 1 }});
        // the two-step sequence
        joint.util.setByPath(obj, 'constructor', {});
        joint.util.setByPath(obj, 'constructor/prototype/polluted', true);
        expect({}.polluted).to.be.undefined;
        expect(Object.prototype.polluted).to.be.undefined;
    });
});

describe('util.unsetByPath()', () => {
    it('should ignore `__proto__` as the last path segment', () => {
        const obj = { a: 1 };
        joint.util.unsetByPath(obj, '__proto__');
        expect(Object.getPrototypeOf(obj)).to.equal(Object.prototype);
        expect(obj).to.deep.equal({ a: 1 });
    });
});

describe('Graph type resolution', () => {
    [
        'constructor', 'constructor.constructor', 'toString', '__proto__', 'hasOwnProperty',
        'standard.constructor', 'standard.Rectangle.define', 'standard.Rectangle.__super__.addPorts'
    ].forEach((type) => {
        it(`should not resolve cell type "${type}"`, () => {
            const graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
            expect(graph.getTypeConstructor(type)).to.be.null;
            expect(() => graph.fromJSON({ cells: [{ id: 'a', type }] })).to.throw(/Could not find cell constructor/);
            // The graph remains usable
            graph.fromJSON({ cells: [{ id: 'b', type: 'standard.Rectangle' }] });
            expect(graph.getCells()).to.have.lengthOf(1);
        });
    });

    it('should resolve cell constructors', () => {
        const graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
        expect(graph.getTypeConstructor('standard.Rectangle')).to.equal(joint.shapes.standard.Rectangle);
        const inheritingGraph = new joint.dia.Graph({}, { cellNamespace: Object.create(joint.shapes) });
        expect(inheritingGraph.getTypeConstructor('standard.Rectangle')).to.equal(joint.shapes.standard.Rectangle);
    });

    ['constructor', 'constructor.constructor', 'toString', '__proto__', 'GraphLayer.extend'].forEach((type) => {
        it(`should not resolve layer type "${type}"`, () => {
            const graph = new joint.dia.Graph({}, { cellNamespace: joint.shapes });
            expect(() => graph.fromJSON({ layers: [{ id: 'l', type }], cells: [] })).to.throw(/Could not find layer constructor/);
        });
    });
});

// There is no DOM here: only the functions of Vectorizer that do not need it are available.
describe('Vectorizer', () => {
    const { V, g } = joint;

    it('should throw when an element is created', () => {
        expect(() => V('rect')).to.throw('SVG is required to use Vectorizer.');
    });

    describe('V.normalizePathData()', () => {
        it('should convert the path data to M, L, C and Z commands', () => {
            expect(V.normalizePathData('M 10 10 H 20')).to.equal('M 10 10 L 20 10');
            expect(V.normalizePathData('m 10 10 l 10 0 v 10 z')).to.equal('M 10 10 L 20 10 L 20 20 Z');
            expect(V.normalizePathData('M 20 20 Q 40 0 60 20')).to.match(/^M 20 20 C /);
            expect(V.normalizePathData('M 30 15 A 15 15 0 0 0 15 30')).to.match(/^M 30 15 C /);
        });

        it('should return the path data of an empty path for data that can not be parsed', () => {
            expect(V.normalizePathData('invalid')).to.equal('M 0 0');
        });

        it('should make the path data usable by the geometry library', () => {
            const d = 'M -10 0 A 10 10 0 1 0 10 0 A 10 10 0 1 0 -10 0 Z';
            expect(g.Path.isDataSupported(d)).to.be.false;
            const path = new g.Path(V.normalizePathData(d));
            const bbox = path.bbox().round();
            expect(bbox.toJSON()).to.deep.equal({ x: -10, y: -10, width: 20, height: 20 });
        });
    });

    describe('V.rectToPath()', () => {
        it('should convert a rectangle to path data', () => {
            expect(V.rectToPath({ x: 0, y: 0, width: 10, height: 20 })).to.equal('M 0 0 H 10 V 20 H 0 V 0 Z');
            expect(V.rectToPath({ x: 0, y: 0, width: 10, height: 20, rx: 2, ry: 3 })).to.equal(
                'M 0 3 v 14 a 2 3 0 0 0 2 3 h 6 a 2 3 0 0 0 2 -3 v -14 a 2 3 0 0 0 -2 -3 h -6 a 2 3 0 0 0 -2 3 Z'
            );
        });
    });

    describe('V.createSlicePathData()', () => {
        it('should create the path data of a slice', () => {
            expect(V.createSlicePathData(0, 10, 0, 2 * Math.PI)).to.equal('M0,10A10,10 0 1,1 0,-10A10,10 0 1,1 0,10Z');
            expect(V.createSlicePathData(0, 10, 0, 1)).to.match(/^M10,0A10,10 0 0,1 .+L0,0Z$/);
        });
    });

    describe('V.matrixToTransformString()', () => {
        it('should convert a matrix to a transform string', () => {
            expect(V.matrixToTransformString({ a: 2, b: 0, c: 0, d: 3, e: 10, f: 20 })).to.equal('matrix(2,0,0,3,10,20)');
        });
    });

    describe('V.transformPoint(), V.transformLine(), V.transformPolyline(), V.transformRect()', () => {
        const matrix = { a: 2, b: 0, c: 0, d: 3, e: 10, f: 20 };

        it('should transform the geometry with the matrix', () => {
            expect(V.transformPoint({ x: 1, y: 1 }, matrix).toJSON()).to.deep.equal({ x: 12, y: 23 });
            expect(V.transformLine(new g.Line({ x: 0, y: 0 }, { x: 1, y: 1 }), matrix).toString()).to.equal('10@20 12@23');
            expect(V.transformPolyline(new g.Polyline([{ x: 0, y: 0 }, { x: 1, y: 1 }]), matrix).toString()).to.equal('10@20,12@23');
            expect(V.transformRect({ x: 0, y: 0, width: 1, height: 1 }, matrix).toJSON()).to.deep.equal({ x: 10, y: 20, width: 2, height: 3 });
        });
    });

    it('should expose the constants and the geometry library', () => {
        expect(V.KAPPA).to.equal(g.KAPPA);
        expect(V.namespace.svg).to.equal('http://www.w3.org/2000/svg');
        expect(V.g.Point).to.equal(g.Point);
    });

    it('should not define the functions that need the DOM', () => {
        expect(V.createSVGMatrix).to.be.undefined;
        expect(V.transformStringToMatrix).to.be.undefined;
    });
});
