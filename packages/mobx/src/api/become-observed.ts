import {
    IComputedValue,
    IObservable,
    IObservableArray,
    Lambda,
    ObservableMap,
    getAtom,
    ObservableSet,
    isFunction,
    IObservableValue
} from "../internal"

const ON_BECOME_OBSERVED = "onBO"
const ON_BECOME_UNOBSERVED = "onBUO"

type ObservableMapKey<T extends ObservableMap> = T extends ObservableMap<infer K> ? K : never

type RealObjectKeys<T> = Extract<keyof T, string | symbol> | `${Extract<keyof T, number>}`
type ObservableMapKeys<T> = T extends ObservableMap<infer K> ? K : never
type ObjectKeys<T> = T extends ObservableMap ? never : RealObjectKeys<T>
type ObservableObjectOrMapKey<T> = ObservableMapKeys<T> & ObjectKeys<T>

export function onBecomeObserved(
    value:
        | IObservable
        | IComputedValue<any>
        | IObservableArray<any>
        | ObservableMap<any, any>
        | ObservableSet<any>
        | IObservableValue<any>,
    listener: Lambda
): Lambda
export function onBecomeObserved<
    T extends ObservableMap,
    K extends ObservableMapKey<T> = ObservableMapKey<T>
>(value: T, property: K, listener: Lambda): Lambda
export function onBecomeObserved<
    T extends ObservableMap | object,
    K extends ObservableObjectOrMapKey<T> = ObservableObjectOrMapKey<T>
>(value: T, property: K, listener: Lambda): Lambda
export function onBecomeObserved<
    T extends object,
    K extends RealObjectKeys<T> | keyof T = RealObjectKeys<T>
>(value: T, property: K, listener: Lambda): Lambda
export function onBecomeObserved(thing, arg2, arg3?): Lambda {
    return interceptHook(ON_BECOME_OBSERVED, thing, arg2, arg3)
}

export function onBecomeUnobserved(
    value:
        | IObservable
        | IComputedValue<any>
        | IObservableArray<any>
        | ObservableMap<any, any>
        | ObservableSet<any>
        | IObservableValue<any>,
    listener: Lambda
): Lambda
export function onBecomeUnobserved<
    T extends ObservableMap,
    K extends ObservableMapKey<T> = ObservableMapKey<T>
>(value: T, property: K, listener: Lambda): Lambda
export function onBecomeUnobserved<
    T extends ObservableMap | object,
    K extends ObservableObjectOrMapKey<T> = ObservableObjectOrMapKey<T>
>(value: T, property: K, listener: Lambda): Lambda
export function onBecomeUnobserved<
    T extends object,
    K extends RealObjectKeys<T> | keyof T = RealObjectKeys<T>
>(value: T, property: K, listener: Lambda): Lambda
export function onBecomeUnobserved(thing, arg2, arg3?): Lambda {
    return interceptHook(ON_BECOME_UNOBSERVED, thing, arg2, arg3)
}

function interceptHook(hook: "onBO" | "onBUO", thing, arg2, arg3) {
    const atom: IObservable =
        typeof arg3 === "function" ? getAtom(thing, arg2) : (getAtom(thing) as any)
    const cb = isFunction(arg3) ? arg3 : arg2
    const listenersKey = `${hook}L` as "onBOL" | "onBUOL"

    if (atom[listenersKey]) {
        atom[listenersKey]!.add(cb)
    } else {
        atom[listenersKey] = new Set<Lambda>([cb])
    }

    return function () {
        const hookListeners = atom[listenersKey]
        if (hookListeners) {
            hookListeners.delete(cb)
            if (hookListeners.size === 0) {
                delete atom[listenersKey]
            }
        }
    }
}
