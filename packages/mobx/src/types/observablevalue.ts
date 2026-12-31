import {
    $observerData,
    Atom,
    EMPTY_OBSERVERS,
    IDerivation,
    IEnhancer,
    IInterceptable,
    IEqualsComparer,
    IListenable,
    checkIfStateModificationsAreAllowed,
    compareDefault,
    createInstanceofPredicate,
    exposeAtom,
    getNextId,
    hasInterceptors,
    hasListeners,
    interceptChange,
    isSingleObserver,
    isSpyEnabled,
    notifyListeners,
    ObserverData,
    spyReport,
    spyReportEnd,
    spyReportStart,
    toPrimitive,
    globalState,
    IUNCHANGED,
    UPDATE,
    referenceEnhancer
} from "../internal"

export interface IValueWillChange<T> {
    object: IObservableValue<T>
    type: "update"
    newValue: T
}

export type IValueDidChange<T = any> = {
    type: "update"
    observableKind: "value"
    object: IObservableValue<T>
    debugObjectName: string
    newValue: T
    oldValue: T | undefined
}
export type IBoxDidChange<T = any> =
    | {
          type: "create"
          observableKind: "value"
          object: IObservableValue<T>
          debugObjectName: string
          newValue: T
      }
    | IValueDidChange<T>

export interface IObservableValue<T> {
    get(): T
    set(value: T): void
}

const CREATE = "create"

export class ObservableValue<T>
    extends Atom
    implements IObservableValue<T>, IInterceptable<IValueWillChange<T>>, IListenable
{
    interceptors_
    changeListeners_
    value_
    dehancer: any

    constructor(
        value: T,
        public enhancer_: IEnhancer<T>,
        public name_ = __DEV__ ? "ObservableValue@" + getNextId() : "ObservableValue",
        notifySpy = true,
        private equals_: IEqualsComparer<any> = compareDefault
    ) {
        super(name_)
        this.value_ = enhancer_(value, undefined, name_)
        if (__DEV__ && notifySpy && isSpyEnabled()) {
            // only notify spy if this is a stand-alone observable
            spyReport({
                type: CREATE,
                object: this,
                observableKind: "value",
                debugObjectName: this.name_,
                newValue: this.value_
            })
        }
    }

    private dehanceValue(value: T): T {
        if (this.dehancer !== undefined) {
            return this.dehancer(value)
        }
        return value
    }

    public set(newValue: T) {
        const oldValue = this.value_
        newValue = this.prepareNewValue_(newValue) as any
        if (newValue !== globalState.UNCHANGED) {
            const notifySpy = __DEV__ && isSpyEnabled()
            if (__DEV__ && notifySpy) {
                spyReportStart({
                    type: UPDATE,
                    object: exposeAtom(this),
                    observableKind: "value",
                    debugObjectName: this.name_,
                    newValue,
                    oldValue
                })
            }
            this.setNewValue_(newValue)
            if (__DEV__ && notifySpy) {
                spyReportEnd()
            }
        }
    }

    private prepareNewValue_(newValue): T | IUNCHANGED {
        checkIfStateModificationsAreAllowed(this)
        if (hasInterceptors(this)) {
            const change = interceptChange<IValueWillChange<T>>(this, {
                object: this,
                type: UPDATE,
                newValue
            })
            if (!change) {
                return globalState.UNCHANGED
            }
            newValue = change.newValue
        }
        // apply modifier
        newValue = this.enhancer_(newValue, this.value_, this.name_)
        return this.equals_(this.value_, newValue) ? globalState.UNCHANGED : newValue
    }

    setNewValue_(newValue: T) {
        const oldValue = this.value_
        this.value_ = newValue
        this.reportChanged()
        if (hasListeners(this)) {
            notifyListeners(this, {
                observableKind: "value",
                debugObjectName: this.name_,
                type: UPDATE,
                object: this,
                newValue,
                oldValue
            })
        }
    }

    public get(): T {
        this.reportObserved()
        return this.dehanceValue(this.value_)
    }

    raw() {
        // used by MST to get undehanced value
        return this.value_
    }

    toJSON() {
        return this.get()
    }

    toString() {
        return `${this.name_}[${this.value_}]`
    }

    valueOf(): T {
        return toPrimitive(this.get())
    }

    [Symbol.toPrimitive]() {
        return this.valueOf()
    }
}

export const isObservableValue = createInstanceofPredicate("ObservableValue", ObservableValue) as (
    x: any
) => x is IObservableValue<any>

// Use the compact slot only for internal properties, not standalone boxes.
export class ObservableProperty<T> extends ObservableValue<T> {
    declare [$observerData]?: ObserverData

    constructor(value: T, enhancer: IEnhancer<T>, name: string) {
        super(value, enhancer, name, false)
    }
}

Object.defineProperties(ObservableProperty.prototype, {
    // compareShallow and compareStructural check the constructor as well as the fields.
    constructor: { value: ObservableValue },
    // Another copy of MobX may read this field directly. Once a Set exists,
    // keep it until batch cleanup, even if it shrinks back to one observer.
    observers_: {
        get(this: ObservableProperty<unknown>) {
            const current = this[$observerData]
            if (current !== EMPTY_OBSERVERS && !isSingleObserver(current)) {
                return current ?? null
            }
            const observers = new Set<IDerivation>()
            if (current !== EMPTY_OBSERVERS) {
                observers.add(current)
            }
            this[$observerData] = observers
            return observers
        },
        set(this: ObservableProperty<unknown>, observers: Set<IDerivation> | null) {
            this[$observerData] = observers
        }
    }
})

/**
 * The "does this key exist" value of an observable object or map.
 * It deletes itself from `map_` when its last observer is gone.
 * One is made for every key that a derivation looks up, so this avoids
 * allocating an onBUOL Set and a closure for each of them.
 */
export class KeyPresenceValue<K> extends ObservableProperty<boolean> {
    constructor(
        value: boolean,
        name: string,
        private map_: Map<K, ObservableValue<boolean>>,
        private key_: K
    ) {
        super(value, referenceEnhancer, name)
    }

    public onBUO() {
        this.suspend_()
        super.onBUO()
    }

    // Named as ComputedValue.suspend_ to keep the minified property names of the core as they were:
    // copies of MobX that share their state have to agree on them
    suspend_() {
        // `getAtom` hands these out, so one can be observed again after it was removed.
        // The key can belong to a newer one by then, which has to stay
        if (this.map_.get(this.key_) === this) {
            this.map_.delete(this.key_)
        }
    }
}
