// Structural-sharing helpers of the experimental `immutable` graph.
//
// None of these functions change their inputs. Each returns the original
// reference when the update produces no new value, so that a change is
// detected with a reference comparison instead of a deep equality check.
//
// The values are expected to be acyclic plain data. A class instance is
// a value: it is compared by reference and never looked into.

const objectPrototype = Object.prototype;
const hasOwn = objectPrototype.hasOwnProperty;
const NO_MODE = {};

/**
 * Compares two values by reference, the way React compares state. `NaN` equals
 * itself and `0` equals `-0`, so neither produces a change by accident.
 */
export function isSameValue(a, b) {
    return a === b || (a !== a && b !== b);
}

/**
 * Resolves a value that may be an updater: a function is called with the
 * current value and returns the next one, like React's `setState(prev => next)`.
 */
export function resolveUpdater(value, current) {
    if (typeof value === 'function') return value(current);
    return value;
}

/** Returns `previous` when it holds the very same items as `next`, and `next` otherwise. */
export function keepSameItems(previous, next) {
    if (previous.length !== next.length) return next;
    for (let i = 0; i < next.length; i++) {
        if (!isSameValue(previous[i], next[i])) return next;
    }
    return previous;
}

/**
 * Whether the items are already in the order of their numeric sort keys:
 * a stable sort by `keyOf` would return them as they are. Keys that are
 * not numbers are left to the sort.
 */
export function isSortedBy(items, keyOf) {
    let previousKey = -Infinity;
    for (let i = 0; i < items.length; i++) {
        const key = keyOf(items[i]);
        if (typeof key !== 'number' || !(key >= previousKey)) return false;
        previousKey = key;
    }
    return true;
}

// An object literal or a null-prototype object, of any realm (its prototype
// is the root of a prototype chain). Arrays and class instances are not.
function isPlainRecord(value) {
    if (value === null || typeof value !== 'object') return false;
    const prototype = Object.getPrototypeOf(value);
    if (prototype === objectPrototype || prototype === null) return true;
    return Object.getPrototypeOf(prototype) === null;
}

// Whether both values are arrays, or both are plain records.
function isSameKind(a, b) {
    if (Array.isArray(a)) return Array.isArray(b);
    return isPlainRecord(a) && isPlainRecord(b);
}

/**
 * Whether two values hold the same data. Arrays and plain records are compared
 * by their content, everything else by reference.
 */
export function hasSameData(a, b) {
    if (isSameValue(a, b)) return true;
    if (!isSameKind(a, b)) return false;
    const keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) return false;
    for (const key of keys) {
        if (!hasOwn.call(b, key) || !hasSameData(a[key], b[key])) return false;
    }
    return true;
}

/**
 * Returns `current` when `next` holds the same data, and `next` otherwise.
 * It lets a setter that builds its value from arguments (`position(x, y)`)
 * write "the same reference" when nothing changes.
 */
export function reuseEqual(current, next) {
    return hasSameData(current, next) ? current : next;
}

/** A key that would write to the prototype of an object (prototype pollution). */
export function isUnsafeKey(key) {
    return key === '__proto__';
}

/**
 * Whether a missing container is created as an array for the path segment.
 * The segments of a string path are strings, so an integer-like one counts.
 */
export function isIndexKey(key, isStringPath) {
    return Number.isFinite(isStringPath ? Number(key) : key);
}

// Copies the own properties. A class instance on a path stays an instance of
// its class. Built-ins with internal slots (`Date`, `Map`, ...) are values,
// not containers: do not path into them.
function shallowCopy(value) {
    if (Array.isArray(value)) return value.slice();
    if (isPlainRecord(value)) return { ...value };
    return Object.create(Object.getPrototypeOf(value), Object.getOwnPropertyDescriptors(value));
}

/**
 * Returns `record` with `value` stored under `key`. The record is copied
 * unless it already holds the value under its own `key`.
 */
export function setKey(record, key, value) {
    if (isUnsafeKey(key)) return record;
    if (hasOwn.call(record, key) && isSameValue(record[key], value)) return record;
    const copy = shallowCopy(record);
    copy[key] = value;
    return copy;
}

/**
 * Returns a copy of `record` in which every key of `keys` holds its value of
 * `values` (or is removed, with `unset`). Returns `record` when there are no keys.
 */
export function setKeys(record, values, keys, unset = false) {
    if (keys.length === 0) return record;
    const copy = shallowCopy(record);
    for (const key of keys) {
        if (unset) {
            delete copy[key];
        } else {
            copy[key] = values[key];
        }
    }
    return copy;
}

// Whether `source` is merged into `target` key by key (otherwise it replaces it).
function canMerge(target, source, mode) {
    if (target === null || typeof target !== 'object') return false;
    if (Array.isArray(target) && mode.replacesArrays) return false;
    if (Array.isArray(source)) return Array.isArray(target);
    return isPlainRecord(source);
}

// Whether `source` has every own key of `target`.
function hasKeysOf(source, target) {
    for (const key of Object.keys(target)) {
        if (!hasOwn.call(source, key)) return false;
    }
    return true;
}

/**
 * Merges `source` into `target` the way `util.merge` does (plain records and
 * arrays are merged key by key, `undefined` source values are skipped), but
 * shares every branch the source does not touch and never copies the source.
 * - Returns `target` when the merge changes nothing.
 * - Returns `source` when the merge leaves nothing of the target.
 *
 * @param {object} [mode]
 * @param {boolean} [mode.replacesArrays] - an array of the target is replaced
 * by the source value instead of being merged with it by index.
 * @param {boolean} [mode.prefersSource] - when the target and the source hold
 * the same data, the source is returned instead of the target.
 */
export function mergeShared(target, source, mode = NO_MODE) {
    if (source === undefined || target === source) return target;
    if (!canMerge(target, source, mode)) return source;
    let result = target;
    // Whether the result holds the source's own value under every key of the source.
    let isSourceKept = true;
    for (const key of Object.keys(source)) {
        const sourceValue = source[key];
        if (sourceValue === undefined || isUnsafeKey(key)) {
            isSourceKept = false;
            continue;
        }
        const targetValue = target[key];
        const merged = mergeShared(targetValue, sourceValue, mode);
        if (!isSameValue(merged, sourceValue)) isSourceKept = false;
        if (isSameValue(merged, targetValue)) continue;
        if (result === target) result = shallowCopy(target);
        result[key] = merged;
    }
    const isSourceWhole = isSourceKept && isSameKind(target, source) && hasKeysOf(source, target);
    if (result !== target) return isSourceWhole ? source : result;
    return (isSourceWhole && mode.prefersSource) ? source : target;
}

// The container a path step writes into: the existing one, or a new one when
// there is none (an array for an index key, an object otherwise).
function containerOf(target, key, isStringPath) {
    if (target !== null && typeof target === 'object') return target;
    return isIndexKey(key, isStringPath) ? [] : {};
}

/**
 * Returns a copy of `target` with `value` merged into the value at `path`
 * (the `cell.prop(path, value)` rules), copying only the containers along
 * the path. Missing containers are created. Returns `target` when the merge
 * changes nothing.
 */
export function mergeIn(target, path, value, isStringPath = false, index = 0) {
    if (index === path.length) return mergeShared(target, value);
    const key = path[index];
    if (isUnsafeKey(key)) return target;
    const container = containerOf(target, key, isStringPath);
    const current = container[key];
    const next = mergeIn(current, path, value, isStringPath, index + 1);
    // An unchanged value is not written. A container created on the way is
    // kept, as `util.merge` keeps it.
    if (isSameValue(next, current)) return container;
    // A container created for this write is not shared yet, so it is filled directly.
    if (container !== target) {
        container[key] = next;
        return container;
    }
    return setKey(container, key, next);
}

/**
 * Returns a copy of `target` without the value at `path`. Array items are
 * deleted (leaving a hole), as `util.unsetByPath` does. Returns `target`
 * when there is nothing at the path.
 */
export function unsetIn(target, path, index = 0) {
    if (target === null || typeof target !== 'object') return target;
    const key = path[index];
    if (isUnsafeKey(key) || !hasOwn.call(target, key)) return target;
    if (index < path.length - 1) return setKey(target, key, unsetIn(target[key], path, index + 1));
    const copy = shallowCopy(target);
    delete copy[key];
    return copy;
}
