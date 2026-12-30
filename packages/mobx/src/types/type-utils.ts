import { isAction } from "../api/action"
import {
    $mobx,
    $observerData,
    IDepTreeNode,
    ObservableWithStore,
    isAtom,
    isComputedValue,
    isObservableArrayAdministration,
    isObservableMap,
    isObservableObject,
    isObservableObjectAdministration,
    isReaction,
    isObservableSet,
    die,
    isFunction,
    allowStateChangesStart,
    untrackedStart,
    allowStateChangesEnd,
    untrackedEnd,
    startBatch,
    endBatch
} from "../internal"

// Give callers the usual own, writable field before they can copy or freeze the atom.
export function exposeProperty<T extends ObservableWithStore>(value: T): T {
    if (value[$observerData] !== undefined && Object.isExtensible(value)) {
        Object.defineProperties(value, {
            [$observerData]: { value: undefined, enumerable: false },
            observers_: {
                value: value.observers_,
                writable: true,
                enumerable: true,
                configurable: true
            }
        })
    }
    return value
}

export function getAtom(thing: any, property?: PropertyKey): IDepTreeNode {
    if (typeof thing === "object" && thing !== null) {
        // objects first: on a proxied object, the set/map checks would subscribe to missing keys
        const adm = thing[$mobx]
        if (isObservableObjectAdministration(adm)) {
            if (!property) {
                return die(26)
            }
            const observable =
                adm.values_.get(property) ??
                adm.materializeLazyComputed_(property) ??
                adm.materializeLazyObservable_(property)
            if (!observable) {
                die(27, property, getDebugName(thing))
            }
            return exposeProperty(observable)
        }
        if (isObservableArrayAdministration(adm)) {
            if (property !== undefined) {
                die(23)
            }
            return adm.atom_
        }
        if (isObservableSet(thing)) {
            return thing.atom_
        }
        if (isObservableMap(thing)) {
            if (property === undefined) {
                return thing.keysAtom_
            }
            const observable = thing.data_.get(property) || thing.hasMap_.get(property)
            if (!observable) {
                die(25, property, getDebugName(thing))
            }
            return observable
        }
        if (property && !thing[$mobx]) {
            thing[property]
        } // See #1072
        if (isObservableObject(thing)) {
            return getAtom(thing, property)
        }
        if (isAtom(thing) || isComputedValue(thing) || isReaction(thing)) {
            return thing
        }
    } else if (isFunction(thing)) {
        if (isReaction(thing[$mobx])) {
            // disposer function
            return thing[$mobx]
        }
    }
    die(28)
}

export function getAdministration(thing: any, property?: string) {
    if (!thing) {
        die(29)
    }
    if (property !== undefined) {
        return getAdministration(getAtom(thing, property))
    }
    if (isAtom(thing) || isComputedValue(thing) || isReaction(thing)) {
        return thing
    }
    if (isObservableMap(thing) || isObservableSet(thing)) {
        return thing
    }
    if (thing[$mobx]) {
        return thing[$mobx]
    }
    die(24, thing)
}

export function getDebugName(thing: any, property?: string): string {
    let named
    if (property !== undefined) {
        named = getAtom(thing, property)
    } else if (isAction(thing)) {
        return thing.name
    } else if (isObservableObject(thing) || isObservableMap(thing) || isObservableSet(thing)) {
        named = getAdministration(thing)
    } else {
        // valid for arrays as well
        named = getAtom(thing)
    }
    return named.name_
}

/**
 * Helper function for initializing observable structures, it applies:
 * 1. allowStateChanges so we don't violate enforceActions.
 * 2. untracked so we don't accidentally subscribe to anything observable accessed during init in case the observable is created inside derivation.
 * 3. batch to avoid state version updates
 */
export function initObservable<T>(cb: () => T): T {
    const derivation = untrackedStart()
    const allowStateChanges = __DEV__ ? allowStateChangesStart(true) : true
    startBatch()
    try {
        return cb()
    } finally {
        endBatch()
        if (__DEV__) {
            allowStateChangesEnd(allowStateChanges)
        }
        untrackedEnd(derivation)
    }
}
