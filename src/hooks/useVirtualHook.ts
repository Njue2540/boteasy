import { useSyncExternalStore } from 'react';
import { getVirtualHookEngine } from '../virtual-hook';
import type { THookSnapshot } from '../virtual-hook/types';

/**
 * Subscribes a component to the authoritative Virtual Hook snapshot.
 * The engine caches the snapshot, so the reference only changes when the hook
 * actually mutates.
 */
export const useVirtualHook = (): THookSnapshot => {
    const engine = getVirtualHookEngine();
    return useSyncExternalStore(
        listener => engine.subscribe(listener),
        () => engine.getSnapshot()
    );
};
