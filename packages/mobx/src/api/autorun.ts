import {
    EMPTY_OBJECT,
    IEqualsComparer,
    IReactionDisposer,
    IReactionPublic,
    Lambda,
    Reaction,
    action,
    compareDefault,
    getNextId,
    isAction,
    isFunction,
    isPlainObject,
    die,
    allowStateChanges,
    globalState,
    GenericAbortSignal
} from "../internal"

export interface IAutorunOptions {
    delay?: number
    name?: string
    requiresObservable?: boolean
    scheduler?: (callback: () => void) => any
    onError?: (error: any) => void
    signal?: GenericAbortSignal
}

/**
 * Creates a named reactive view and keeps it alive, so that the view is always
 * updated if one of the dependencies changes, even when the view is not further used by something else.
 * @param view The reactive view
 * @returns disposer function, which can be used to stop the view from being updated in the future.
 */
export function autorun(
    view: (r: IReactionPublic) => any,
    opts: IAutorunOptions = EMPTY_OBJECT
): IReactionDisposer {
    if (__DEV__) {
        if (!isFunction(view)) {
            die("Autorun expects a function as first argument")
        }
        if (isAction(view)) {
            die("Autorun does not accept actions since actions are untrackable")
        }
    }

    const name: string =
        opts?.name ?? (__DEV__ ? (view as any).name || "Autorun@" + getNextId() : "Autorun")
    const runSync = !opts.scheduler && !opts.delay
    let reaction: Reaction

    if (runSync) {
        // normal autorun
        reaction = new Reaction(
            name,
            function (this: Reaction) {
                this.track(reactionRunner)
            },
            opts.onError,
            opts.requiresObservable
        )
    } else {
        // debounced autorun
        let isScheduled = false

        reaction = new Reaction(
            name,
            () => {
                if (!isScheduled) {
                    isScheduled = true
                    scheduler(() => {
                        isScheduled = false
                        if (!reaction.isDisposed) {
                            reaction.track(reactionRunner)
                        }
                    })
                }
            },
            opts.onError,
            opts.requiresObservable
        )
        const scheduler = createSchedulerFromOptions(opts, reaction)
    }

    function reactionRunner() {
        view(reaction)
    }

    if (!opts?.signal?.aborted) {
        if (globalState.inBatch > 0) {
            reaction.isDeferredInitialRun_ = true
        }
        try {
            reaction.schedule_()
        } catch (e) {
            try {
                reaction.dispose()
            } catch {
                // Cleanup may run a throwing onBecomeUnobserved listener; keep the original error.
            }
            throw e
        }
    }
    return reaction.getDisposer_(opts?.signal)
}

export type IReactionOptions<T, FireImmediately extends boolean> = IAutorunOptions & {
    fireImmediately?: FireImmediately
    equals?: IEqualsComparer<T>
}

const run = (f: Lambda) => f()

function createSchedulerFromOptions(opts: IAutorunOptions, reaction: Reaction) {
    if (opts.scheduler || !opts.delay) {
        return opts.scheduler || run
    }
    let timeoutHandle: any
    // Clear the timer on any dispose: the disposer, `r.dispose()` or `signal`
    const dispose = reaction.dispose
    reaction.dispose = () => {
        clearTimeout(timeoutHandle)
        dispose.call(reaction)
    }
    return (f: Lambda) => (timeoutHandle = setTimeout(f, opts.delay))
}

export function reaction<T, FireImmediately extends boolean = false>(
    expression: (r: IReactionPublic) => T,
    effect: (
        arg: T,
        prev: FireImmediately extends true ? T | undefined : T,
        r: IReactionPublic
    ) => void,
    opts: IReactionOptions<T, FireImmediately> = EMPTY_OBJECT
): IReactionDisposer {
    if (__DEV__) {
        if (!isFunction(expression) || !isFunction(effect)) {
            die("First and second argument to reaction should be functions")
        }
        if (!isPlainObject(opts)) {
            die("Third argument of reactions should be an object")
        }
    }
    const name = opts.name ?? (__DEV__ ? "Reaction@" + getNextId() : "Reaction")
    const runSync = !opts.scheduler && !opts.delay

    let firstTime = true
    let isScheduled = false
    let value: T

    const equals: IEqualsComparer<T> = opts.equals || compareDefault

    const r = new Reaction(
        name,
        () => {
            if (firstTime || runSync) {
                reactionRunner()
            } else if (!isScheduled) {
                isScheduled = true
                scheduler!(reactionRunner)
            }
        },
        opts.onError,
        opts.requiresObservable
    )
    const scheduler = createSchedulerFromOptions(opts, r)
    const effectAction = action(
        name,
        opts.onError ? wrapErrorHandler(opts.onError, effect, r) : effect
    )

    function reactionRunner() {
        isScheduled = false
        if (r.isDisposed) {
            return
        }
        let changed: boolean = false
        const oldValue = value
        r.track(() => {
            const nextValue = allowStateChanges(false, () => expression(r))
            changed = firstTime || !equals(value, nextValue)
            value = nextValue
        })

        // This casting is nesessary as TS cannot infer proper type in current function implementation
        type OldValue = FireImmediately extends true ? T | undefined : T
        if (firstTime && opts.fireImmediately!) {
            effectAction(value, oldValue as OldValue, r)
        } else if (!firstTime && changed) {
            effectAction(value, oldValue as OldValue, r)
        }
        firstTime = false
    }

    if (!opts?.signal?.aborted) {
        if (globalState.inBatch > 0) {
            r.isDeferredInitialRun_ = true
        }
        try {
            r.schedule_()
        } catch (e) {
            try {
                r.dispose()
            } catch {
                // Cleanup may run a throwing onBecomeUnobserved listener; keep the original error.
            }
            throw e
        }
    }
    return r.getDisposer_(opts?.signal)
}

function wrapErrorHandler(errorHandler, baseFn, reaction: Reaction) {
    return function () {
        try {
            return baseFn.apply(this, arguments)
        } catch (e) {
            try {
                errorHandler.call(this, e)
            } catch (handlerError) {
                if (reaction.isRunningReaction_) {
                    reaction.errorReportThrew_ = true
                    reaction.errorReportError_ = handlerError
                }
                throw handlerError
            }
        }
    }
}
