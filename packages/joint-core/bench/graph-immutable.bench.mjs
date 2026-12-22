// Benchmark of the experimental `immutable` option of `dia.Graph`: the same
// writes on the default graph and on `new dia.Graph({}, { immutable: true })`.
// Run with `node bench/graph-immutable.bench.mjs` in `packages/joint-core`.
// Pass `mutable` or `immutable` as an argument to run only one of them.
//
// The measurement is made to hold on a busy machine:
// - It counts the processor time of this process, not the wall-clock time,
//   so the time spent waiting for a processor is left out.
// - The two modes of a task are measured in turns, round by round, so both
//   meet the same conditions.
// - The result is the fastest round: other work can only make a round slower.
//   The median of the rounds is reported next to it, to show the spread.
//
// Every task works with a graph that is prepared once. A run of a cell task
// writes to a slice of the cells, and every pass over the cells writes
// different values than the pass before, so that no write is skipped as a no-op.
import { dia } from '../src/core.mjs';

const CELL_COUNT = 1000;
// The number of the cells a single run of a cell task writes to.
const SLICE_SIZE = 100;
// The number of the measurements of a task in each mode.
const ROUND_COUNT = 25;
// The processor time of a single measurement, in microseconds.
const ROUND_TIME = 25000;
const MUTABLE = 'mutable';
const IMMUTABLE = 'immutable';
const MODES = process.argv.length > 2 ? process.argv.slice(2) : [MUTABLE, IMMUTABLE];
const CELL_NAMESPACE = { bench: { Node: dia.Element }};
const FILLS = ['red', 'blue'];

function createGraph(mode) {
    return new dia.Graph({}, { cellNamespace: CELL_NAMESPACE, immutable: mode === IMMUTABLE });
}

// The JSON of an element with nested position, size, attrs and data.
function createElementJSON(i) {
    return {
        type: 'bench.Node',
        id: `element-${i}`,
        z: i,
        position: { x: i % 40 * 50, y: Math.floor(i / 40) * 50 },
        size: { width: 40, height: 30 },
        angle: 0,
        attrs: {
            body: { fill: 'white', stroke: 'black', strokeWidth: 2 },
            label: { text: `Element ${i}`, fill: 'black' }
        },
        data: { a: { b: i, c: [i, i + 1] }, tags: ['x', 'y'], meta: { owner: 'bench' }}
    };
}

function createElementsJSON() {
    return Array.from({ length: CELL_COUNT }, (_, i) => createElementJSON(i));
}

function createFilledGraph(mode) {
    const graph = createGraph(mode);
    graph.resetCells(createElementsJSON());
    return graph;
}

// Two sets of `data` values to alternate between.
const dataValues = [0, 1].map((set) => {
    return Array.from({ length: CELL_COUNT }, (_, i) => ({ a: { b: -i - set }, tags: [], meta: { owner: 'next' }}));
});

// A write to a single cell: `(cell, index, pass) => void`.
const cellTasks = {
    'cell.set("data", object)': (cell, i, pass) => cell.set('data', dataValues[pass % 2][i]),
    'cell.set("data", same object)': (cell) => cell.set('data', cell.get('data')),
    'cell.prop("data/a/b", number)': (cell, i, pass) => cell.prop('data/a/b', pass + i),
    'cell.attr("body/fill", color)': (cell, i, pass) => cell.attr('body/fill', FILLS[pass % 2]),
    'element.position(x, y)': (cell, i, pass) => cell.position(pass, i),
    'element.translate(dx, dy)': (cell) => cell.translate(5, 7),
    'element.resize(width, height)': (cell, i, pass) => cell.resize(40 + pass % 2, 30),
    'position + attr + prop + resize': (cell, i, pass) => {
        cell.position(pass, i);
        cell.attr('body/fill', FILLS[pass % 2]);
        cell.prop('data/a/b', pass + i);
        cell.resize(40 + pass % 2, 30);
    }
};

// An operation on the whole graph: `(graph, json, mode) => result`.
const graphTasks = {
    'new graph + addCells(json)': (graph, json, mode) => createGraph(mode).addCells(json),
    'graph.resetCells(json)': (graph, json) => graph.resetCells(json),
    'graph.toJSON()': (graph) => graph.toJSON()
};

// Keeps the result alive, so that the timed call cannot be optimized away.
const sink = { value: undefined };

// Returns a function that writes to the next slice of the cells.
function createCellRun(mode, write) {
    const graph = createFilledGraph(mode);
    const cells = graph.getCells();
    let run = 0;
    return () => {
        run++;
        const start = run * SLICE_SIZE % CELL_COUNT;
        const pass = Math.floor(run * SLICE_SIZE / CELL_COUNT);
        graph.startBatch('bench');
        for (let i = start; i < start + SLICE_SIZE; i++) write(cells[i], i, pass);
        graph.stopBatch('bench');
    };
}

function createGraphRun(mode, operate) {
    const graph = createFilledGraph(mode);
    const json = createElementsJSON();
    return () => {
        sink.value = operate(graph, json, mode);
    };
}

const tasks = [
    ...Object.entries(cellTasks).map(([name, write]) => {
        return { name, cellCount: SLICE_SIZE, createRun: (mode) => createCellRun(mode, write) };
    }),
    ...Object.entries(graphTasks).map(([name, operate]) => {
        return { name, cellCount: CELL_COUNT, createRun: (mode) => createGraphRun(mode, operate) };
    })
];

// The processor time of the given number of runs, in microseconds.
function measure(run, runCount) {
    const start = process.cpuUsage();
    for (let i = 0; i < runCount; i++) run();
    const { user, system } = process.cpuUsage(start);
    return user + system;
}

// The number of runs that takes `ROUND_TIME`. Finding it also warms the code up.
function calibrate(run) {
    let runCount = 1;
    while (measure(run, runCount) < ROUND_TIME) runCount *= 2;
    return runCount;
}

function summarize(times) {
    const sorted = [...times].sort((a, b) => a - b);
    return { fastest: sorted[0], median: sorted[Math.floor(sorted.length / 2)] };
}

// The times of a task per cell in each mode, in microseconds.
function measureTask(task) {
    const runners = MODES.map((mode) => {
        const run = task.createRun(mode);
        return { mode, run, runCount: calibrate(run), times: [] };
    });
    const reversedRunners = [...runners].reverse();
    for (let round = 0; round < ROUND_COUNT; round++) {
        // The mode that goes first alternates, so that neither always inherits the other's garbage.
        const order = round % 2 === 0 ? runners : reversedRunners;
        for (const runner of order) {
            const time = measure(runner.run, runner.runCount);
            runner.times.push(time / (runner.runCount * task.cellCount));
        }
    }
    return Object.fromEntries(runners.map(({ mode, times }) => [mode, summarize(times)]));
}

function formatTime(time) {
    if (!time) return '';
    return `${time.fastest.toFixed(3)} µs (median ${time.median.toFixed(3)})`;
}

function formatRatio(mutable, immutable, measure) {
    if (!mutable || !immutable) return '';
    return `${(mutable[measure] / immutable[measure]).toFixed(2)}x`;
}

const header = ['task', MUTABLE, IMMUTABLE, 'speed-up (fastest)', 'speed-up (median)'];
const rows = tasks.map((task) => {
    const { [MUTABLE]: mutable, [IMMUTABLE]: immutable } = measureTask(task);
    return [
        task.name,
        formatTime(mutable),
        formatTime(immutable),
        formatRatio(mutable, immutable, 'fastest'),
        formatRatio(mutable, immutable, 'median')
    ];
});
const widths = header.map((_, column) => Math.max(...[header, ...rows].map((row) => row[column].length)));
const lines = [header, ...rows].map((row) => row.map((value, column) => value.padEnd(widths[column])).join('  '));

process.stdout.write(`\ndia.Graph: processor time per cell (${CELL_COUNT} cells, fastest of ${ROUND_COUNT} rounds)\n\n${lines.join('\n')}\n\n`);
