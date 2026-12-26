import {
    $mobx,
    IDerivation,
    IDerivationState_,
    IObservable,
    Lambda,
    clearObserving,
    createInstanceofPredicate,
    endBatch,
    getNextId,
    globalState,
    isCaughtException,
    isSpyEnabled,
    shouldCompute,
    spyReport,
    spyReportEnd,
    spyReportStart,
    startBatch,
    trackDerivedFunction,
    GenericAbortSignal
} from "../internal"

import { getFlag, setFlag } from "../utils/utils"

/**
 * Reactions are a special kind of derivations. Several things distinguishes them from normal reactive computations
 *
 * 1) They will always run, whether they are used by other computations or not.
 * This means that they are very suitable for triggering side effects like logging, updating the DOM and making network requests.
 * 2) They are not observable themselves
 * 3) They will always run after any 'normal' derivations
 * 4) They are allowed to change the state and thereby triggering themselves again, as long as they make sure the state propagates to a stable state in a reasonable amount of iterations.
 *
 * The state machine of a Reaction is as follows:
 *
 * 1) after creating, the reaction should be started by calling `runReaction` or by scheduling it (see also `autorun`)
 * 2) the `onInvalidate` handler should somehow result in a call to `this.track(someFunction)`
 * 3) all observables accessed in `someFunction` will be observed by this reaction.
 * 4) as soon as some of the dependencies has changed the Reaction will be rescheduled for another run (after the current mutation or transaction). `isScheduled` will yield true once a dependency is stale and during this period
 * 5) `onInvalidate` will be called, and we are back at step 1.
 *
 */

export interface IReactionPublic {
    dispose(): void
}

export interface IReactionDisposer extends Disposable {
    (): void
    [$mobx]: Reaction
}

const enum ReactionFlags {
    isDisposed = 0b00001,
    isScheduled = 0b00010,
    isTrackPending = 0b00100,
    isRunning = 0b01000,
    diffValue = 0b10000,
    isRunningReaction = 0b100000,
    isDeferredInitialRun = 0b1000000
}

export class Reaction implements IDerivation, IReactionPublic {
    observing_: IObservable[] = [] // nodes we are looking at. Our value depends on these nodes
    newObserving_: IObservable[] = []
    dependenciesState_ = IDerivationState_.NOT_TRACKING_
    runId_ = 0
    unboundDepsCount_ = 0

    private flags_ = 0b00000
    private removeAbortListener_: Lambda | undefined = undefined
    // set when an error handler threw; runReaction_ rethrows that error instead of reporting it again
    errorReportThrew_ = false
    errorReportError_: unknown = undefined

    constructor(
        public name_: string = __DEV__ ? "Reaction@" + getNextId() : "Reaction",
        private onInvalidate_: () => void,
        private errorHandler_?: (error: any, derivation: IDerivation) => void,
        public requiresObservable_?
    ) {}

    get isDisposed() {
        return getFlag(this.flags_, ReactionFlags.isDisposed)
    }
    set isDisposed(newValue: boolean) {
        this.flags_ = setFlag(this.flags_, ReactionFlags.isDisposed, newValue)
    }

    get isScheduled() {
        return getFlag(this.flags_, ReactionFlags.isScheduled)
    }
    set isScheduled(newValue: boolean) {
        this.flags_ = setFlag(this.flags_, ReactionFlags.isScheduled, newValue)
    }

    get isTrackPending() {
        return getFlag(this.flags_, ReactionFlags.isTrackPending)
    }
    set isTrackPending(newValue: boolean) {
        this.flags_ = setFlag(this.flags_, ReactionFlags.isTrackPending, newValue)
    }

    get isRunning() {
        return getFlag(this.flags_, ReactionFlags.isRunning)
    }
    set isRunning(newValue: boolean) {
        this.flags_ = setFlag(this.flags_, ReactionFlags.isRunning, newValue)
    }

    get diffValue(): 0 | 1 {
        return getFlag(this.flags_, ReactionFlags.diffValue) ? 1 : 0
    }
    set diffValue(newValue: 0 | 1) {
        this.flags_ = setFlag(this.flags_, ReactionFlags.diffValue, newValue === 1 ? true : false)
    }

    get isRunningReaction_() {
        return getFlag(this.flags_, ReactionFlags.isRunningReaction)
    }
    set isRunningReaction_(newValue: boolean) {
        this.flags_ = setFlag(this.flags_, ReactionFlags.isRunningReaction, newValue)
    }

    get isDeferredInitialRun_() {
        return getFlag(this.flags_, ReactionFlags.isDeferredInitialRun)
    }
    set isDeferredInitialRun_(newValue: boolean) {
        this.flags_ = setFlag(this.flags_, ReactionFlags.isDeferredInitialRun, newValue)
    }

    onBecomeStale_() {
        this.schedule_()
    }

    schedule_() {
        if (!this.isScheduled) {
            this.isScheduled = true
            globalState.pendingReactions.push(this)
            runReactions()
        }
    }

    /**
     * internal, use schedule() if you intend to kick off a reaction
     */
    runReaction_() {
        if (!this.isDisposed) {
            startBatch()
            this.isScheduled = false
            const prev = globalState.trackingContext
            globalState.trackingContext = this
            let hasError = false
            let error: unknown
            let disposeOnError = false
            try {
                if (shouldCompute(this)) {
                    this.isTrackPending = true
                    this.errorReportThrew_ = false
                    this.errorReportError_ = undefined
                    this.isRunningReaction_ = true
                    disposeOnError = this.isDeferredInitialRun_
                    this.isDeferredInitialRun_ = false

                    try {
                        this.onInvalidate_()
                        if (__DEV__ && this.isTrackPending && isSpyEnabled()) {
                            // onInvalidate didn't trigger track right away..
                            spyReport({
                                name: this.name_,
                                type: "scheduled-reaction"
                            })
                        }
                    } catch (e) {
                        // an error the handler threw is rethrown as is; anything else is reported as before
                        if (this.errorReportThrew_ && Object.is(this.errorReportError_, e)) {
                            throw e
                        }
                        this.reportExceptionInDerivation_(e)
                    } finally {
                        this.isRunningReaction_ = false
                        this.errorReportThrew_ = false
                        this.errorReportError_ = undefined
                    }
                }
            } catch (e) {
                // the error handler threw, still close the batch below
                hasError = true
                error = e
            }
            globalState.trackingContext = prev
            try {
                endBatch()
            } catch (e) {
                // keep the earlier error if there is one
                if (!hasError) {
                    hasError = true
                    error = e
                }
            }
            if (hasError) {
                if (disposeOnError) {
                    try {
                        this.dispose()
                    } catch {
                        // Cleanup may run a throwing onBecomeUnobserved listener; keep the original error.
                    }
                }
                throw error
            }
        }
    }

    track(fn: () => void) {
        if (this.isDisposed) {
            return
            // console.warn("Reaction already disposed") // Note: Not a warning / error in mobx 4 either
        }
        startBatch()
        const notify = __DEV__ && isSpyEnabled()
        let startTime
        if (__DEV__ && notify) {
            startTime = Date.now()
            spyReportStart({
                name: this.name_,
                type: "reaction"
            })
        }
        this.isRunning = true
        const prevReaction = globalState.trackingContext // reactions could create reactions...
        globalState.trackingContext = this
        const result = trackDerivedFunction(this, fn, undefined)
        globalState.trackingContext = prevReaction
        this.isRunning = false
        this.isTrackPending = false
        if (this.isDisposed) {
            // disposed during last run. Clean up everything that was bound after the dispose call.
            clearObserving(this)
        }
        let hasError = false
        let error: unknown
        try {
            if (isCaughtException(result)) {
                this.reportExceptionInDerivation_(result.cause)
            }
        } catch (e) {
            if (this.isRunningReaction_) {
                this.errorReportThrew_ = true
                this.errorReportError_ = e
            }
            hasError = true
            error = e
        }
        if (__DEV__ && notify) {
            spyReportEnd({
                time: Date.now() - startTime
            })
        }
        try {
            endBatch()
        } catch (e) {
            // a reaction run by endBatch threw, keep the earlier error if there is one
            if (!hasError) {
                throw e
            }
        }
        if (hasError) {
            throw error
        }
    }

    reportExceptionInDerivation_(error: any) {
        if (this.errorHandler_) {
            this.errorHandler_(error, this)
            return
        }

        if (globalState.disableErrorBoundaries) {
            throw error
        }

        const message = __DEV__
            ? `[mobx] Encountered an uncaught exception that was thrown by a reaction or observer component, in: '${this}'`
            : `[mobx] uncaught error in '${this}'`
        if (!globalState.suppressReactionErrors) {
            console.error(message, error)
            /** If debugging brought you here, please, read the above message :-). Tnx! */
        } else if (__DEV__) { console.warn(`[mobx] (error in reaction '${this.name_}' suppressed, fix error of causing action below)`) } // prettier-ignore

        if (__DEV__ && isSpyEnabled()) {
            spyReport({
                type: "error",
                name: this.name_,
                message,
                error: "" + error
            })
        }

        globalState.globalReactionErrorHandlers.forEach(f => f(error, this))
    }

    dispose() {
        if (!this.isDisposed) {
            this.isDisposed = true
            // also covers self-disposal (`r.dispose()`, `when`), which bypasses the disposer
            this.removeAbortListener_?.()
            if (!this.isRunning) {
                // if disposed while running, clean up later. Maybe not optimal, but rare case
                startBatch()
                clearObserving(this)
                endBatch()
            }
        }
    }

    getDisposer_(abortSignal?: GenericAbortSignal): IReactionDisposer {
        const dispose = (() => this.dispose()) as IReactionDisposer
        // The first synchronous run can abort before this disposer is created.
        if (abortSignal?.aborted) {
            this.dispose()
        } else if (abortSignal?.addEventListener && !this.isDisposed) {
            abortSignal.addEventListener("abort", dispose)
            this.removeAbortListener_ = () => abortSignal.removeEventListener?.("abort", dispose)
        }
        dispose[$mobx] = this

        if ("dispose" in Symbol && typeof Symbol.dispose === "symbol") {
            dispose[Symbol.dispose] = dispose
        }

        return dispose
    }

    toString() {
        return `Reaction[${this.name_}]`
    }
}

export function onReactionError(handler: (error: any, derivation: IDerivation) => void): Lambda {
    globalState.globalReactionErrorHandlers.push(handler)
    return () => {
        const idx = globalState.globalReactionErrorHandlers.indexOf(handler)
        if (idx >= 0) {
            globalState.globalReactionErrorHandlers.splice(idx, 1)
        }
    }
}

/**
 * Magic number alert!
 * Defines within how many times a reaction is allowed to re-trigger itself
 * until it is assumed that this is gonna be a never ending loop...
 */
const MAX_REACTION_ITERATIONS = 100

let reactionScheduler: (fn: () => void) => void = f => f()

export function runReactions() {
    // Trampolining, if runReactions are already running, new reactions will be picked up
    if (globalState.inBatch > 0 || globalState.isRunningReactions) {
        return
    }
    reactionScheduler(runReactionsHelper)
}

function runReactionsHelper() {
    globalState.isRunningReactions = true
    const allReactions = globalState.pendingReactions
    let iterations = 0
    let hasError = false
    let error: unknown

    // While running reactions, new reactions might be triggered.
    // Hence we work with two variables and check whether
    // we converge to no remaining reactions after a while.
    while (allReactions.length > 0) {
        if (++iterations === MAX_REACTION_ITERATIONS) {
            console.error(
                __DEV__
                    ? `Reaction doesn't converge to a stable state after ${MAX_REACTION_ITERATIONS} iterations.` +
                          ` Probably there is a cycle in the reactive function: ${allReactions[0]}`
                    : `[mobx] cycle in reaction: ${allReactions[0]}`
            )
            allReactions.splice(0) // clear reactions
        }
        let remainingReactions = allReactions.splice(0)
        for (let i = 0, l = remainingReactions.length; i < l; i++) {
            try {
                remainingReactions[i].runReaction_()
            } catch (e) {
                // An error handler threw. Run the other reactions anyway and rethrow afterwards
                if (!hasError) {
                    hasError = true
                    error = e
                }
            }
        }
    }
    globalState.isRunningReactions = false
    if (hasError) {
        throw error
    }
}

export const isReaction = createInstanceofPredicate("Reaction", Reaction)

export function setReactionScheduler(fn: (f: () => void) => void) {
    const baseScheduler = reactionScheduler
    reactionScheduler = f => fn(() => baseScheduler(f))
}
