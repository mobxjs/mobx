import {
    $mobx,
    EMPTY_OBJECT,
    IAutorunOptions,
    IReactionDisposer,
    IReactionPublic,
    Lambda,
    autorun,
    createAction,
    getNextId,
    die,
    allowStateChanges,
    GenericAbortSignal,
    assign
} from "../internal"

export interface IWhenOptions {
    name?: string
    timeout?: number
    onError?: (error: any) => void
    signal?: GenericAbortSignal
    requiresObservable?: boolean
}

export function when(
    predicate: () => boolean,
    opts?: IWhenOptions
): Promise<void> & { cancel(): void }
export function when(
    predicate: () => boolean,
    effect: Lambda,
    opts?: IWhenOptions
): IReactionDisposer
export function when(predicate: any, arg1?: any, arg2?: any): any {
    if (
        arguments.length === 1 ||
        (arguments.length === 2 && arg1 === undefined) ||
        (arg1 && typeof arg1 === "object")
    ) {
        return whenPromise(predicate, arg1)
    }
    return _when(predicate, arg1, arg2 || EMPTY_OBJECT)
}

function _when(predicate: () => boolean, effect: Lambda, opts: IWhenOptions): IReactionDisposer {
    const name = __DEV__ ? opts.name || "When@" + getNextId() : "When"
    // Read inherited options too, and keep opts as the receiver for timeout errors.
    const { onError, requiresObservable, signal, delay, scheduler }: IAutorunOptions = opts
    const autorunOptions = { name, onError, requiresObservable, signal, delay, scheduler }
    let timeoutHandle: any
    if (typeof opts.timeout === "number") {
        const error = new Error("WHEN_TIMEOUT")
        timeoutHandle = setTimeout(() => {
            if (!disposer[$mobx].isDisposed) {
                disposer()
                if (opts.onError) {
                    opts.onError(error)
                } else {
                    throw error
                }
            }
        }, opts.timeout)
    }

    const effectAction = createAction(
        __DEV__ ? name + "-effect" : "When-effect",
        effect as Function
    )
    // eslint-disable-next-line
    var disposer = autorun(r => {
        // predicate should not change state
        let cond = allowStateChanges(false, predicate)
        if (cond) {
            r.dispose()
            if (timeoutHandle) {
                clearTimeout(timeoutHandle)
            }
            effectAction()
        }
    }, autorunOptions)
    if (timeoutHandle) {
        const reaction = disposer[$mobx]
        if (reaction.isDisposed) {
            clearTimeout(timeoutHandle)
        } else {
            // Clear the timer on any later dispose: the predicate, the disposer, `cancel()` or `signal`
            const dispose = reaction.dispose
            reaction.dispose = () => {
                clearTimeout(timeoutHandle)
                dispose.call(reaction)
            }
        }
    }
    return disposer
}

function whenPromise(
    predicate: () => boolean,
    opts?: IWhenOptions
): Promise<void> & { cancel(): void } {
    if (__DEV__ && opts && opts.onError) {
        return die(`the options 'onError' and 'promise' cannot be combined`)
    }
    if (opts?.signal?.aborted) {
        return assign(Promise.reject(new Error("WHEN_ABORTED")), { cancel: () => null })
    }
    let cancel
    let abort
    const res = new Promise((resolve, reject) => {
        // The predicate can throw before _when returns its disposer.
        const onError = (error: unknown, reaction?: IReactionPublic) => {
            reaction?.dispose()
            reject(error)
        }
        let disposer = _when(predicate, resolve as Lambda, assign({}, opts, { onError }))
        cancel = () => {
            disposer()
            reject(new Error("WHEN_CANCELLED"))
        }
        abort = () => {
            disposer()
            reject(new Error("WHEN_ABORTED"))
        }
        opts?.signal?.addEventListener?.("abort", abort)
        if (opts?.signal?.aborted) {
            abort()
        }
    }).finally(() => opts?.signal?.removeEventListener?.("abort", abort))
    ;(res as any).cancel = cancel
    return res as any
}
