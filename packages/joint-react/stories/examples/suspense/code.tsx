import { Suspense, useCallback, useState, useSyncExternalStore } from 'react';
import {
  GraphProvider,
  Paper,
  type CellRecord,
  type IncrementalCellsChange,
  type LinkMarkerName,
} from '@joint/react';

const PAPER_STYLE = { width: '100%', height: 320 } as const;
const MAX_LOG_ENTRIES = 8;

interface LogEntry {
  readonly id: number;
  readonly text: string;
}

function noop() {}

const initialCells: ReadonlyArray<CellRecord<{ readonly label: string }>> = [
  { id: 'a', type: 'element', position: { x: 60, y: 60 }, data: { label: 'Drag me' } },
  { id: 'b', type: 'element', position: { x: 320, y: 180 }, data: { label: 'Or me' } },
  {
    id: 'a-b',
    type: 'link',
    source: { id: 'a' },
    target: { id: 'b' },
    style: { targetMarker: 'arrow' as LinkMarkerName },
  },
];

/**
 * A suspense resource like a collaboration room's presence: while it is not
 * connected, a component that reads it suspends. It can go pending again after
 * it connected once — which hides the diagram below the Suspense boundary.
 */
function createConnection() {
  let pending: Promise<void> | null = null;
  let resolvePending = noop;
  let version = 0;
  const listeners = new Set<() => void>();
  const notify = () => {
    version++;
    for (const listener of listeners) listener();
  };
  return {
    disconnect() {
      if (pending) return;
      pending = new Promise((resolve) => {
        resolvePending = resolve;
      });
      notify();
    },
    connect() {
      pending = null;
      resolvePending();
      notify();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getVersion: () => version,
    isConnected: () => pending === null,
    read() {
      if (pending) throw pending;
    },
  };
}

const connection = createConnection();

/** Reads the connection like a suspense presence hook (e.g. `useOthers`). */
function Presence() {
  useSyncExternalStore(connection.subscribe, connection.getVersion);
  connection.read();
  return <div className="text-sm opacity-70">Presence: connected</div>;
}

function listIds(keys: Iterable<unknown>): string {
  return [...keys].join(', ') || '-';
}

function describeChange({ added, changed, removed }: IncrementalCellsChange): string {
  return `added: ${listIds(added.keys())} | changed: ${listIds(changed.keys())} | removed: ${listIds(removed)}`;
}

export default function App() {
  const isConnected = useSyncExternalStore(connection.subscribe, connection.isConnected);
  const [log, setLog] = useState<readonly LogEntry[]>([]);

  const onIncrementalCellsChange = useCallback((change: IncrementalCellsChange) => {
    setLog((previous) => {
      const entry = { id: (previous[0]?.id ?? 0) + 1, text: describeChange(change) };
      return [entry, ...previous].slice(0, MAX_LOG_ENTRIES);
    });
  }, []);

  const toggleConnection = useCallback(() => {
    if (connection.isConnected()) connection.disconnect();
    else connection.connect();
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button type="button" onClick={toggleConnection}>
          {isConnected ? 'Drop the connection' : 'Reconnect'}
        </button>
        <span className="text-sm">
          Move an element, drop the connection, reconnect: the diagram comes back with your
          moves. The first move reports only that element, not the initial cells.
        </span>
      </div>
      <Suspense fallback={<div style={PAPER_STYLE}>Connecting…</div>}>
        <GraphProvider
          initialCells={initialCells}
          onIncrementalCellsChange={onIncrementalCellsChange}
        >
          <Presence />
          <Paper style={PAPER_STYLE} />
        </GraphProvider>
      </Suspense>
      <ol className="text-xs font-mono">
        {log.map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ol>
    </div>
  );
}
