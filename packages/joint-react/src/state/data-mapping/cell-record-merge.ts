import type { dia } from '@joint/core';
import type { ElementJSONInit, LinkJSONInit, AnyCellRecord } from '../../types/cell.types';
import type { Container } from '../../store/state-container';
import { isShallowEqual, isPositionEqual, isSizeEqual } from '../../utils/selector-utils';
import { mapAttributesToElement } from './element-mapper';
import { mapAttributesToLink } from './link-mapper';

/**
 * Whether two label maps hold the same labels, each compared shallowly.
 * @param previous - label map of the previous record
 * @param next - label map freshly mapped from the graph
 * @returns `true` when the maps are interchangeable
 */
function isLabelMapEqual(
  previous: LinkJSONInit['labelMap'],
  next: LinkJSONInit['labelMap']
): boolean {
  if (previous === next) return true;
  if (!previous || !next) return false;
  const nextIds = Object.keys(next);
  if (nextIds.length !== Object.keys(previous).length) return false;
  for (const id of nextIds) {
    if (!isShallowEqual(previous[id], next[id])) return false;
  }
  return true;
}

/* eslint-disable sonarjs/cognitive-complexity -- ref-identity fast paths are
   intentionally inlined here; splitting them would defeat the optimization. */
/**
 * Merge a newly-mapped cell record with the previous one, preserving reference
 * identity wherever possible.
 *
 * - `data` / `position` / `size` sub-refs are reused when structurally equal.
 * - **Fast path:** when every top-level key also strict-equals the previous
 *   record, returns `previous` itself. The container then sees
 *   `isStrictEqual(previous, value) === true` and skips the subscriber fire
 *   altogether.
 * @param previous - previous record (may be undefined for the first write)
 * @param next - freshly mapped record from the graph
 * @returns merged record; may be `previous` itself when nothing changed
 */
function mergeCellRecord<Element extends ElementJSONInit, Link extends LinkJSONInit>(
  previous: Element | Link | undefined,
  next: Element | Link
): Element | Link {
  if (!previous) return next;

  const previousData = previous.data as object | undefined;
  const nextData = next.data as object | undefined;
  const previousPosition = (previous as ElementJSONInit).position;
  const nextPosition = (next as ElementJSONInit).position;
  const previousSize = (previous as ElementJSONInit).size;
  const nextSize = (next as ElementJSONInit).size;

  const mergedData = isShallowEqual(previousData, nextData) ? previousData : nextData;
  const mergedPosition = isPositionEqual(previousPosition, nextPosition)
    ? previousPosition
    : nextPosition;
  const mergedSize = isSizeEqual(previousSize, nextSize) ? previousSize : nextSize;
  // Mapped anew from the link's labels on every write.
  const previousLabelMap = (previous as LinkJSONInit).labelMap;
  const nextLabelMap = (next as LinkJSONInit).labelMap;
  const mergedLabelMap = isLabelMapEqual(previousLabelMap, nextLabelMap)
    ? previousLabelMap
    : nextLabelMap;

  if (
    mergedData === previousData &&
    mergedPosition === previousPosition &&
    mergedSize === previousSize &&
    mergedLabelMap === previousLabelMap
  ) {
    const previousKeys = Object.keys(previous);
    const nextKeys = Object.keys(next);
    if (previousKeys.length === nextKeys.length) {
      let allMatch = true;
      for (const key of nextKeys) {
        if (key === 'data' || key === 'position' || key === 'size' || key === 'labelMap') continue;
        if (previous[key] !== next[key]) {
          allMatch = false;
          break;
        }
      }
      if (allMatch) return previous;
    }
  }

  // Only the keys `next` has: a link has no `position` or `size`, and adding
  // them as `undefined` would make its record differ from the next mapping on
  // every write.
  const merged: AnyCellRecord = { ...next };
  if (mergedData !== nextData) merged.data = mergedData;
  if (mergedPosition !== nextPosition) (merged as ElementJSONInit).position = mergedPosition;
  if (mergedSize !== nextSize) (merged as ElementJSONInit).size = mergedSize;
  if (mergedLabelMap !== nextLabelMap) (merged as LinkJSONInit).labelMap = mergedLabelMap;
  return merged as Element | Link;
}
/* eslint-enable sonarjs/cognitive-complexity */

/**
 * Convert a JointJS cell to its CellRecord representation, routing by type.
 * @param cell - graph cell
 * @returns CellRecord suitable for the cells container
 */
export function toCellRecord<Element extends ElementJSONInit, Link extends LinkJSONInit>(
  cell: dia.Cell
): Element | Link {
  return cell.isElement()
    ? (mapAttributesToElement(cell.attributes) as Element)
    : (mapAttributesToLink(cell.attributes) as Link);
}

/**
 * Write a cell into a records container via `mergeCellRecord`, preserving
 * sub-ref identity. The merge fast-path returns `previous` itself when
 * nothing observable changed; the container then skips notifying subscribers.
 * @param container - destination records container
 * @param cell - graph cell to write
 * @returns the merged record (may be the previous reference when unchanged)
 */
export function writeCellToContainer<Cell extends AnyCellRecord>(
  container: Container<Cell>,
  cell: dia.Cell
): Cell {
  container.set(cell.id, (previous) => {
    const next = toCellRecord(cell);
    return mergeCellRecord(previous, next as Cell) as Cell;
  });
  return container.get(cell.id) as Cell;
}
