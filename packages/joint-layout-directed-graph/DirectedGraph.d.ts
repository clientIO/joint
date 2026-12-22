/* eslint-disable @typescript-eslint/no-explicit-any */
import type { dia, g } from '@joint/core';
import type { Graph as GLibGraph } from '@dagrejs/graphlib';
import type { graphlib, configUnion } from '@dagrejs/dagre';

export namespace DirectedGraph {

    interface Edge {
        minLen?: number;
        weight?: number;
        labelpos?: 'l' | 'c' | 'r';
        labeloffset?: number;
        width?: number;
        height?: number;
    }

    interface Node {
        width?: number;
        height?: number;
        /**
         * The rank of the node. Used by the `fixed` ranker only and ignored for clusters
         * (elements with embedded children), which are ranked by their children.
         * It is rounded to the nearest integer; a missing, non-numeric or non-finite rank is 0.
         * The empty ranks between the first and the last rank are kept (see `emptyRankSize`).
         * The ranks are meant to be small integers close to each other: the size of the layout
         * and of the `ranks` it returns grows with the span between the first and the last rank.
         * Note that a single element without a rank (rank 0) can make that span large.
         */
        rank?: number;
    }

    interface DagreNodeProperties {
        order?: number;
        rank?: number;
    }

    type CustomOrderCallback = (
        dagreGraph: graphlib.Graph<DagreNodeProperties>,
        graph: dia.Graph,
        order: (graph: graphlib.Graph<DagreNodeProperties>, opts?: configUnion) => void
    ) => void;

    interface LayoutOptions extends ImportOptions, ExportOptions {
        align?: 'UR' | 'UL' | 'DR' | 'DL';
        rankDir?: 'TB' | 'BT' | 'LR' | 'RL';
        /**
         * The algorithm to assign a rank to each element.
         * `fixed` takes the ranks from `exportElement()` (the `rank` property of the node).
         * With `fixed`, the backward links are routed from the source to the target,
         * the links within one rank are not laid out (their vertices are reset with `setVertices`)
         * and link `minLen` is ignored.
         */
        ranker?: 'network-simplex' | 'tight-tree' | 'longest-path' | 'fixed';
        /**
         * The extra size (along the rank direction) of every empty rank
         * between the first and the last rank. Used by the `fixed` ranker only.
         * Without it, an empty rank is as large as `rankSep`.
         */
        emptyRankSize?: number;
        nodeSep?: number;
        edgeSep?: number;
        rankSep?: number;
        marginX?: number;
        marginY?: number;
        resizeClusters?: boolean;
        clusterPadding?: dia.Padding | 'default';
        debugTiming?: boolean;
        disableOptimalOrderHeuristic?: boolean;
        customOrder?: CustomOrderCallback
    }

    interface ImportOptions {
        setPosition?: (element: dia.Element, position: dia.BBox) => void;
        setVertices?: boolean | ((link: dia.Link, vertices: dia.Point[]) => void);
        setLabels?: boolean | ((link: dia.Link, position: dia.Point, points: dia.Point[]) => void);
        /** @deprecated use `setVertices` instead */
        setLinkVertices?: boolean;
    }

    interface ExportOptions {
        exportElement?: (element: dia.Element) => Node;
        exportLink?: (link: dia.Link) => Edge;
    }

    interface ToGraphLibOptions extends ExportOptions {
        [key: string]: any;
    }

    interface Rank {
        /**
         * The number of the rank. With the `fixed` ranker, it is the rank given by the application.
         * With the other rankers, the ranks are numbered from 0 in the rank direction.
         */
        rank: number;
        /** The start of the rank along the rank axis (`x` for `LR` and `RL`, `y` for `TB` and `BT`). */
        start: number;
        /** The end of the rank along the rank axis. */
        end: number;
        /** Whether there is no element in the rank (the `fixed` ranker only). */
        empty: boolean;
    }

    interface FromGraphLibOptions extends ImportOptions {
        graph?: dia.Graph;
        [key: string]: any;
    }

    /**
     * Lays out the graph and returns its bounding box. The returned rectangle also has
     * the `ranks` of the layout on it, from the first to the last rank. They cover the
     * bounding box along the rank axis without gaps: the border between two neighboring
     * ranks is in the middle of the gap between their elements.
     * With the `fixed` ranker, there is one item for every rank between the first and
     * the last one (the empty ranks too), so the array grows with the span of the ranks.
     */
    export function layout(graph: dia.Graph | dia.Cell[], opt?: LayoutOptions): g.Rect & { ranks: Rank[] };

    export function toGraphLib(graph: dia.Graph, opt?: ToGraphLibOptions): GLibGraph;

    export function fromGraphLib(glGraph: GLibGraph, opt?: FromGraphLibOptions): dia.Graph;

    /** @deprecated pass the `graph` option instead */
    export function fromGraphLib(this: dia.Graph, glGraph: any, opt?: { [key: string]: any }): dia.Graph;

    /** @deprecated use `FromGraphLibOptions` instead */
    type fromGraphLibOptions = FromGraphLibOptions;

    /** @deprecated use `ToGraphLibOptions` instead */
    type toGraphLibOptions = ToGraphLibOptions;
}
