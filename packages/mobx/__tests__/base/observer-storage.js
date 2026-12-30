const {
    $mobx,
    Reaction,
    autorun,
    getAtom,
    getObserverTree,
    observable,
    runInAction
} = require("../../src/mobx")
const { $observerData, getMapEntry } = require("../../src/internal")

test("a property and a missing key keep their only observer without a Set", () => {
    const obj = observable({ x: 1 })
    const stop = autorun(() => [obj.x, obj.y])

    runInAction(() => obj.x++)

    // Reading observers_ would itself allocate the Set.
    const { values_, pendingKeys_ } = obj[$mobx]
    expect(values_.get("x")[$observerData]).toBe(stop[$mobx])
    expect(pendingKeys_.get("y")[$observerData]).toBe(stop[$mobx])
    stop()
})

test("a second observer runs after the first and stays subscribed when the first leaves", () => {
    const obj = observable({ x: 0 })
    const seen = []
    const first = autorun(() => seen.push("a" + obj.x))
    const second = autorun(() => seen.push("b" + obj.x))

    runInAction(() => obj.x++)
    first()
    runInAction(() => obj.x++)
    second()

    expect(seen).toEqual(["a0", "b0", "a1", "b1", "b2"])
    expect(getObserverTree(obj, "x").observers).toBeUndefined()
})

test("a copy of the atom returned by getAtom keeps the live observer Set", () => {
    const obj = observable({ x: 0 })
    const first = autorun(() => obj.x)
    const atom = getAtom(obj, "x")
    const copy = { ...atom }

    const second = autorun(() => obj.x)
    first()

    expect(copy.observers_).toBe(atom.observers_)
    expect(Array.from(copy.observers_)).toEqual([second[$mobx]])
    second()
    expect(copy.observers_.size).toBe(0)
    expect(atom.observers_).toBeNull()
})

test("map reads and replace don't ask for a Set, but getAtom does", () => {
    const map = observable.map({ x: 1 })
    const stop = autorun(() => [map.get("x"), map.has("y")])

    map.replace({ x: 2 })

    expect(getMapEntry(map.data_, "x")[$observerData]).toBe(stop[$mobx])
    expect(getMapEntry(map.hasMap_, "y")[$observerData]).toBe(stop[$mobx])

    const value = { ...getAtom(map, "x") }
    const missing = { ...getAtom(map, "y") }
    expect(value.observers_.has(stop[$mobx])).toBe(true)
    expect(missing.observers_.has(stop[$mobx])).toBe(true)
    stop()
})

test("an empty Set inspected mid-batch is reused by a new reader", () => {
    const obj = observable({ x: 0 })
    const stop = autorun(() => obj.x)
    const next = new Reaction("next", () => {})

    const observers = runInAction(() => {
        stop()
        const set = getAtom(obj, "x").observers_
        next.track(() => obj.x)
        return set
    })

    expect(observers).toBe(getAtom(obj, "x").observers_)
    expect(observers.has(next)).toBe(true)
    next.dispose()
})

test("a reader added during invalidation is notified in the same pass", () => {
    const obj = observable({ x: 0 })
    const seen = []
    const next = new Reaction("next", () => seen.push("next"))
    class First extends Reaction {
        onBecomeStale_() {
            super.onBecomeStale_()
            next.track(() => obj.x)
        }
    }
    const first = new First("first", () => seen.push("first"))
    first.track(() => obj.x)

    runInAction(() => obj.x++)
    first.dispose()
    next.dispose()

    expect(seen).toEqual(["first", "next"])
})
