import * as util from '../util/index.mjs';
import * as g from '../g/index.mjs';
import { UPDATABLE_MARKER } from '../dia/symbols.mjs';

// default size of jump if not specified in options
var JUMP_SIZE = 5;

// available jump types
// first one taken as default
var JUMP_TYPES = ['arc', 'gap', 'cubic'];

// takes care of math. error for case when jump is too close to end of line
var CLOSE_PROXIMITY_PADDING = 1;

// list of connector types not to jump over.
var IGNORED_CONNECTORS = ['smooth'];

// distance under which two coordinates are considered equal
const TOLERANCE = 1e-6;

// control point distance of a quarter circle approximated by a cubic Bézier curve
// (the same as `V.KAPPA`, which is not defined without SVG support)
const KAPPA = 0.551784;

function sortPointsAscending(p1, p2) {

    let { x: x1, y: y1 } = p1;
    let { x: x2, y: y2 } = p2;

    if (x1 > x2) {

        let swap = x1;
        x1 = x2;
        x2 = swap;

        swap = y1;
        y1 = y2;
        y2 = swap;
    }

    if (y1 > y2) {
        let swap = x1;
        x1 = x2;
        x2 = swap;

        swap = y1;
        y1 = y2;
        y2 = swap;
    }

    return [new g.Point(x1, y1), new g.Point(x2, y2)];
}

function overlapExists(line1, line2) {

    const [{ x: x1, y: y1 }, { x: x2, y: y2 }] = sortPointsAscending(line1.start, line1.end);
    const [{ x: x3, y: y3 }, { x: x4, y: y4 }] = sortPointsAscending(line2.start, line2.end);

    const xMatch = x1 <= x4 && x3 <= x2;
    const yMatch = y1 <= y4 && y3 <= y2;

    return xMatch && yMatch;
}

/**
 * Transform start/end and route into series of lines
 * @param {g.point} sourcePoint start point
 * @param {g.point} targetPoint end point
 * @param {g.point[]} route optional list of route
 * @return {g.line[]} [description]
 */
function createLines(sourcePoint, targetPoint, route) {
    // make a flattened array of all points
    var points = [].concat(sourcePoint, route, targetPoint);
    return points.reduce(function(resultLines, point, idx) {
        // if there is a next point, make a line with it
        var nextPoint = points[idx + 1];
        if (nextPoint != null) {
            resultLines[idx] = g.line(point, nextPoint);
        }
        return resultLines;
    }, []);
}

function getPathBBox(sourcePoint, targetPoint, route) {
    return new g.Polyline([].concat(sourcePoint, route || [], targetPoint)).bbox();
}

// The jumpover state of each paper:
// - `updateList`: the views of the links with the jumpover connector
// - `pending`: the jumps are drawn once the paper has updated the links
// - `updater`: updated by the paper after the links, it draws the jumps
const paperStates = new WeakMap();

// The paper updates the `updater` after the links (`LinkView.UPDATE_PRIORITY` is 1),
// so the jumps are drawn once the routes of all the links are known (see #3636).
const UPDATER_PRIORITY = 4;
const UPDATER_FLAG = 1;

function setupUpdating(jumpOverLinkView) {
    const { paper } = jumpOverLinkView;
    let state = paperStates.get(paper);

    // first time setup for this paper
    if (!state) {
        state = {
            updateList: [],
            pending: false,
            updater: {
                [UPDATABLE_MARKER]: true,
                cid: util.uniqueId('jumpover'),
                confirmUpdate() {
                    state.pending = false;
                    // A priority after the updater, so the paper redraws the links in the same batch.
                    updateJumpOver(paper, UPDATER_PRIORITY + 1);
                    return 0;
                }
            }
        };
        paperStates.set(paper, state);
        const graph = paper.model;
        graph.on('batch:stop', function() {
            if (this.hasActiveBatch()) return;
            if (!paper.isAsync()) {
                updateJumpOver(paper);
                return;
            }
            // The links have their updates scheduled, so their routes are not known yet.
            // The connector updates would be merged into the scheduled ones and the jumps
            // drawn at the old crossings of the links updated later.
            state.pending = true;
            paper.requestViewUpdate(state.updater, UPDATER_FLAG, UPDATER_PRIORITY);
        });
        graph.on('reset', function() {
            state.updateList = [];
            // The paper drops the scheduled updates on reset.
            state.pending = false;
        });
    }

    const { updateList } = state;

    // add this link to a list so it can be updated when some other link is updated
    if (updateList.indexOf(jumpOverLinkView) < 0) {
        updateList.push(jumpOverLinkView);

        // watch for change of connector type or removal of link itself
        // to remove the link from a list of jump over connectors
        jumpOverLinkView.listenToOnce(jumpOverLinkView.model, 'change:connector remove', function() {
            updateList.splice(updateList.indexOf(jumpOverLinkView), 1);
        });
    }
}

/**
 * Handler for a batch:stop event to force
 * update of all registered links with jump over connector
 * @param {object} batchEvent optional object with info about batch
 */
function updateJumpOver(paper, priority) {
    const { updateList } = paperStates.get(paper);
    for (var i = 0; i < updateList.length; i++) {
        const linkView = updateList[i];
        const updateFlag = linkView.getFlag(linkView.constructor.Flags.CONNECTOR);
        paper.requestViewUpdate(linkView, updateFlag, priority ?? linkView.UPDATE_PRIORITY);
    }
}

/**
 * Utility function to collect all intersection points of a single
 * line against group of other lines.
 * @param {g.line} line where to find points
 * @param {g.line[]} crossCheckLines lines to cross
 * @return {g.point[]} list of intersection points
 */
function findLineIntersections(line, crossCheckLines) {
    return util.toArray(crossCheckLines).reduce(function(res, crossCheckLine) {
        var intersection = line.intersection(crossCheckLine);
        if (intersection) {
            res.push(intersection);
        }
        return res;
    }, []);
}

/**
 * Sorting function for list of points by their distance.
 * @param {g.point} p1 first point
 * @param {g.point} p2 second point
 * @return {number} squared distance between points
 */
function sortPoints(p1, p2) {
    return g.line(p1, p2).squaredLength();
}

/**
 * Split input line into multiple based on intersection points.
 * @param {g.line} line input line to split
 * @param {g.point[]} intersections points where to split the line
 * @param {number} jumpSize the size of jump arc (length empty spot on a line)
 * @return {g.line[]} list of lines being split
 */
function createJumps(line, intersections, jumpSize) {
    return intersections.reduce(function(resultLines, point, idx) {
        // skipping points that were merged with the previous line
        // to make bigger arc over multiple lines that are close to each other
        if (point.skip === true) {
            return resultLines;
        }

        // always grab the last line from buffer and modify it
        var lastLine = resultLines.pop() || line;
        const start = lastLine.start;

        // the space a jump needs before the first and after the last crossing
        const margin = jumpSize + CLOSE_PROXIMITY_PADDING;

        const startRoom = start.distance(point);
        const endRoom = lastLine.end.distance(point);

        // if the intersection is on the start or the end of the line,
        // draw that line instead of a jump
        if (startRoom < TOLERANCE || endRoom < TOLERANCE) {
            resultLines.push(lastLine);
            return resultLines;
        }

        // calculate start and end of jump by moving by a given size of jump
        // (the jump must not overshoot the start or the end of the line)
        const jumpStart = g.point(point).move(start, -Math.min(jumpSize, startRoom));
        let jumpEnd = g.point(point).move(start, Math.min(jumpSize, endRoom));

        // Merge every following intersection that is close to the end of the
        // jump, so a track of parallel lines gets one jump instead of many.
        // An intersection closer than `margin` would otherwise be drawn flat.
        let isTrack = false;
        for (let next = idx + 1; next < intersections.length; next++) {
            const nextPoint = intersections[next];
            if (start.distance(nextPoint) - start.distance(jumpEnd) >= margin) break;
            const room = lastLine.end.distance(nextPoint);
            // the intersection is on the end of the line itself
            if (room < TOLERANCE) break;
            nextPoint.skip = true;
            isTrack = true;
            // the jump must not overshoot the end of the line
            jumpEnd = g.point(nextPoint).move(start, Math.min(jumpSize, room));
        }

        // A single intersection too close to the start or the end of the line
        // is not jumped over, only a track of intersections is.
        // Note: nothing was merged, so no intersection was marked to be skipped.
        if (!isTrack && (startRoom < margin || endRoom < margin)) {
            resultLines.push(lastLine);
            return resultLines;
        }

        // finally create a jump line
        var jumpLine = g.line(jumpStart, jumpEnd);
        // it's just simple line but with a `isJump` property
        jumpLine.isJump = true;

        resultLines.push(
            g.line(start, jumpStart),
            jumpLine,
            g.line(jumpEnd, lastLine.end)
        );
        return resultLines;
    }, []);
}

// Whether the jump has to be flipped so it points up (or right). A vertical
// line computed by a router can be a tiny bit off (e.g. `x` differs by 1e-13),
// which must not flip the jump.
function shouldFlipJump(line) {
    const diff = line.start.difference(line.end);
    if (Math.abs(diff.x) > TOLERANCE) return diff.x < 0;
    return diff.y < 0;
}

/**
 * Assemble `D` attribute of a SVG path by iterating given lines.
 * @param {g.line[]} lines source lines to use
 * @param {number} cornerRadius the size of the rounded corners (`0` for sharp corners)
 * @param {number} [jumpSize] the size of jump arc (length empty spot on a line), for the jump lines
 * @param {string} [jumpType] the type of the jumps, for the jump lines
 * @return {string}
 */
function buildPath(lines, cornerRadius, jumpSize, jumpType) {

    var path = new g.Path();
    var segment;

    // first move to the start of a first line
    segment = g.Path.createSegment('M', lines[0].start);
    path.appendSegment(segment);

    // make a paths from lines
    util.toArray(lines).forEach(function(line, index) {

        if (line.isJump) {
            var angle;

            var control1, control2;

            if (jumpType === 'arc') { // approximates semicircle with 2 curves
                angle = -90;
                // make sure the arc always points up (or right)
                if (shouldFlipJump(line)) angle += 180;

                var midpoint = line.midpoint();
                var centerLine = new g.Line(midpoint, line.end).rotate(midpoint, angle);

                if (line.length() > 2 * jumpSize + TOLERANCE) {
                    // A merged jump over several lines: a quarter circle up,
                    // a straight top and a quarter circle down, so it bulges
                    // no more than a single jump (by `jumpSize`).
                    const along = new g.Point(line.end).difference(line.start).normalize(jumpSize);
                    const normal = new g.Point(centerLine.end).difference(midpoint).normalize(jumpSize);
                    const topStart = new g.Point(line.start).offset(along.x + normal.x, along.y + normal.y);
                    const topEnd = new g.Point(line.end).offset(-along.x + normal.x, -along.y + normal.y);
                    path.appendSegment(g.Path.createSegment('C',
                        new g.Point(line.start).offset(normal.x * KAPPA, normal.y * KAPPA),
                        new g.Point(topStart).offset(-along.x * KAPPA, -along.y * KAPPA),
                        topStart
                    ));
                    path.appendSegment(g.Path.createSegment('L', topEnd));
                    path.appendSegment(g.Path.createSegment('C',
                        new g.Point(topEnd).offset(along.x * KAPPA, along.y * KAPPA),
                        new g.Point(line.end).offset(normal.x * KAPPA, normal.y * KAPPA),
                        line.end
                    ));
                    return;
                }

                var halfLine;

                // first half
                halfLine = new g.Line(line.start, midpoint);

                control1 = halfLine.pointAt(2 / 3).rotate(line.start, angle);
                control2 = centerLine.pointAt(1 / 3).rotate(centerLine.end, -angle);

                segment = g.Path.createSegment('C', control1, control2, centerLine.end);
                path.appendSegment(segment);

                // second half
                halfLine = new g.Line(midpoint, line.end);

                control1 = centerLine.pointAt(1 / 3).rotate(centerLine.end, angle);
                control2 = halfLine.pointAt(1 / 3).rotate(line.end, -angle);

                segment = g.Path.createSegment('C', control1, control2, line.end);
                path.appendSegment(segment);

            } else if (jumpType === 'gap') {
                segment = g.Path.createSegment('M', line.end);
                path.appendSegment(segment);

            } else if (jumpType === 'cubic') { // approximates semicircle with 1 curve
                angle = line.start.theta(line.end);

                var xOffset = jumpSize * 0.6;
                var yOffset = jumpSize * 1.35;

                // make sure the arc always points up (or right)
                if (shouldFlipJump(line)) yOffset *= -1;

                control1 = g.Point(line.start.x + xOffset, line.start.y + yOffset).rotate(line.start, angle);
                control2 = g.Point(line.end.x - xOffset, line.end.y + yOffset).rotate(line.end, angle);

                segment = g.Path.createSegment('C', control1, control2, line.end);
                path.appendSegment(segment);
            }

        } else {
            // The route turns where a line is followed by another line.
            // A jump always continues in the direction of its line.
            const isCorner = (index + 1 < lines.length) && !lines[index + 1].isJump;
            if (cornerRadius != 0 && isCorner) {
                appendRoundedCorner(path, line, lines[index + 1], cornerRadius);
            } else {
                path.appendSegment(g.Path.createSegment('L', line.end));
            }
        }
    });

    return path;
}

// Draws `line` up to its end with the corner between `line` and `nextLine`
// rounded, the way the `rounded` connector rounds its corners. The path ends
// on `nextLine`, where the corner ends.
function appendRoundedCorner(path, line, nextLine, cornerRadius) {
    const corner = line.end;
    const [cornerStart, cornerEnd] = [line.start, nextLine.end].map((lineEnd) => {
        // the corner takes at most a half of each of the two lines
        const size = Math.min(cornerRadius, corner.distance(lineEnd) / 2);
        return corner.clone().move(lineEnd, -size).round();
    });
    // a quadratic Bézier curve controlled by `corner`, written as a cubic one
    const [control1, control2] = [cornerStart, cornerEnd].map((point) => new g.Point(
        (1 / 3) * point.x + (2 / 3) * corner.x,
        (2 / 3) * corner.y + (1 / 3) * point.y
    ));
    path.appendSegment(g.Path.createSegment('L', cornerStart));
    path.appendSegment(g.Path.createSegment('C', control1, control2, cornerEnd));
}

/**
 * The path of the route of a link without any jumps.
 * @param {g.point} sourcePoint start point of the link
 * @param {g.point} targetPoint end point of the link
 * @param {g.point[]} route of the link
 * @param {number} radius the radius of the corners
 * @param {boolean} raw whether to return `g.Path` instead of the path data
 * @return {g.Path|string}
 */
function buildPathWithoutJumps(sourcePoint, targetPoint, route, radius, raw) {
    const path = buildPath(createLines(sourcePoint, targetPoint, route), radius);
    return (raw) ? path : path.serialize();
}

/**
 * Actual connector function that will be run on every update.
 * @param {g.point} sourcePoint start point of this link
 * @param {g.point} targetPoint end point of this link
 * @param {g.point[]} route of this link
 * @param {object} opt options
 * @property {number} size optional size of a jump arc
 * @return {string} created `D` attribute of SVG path
 */
export const jumpover = function(sourcePoint, targetPoint, route, opt, linkView) {

    setupUpdating(linkView);

    var raw = opt.raw;
    var jumpSize = opt.size || JUMP_SIZE;
    var jumpType = opt.jump && ('' + opt.jump).toLowerCase();
    // the corners of the route are sharp unless a radius is set
    const cornerRadius = opt.radius || 0;
    var ignoreConnectors = opt.ignoreConnectors || IGNORED_CONNECTORS;

    // grab the first jump type as a default if specified one is invalid
    if (JUMP_TYPES.indexOf(jumpType) === -1) {
        jumpType = JUMP_TYPES[0];
    }

    var paper = linkView.paper;

    if (paperStates.get(paper).pending) {
        // The routes of the other links are not known yet,
        // the jumps are drawn once the paper has updated them.
        return buildPathWithoutJumps(sourcePoint, targetPoint, route, cornerRadius, raw);
    }

    var graph = paper.model;
    var allLinks = graph.getLinks();

    // there is just one link, there is nothing to jump over
    if (allLinks.length === 1) {
        return buildPathWithoutJumps(sourcePoint, targetPoint, route, cornerRadius, raw);
    }

    var thisModel = linkView.model;
    var thisIndex = allLinks.indexOf(thisModel);
    var defaultConnector = paper.options.defaultConnector || {};

    // not all links are meant to be jumped over.
    var links = allLinks.filter(function(link, idx) {

        var connector = link.get('connector') || defaultConnector;

        // avoid jumping over links with connector type listed in `ignored connectors`.
        if (util.toArray(ignoreConnectors).includes(connector.name)) {
            return false;
        }
        // filter out links that are above this one and  have the same connector type
        // otherwise there would double hoops for each intersection
        if (idx > thisIndex) {
            return connector.name !== 'jumpover';
        }
        return true;
    });

    // find views for all links (without creating the views of links that are not visible)
    var linkViews = links.map(function(link) {
        return paper.getCellView(link);
    });

    // Two links can cross only where the bounding boxes of their routes meet,
    // so the links outside of this link's bounding box are left out.
    // It is inflated, since `g.Rect.intersect()` misses boxes that only touch
    // (e.g. the zero-height box of a horizontal link).
    const thisBBox = getPathBBox(sourcePoint, targetPoint, route).inflate(1);
    const isCandidate = links.map((link, i) => {
        const view = linkViews[i];
        if (link === thisModel || !view || !view.sourcePoint || !view.targetPoint) return true;
        return thisBBox.intersect(getPathBBox(view.sourcePoint, view.targetPoint, view.route)) !== null;
    });
    links = links.filter((_, i) => isCandidate[i]);
    linkViews = linkViews.filter((_, i) => isCandidate[i]);

    // create lines for this link
    var thisLines = createLines(
        sourcePoint,
        targetPoint,
        route
    );

    // create lines for all other links
    var linkLines = linkViews.map(function(linkView) {
        if (linkView == null) {
            return [];
        }
        if (linkView === this) {
            return thisLines;
        }
        return createLines(
            linkView.sourcePoint,
            linkView.targetPoint,
            linkView.route
        );
    }, this);

    // transform lines for this link by splitting with jump lines at
    // points of intersection with other links
    var jumpingLines = thisLines.reduce(function(resultLines, thisLine) {
        // iterate all links and grab the intersections with this line
        // these are then sorted by distance so the line can be split more easily
        var intersections = links.reduce(function(res, link, i) {
            // don't intersection with itself
            if (link !== thisModel) {

                const linkLinesToTest = linkLines[i].slice();
                const overlapIndex = linkLinesToTest.findIndex((line) => overlapExists(thisLine, line));

                // Overlap occurs and the end point of one segment lies on thisLine
                if (overlapIndex > -1 && thisLine.containsPoint(linkLinesToTest[overlapIndex].end)) {
                    // Remove the next segment because there will never be a jump
                    linkLinesToTest.splice(overlapIndex + 1, 1);
                }
                const lineIntersections = findLineIntersections(thisLine, linkLinesToTest);
                res.push.apply(res, lineIntersections);
            }
            return res;
        }, []).sort(function(a, b) {
            return sortPoints(thisLine.start, a) - sortPoints(thisLine.start, b);
        });

        if (intersections.length > 0) {
            // split the line based on found intersection points
            resultLines.push.apply(resultLines, createJumps(thisLine, intersections, jumpSize));
        } else {
            // without any intersection the line goes uninterrupted
            resultLines.push(thisLine);
        }
        return resultLines;
    }, []);

    var path = buildPath(jumpingLines, cornerRadius, jumpSize, jumpType);
    return (raw) ? path : path.serialize();
};
