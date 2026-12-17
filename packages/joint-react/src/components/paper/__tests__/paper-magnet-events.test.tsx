/* eslint-disable react-perf/jsx-no-new-object-as-prop */
import type { dia } from '@joint/core';
import { render, waitFor } from '@testing-library/react';
import { GraphProvider } from '../../graph/graph-provider';
import { Paper } from '../paper';
import { usePaper } from '../../../hooks/use-paper';
import type { PaperView } from '../../../mvc/paper';
import { ELEMENT_MODEL_TYPE } from '../../../mvc/element-model';
import type { CellRecord } from '../../../types/cell.types';

const CELLS = [
  { id: 'n1', type: ELEMENT_MODEL_TYPE, size: { width: 50, height: 50 } },
] satisfies readonly CellRecord[];

const POINTER_X = 10;
const POINTER_Y = 20;

/** Every `element:magnet:*` event, keyed by the `<Paper />` prop it maps to. */
const MAGNET_EVENTS = {
  onElementMagnetPointerDown: 'element:magnet:pointerdown',
  onElementMagnetPointerMove: 'element:magnet:pointermove',
  onElementMagnetPointerUp: 'element:magnet:pointerup',
  onElementMagnetPointerClick: 'element:magnet:pointerclick',
  onElementMagnetPointerDblClick: 'element:magnet:pointerdblclick',
  onElementMagnetContextMenu: 'element:magnet:contextmenu',
} as const;

type MagnetHandlerName = keyof typeof MAGNET_EVENTS;

const MAGNET_HANDLER_NAMES = Object.keys(MAGNET_EVENTS) as MagnetHandlerName[];

const renderRect = () => <rect width={50} height={50} />;

let capturedPaper: PaperView | null = null;

function CapturePaper() {
  capturedPaper = usePaper().paper;
  return null;
}

// A reader keeps TypeScript from narrowing `capturedPaper` to `null` after the reset.
const readPaper = (): PaperView | null => capturedPaper;

/**
 * Render a paper with one element and a spy on every magnet prop.
 * @returns The spies, by prop, and the element view of `n1`.
 */
async function renderWithMagnetSpies(): Promise<{
  readonly spies: Record<MagnetHandlerName, jest.Mock>;
  readonly elementView: dia.ElementView;
}> {
  capturedPaper = null;
  const spies = Object.fromEntries(
    MAGNET_HANDLER_NAMES.map((handlerName) => [handlerName, jest.fn()])
  ) as Record<MagnetHandlerName, jest.Mock>;
  render(
    <GraphProvider initialCells={CELLS}>
      <Paper style={{ width: 200, height: 200 }} renderElement={renderRect} {...spies}>
        <CapturePaper />
      </Paper>
    </GraphProvider>
  );
  await waitFor(() => expect(readPaper()?.findViewByModel('n1')).toBeDefined());
  const elementView = readPaper()?.findViewByModel('n1') as dia.ElementView;
  return { spies, elementView };
}

/**
 * Notify `eventName` the way `dia.ElementView` does for a press on a magnet:
 * `(view, evt, magnet, x, y)`. That core fires the events on a real press is
 * covered by the joint-core paper tests.
 * @param elementView - The view the magnet belongs to.
 * @param eventName - The `element:magnet:*` event to notify.
 * @param event - The pointer event to pass.
 */
function notifyMagnetEvent(
  elementView: dia.ElementView,
  eventName: string,
  event: dia.Event
): void {
  elementView.notify(eventName, event, elementView.el, POINTER_X, POINTER_Y);
}

describe('Paper magnet pointer events', () => {
  it('fires onElementMagnetPointerDown / Move / Up with the cell id, magnet and coordinates', async () => {
    const { spies, elementView } = await renderWithMagnetSpies();
    const event = { type: 'mousedown' } as unknown as dia.Event;

    notifyMagnetEvent(elementView, 'element:magnet:pointerdown', event);
    notifyMagnetEvent(elementView, 'element:magnet:pointermove', event);
    notifyMagnetEvent(elementView, 'element:magnet:pointerup', event);

    const expected = expect.objectContaining({
      id: 'n1',
      event,
      magnet: elementView.el,
      x: POINTER_X,
      y: POINTER_Y,
      port: null,
      selector: null,
    });
    for (const handlerName of [
      'onElementMagnetPointerDown',
      'onElementMagnetPointerMove',
      'onElementMagnetPointerUp',
    ] as const) {
      expect(spies[handlerName]).toHaveBeenCalledTimes(1);
      expect(spies[handlerName]).toHaveBeenCalledWith(expected);
    }
  });

  it('passes every magnet prop the same params for the same press', async () => {
    const { spies, elementView } = await renderWithMagnetSpies();
    const event = { type: 'mousedown' } as unknown as dia.Event;

    for (const handlerName of MAGNET_HANDLER_NAMES) {
      notifyMagnetEvent(elementView, MAGNET_EVENTS[handlerName], event);
    }

    const [[clickParams]] = spies.onElementMagnetPointerClick.mock.calls;
    for (const handlerName of MAGNET_HANDLER_NAMES) {
      expect(spies[handlerName]).toHaveBeenCalledTimes(1);
      expect(spies[handlerName]).toHaveBeenCalledWith(clickParams);
    }
  });
});
