import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type DependencyList,
  type RefObject,
} from 'react';

/**
 * Return value from the onLoad callback.
 * @template Instance - The type of the instance being created
 */
interface OnLoadReturn<Instance> {
  /** The created instance */
  readonly instance: Instance;
  /** Cleanup function to call when the instance is destroyed */
  readonly cleanup: () => void;
}

/**
 * Options for the useImperativeApi hook.
 * @template Instance - The type of the instance being managed
 */
export interface ImperativeApiOptions<Instance, InstanceSelector = Instance> {
  /**
   * Function called to create the instance.
   * Should return the instance and a cleanup function.
   */
  readonly onLoad: () => OnLoadReturn<Instance>;

  /**
   * Optional function called when dependencies change.
   * Can return a cleanup function that will be called before the next update.
   * @param instance - The current instance
   * @param reset - Function to reset the instance by calling onLoad again
   * @returns Optional cleanup function
   */
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type
  readonly onUpdate?: (instance: Instance, reset: () => void) => void | (() => void);
  /**
   * Optional callback called when the ready state changes.
   * @param isReady - Whether the instance is ready
   * @param instance - The instance (null if not ready)
   */
  readonly onReadyChange?: (isReady: boolean, instance: Instance | null) => void;
  /**
   * Whether the instance creation is disabled.
   * When true, the instance will be cleaned up and not created.
   */
  readonly isDisabled?: boolean;
  /**
   * Optional ref to forward the instance to.
   */
  readonly forwardedRef?: React.Ref<InstanceSelector>;
  readonly instanceSelector?: (instance: Instance) => InstanceSelector;
}

interface ResultBase<Instance> {
  readonly ref: RefObject<Instance | null>;
  readonly isReady: boolean;
  /**
   * The current instance as React state. Unlike `ref.current`, its identity is
   * safe to use in render and effect dependencies: when the instance is
   * re-created (e.g. an `<Activity>` hides and shows the component), consumers
   * re-render and re-fire instead of staying bound to the destroyed instance.
   */
  readonly instance: Instance | null;
}

interface ResultReady<Instance> extends ResultBase<Instance> {
  readonly ref: RefObject<Instance>;
  readonly isReady: true;
  readonly instance: Instance;
}

interface ResultNotReady<Instance> extends ResultBase<Instance> {
  readonly ref: RefObject<null>;
  readonly isReady: false;
  readonly instance: null;
}

/**
 * Result of {@link useImperativeApi}, a discriminated union narrowed by `isReady`.
 * When `isReady` is `true`, `ref.current` is guaranteed non-null.
 */
export type ImperativeStateResult<Instance> = ResultReady<Instance> | ResultNotReady<Instance>;

/**
 * A hook that provides an imperative API for managing an instance lifecycle.
 *
 * This hook handles:
 * - Creating instances via onLoad callback
 * - Updating instances when dependencies change
 * - Cleaning up instances when unmounted or disabled
 * - Exposing instances via refs
 * - Tracking ready state
 *
 * The instance is disposed one microtask after the component unmounts (from
 * its passive cleanup), not during the commit: it survives a Suspense boundary
 * that hides the component, a StrictMode replay and a Fast Refresh.
 *
 * Used internally by components like GraphProvider and Paper to manage their instances.
 * @template Instance - The type of the instance being managed
 * @param options - Configuration options including onLoad, onUpdate, and callbacks
 * @param dependencies - Dependencies array that triggers onUpdate when changed
 * @returns An object containing a ref to the instance and a readiness flag
 * @private
 * @group Hooks
 */
export function useImperativeApi<Instance, InstanceSelector = Instance>(
  options: ImperativeApiOptions<Instance, InstanceSelector>,
  dependencies: DependencyList
): ImperativeStateResult<Instance> {
  const { onLoad, onUpdate, onReadyChange, instanceSelector, isDisabled, forwardedRef } = options;
  // The instance is kept in state (not just the ref) so that RE-creating it
  // notifies consumers: a boolean ready flag would bail out of the re-render
  // when a fresh instance replaces a live one (`true` → `true`), leaving
  // context consumers bound to the destroyed instance. That happens while the
  // component stays mounted when an `<Activity>` hides and shows it again:
  // hiding disconnects the passive effect below, which disposes the instance.
  const [instanceState, setInstanceState] = useState<Instance | null>(null);
  const instanceRef = useRef<Instance | null>(null);
  const instanceCleanupRef = useRef<(() => void) | null>(null);
  const previousDependenciesRef = useRef<DependencyList | null>(null);
  const isPassiveEffectConnectedRef = useRef(false);

  const notifyReadyState = (nextIsReady: boolean, instance: Instance | null) => {
    // Updater form: `Instance` is unconstrained, and a callable instance
    // passed directly would be invoked as an updater.
    setInstanceState(() => (nextIsReady ? instance : null));
    onReadyChange?.(nextIsReady, instance);
  };

  const disposeCurrentInstance = () => {
    instanceCleanupRef.current?.();
    instanceCleanupRef.current = null;
    instanceRef.current = null;
  };

  const createInstance = () => {
    const { instance, cleanup } = onLoad();
    instanceRef.current = instance;
    instanceCleanupRef.current = cleanup;
    notifyReadyState(true, instance);
  };

  const resetInstance = () => {
    disposeCurrentInstance();

    if (isDisabled) {
      notifyReadyState(false, null);
      return;
    }

    createInstance();
  };

  // Load (and dispose when disabled). The layout cleanup deliberately does NOT
  // dispose: a Suspense boundary that suspends again hides this tree by running
  // its layout cleanups and re-runs them on reveal, while state survives — the
  // revealed children would render against a destroyed instance. Disposal lives
  // in the passive cleanup below, which a Suspense hide leaves connected.
  useLayoutEffect(() => {
    if (isDisabled || !instanceRef.current) resetInstance();
    // this is called only when disabled - disabled mean, we remove the instance and cleanup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDisabled]);

  // Dispose on unmount only. A StrictMode replay (React replays one on a
  // Suspense reveal too) and a Fast Refresh disconnect and reconnect this effect
  // in one synchronous pass: the deferred check sees it reconnected and keeps
  // the instance, so consumers never move to a replacement mid-life.
  // An `<Activity>` hide disconnects it too, while the component stays mounted:
  // the state is cleared with the instance so consumers stop rendering against
  // the destroyed one, and the load effect creates a new one on show.
  useEffect(() => {
    isPassiveEffectConnectedRef.current = true;
    return () => {
      isPassiveEffectConnectedRef.current = false;
      queueMicrotask(() => {
        if (isPassiveEffectConnectedRef.current) return;
        disposeCurrentInstance();
        setInstanceState(null);
      });
    };
  }, []);

  // Update
  useLayoutEffect(() => {
    const previousDependencies = previousDependenciesRef.current;
    previousDependenciesRef.current = dependencies;

    if (!onUpdate || !previousDependencies) {
      return;
    }

    const hasDependencyChange =
      previousDependencies.length !== dependencies.length ||
      previousDependencies.some((dependency, index) => !Object.is(dependency, dependencies[index]));

    if (!hasDependencyChange) {
      return;
    }

    const { current: instance } = instanceRef;
    if (!instance) {
      return;
    }
    const cleanup = onUpdate(instance, resetInstance);
    return () => {
      if (typeof cleanup === 'function') {
        cleanup();
      }
    };
    // we update cache only by dependencies change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);

  // Expose the instance via the forwarded ref, if there is one. Keyed on the
  // instance identity so a re-created instance is re-exposed.
  useImperativeHandle(
    forwardedRef,
    () => {
      if (!instanceRef.current) return null as InstanceSelector;
      return instanceSelector
        ? instanceSelector(instanceRef.current)
        : (instanceRef.current as InstanceSelector);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instanceState]
  );

  return {
    ref: instanceRef,
    isReady: instanceState !== null,
    instance: instanceState,
  } as ImperativeStateResult<Instance>;
}
