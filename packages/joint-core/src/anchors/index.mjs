import * as util from '../util/index.mjs';
import { Rect, snapToGrid, toRad } from '../g/index.mjs';
import { resolveRef } from '../linkAnchors/index.mjs';

const Side = {
    LEFT: 'left',
    RIGHT: 'right',
    TOP: 'top',
    BOTTOM: 'bottom',
};

const SideMode = {
    PREFER_HORIZONTAL: 'prefer-horizontal',
    PREFER_VERTICAL: 'prefer-vertical',
    HORIZONTAL: 'horizontal',
    VERTICAL: 'vertical',
    AUTO: 'auto',
    TOP_BOTTOM: 'top-bottom',
    BOTTOM_TOP: 'bottom-top',
    LEFT_RIGHT: 'left-right',
    RIGHT_LEFT: 'right-left',
};

function getModelBBoxFromConnectedLink(element, link, endType, rotate) {

    const portId = link.get(endType).port;
    if (element.hasPort(portId)) {
        return element.getPortBBox(portId, { rotate });
    }

    return element.getBBox({ rotate });
}

function getMiddleSide(rect, point, opt, endType) {

    const { preferenceThreshold = 0, mode } = opt;
    const { x, y } = point;
    const { x: left , y: top, width, height } = rect;

    switch (mode) {

        case SideMode.PREFER_VERTICAL: {
            const {
                top: topThreshold,
                bottom: bottomThreshold
            } = util.normalizeSides(preferenceThreshold);
            const bottom = top + height;
            if (y > top - topThreshold && y < bottom + bottomThreshold) {
                const cx = left + width / 2;
                return (x < cx) ? Side.LEFT : Side.RIGHT;
            }
        }
        // eslint-disable-next-line no-fallthrough
        case SideMode.VERTICAL: {
            const cy = top + height / 2;
            return (y < cy) ? Side.TOP : Side.BOTTOM;
        }

        case SideMode.PREFER_HORIZONTAL: {
            const {
                left: leftThreshold,
                right: rightThreshold
            } = util.normalizeSides(preferenceThreshold);
            const right = left + width;
            if (x > left - leftThreshold && x < right + rightThreshold) {
                const cy = top + height / 2;
                return (y < cy) ? Side.TOP : Side.BOTTOM;
            }
        }
        // eslint-disable-next-line no-fallthrough
        case SideMode.HORIZONTAL: {
            const cx = left + width / 2;
            return (x < cx) ? Side.LEFT : Side.RIGHT;
        }

        case SideMode.TOP_BOTTOM:
            return endType === 'source' ? Side.TOP : Side.BOTTOM;

        case SideMode.BOTTOM_TOP:
            return endType === 'source' ? Side.BOTTOM : Side.TOP;

        case SideMode.LEFT_RIGHT:
            return endType === 'source' ? Side.LEFT : Side.RIGHT;

        case SideMode.RIGHT_LEFT:
            return endType === 'source' ? Side.RIGHT : Side.LEFT;

        case SideMode.AUTO:
        default: {
            return rect.sideNearestToPoint(point);
        }
    }
}

// Coordinates closer to the edge than this lie on the edge. It absorbs the rounding errors
// of measured and rotated boxes, and matches the precision the link view rounds anchors to.
const EDGE_TOLERANCE = 0.01;

// Snap a coordinate that lies between the two edges to the closest grid line between them.
// A coordinate on an edge or outside of the edges does not change, nor does one with no
// grid line to snap to.
function snapCoordinateToGrid(value, min, max, gridSize) {
    if (value <= min + EDGE_TOLERANCE || value >= max - EDGE_TOLERANCE) return value;
    // A grid line on an edge is still between the edges.
    const start = min - EDGE_TOLERANCE;
    const end = max + EDGE_TOLERANCE;
    let snapped = snapToGrid(value, gridSize);
    if (snapped < start) {
        snapped += gridSize;
    } else if (snapped > end) {
        snapped -= gridSize;
    }
    return (snapped < start || snapped > end) ? value : snapped;
}

function snapAnchorToGrid(anchor, bbox, gridSize) {
    const { x, y, width, height } = bbox;
    anchor.x = snapCoordinateToGrid(anchor.x, x, x + width, gridSize);
    anchor.y = snapCoordinateToGrid(anchor.y, y, y + height, gridSize);
    return anchor;
}

function bboxWrapper(method) {

    return function(elementView, magnet, ref, opt, endType, linkView) {

        const rotate = !!opt.rotate;
        const element = elementView.model;
        const link = linkView.model;
        const angle = element.angle();

        let bbox, center;
        if (opt.useModelGeometry) {
            bbox = getModelBBoxFromConnectedLink(element, link, endType, !rotate);
            center = bbox.center();
        } else {
            center = element.getCenter();
            bbox = (rotate) ? elementView.getNodeUnrotatedBBox(magnet) : elementView.getNodeBBox(magnet);
        }

        const anchor = bbox[method]();

        let dx = opt.dx;
        if (dx) {
            const isDxPercentage = util.isPercentage(dx);
            if (!isDxPercentage && util.isCalcExpression(dx)) {
                // calc expression
                dx = Number(util.evalCalcExpression(dx, bbox));
            } else {
                // percentage or a number
                dx = parseFloat(dx);
            }
            if (isFinite(dx)) {
                if (isDxPercentage) {
                    dx /= 100;
                    dx *= bbox.width;
                }
                anchor.x += dx;
            }
        }

        let dy = opt.dy;
        if (dy) {
            const isDyPercentage = util.isPercentage(dy);
            if (!isDyPercentage && util.isCalcExpression(dy)) {
                // calc expression
                dy = Number(util.evalCalcExpression(dy, bbox));
            } else {
                // percentage or a number
                dy = parseFloat(dy);
            }
            if (isFinite(dy)) {
                if (isDyPercentage) {
                    dy /= 100;
                    dy *= bbox.height;
                }
                anchor.y += dy;
            }
        }

        if (rotate) anchor.rotate(center, -angle);

        const gridSize = (opt.snapToGrid === true) ? linkView.paper.options.gridSize : opt.snapToGrid;
        if (gridSize > 0) {
            if (!rotate || angle === 0) {
                snapAnchorToGrid(anchor, bbox, gridSize);
            } else if (angle % 90 === 0) {
                // The sides are still parallel to the axes.
                const rotatedBBox = Rect.fromPointUnion(
                    bbox.origin().rotate(center, -angle),
                    bbox.corner().rotate(center, -angle)
                );
                snapAnchorToGrid(anchor, rotatedBBox, gridSize);
            }
            // There is no axis to snap along on a slanted side.
        }

        return anchor;
    };
}

function _perpendicular(elementView, magnet, refPoint, opt, endType, linkView) {

    const element = elementView.model;
    const angle = element.angle();

    let bbox;
    if (opt.useModelGeometry) {
        bbox = getModelBBoxFromConnectedLink(element, linkView.model, endType, true);
    } else {
        bbox = elementView.getNodeBBox(magnet);
    }

    const anchor = bbox.center();
    const topLeft = bbox.origin();
    const bottomRight = bbox.corner();

    let padding = opt.padding;
    if (!isFinite(padding)) padding = 0;

    if ((topLeft.y + padding) <= refPoint.y && refPoint.y <= (bottomRight.y - padding)) {
        var dy = (refPoint.y - anchor.y);
        anchor.x += (angle === 0 || angle === 180) ? 0 : dy * 1 / Math.tan(toRad(angle));
        anchor.y += dy;
    } else if ((topLeft.x + padding) <= refPoint.x && refPoint.x <= (bottomRight.x - padding)) {
        var dx = (refPoint.x - anchor.x);
        anchor.y += (angle === 90 || angle === 270) ? 0 : dx * Math.tan(toRad(angle));
        anchor.x += dx;
    }

    return anchor;
}

function _midSide(view, magnet, refPoint, opt, endType, linkView) {
    var rotate = !!opt.rotate;
    var angle = view.model.angle();
    var center = view.model.getCenter();

    var bbox;
    if (opt.useModelGeometry) {
        bbox = getModelBBoxFromConnectedLink(view.model, linkView.model, endType, !rotate);
        center = bbox.center();
    } else {
        bbox =  rotate ? view.getNodeUnrotatedBBox(magnet) : view.getNodeBBox(magnet);
    }

    var padding = opt.padding;
    if (isFinite(padding)) bbox.inflate(padding);

    if (rotate) refPoint.rotate(center, angle);

    var side = getMiddleSide(bbox, refPoint, opt, endType);
    var anchor;
    switch (side) {
        case Side.LEFT:
            anchor = bbox.leftMiddle();
            break;
        case Side.RIGHT:
            anchor = bbox.rightMiddle();
            break;
        case Side.TOP:
            anchor = bbox.topMiddle();
            break;
        case Side.BOTTOM:
            anchor = bbox.bottomMiddle();
            break;
    }

    return (rotate) ? anchor.rotate(center, -angle) : anchor;
}

// Can find anchor from model, when there is no selector or the link end
// is connected to a port
function _modelCenter(view, _magnet, _refPoint, opt, endType, linkView) {
    return view.model.getPointFromConnectedLink(linkView.model, endType).offset(opt.dx, opt.dy);
}

//joint.anchors
export const center = bboxWrapper('center');
export const top = bboxWrapper('topMiddle');
export const bottom = bboxWrapper('bottomMiddle');
export const left = bboxWrapper('leftMiddle');
export const right = bboxWrapper('rightMiddle');
export const topLeft = bboxWrapper('origin');
export const topRight = bboxWrapper('topRight');
export const bottomLeft = bboxWrapper('bottomLeft');
export const bottomRight = bboxWrapper('corner');
export const perpendicular = resolveRef(_perpendicular);
export const midSide = resolveRef(_midSide);
export const modelCenter = _modelCenter;

