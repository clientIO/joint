import $ from '../mvc/Dom/index.mjs';
import { normalizeEvent } from '../util/index.mjs';

const LISTENER_OPTIONS = { capture: true, passive: false };

const TOUCH_END_TYPES = ['touchend', 'touchcancel'];

// The share of the starting gap that the gap must change by before a pan pinches.
const PAN_PINCH_RATIO = 0.2;

const DOCUMENT_EVENTS = {
    touchstart: 'onTouchStart',
    touchmove: 'onTouchMove',
    touchend: 'onTouchEnd',
    touchcancel: 'onTouchEnd'
};

// Copies the given touch's properties to the event, where the paper reads the position (`clientX`, `clientY`).
// `normalizeEvent()` fills in only what is missing, so the first changed touch does not replace it.
const assignTouch = (evt, touch) => {
    for (const property in touch) {
        if (evt[property] === undefined) {
            evt[property] = touch[property];
        }
    }
    return evt;
};

const findTouch = (touches, id) => {
    for (const touch of touches) {
        if (touch.identifier === id) return touch;
    }
    return null;
};

const findMidpoint = (touches, ids) => {
    const [first, second] = ids.map((id) => findTouch(touches, id));
    return {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2
    };
};

const findGap = (touches, ids) => {
    const [first, second] = ids.map((id) => findTouch(touches, id));
    return Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY);
};

export class PaperGestures {

    constructor(paper) {
        const { touchGestures } = paper.options;
        const { dragDistance = 10, pinchDistance = 16 } = (typeof touchGestures === 'object') ? touchGestures : {};
        this.paper = paper;
        this.dragDistance = dragDistance;
        this.pinchDistance = pinchDistance;
        // The touches the paper handles, by identifier. Each entry holds where the touch started and whether it was the first one.
        this.touches = new Map();
        // The paper's open touch press. It holds the identifier of the pressing touch and the press's event data.
        this.press = null;
        // The gesture of two touches. It lasts from the second touch's `touchstart` until every touch has been released.
        this.gesture = null;
        this.onPaperTouchStart = this.onPaperTouchStart.bind(this);
        this.onTouchStart = this.onTouchStart.bind(this);
        this.onTouchMove = this.onTouchMove.bind(this);
        this.onTouchEnd = this.onTouchEnd.bind(this);
        // The capture phase sees a touch before the paper's own handlers run
        // and before content inside the paper can stop the event.
        paper.el.addEventListener('touchstart', this.onPaperTouchStart, LISTENER_OPTIONS);
    }

    remove() {
        this.paper.el.removeEventListener('touchstart', this.onPaperTouchStart, LISTENER_OPTIONS);
        this.undelegateDocumentEvents();
    }

    onPaperTouchStart(evt) {
        const { paper } = this;
        let counted = false;
        for (const touch of evt.changedTouches) {
            const pressEvt = normalizeEvent(assignTouch(new $.Event(evt, { target: touch.target }), touch));
            if (paper._isPressGuarded(pressEvt, paper.findView(pressEvt.target))) continue;
            this.addTouch(touch);
            counted = true;
        }
        if (!counted) return;
        this.updateGesture(evt);
        if (this.gesture) {
            // Stopped here, the event reaches neither the paper's touchstart handlers
            // (the link label one included) nor content inside the paper.
            evt.preventDefault();
            evt.stopPropagation();
        }
        // A second touch ends the open press. With one touch down, an open press belongs to a touch
        // whose `touchend` did not reach the paper's `pointerup()`.
        this.cancelPress(evt);
    }

    onTouchStart(evt) {
        this.dropReleasedTouches(evt);
        // The browser may give a new touch the identifier of a released touch. An entry that
        // already has that identifier is left over from a touch whose `touchend` never reached the document.
        for (const touch of evt.changedTouches) {
            this.dropTouch(touch.identifier);
        }
    }

    onTouchMove(evt) {
        this.dropReleasedTouches(evt);
        if (!this.isGestureEvent(evt)) return;
        if (evt.cancelable) evt.preventDefault();
        evt.stopPropagation();
        const { pair, data } = this.gesture;
        if (!pair) return;
        const midpoint = findMidpoint(evt.touches, pair.ids);
        const gap = findGap(evt.touches, pair.ids);
        const gestureEvt = normalizeEvent(new $.Event(evt, { data }));
        this.notifyPan(gestureEvt, pair, midpoint);
        if (!pair.isPinch) this.detectPinch(pair, midpoint, gap);
        // A `paper:pan` handler may move the paper, so the pinch converts the midpoint to local coordinates after it.
        if (pair.isPinch) this.notifyPinch(gestureEvt, pair, midpoint, gap);
    }

    onTouchEnd(evt) {
        if (this.isGestureEvent(evt)) {
            if (evt.cancelable) evt.preventDefault();
            // A view may follow the first touch on its own document listeners.
            // The `touchend` of that touch must reach them to end the drag.
            if (!this.isFirstTouchEvent(evt)) evt.stopPropagation();
        }
        this.dropReleasedTouches(evt);
    }

    // A component around the paper can call `paper.pointerdown()` with a touchstart on its own nodes.
    // The capture listener on the paper element never sees that touch, so it is counted here.
    onPaperPointerDown(evt) {
        if (evt.type !== 'touchstart') return;
        for (const touch of evt.changedTouches) {
            if (!this.paper.el.contains(touch.target)) this.addTouch(touch);
        }
        this.updateGesture(evt);
        if (this.gesture) evt.preventDefault();
        // `normalizeEvent()` has put the new touch's position on `evt`. The browser's event has
        // none, so the press ends at the pressing touch's position when that touch is still down.
        this.cancelPress(evt.originalEvent);
    }

    isTouchStartIgnored(evt) {
        return evt.type === 'touchstart' && this.gesture !== null;
    }

    // A second touch starts a gesture and opens no press, so the map holds only the pressing touch.
    // The map is empty for a mouse press.
    startPress(data) {
        const [id] = this.touches.keys();
        this.press = id === undefined ? null : { data, id };
    }

    isTouchMoveIgnored(evt) {
        if (evt.type !== 'touchmove') return false;
        const { press, paper, dragDistance } = this;
        if (!press) return false;
        const start = this.touches.get(press.id);
        const touch = findTouch(evt.changedTouches, press.id);
        // With no entry in the map, the pressing touch has been released and its `touchend` did not reach
        // the paper's `pointerup()`. A touch in the event with the same identifier is then a different finger.
        if (!start || !touch) return true;
        // Once the press has moved, it keeps moving, also when the touch returns to where it started.
        return dragDistance > 0
            && !paper.eventData(evt).mousemoved
            && Math.hypot(touch.clientX - start.x, touch.clientY - start.y) <= dragDistance;
    }

    // A touch event has no position of its own, and `normalizeEvent()` gives it that of its first changed touch.
    // With several touches in one event, that may not be the pressing one.
    assignPressTouch(evt) {
        const { press } = this;
        if (!press || !evt.changedTouches) return;
        const touch = findTouch(evt.changedTouches, press.id);
        if (touch) assignTouch(evt, touch);
    }

    isTouchEndIgnored(evt) {
        const { press } = this;
        if (!press || !TOUCH_END_TYPES.includes(evt.type)) return false;
        // Another touch's release must not end the press while the pressing touch is still on the screen.
        return !findTouch(evt.changedTouches, press.id) && findTouch(evt.touches, press.id) !== null;
    }

    stopPress() {
        this.press = null;
    }

    updateGesture(evt) {
        if (this.touches.size < 2) return;
        if (!this.gesture) this.gesture = { data: {}, pair: null };
        const { gesture } = this;
        if (!gesture.pair) {
            // The map holds where each touch started, not where it is, so the midpoint and the gap come from the event's `touches`.
            const [first, second] = this.touches.keys();
            const ids = [first, second];
            const midpoint = findMidpoint(evt.touches, ids);
            gesture.pair = {
                ids,
                startMidpoint: midpoint,
                lastMidpoint: midpoint,
                startGap: findGap(evt.touches, ids),
                // How far the gap must be from `startGap` before the gesture pinches.
                pinchDistance: this.pinchDistance,
                isPinch: false,
                // The gap the next `paper:pinch` divides by.
                lastGap: null
            };
        }
    }

    notifyPan(evt, pair, midpoint) {
        // As with the wheel's `paper:pan`, an app subtracts the deltas from the paper's translation.
        const deltaX = pair.lastMidpoint.x - midpoint.x;
        const deltaY = pair.lastMidpoint.y - midpoint.y;
        pair.lastMidpoint = midpoint;
        if (deltaX === 0 && deltaY === 0) return;
        this.paper.trigger('paper:pan', evt, deltaX, deltaY);
    }

    detectPinch(pair, midpoint, gap) {
        const { startMidpoint, startGap, pinchDistance } = pair;
        const change = gap - startGap;
        if (Math.abs(change) > pinchDistance) {
            pair.isPinch = true;
            // `lastGap` starts at the edge of the pinch distance, above `startGap` for a spread and below it for a pinch in.
            // The first `paper:pinch` then leaves out the distance needed to start it, so the scale does not jump.
            pair.lastGap = startGap + Math.sign(change) * pinchDistance;
            return;
        }
        const travel = Math.hypot(midpoint.x - startMidpoint.x, midpoint.y - startMidpoint.y);
        if (travel > this.dragDistance) {
            // The gesture is a pan. Touches far apart drift more during a pan than touches close together.
            pair.pinchDistance = Math.max(pinchDistance, PAN_PINCH_RATIO * startGap);
        }
    }

    notifyPinch(evt, pair, midpoint, gap) {
        const { paper } = this;
        const { lastGap } = pair;
        if (gap === lastGap) return;
        pair.lastGap = gap;
        const { x, y } = paper.clientToLocalPoint(midpoint.x, midpoint.y);
        paper.trigger('paper:pinch', evt, x, y, gap / lastGap);
    }

    // Ends the open press as if its touch had been released. `evt` is the browser's touchstart of the new touch.
    cancelPress(evt) {
        const { press } = this;
        if (!press) return;
        // The press is cleared first, so that `isTouchEndIgnored()` does not take the cancel event for another touch's release.
        this.press = null;
        const cancelEvt = new $.Event(evt, {
            type: 'touchcancel',
            data: press.data,
            pressCancelled: true
        });
        const touch = findTouch(evt.touches, press.id);
        // The pressing touch is missing when its `touchend` did not reach the paper's `pointerup()`.
        if (touch) {
            cancelEvt.target = touch.target;
            assignTouch(cancelEvt, touch);
        }
        this.paper.pointerup(cancelEvt);
    }

    isGestureEvent(evt) {
        return this.gesture !== null && Array.from(evt.changedTouches).some(({ identifier }) => this.touches.has(identifier));
    }

    isFirstTouchEvent(evt) {
        return Array.from(evt.changedTouches).some(({ identifier }) => this.touches.get(identifier)?.isFirst);
    }

    addTouch({ identifier, clientX, clientY }) {
        const { touches } = this;
        const isFirst = touches.size === 0;
        if (isFirst) this.delegateDocumentEvents();
        touches.set(identifier, { x: clientX, y: clientY, isFirst });
    }

    dropTouch(id) {
        const { touches, gesture } = this;
        if (gesture?.pair?.ids.includes(id)) gesture.pair = null;
        touches.delete(id);
        if (touches.size === 0) {
            this.gesture = null;
            this.undelegateDocumentEvents();
        }
    }

    // `evt.touches` lists the touches that are on the screen. The map may still hold a released touch,
    // because the `touchend` of a touch whose node was removed from the document never reaches the document.
    dropReleasedTouches(evt) {
        const ids = Array.from(evt.touches, (touch) => touch.identifier);
        for (const id of this.touches.keys()) {
            if (!ids.includes(id)) this.dropTouch(id);
        }
    }

    delegateDocumentEvents() {
        for (const [event, method] of Object.entries(DOCUMENT_EVENTS)) {
            document.addEventListener(event, this[method], LISTENER_OPTIONS);
        }
    }

    undelegateDocumentEvents() {
        for (const [event, method] of Object.entries(DOCUMENT_EVENTS)) {
            document.removeEventListener(event, this[method], LISTENER_OPTIONS);
        }
    }
}
