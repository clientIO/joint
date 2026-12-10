import $ from '../mvc/Dom/index.mjs';
import { normalizeEvent } from '../util/index.mjs';

const LISTENER_OPTIONS = { capture: true, passive: false };

const TOUCH_END_TYPES = ['touchend', 'touchcancel'];

// Puts the given touch's position (`clientX`, `clientY`, ...) on the event, where the paper reads it.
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

export class PaperGestures {

    constructor(paper) {
        const { touchGestures } = paper.options;
        const { dragDistance = 10, pinchDistance = 16 } = (typeof touchGestures === 'object') ? touchGestures : {};
        this.paper = paper;
        this.dragDistance = dragDistance;
        this.pinchDistance = pinchDistance;
        this.touches = new Map();
        this.press = null;
        this.onTouchStart = this.onTouchStart.bind(this);
        this.onTouchEnd = this.onTouchEnd.bind(this);
        // The capture phase sees a touch before the paper's own handlers run
        // and before content inside the paper can stop the event.
        paper.el.addEventListener('touchstart', this.onTouchStart, LISTENER_OPTIONS);
    }

    remove() {
        this.paper.el.removeEventListener('touchstart', this.onTouchStart, LISTENER_OPTIONS);
        this.undelegateDocumentEvents();
    }

    onTouchStart(evt) {
        const { paper } = this;
        this.dropLostTouches(evt);
        let counted = false;
        for (const touch of evt.changedTouches) {
            const pressEvt = normalizeEvent(assignTouch(new $.Event(evt, { target: touch.target }), touch));
            if (paper._guardsPress(pressEvt, paper.findView(pressEvt.target))) continue;
            this.addTouch(touch);
            counted = true;
        }
        if (!counted) return;
        if (this.touches.size > 1) {
            // Stopped here, the landing reaches neither the paper's touchstart handlers
            // (the link label one included) nor content inside the paper.
            evt.preventDefault();
            evt.stopPropagation();
        }
        // With one touch down, a press that is still open belongs to a touch that ended unseen.
        this.cancelPress(evt);
    }

    onTouchEnd(evt) {
        this.dropLostTouches(evt);
        for (const touch of evt.changedTouches) {
            this.dropTouch(touch.identifier);
        }
    }

    // The capture listener records the touches inside the paper. This method records
    // those of a touchstart that another component passes to the paper.
    guardTouchStart(evt) {
        if (evt.type !== 'touchstart') return false;
        this.dropLostTouches(evt);
        for (const touch of evt.changedTouches) {
            if (!this.paper.el.contains(touch.target)) this.addTouch(touch);
        }
        const isGesture = this.touches.size > 1;
        if (isGesture) evt.preventDefault();
        // `normalizeEvent()` has put the landing touch's position on `evt`. The browser's event has
        // none, so the press ends at the pressing touch's position when that touch is still down.
        this.cancelPress(evt.originalEvent);
        return isGesture;
    }

    // The paper opens a press on the touchstart of the touch that landed last.
    trackPress(data) {
        let id = null;
        // A `Map` iterates its keys in insertion order, so the loop ends on the touch that landed last.
        for (const key of this.touches.keys()) id = key;
        this.press = { data, id };
    }

    // Ends the open press as if its touch had lifted. `evt` is the browser's touchstart of the touch that landed.
    cancelPress(evt) {
        const { press } = this;
        if (!press || press.id === null) return;
        this.press = null;
        const cancelEvt = new $.Event(evt, {
            type: 'touchcancel',
            data: press.data,
            pressCancelled: true
        });
        const touch = findTouch(evt.touches, press.id);
        // The pressing touch is missing when it ended unseen, on a node removed from the document.
        if (touch) {
            cancelEvt.target = touch.target;
            assignTouch(cancelEvt, touch);
        }
        this.paper.pointerup(cancelEvt);
    }

    guardTouchMove(evt) {
        if (evt.type !== 'touchmove') return false;
        this.dropLostTouches(evt);
        const { press, paper, dragDistance } = this;
        if (!press || press.id === null) return false;
        const touch = findTouch(evt.changedTouches, press.id);
        if (!touch) return true;
        // A press that has moved keeps moving when its touch comes back.
        if (dragDistance > 0 && !paper.eventData(evt).mousemoved) {
            const start = this.touches.get(press.id);
            if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) <= dragDistance) return true;
        }
        assignTouch(evt, touch);
        return false;
    }

    guardTouchEnd(evt) {
        const { press } = this;
        if (press && press.id !== null && TOUCH_END_TYPES.includes(evt.type)) {
            const touch = findTouch(evt.changedTouches, press.id);
            if (touch) {
                // The pressing touch ended, so the paper ends the press at that touch's position.
                assignTouch(evt, touch);
            } else if (findTouch(evt.touches, press.id)) {
                // Another touch ended and the pressing one is still down.
                return true;
            }
        }
        this.press = null;
        return false;
    }

    addTouch({ identifier, clientX, clientY }) {
        const { touches } = this;
        // An unseen touchend can leave this identifier in the map. The new touch goes to the end.
        touches.delete(identifier);
        if (touches.size === 0) this.delegateDocumentEvents();
        touches.set(identifier, { x: clientX, y: clientY });
    }

    dropTouch(id) {
        const { touches } = this;
        if (touches.delete(id) && touches.size === 0) {
            this.undelegateDocumentEvents();
        }
    }

    // A touch in neither list has ended without the module seeing it.
    dropLostTouches(evt) {
        const ids = [...evt.touches, ...evt.changedTouches].map((touch) => touch.identifier);
        for (const id of this.touches.keys()) {
            if (!ids.includes(id)) this.dropTouch(id);
        }
    }

    delegateDocumentEvents() {
        for (const type of TOUCH_END_TYPES) {
            document.addEventListener(type, this.onTouchEnd, LISTENER_OPTIONS);
        }
    }

    undelegateDocumentEvents() {
        for (const type of TOUCH_END_TYPES) {
            document.removeEventListener(type, this.onTouchEnd, LISTENER_OPTIONS);
        }
    }
}
