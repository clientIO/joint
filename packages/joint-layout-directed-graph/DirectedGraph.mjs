import * as dagreUtil from '@dagrejs/dagre';
import * as graphlibUtil from '@dagrejs/graphlib';
import { util, g, dia } from '@joint/core';
import { prepareFixedRanks, finishFixedRanks, getRankExtents } from './fixedRanker.mjs';

// A cluster is ranked by its children, so its own rank is never passed to dagre.
function removeClusterRanks(glGraph) {

    glGraph.nodes().forEach((nodeId) => {
        if (glGraph.children(nodeId).length === 0) return;
        const label = glGraph.node(nodeId);
        if (!label || !('rank' in label)) return;
        // The label is copied, so the object returned by `exportElement()` keeps its rank.
        const clusterLabel = { ...label };
        delete clusterLabel.rank;
        glGraph.setNode(nodeId, clusterLabel);
    });
}

// The ranks dagre gave to the (non-cluster) nodes, numbered from 0 without gaps.
function getNodeRanks(glGraph) {

    const dagreRanks = new Map();
    glGraph.nodes().forEach((nodeId) => {
        if (glGraph.children(nodeId).length > 0) return;
        dagreRanks.set(nodeId, glGraph.node(nodeId).rank);
    });
    const usedRanks = Array.from(new Set(dagreRanks.values())).sort((a, b) => a - b);
    const rankByDagreRank = new Map(usedRanks.map((dagreRank, index) => [dagreRank, index]));
    const ranks = new Map();
    dagreRanks.forEach((dagreRank, nodeId) => ranks.set(nodeId, rankByDagreRank.get(dagreRank)));
    return ranks;
}

// Describes the ranks of the layout: one item per rank, from the first to the last rank,
// with its `start` and `end` along the rank axis. The ranks cover the `bbox` without gaps:
// the border between two neighboring ranks is in the middle of the gap between their nodes.
// `nodeRanks` maps the (non-cluster) nodes to their ranks. An empty rank between two of
// them (the `fixed` ranker only) is `emptyRankSize` larger than the gap between two ranks.
function getRanks(glGraph, bbox, nodeRanks, emptyRankSize) {

    const rankDir = (glGraph.graph().rankdir || 'TB').toUpperCase();
    const horizontal = (rankDir === 'LR' || rankDir === 'RL');
    const axis = horizontal ? 'x' : 'y';
    const dimension = horizontal ? 'width' : 'height';

    const extents = getRankExtents(glGraph, nodeRanks, rankDir);
    if (extents.length === 0) return [];

    const ranks = [];
    let start = Math.min(bbox[axis], extents[0].start);
    extents.forEach((extent, index) => {
        const { rank } = extent;
        const nextExtent = extents[index + 1];
        if (!nextExtent) {
            const end = Math.max(bbox[axis] + bbox[dimension], extent.end);
            ranks.push({ rank, start, end, empty: false });
            return;
        }
        // Every rank is separated from the next one by the same gap. An empty rank
        // is `emptyRankSize` large and the border of a rank is in the middle of a gap.
        const emptyRankCount = Math.abs(nextExtent.rank - rank) - 1;
        const gapSize = (nextExtent.start - extent.end - emptyRankCount * emptyRankSize) / (emptyRankCount + 1);
        const end = extent.end + gapSize / 2;
        ranks.push({ rank, start, end, empty: false });
        const rankStep = Math.sign(nextExtent.rank - rank);
        const laneSize = gapSize + emptyRankSize;
        for (let i = 1; i <= emptyRankCount; i++) {
            ranks.push({
                rank: rank + i * rankStep,
                start: end + (i - 1) * laneSize,
                end: end + i * laneSize,
                empty: true
            });
        }
        start = end + emptyRankCount * laneSize;
    });

    return ranks.sort((a, b) => a.rank - b.rank);
}

export const DirectedGraph = {

    exportElement: function(element) {

        // The width and height of the element.
        return element.size();
    },

    exportLink: function(link) {

        var labelSize = link.get('labelSize') || {};
        var edge = {
            // The number of ranks to keep between the source and target of the edge.
            minLen: link.get('minLen') || 1,
            // The weight to assign edges. Higher weight edges are generally
            // made shorter and straighter than lower weight edges.
            weight: link.get('weight') || 1,
            // Where to place the label relative to the edge.
            // l = left, c = center r = right.
            labelpos: link.get('labelPosition') || 'c',
            // How many pixels to move the label away from the edge.
            // Applies only when labelpos is l or r.
            labeloffset: link.get('labelOffset') || 0,
            // The width of the edge label in pixels.
            width: labelSize.width || 0,
            // The height of the edge label in pixels.
            height: labelSize.height || 0
        };

        return edge;
    },

    importElement: function(nodeId, glGraph, graph, opt) {

        const element = graph.getCell(nodeId);
        const glNode = glGraph.node(nodeId);

        if (util.isFunction(opt.setPosition)) {
            opt.setPosition(element, glNode);
        } else {
            element.set('position', {
                x: glNode.x - glNode.width / 2,
                y: glNode.y - glNode.height / 2
            });
        }

        // check if we want to use Dagre's default cluster padding
        if (opt.resizeClusters && (opt.clusterPadding === 'default')) {
            // check if element is a cluster (clusters has no `rank` assigned)
            if (glNode.rank === undefined) {
                element.set('size', {
                    width: glNode.width,
                    height: glNode.height
                });
            }
        } // else: possibly apply numeric `opt.clusterPadding` (see `layout()` function)
    },

    importLink: function(edgeObj, glGraph, graph, opt) {

        const SIMPLIFY_THRESHOLD = 0.001;

        const link = graph.getCell(edgeObj.name);
        const glEdge = glGraph.edge(edgeObj);
        const points = glEdge.points || [];
        const polyline = new g.Polyline(points);

        // check the `setLinkVertices` here for backwards compatibility
        if (opt.setVertices || opt.setLinkVertices) {
            if (util.isFunction(opt.setVertices)) {
                opt.setVertices(link, points);
            } else {
                // simplify the `points` polyline
                polyline.simplify({ threshold: SIMPLIFY_THRESHOLD });
                const polylinePoints = polyline.points.map((point) => (point.toJSON())); // JSON of points after simplification
                const numPolylinePoints = polylinePoints.length; // number of points after simplification
                // set simplified polyline points as link vertices
                // remove first and last polyline points (= source/target connectionPoints)
                link.set('vertices', polylinePoints.slice(1, numPolylinePoints - 1));
            }
        }

        if (opt.setLabels && ('x' in glEdge) && ('y' in glEdge)) {
            const labelPosition = { x: glEdge.x, y: glEdge.y };
            if (util.isFunction(opt.setLabels)) {
                opt.setLabels(link, labelPosition, points);
            } else {
                // convert the absolute label position to a relative position
                // towards the closest point on the edge
                const length = polyline.closestPointLength(labelPosition);
                const closestPoint = polyline.pointAtLength(length);
                const distance = (length / polyline.length());
                const offset = new g.Point(labelPosition).difference(closestPoint).toJSON();
                link.label(0, {
                    position: {
                        distance: distance,
                        offset: offset
                    }
                });
            }
        }
    },

    layout: function(graphOrCells, opt) {

        var graph;

        if (graphOrCells instanceof dia.Graph) {
            graph = graphOrCells;
        } else {
            // Create a temporary graph to layout the given cells.
            // Layers has no significance to the layout process.
            graph = new dia.Graph(null, { ignoreLayers: true });
            // Reset cells in dry mode so the graph reference is not stored on the cells.
            // `sort: false` to prevent elements to change their order based on the z-index
            graph.resetCells(graphOrCells, { dry: true, sort: false });
        }

        // This is not needed anymore.
        graphOrCells = null;

        opt = util.defaults(opt || {}, {
            resizeClusters: true,
            clusterPadding: 10,
            exportElement: this.exportElement,
            exportLink: this.exportLink,
            disableOptimalOrderHeuristic: false
        });

        // create a graphlib.Graph that represents the joint.dia.Graph
        // var glGraph = graph.toGraphLib({
        var glGraph = DirectedGraph.toGraphLib(graph, {
            directed: true,
            // We are about to use edge naming feature.
            multigraph: true,
            // We are able to layout graphs with embeds.
            compound: true,
            setNodeLabel: opt.exportElement,
            setEdgeLabel: opt.exportLink,
            setEdgeName: function(link) {
                // Graphlib edges have no ids. We use edge name property
                // to store and retrieve ids instead.
                return link.id;
            }
        });

        var glLabel = {};
        var marginX = (util.isNumber(opt.marginX)) ? opt.marginX : 0;
        var marginY = (util.isNumber(opt.marginY)) ? opt.marginY : 0;

        // Dagre layout accepts options as lower case.
        // Direction for rank nodes. Can be TB, BT, LR, or RL
        if (opt.rankDir) glLabel.rankdir = opt.rankDir;
        // Alignment for rank nodes. Can be UL, UR, DL, or DR
        if (opt.align) glLabel.align = opt.align;
        // Number of pixels that separate nodes horizontally in the layout.
        if (util.isNumber(opt.nodeSep)) glLabel.nodesep = opt.nodeSep;
        // Number of pixels that separate edges horizontally in the layout.
        if (util.isNumber(opt.edgeSep)) glLabel.edgesep = opt.edgeSep;
        // Number of pixels between each rank in the layout.
        if (util.isNumber(opt.rankSep)) glLabel.ranksep = opt.rankSep;
        // Type of algorithm to assign a rank to each node in the input graph.
        // Possible values: network-simplex, tight-tree, longest-path or fixed
        removeClusterRanks(glGraph);
        let fixedRanks = null;
        if (opt.ranker === 'fixed') {
            fixedRanks = prepareFixedRanks(glGraph);
            glLabel.ranker = fixedRanks.ranker;
        } else if (opt.ranker) {
            glLabel.ranker = opt.ranker;
        }
        // Number of pixels to use as a margin around the left and right of the graph.
        glLabel.marginx = marginX;
        // Number of pixels to use as a margin around the top and bottom of the graph.
        glLabel.marginy = marginY;

        // Set the option object for the graph label.
        glGraph.setGraph(glLabel);

        // Custom order callback.
        let customOrder;
        if (util.isFunction(opt.customOrder)) {
            customOrder = (dagreGraph, order) => {
                opt.customOrder(dagreGraph, graph, order);
            };
        }

        // Executes the layout.
        dagreUtil.layout(glGraph, {
            debugTiming: !!opt.debugTiming,
            disableOptimalOrderHeuristic: !!opt.disableOptimalOrderHeuristic,
            customOrder,
        });

        let nodeRanks, emptyRankSize;
        if (fixedRanks) {
            nodeRanks = fixedRanks.ranks;
            emptyRankSize = finishFixedRanks(glGraph, fixedRanks, opt);
        } else {
            nodeRanks = getNodeRanks(glGraph);
            emptyRankSize = 0;
        }

        // Wrap all graph changes into a batch.
        graph.startBatch('layout');

        if (fixedRanks && (opt.setVertices || opt.setLinkVertices)) {
            // Links within one rank are not laid out, so they have no route.
            fixedRanks.sameRankLinkIds.forEach((linkId) => {
                const link = graph.getCell(linkId);
                if (util.isFunction(opt.setVertices)) {
                    opt.setVertices(link, []);
                } else {
                    link.set('vertices', []);
                }
            });
        }

        DirectedGraph.fromGraphLib(glGraph, {
            importNode: this.importElement,
            importEdge: this.importLink,
            ...opt,
            graph,
        });

        if (opt.resizeClusters && (opt.clusterPadding !== 'default')) {
            // Resize and reposition cluster elements
            // Filter out top-level clusters (nodes without a parent and with children) and map them to cells
            const topLevelClusters = glGraph.nodes()
                .filter(v => !glGraph.parent(v) && glGraph.children(v).length > 0)
                .map(graph.getCell.bind(graph));

            // Since the `opt.deep` is set to `true`, the `fitToChildren` method is applied in reverse-depth
            // order starting from the deepest descendant - working its way up to the top-level clusters.
            util.invoke(topLevelClusters, 'fitToChildren', { padding: opt.clusterPadding, deep: true });
        }

        graph.stopBatch('layout');

        // Width and height of the graph extended by margins.
        var glSize = glGraph.graph();
        // Return the bounding box of the graph after the layout, with the ranks on it.
        const bbox = new g.Rect(
            marginX,
            marginY,
            Math.abs(glSize.width - 2 * marginX),
            Math.abs(glSize.height - 2 * marginY)
        );
        bbox.ranks = getRanks(glGraph, bbox, nodeRanks, emptyRankSize);
        return bbox;
    },

    fromGraphLib: function(glGraph, opt) {

        opt = opt || {};

        var importNode = opt.importNode || util.noop;
        var importEdge = opt.importEdge || util.noop;
        var graph = opt.graph;
        if (!graph) {
            // The graph should be required as an option.
            // @deprecated
            if (this instanceof dia.Graph) {
                // Backwards compatibility.
                graph = this;
            } else {
                graph = new dia.Graph();
            }
        }

        // Import all nodes.
        glGraph.nodes().forEach(function(node) {
            importNode.call(graph, node, glGraph, graph, opt);
        });

        // Import all edges.
        glGraph.edges().forEach(function(edge) {
            importEdge.call(graph, edge, glGraph, graph, opt);
        });

        return graph;
    },

    // Create new graphlib graph from existing JointJS graph.
    toGraphLib: function(graph, opt = {}) {

        const glGraphType = util.pick(opt, 'directed', 'compound', 'multigraph');
        const glGraph = new graphlibUtil.Graph(glGraphType);
        const setNodeLabel = opt.setNodeLabel || util.noop;
        const setEdgeLabel = opt.setEdgeLabel || util.noop;
        const setEdgeName = opt.setEdgeName || util.noop;

        for (const cell of graph.getCells()) {
            if (cell.isLink()) {

                var source = cell.get('source');
                var target = cell.get('target');

                // Links that end at a point are ignored.
                if (!source.id || !target.id) break;

                // Note that if we are creating a multigraph we can name the edges. If
                // we try to name edges on a non-multigraph an exception is thrown.
                glGraph.setEdge(source.id, target.id, setEdgeLabel(cell), setEdgeName(cell));

            } else {

                glGraph.setNode(cell.id, setNodeLabel(cell));

                // For the compound graphs we have to take embeds into account.
                if (glGraph.isCompound() && cell.has('parent')) {
                    const parentId = cell.get('parent');
                    if (graph.getCell(parentId)) {
                        // Make sure the parent cell is included in the graph (this can
                        // happen when the layout is run on part of the graph only).
                        glGraph.setParent(cell.id, parentId);
                    }
                }
            }
        }

        return glGraph;
    }
};
