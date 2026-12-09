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
        for (const touch of evt.changedTouches) {
            const pressEvt = normalizeEvent(assignTouch(new $.Event(evt, { target: touch.target }), touch));
            if (paper._guardsPress(pressEvt, paper.findView(pressEvt.target))) continue;
            this.addTouch(touch);
        }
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
        return false;
    }

    // The paper opens a press on the touchstart of the touch that landed last.
    trackPress(data) {
        let id = null;
        // A `Map` iterates its keys in insertion order, so the loop ends on the touch that landed last.
        for (const key of this.touches.keys()) id = key;
        this.press = { data, id };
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
