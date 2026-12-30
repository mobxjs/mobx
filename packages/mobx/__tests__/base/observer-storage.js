const mobx = require("../../src/mobx")
const { $mobx, Reaction, autorun, getAtom, observable, runInAction } = mobx
const { $observerData } = require("../../src/internal")

test("properties and map entries keep a single observer through updates and inspection", () => {
    const obj = observable({ x: 1 })
    const map = observable.map({ x: 1 })
    const seen = []
    const stop = autorun(() => seen.push([obj.x, obj.y, map.get("x"), map.has("y")]))

    runInAction(() => obj.x++)
    map.replace({ x: 3, y: 4 })
    const tree = mobx.getObserverTree(obj, "x")

    expect(seen).toEqual([
        [1, undefined, 1, false],
        [2, undefined, 1, false],
        [2, undefined, 3, true]
    ])
    expect(tree.observers).toHaveLength(1)

    // Reading observers_ here would itself allocate the Set.
    const reader = stop[$mobx]
    for (const dependency of reader.observing_) {
        expect(dependency[$observerData]).toBe(reader)
    }
    stop()
})

test("a local observer can join a computed from another copy of MobX", () => {
    const obj = observable({ x: 0 })
    const seen = []

    jest.isolateModules(() => {
        const other = require("../../src/mobx")
        const double = other.computed(() => 2 * obj.x)
        const first = other.autorun(() => seen.push("a" + double.get()))
        runInAction(() => obj.x++)
        const second = autorun(() => seen.push("b" + obj.x))
        runInAction(() => obj.x++)
        first()
        runInAction(() => obj.x++)
        second()
        other.configure({ isolateGlobalState: true })
    })

    expect(seen).toEqual(["a0", "a2", "b1", "a4", "b2", "b3"])
    expect(mobx.getObserverTree(obj, "x").observers).toBeUndefined()
})

test("a map entry keeps the same observer Set through a mid-batch handoff", () => {
    const map = observable.map({ x: 0 })
    const stop = autorun(() => map.get("x"))
    const next = new Reaction("next", () => {})

    const observers = runInAction(() => {
        stop()
        const set = getAtom(map, "x").observers_
        expect(set.size).toBe(0)
        next.track(() => map.get("x"))
        return set
    })

    expect(observers).toBe(getAtom(map, "x").observers_)
    expect(observers.has(next)).toBe(true)
    next.dispose()
})

test("a property atom still compares equal to an equivalent box", () => {
    const obj = observable({ x: 1 })
    const box = observable.box(1, { name: mobx.getDebugName(obj, "x") })

    const atom = getAtom(obj, "x")

    expect(mobx.compareShallow(atom, box)).toBe(true)
    expect(mobx.compareStructural(atom, box)).toBe(true)
})

test("a reader added during invalidation is notified in the same pass", () => {
    const obj = observable({ x: 0 })
    const seen = []
    const next = new Reaction("next", () => seen.push("next"))

    // A regular autorun would run after the notification loop has finished.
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
