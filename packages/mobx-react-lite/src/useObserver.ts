import { getDependencyTree, Reaction } from "mobx"
import React from "react"
import { isUsingStaticRendering } from "./staticRendering"
import { observerFinalizationRegistry } from "./utils/observerFinalizationRegistry"

// Do not store `admRef` (even as part of a closure!) on this object,
// otherwise it will prevent GC and therefore reaction disposal via FinalizationRegistry.
type ObserverAdministration = {
    reaction: Reaction | null // also serves as disposed flag
    // Tracks a re-render that React has not committed (yet), see `getRenderReaction`
    pendingReaction: Reaction | null
    // `reaction` or `pendingReaction` fired and the component did not re-render yet
    isInvalidated: boolean
    onStoreChange: Function | null // also serves as mounted flag
    // stateVersion that 'ticks' for every time the reaction fires
    // tearing is still present,
    // because there is no cross component synchronization,
    // but we can use `useSyncExternalStore` API.
    // TODO: optimize to use number?
    stateVersion: any
    name: string
    // These don't depend on state/props, therefore we can keep them here instead of `useCallback`
    subscribe: Parameters<typeof React.useSyncExternalStore>[0]
    getSnapshot: Parameters<typeof React.useSyncExternalStore>[1]
    commitPendingReaction: () => void
}

function createReaction(adm: ObserverAdministration): Reaction {
    return new Reaction(`observer${adm.name}`, () => {
        adm.isInvalidated = true
        adm.stateVersion = Symbol()
        // onStoreChange won't be available until the component "mounts".
        // If state changes in between initial render and mount,
        // `useSyncExternalStore` should handle that by checking the state version and issuing update.
        adm.onStoreChange?.()
    })
}

// React can throw away a re-render of a mounted component (interrupted or suspended transition)
// and keep showing the previous output. The subscriptions of that output must survive,
// so such a render is tracked by its own reaction, which replaces the current one on commit.
function getRenderReaction(adm: ObserverAdministration): Reaction {
    if (adm.onStoreChange && !adm.isInvalidated) {
        return (adm.pendingReaction ??= createReaction(adm))
    }
    // Not mounted: there is no output to keep up to date.
    // Invalidated: the output is outdated anyway and `useSyncExternalStore` keeps
    // the update scheduled until it's committed, so the reaction can be reused.
    adm.isInvalidated = false
    const { pendingReaction } = adm
    adm.pendingReaction = null
    pendingReaction?.dispose()
    return adm.reaction!
}

// This must stay a module-level factory and must NOT be inlined into `useObserver`:
// all closures created during the same function invocation share one context object.
// If `subscribe`/`getSnapshot` were created inside `useObserver`, that shared context
// would also hold the `reaction.track` callback's captures (`render`, `renderResult`),
// and since `useSyncExternalStore` holds `subscribe` for as long as the component is
// mounted, every observer would retain its first render's element tree, fibers and DOM.
// Module scope also makes it impossible for these closures to capture `admRef`,
// which would prevent its collection and break leaked-reaction disposal via the
// FinalizationRegistry (see the comment on `ObserverAdministration`).
function createObserverAdministration(baseComponentName: string): ObserverAdministration {
    const adm: ObserverAdministration = {
        reaction: null,
        pendingReaction: null,
        isInvalidated: false,
        onStoreChange: null,
        stateVersion: Symbol(),
        name: baseComponentName,
        subscribe(onStoreChange: () => void) {
            observerFinalizationRegistry.unregister(adm)
            adm.onStoreChange = onStoreChange
            if (!adm.reaction) {
                // We've lost our reaction and therefore all subscriptions, occurs when:
                // 1. Timer based finalization registry disposed reaction before component mounted.
                // 2. React "re-mounts" same component without calling render in between (typically <StrictMode>).
                // We have to recreate reaction and schedule re-render to recreate subscriptions,
                // even if state did not change.
                adm.reaction = createReaction(adm)
                // `onStoreChange` won't force update if subsequent `getSnapshot` returns same value.
                // So we make sure that is not the case
                adm.stateVersion = Symbol()
            }

            return () => {
                adm.onStoreChange = null
                const { reaction, pendingReaction } = adm
                adm.reaction = null
                adm.pendingReaction = null
                try {
                    reaction?.dispose()
                } finally {
                    // `dispose` can throw, it calls `onBecomeUnobserved` listeners
                    pendingReaction?.dispose()
                }
            }
        },
        getSnapshot() {
            return adm.stateVersion
        },
        commitPendingReaction() {
            if (adm.pendingReaction) {
                const { reaction } = adm
                adm.reaction = adm.pendingReaction
                adm.pendingReaction = null
                reaction?.dispose()
            }
        }
    }
    return adm
}

export function useObserver<T>(render: () => T, baseComponentName: string = "observed"): T {
    if (isUsingStaticRendering()) {
        return render()
    }

    const admRef = React.useRef<ObserverAdministration | null>(null)

    if (!admRef.current) {
        // First render
        admRef.current = /*#__NOINLINE__*/ createObserverAdministration(baseComponentName)
    }

    const adm = admRef.current!

    if (!adm.reaction) {
        // First render or reaction was disposed by registry before subscribe
        adm.reaction = createReaction(adm)
        // StrictMode/ConcurrentMode/Suspense may mean that our component is
        // rendered and abandoned multiple times, so we need to track leaked
        // Reactions.
        observerFinalizationRegistry.register(admRef, adm, adm)
    }

    const reaction = getRenderReaction(adm)

    React.useDebugValue(reaction, getDependencyTree)

    React.useSyncExternalStore(
        // Both of these must be stable, otherwise it would keep resubscribing every render.
        adm.subscribe,
        adm.getSnapshot,
        adm.getSnapshot
    )

    // Passive effects are flushed before the next render starts,
    // so the pending reaction always belongs to the render that was committed.
    React.useEffect(adm.commitPendingReaction, [reaction])

    // render the original component, but have the
    // reaction track the observables, so that rendering
    // can be invalidated (see above) once a dependency changes
    let renderResult!: T
    let exception
    reaction.track(() => {
        try {
            renderResult = render()
        } catch (e) {
            exception = e
        }
    })

    if (exception) {
        throw exception // re-throw any exceptions caught during rendering
    }

    return renderResult
}
