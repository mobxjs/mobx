"use strict"

import * as mobx from "../../src/mobx.ts"
import {
    observable,
    autorun,
    makeObservable,
    computed,
    action,
    when,
    runInAction,
    configure,
    _resetGlobalState
} from "../../src/mobx.ts"

const map = mobx.observable.map
const iterall = require("iterall")
import { grabConsole } from "../utils/test-utils"

test("map crud", function () {
    mobx._getGlobalState().mobxGuid = 0 // hmm dangerous reset?

    const events = []
    const m = map({ 1: "a" })
    mobx.observe(m, function (change) {
        events.push(change)
        expect(change.observableKind).toBe("map")
        delete change.observableKind
        delete change.debugObjectName
    })

    expect(m.has("1")).toBe(true)
    expect(m.has(1)).toBe(false)
    expect(m.get("1")).toBe("a")
    expect(m.get("b")).toBe(undefined)
    expect(m.size).toBe(1)

    m.set("1", "aa")
    m.set(1, "b")
    expect(m.has("1")).toBe(true)
    expect(m.get("1")).toBe("aa")
    expect(m.get(1)).toBe("b")

    const k = ["arr"]
    m.set(k, "arrVal")
    expect(m.has(k)).toBe(true)
    expect(m.get(k)).toBe("arrVal")

    const s = Symbol("test")
    expect(m.has(s)).toBe(false)
    expect(m.get(s)).toBe(undefined)
    m.set(s, "symbol-value")
    expect(m.get(s)).toBe("symbol-value")
    expect(m.get(s.toString())).toBe(undefined)

    expect(mobx.keys(m)).toEqual(["1", 1, k, s])
    expect(mobx.values(m)).toEqual(["aa", "b", "arrVal", "symbol-value"])
    expect(Array.from(m)).toEqual([
        ["1", "aa"],
        [1, "b"],
        [k, "arrVal"],
        [s, "symbol-value"]
    ])
    expect(new Map(m)).toEqual(
        new Map([
            ["1", "aa"],
            [1, "b"],
            [k, "arrVal"],
            [s, "symbol-value"]
        ])
    )
    expect(JSON.stringify(m)).toMatchInlineSnapshot(
        `"[["1","aa"],[1,"b"],[["arr"],"arrVal"],[null,"symbol-value"]]"`
    )
    expect(m.toString()).toBe("[object ObservableMap]")
    expect(m.size).toBe(4)

    m.clear()
    expect(mobx.keys(m)).toEqual([])
    expect(mobx.values(m)).toEqual([])
    expect(m.toJSON()).toEqual([])
    expect(m.size).toBe(0)

    expect(m.has("a")).toBe(false)
    expect(m.has("b")).toBe(false)
    expect(m.get("a")).toBe(undefined)
    expect(m.get("b")).toBe(undefined)

    expect(events).toEqual([
        { object: m, name: "1", newValue: "aa", oldValue: "a", type: "update" },
        { object: m, name: 1, newValue: "b", type: "add" },
        { object: m, name: ["arr"], newValue: "arrVal", type: "add" },
        { object: m, name: s, newValue: "symbol-value", type: "add" },
        { object: m, name: "1", oldValue: "aa", type: "delete" },
        { object: m, name: 1, oldValue: "b", type: "delete" },
        { object: m, name: ["arr"], oldValue: "arrVal", type: "delete" },
        { object: m, name: s, oldValue: "symbol-value", type: "delete" }
    ])

    expect(JSON.stringify(m)).toBe("[]")
})

test("map merge", function () {
    const a = map({ a: 1, b: 2, c: 2 })
    const b = map({ c: 3, d: 4 })
    a.merge(b)
    expect(a.toJSON()).toEqual([
        ["a", 1],
        ["b", 2],
        ["c", 3],
        ["d", 4]
    ])
})

test("observe value", function () {
    const a = map()
    let hasX = false
    let valueX = undefined
    let valueY = undefined

    autorun(function () {
        hasX = a.has("x")
    })

    autorun(function () {
        valueX = a.get("x")
    })

    autorun(function () {
        valueY = a.get("y")
    })

    expect(hasX).toBe(false)
    expect(valueX).toBe(undefined)

    a.set("x", 3)
    expect(hasX).toBe(true)
    expect(valueX).toBe(3)

    a.set("x", 4)
    expect(hasX).toBe(true)
    expect(valueX).toBe(4)

    a.delete("x")
    expect(hasX).toBe(false)
    expect(valueX).toBe(undefined)

    a.set("x", 5)
    expect(hasX).toBe(true)
    expect(valueX).toBe(5)

    expect(valueY).toBe(undefined)
    a.merge({ y: "hi" })
    expect(valueY).toBe("hi")
    a.merge({ y: "hello" })
    expect(valueY).toBe("hello")

    a.replace({ y: "stuff", z: "zoef" })
    expect(valueY).toBe("stuff")
    expect(mobx.keys(a)).toEqual(["y", "z"])
})

test("initialize with entries", function () {
    const thing = [{ x: 3 }]
    const a = map([
        ["a", 1],
        [thing, 2]
    ])
    expect(Array.from(a)).toEqual([
        ["a", 1],
        [thing, 2]
    ])
})

test("initialize with empty value", function () {
    const a = map()
    const b = map({})
    const c = map([])

    a.set("0", 0)
    b.set("0", 0)
    c.set("0", 0)

    expect(a.toJSON()).toEqual([["0", 0]])
    expect(b.toJSON()).toEqual([["0", 0]])
    expect(c.toJSON()).toEqual([["0", 0]])
})

test("observe collections", function () {
    const x = map()
    let keys, values, entries

    autorun(function () {
        keys = mobx.keys(x)
    })
    autorun(function () {
        values = iteratorToArray(x.values())
    })
    autorun(function () {
        entries = iteratorToArray(x.entries())
    })

    x.set("a", 1)
    expect(keys).toEqual(["a"])
    expect(values).toEqual([1])
    expect(entries).toEqual([["a", 1]])

    // should not retrigger:
    keys = null
    values = null
    entries = null
    x.set("a", 1)
    expect(keys).toEqual(null)
    expect(values).toEqual(null)
    expect(entries).toEqual(null)

    x.set("a", 2)
    expect(values).toEqual([2])
    expect(entries).toEqual([["a", 2]])

    x.set("b", 3)
    expect(keys).toEqual(["a", "b"])
    expect(values).toEqual([2, 3])
    expect(entries).toEqual([
        ["a", 2],
        ["b", 3]
    ])

    x.has("c")
    expect(keys).toEqual(["a", "b"])
    expect(values).toEqual([2, 3])
    expect(entries).toEqual([
        ["a", 2],
        ["b", 3]
    ])

    x.delete("a")
    expect(keys).toEqual(["b"])
    expect(values).toEqual([3])
    expect(entries).toEqual([["b", 3]])
})

test("cleanup", function () {
    const x = map({ a: 1 })

    let aValue
    const disposer = autorun(function () {
        aValue = x.get("a")
    })

    let observable = x.data_.get("a")

    expect(aValue).toBe(1)
    expect(observable.observers_?.size ?? 0).toBe(1)
    expect(x.hasMap_.get("a").observers_?.size ?? 0).toBe(1)

    expect(x.delete("a")).toBe(true)
    expect(x.delete("not-existing")).toBe(false)

    expect(aValue).toBe(undefined)
    expect(observable.observers_?.size ?? 0).toBe(0)
    expect(x.hasMap_.get("a").observers_?.size ?? 0).toBe(1)

    x.set("a", 2)
    observable = x.data_.get("a")

    expect(aValue).toBe(2)
    expect(observable.observers_?.size ?? 0).toBe(1)
    expect(x.hasMap_.get("a").observers_?.size ?? 0).toBe(1)

    disposer()
    expect(aValue).toBe(2)
    expect(observable.observers_?.size ?? 0).toBe(0)
    expect(x.hasMap_.has("a")).toBe(false)
})

test("getAtom encapsulation leak test", function () {
    const x = map({})

    let disposer = autorun(function () {
        x.has("a")
    })

    let atom = mobx.getAtom(x, "a")

    disposer()

    expect(x.hasMap_.get("a")).toBe(undefined)

    disposer = autorun(function () {
        x.has("a")
        atom && atom.reportObserved()
    })

    expect(x.hasMap_.get("a")).not.toBe(atom)
})

test("strict", function () {
    const x = map()
    autorun(function () {
        x.get("y") // should not throw
    })
})

test("issue 100", function () {
    const that = {}
    mobx.extendObservable(that, {
        myMap: map()
    })
    expect(mobx.isObservableMap(that.myMap)).toBe(true)
})

test("issue 119 - unobserve before delete", function () {
    const propValues = []
    const myObservable = mobx.observable({
        myMap: map()
    })
    myObservable.myMap.set("myId", {
        myProp: "myPropValue",
        get myCalculatedProp() {
            if (myObservable.myMap.has("myId"))
                return myObservable.myMap.get("myId").myProp + " calculated"
            return undefined
        }
    })
    // the error only happens if the value is observed
    mobx.autorun(function () {
        mobx.values(myObservable.myMap).forEach(function (value) {
            propValues.push(value.myCalculatedProp)
        })
    })
    myObservable.myMap.delete("myId")

    expect(propValues).toEqual(["myPropValue calculated"])
})

test("issue 116 - has should not throw on invalid keys", function () {
    const x = map()
    expect(x.has(undefined)).toBe(false)
    expect(x.has({})).toBe(false)
    expect(x.get({})).toBe(undefined)
    expect(x.get(undefined)).toBe(undefined)
})

test("map modifier", () => {
    let x = mobx.observable.map({ a: 1 })
    expect(mobx.isObservableMap(x)).toBe(true)
    expect(x.get("a")).toBe(1)
    x.set("b", {})
    expect(mobx.isObservableObject(x.get("b"))).toBe(true)

    x = mobx.observable.map([["a", 1]])
    expect(x.get("a")).toBe(1)

    x = mobx.observable.map()
    expect(mobx.keys(x)).toEqual([])

    x = mobx.observable({ a: mobx.observable.map({ b: { c: 3 } }) })
    expect(mobx.isObservableObject(x)).toBe(true)
    expect(mobx.isObservableObject(x.a)).toBe(false)
    expect(mobx.isObservableMap(x.a)).toBe(true)
    expect(mobx.isObservableObject(x.a.get("b"))).toBe(true)
})

test("map modifier with modifier", () => {
    let x = mobx.observable.map({ a: { c: 3 } })
    expect(mobx.isObservableObject(x.get("a"))).toBe(true)
    x.set("b", { d: 4 })
    expect(mobx.isObservableObject(x.get("b"))).toBe(true)

    x = mobx.observable.map({ a: { c: 3 } }, { deep: false })
    expect(mobx.isObservableObject(x.get("a"))).toBe(false)
    x.set("b", { d: 4 })
    expect(mobx.isObservableObject(x.get("b"))).toBe(false)

    x = mobx.observable({ a: mobx.observable.map({ b: {} }, { deep: false }) })
    expect(mobx.isObservableObject(x)).toBe(true)
    expect(mobx.isObservableMap(x.a)).toBe(true)
    expect(mobx.isObservableObject(x.a.get("b"))).toBe(false)
    x.a.set("e", {})
    expect(mobx.isObservableObject(x.a.get("e"))).toBe(false)
})

test("256, map.clear should not be tracked", () => {
    const x = mobx.observable.map({ a: 3 })
    let c = 0
    const d = mobx.autorun(() => {
        c++
        x.clear()
    })

    expect(c).toBe(1)
    x.set("b", 3)
    expect(c).toBe(1)

    d()
})

test("256, map.merge should be not be tracked for target", () => {
    const x = mobx.observable.map({ a: 3 })
    const y = mobx.observable.map({ b: 3 })
    let c = 0

    const d = mobx.autorun(() => {
        c++
        x.merge(y)
    })

    expect(c).toBe(1)
    expect(mobx.keys(x)).toEqual(["a", "b"])

    y.set("c", 4)
    expect(c).toBe(2)
    expect(mobx.keys(x)).toEqual(["a", "b", "c"])

    x.set("d", 5)
    expect(c).toBe(2)
    expect(mobx.keys(x)).toEqual(["a", "b", "c", "d"])

    d()
})

test("308, map keys should be coerced to strings correctly", () => {
    const m = mobx.observable.map()
    m.set(1, true)
    m.delete(1)
    expect(mobx.keys(m)).toEqual([])

    m.set(1, true)
    m.set("1", false)
    m.set(0, true)
    m.set(-0, false)
    expect(Array.from(mobx.keys(m))).toEqual([1, "1", 0])
    expect(m.get(-0)).toBe(false)
    expect(m.get(1)).toBe(true)

    m.delete("1")
    expect(Array.from(mobx.keys(m))).toEqual([1, 0])

    m.delete(1)
    expect(mobx.keys(m)).toEqual([0])

    m.set(true, true)
    expect(m.get("true")).toBe(undefined)
    expect(m.get(true)).toBe(true)
    m.delete(true)
    expect(mobx.keys(m)).toEqual([0])
})

test("map should support iterall / iterable ", () => {
    const a = mobx.observable.map({ a: 1, b: 2 })

    function leech(iter) {
        const values = []
        let v
        do {
            v = iter.next()
            if (!v.done) values.push(v.value)
        } while (!v.done)
        return values
    }

    expect(iterall.isIterable(a)).toBe(true)

    expect(leech(iterall.getIterator(a))).toEqual([
        ["a", 1],
        ["b", 2]
    ])

    expect(leech(a.entries())).toEqual([
        ["a", 1],
        ["b", 2]
    ])

    expect(leech(a.keys())).toEqual(["a", "b"])
    expect(leech(a.values())).toEqual([1, 2])
})

test("support for ES6 Map", () => {
    const x = new Map()
    x.set("x", 3)
    x.set("y", 2)

    const m = mobx.observable(x)
    expect(mobx.isObservableMap(m)).toBe(true)
    expect(Array.from(m)).toEqual([
        ["x", 3],
        ["y", 2]
    ])

    const x2 = new Map()
    x2.set("y", 4)
    x2.set("z", 5)
    m.merge(x2)
    expect(m.get("z")).toEqual(5)

    const x3 = new Map()
    x3.set({ y: 2 }, { z: 4 })
})

test("deepEqual map", () => {
    const x = new Map()
    x.set("x", 3)
    x.set("y", { z: 2 })

    const x2 = mobx.observable.map()
    x2.set("x", 3)
    x2.set("y", { z: 3 })

    expect(mobx.compareStructural(x, x2)).toBe(false)
    x2.get("y").z = 2
    expect(mobx.compareStructural(x, x2)).toBe(true)

    x2.set("z", 1)
    expect(mobx.compareStructural(x, x2)).toBe(false)
    x2.delete("z")
    expect(mobx.compareStructural(x, x2)).toBe(true)
    x2.delete("y")
    expect(mobx.compareStructural(x, x2)).toBe(false)
})

test("798, cannot return observable map from computed prop", () => {
    // MWE: this is an anti pattern, yet should be possible in certain cases nonetheless..?
    // https://jsfiddle.net/7e6Ltscr/

    const form = function () {
        const form = mobx.observable({
            reactPropsMap: mobx.observable.map({
                onSubmit: function () {}
            }),
            model: {
                value: "TEST"
            }
        })

        form.reactPropsMap.set("onSubmit", function () {})

        return form
    }

    const customerSearchStore = function () {
        const customerSearchStore = mobx.observable({
            customerType: "RUBY",
            searchTypeFormStore() {
                return form(customerSearchStore.customerType)
            },
            customerSearchType() {
                return form(customerSearchStore.searchTypeFormStore.model.value)
            }
        })
        return customerSearchStore
    }
    const cs = customerSearchStore()

    expect(() => {
        Object.assign({}, cs.customerSearchType)
    }).not.toThrow()
})

test("869, deeply observable map should make added items observables as well", () => {
    const store = {
        map_deep1: mobx.observable(new Map()),
        map_deep2: mobx.observable.map()
    }

    expect(mobx.isObservable(store.map_deep1)).toBeTruthy()
    expect(mobx.isObservableMap(store.map_deep1)).toBeTruthy()
    expect(mobx.isObservable(store.map_deep2)).toBeTruthy()
    expect(mobx.isObservableMap(store.map_deep2)).toBeTruthy()

    store.map_deep2.set("a", [])
    expect(mobx.isObservable(store.map_deep2.get("a"))).toBeTruthy()

    store.map_deep1.set("a", [])
    expect(mobx.isObservable(store.map_deep1.get("a"))).toBeTruthy()
})

test("using deep map", () => {
    const store = {
        map_deep: mobx.observable(new Map())
    }
    const seen = []

    // Creating autorun triggers one observation, hence -1
    let observed = -1
    mobx.autorun(function () {
        // Use the map, to observe all changes
        seen.push(store.map_deep.toJSON())
        // JSON.stringify(store.map_deep)
        observed++
    })

    store.map_deep.set("shoes", [])
    expect(observed).toBe(1)
    expect(seen).toEqual([[], [["shoes", []]]])

    store.map_deep.get("shoes").push({ color: "black" })
    expect(seen).toEqual([
        [],
        // N.B. although the referred array changed, it didn't trigger a change in the map itself,
        // and is hence not observed by the autorun!
        [["shoes", [{ color: "black" }]]]
    ])

    expect(observed).toBe(1)

    store.map_deep.get("shoes")[0].color = "red"
    // see above comment
    expect(seen).toEqual([[], [["shoes", [{ color: "red" }]]]])
    expect(observed).toBe(1)
})

test("using deep map - toJS", () => {
    const store = {
        map_deep: mobx.observable(new Map())
    }
    const seen = []

    // Creating autorun triggers one observation, hence -1
    let observed = -1
    mobx.autorun(function () {
        // Use the map, to observe all changes
        seen.push(mobx.toJS(store.map_deep))
        // JSON.stringify(store.map_deep)
        observed++
    })

    store.map_deep.set("shoes", [])
    expect(observed).toBe(1)
    expect(seen).toEqual([new Map(), new Map([["shoes", []]])])

    store.map_deep.get("shoes").push({ color: "black" })
    expect(seen).toEqual([
        new Map([]),
        new Map([["shoes", []]]),
        new Map([["shoes", [{ color: "black" }]]])
    ])

    expect(observed).toBe(2)
    store.map_deep.get("shoes")[0].color = "red"
    // see above comment
    expect(seen).toEqual([
        new Map([]),
        new Map([["shoes", []]]),
        new Map([["shoes", [{ color: "black" }]]]),
        new Map([["shoes", [{ color: "red" }]]])
    ])
    expect(observed).toBe(3)
})

test("issue 893", () => {
    const m = mobx.observable.map()
    const keys = ["constructor", "toString", "assertValidKey", "isValidKey", "toJSON", "toJS"]
    for (let key of keys) {
        expect(m.get(key)).toBe(undefined)
    }
})

test("work with 'toString' key", () => {
    const m = mobx.observable.map()
    expect(m.get("toString")).toBe(undefined)
    m.set("toString", "test")
    expect(m.get("toString")).toBe("test")
})

test("issue 940, should not be possible to change maps outside strict mode", () => {
    mobx.configure({ enforceActions: "observed" })

    const m = mobx.observable.map()
    const d = mobx.autorun(() => mobx.values(m))

    expect(
        grabConsole(() => {
            m.set("x", 1)
        })
    ).toMatchInlineSnapshot(
        `"<STDOUT> [MobX] Since strict-mode is enabled, changing (observed) observable values without using an action is not allowed. Tried to modify: ObservableMap@56.keys()"`
    )

    expect(
        grabConsole(() => {
            m.set("x", 2)
        })
    ).toMatchInlineSnapshot(
        `"<STDOUT> [MobX] Since strict-mode is enabled, changing (observed) observable values without using an action is not allowed. Tried to modify: ObservableMap@56.x"`
    )

    expect(
        grabConsole(() => {
            m.delete("x")
        })
    ).toMatchInlineSnapshot(`
        "<STDOUT> [MobX] Since strict-mode is enabled, changing (observed) observable values without using an action is not allowed. Tried to modify: ObservableMap@56.keys()
        <STDOUT> [MobX] Since strict-mode is enabled, changing (observed) observable values without using an action is not allowed. Tried to modify: ObservableMap@56.x?"
    `)

    d()
})

test("map getOrInsert", function () {
    const names = map({ user1: "User 1" })

    const values = []
    const dispose = autorun(() => {
        values.push(names.getOrInsert("user1", "User 2"))
    })
    names.set("user1", "Updated")
    dispose()
    expect(values).toEqual(["User 1", "Updated"])

    expect(names.getOrInsert("user2", "User 2")).toBe("User 2")
    expect(names.get("user2")).toBe("User 2")
})

test("map getOrInsertComputed", function () {
    const names = map({ user1: "User 1" })
    const getName = userId => "User " + userId.slice(4)

    const values = []
    const dispose = autorun(() => {
        values.push(names.getOrInsertComputed("user1", getName))
    })
    names.set("user1", "Updated")
    dispose()

    expect(values).toEqual(["User 1", "Updated"])

    expect(names.getOrInsertComputed("user2", getName)).toBe("User 2")
    expect(names.get("user2")).toBe("User 2")
})

test("issue 1243, .replace should not trigger change on unchanged values", () => {
    const m = mobx.observable.map({ a: 1, b: 2, c: 3 })

    let recomputeCount = 0
    const computedValue = mobx.computed(() => {
        recomputeCount++
        return m.get("a")
    })

    const d = mobx.autorun(() => {
        computedValue.get()
    })

    // recompute should happen once by now, due to the autorun
    expect(recomputeCount).toBe(1)

    // a hasn't changed, recompute should not happen
    m.replace({ a: 1, d: 5 })

    expect(recomputeCount).toBe(1)

    // this should cause a recompute
    m.replace({ a: 2 })
    expect(recomputeCount).toBe(2)

    // this should remove key a and cause a recompute
    m.replace({ b: 2 })
    expect(recomputeCount).toBe(3)

    m.replace([["a", 1]])
    expect(recomputeCount).toBe(4)

    const nativeMap = new Map()
    nativeMap.set("a", 2)
    m.replace(nativeMap)
    expect(recomputeCount).toBe(5)

    expect(() => {
        m.replace("not-an-object")
    }).toThrow("[MobX] Cannot convert to map from 'not-an-object'")

    d()
})

test("#1980 .replace should not breaks entities order!", () => {
    const original = mobx.observable.map([
        ["a", "first"],
        ["b", "second"]
    ])
    const replacement = new Map([
        ["b", "first"],
        ["a", "second"]
    ])
    original.replace(replacement)
    const newKeys = Array.from(replacement)
    const originalKeys = Array.from(replacement)
    for (let i = 0; i < newKeys.length; i++) {
        expect(newKeys[i]).toEqual(originalKeys[i])
    }
})

test("#1980 .replace should invoke autorun", () => {
    const original = mobx.observable.map({ a: "a", b: "b" })
    const replacement = { b: "b", a: "a" }
    let numOfInvokes = 0
    autorun(() => {
        numOfInvokes = numOfInvokes + 1
        return original.entries().next()
    })
    original.replace(replacement)
    const orgKeys = Array.from(original.keys())
    const newKeys = Object.keys(replacement)
    for (let i = 0; i < newKeys.length; i++) {
        expect(newKeys[i]).toEqual(orgKeys[i])
    }
    expect(numOfInvokes).toBe(2)
})

test("#1980 .replace should not report changed unnecessarily", () => {
    const mapArray = [
        ["swappedA", "swappedA"],
        ["swappedB", "swappedB"],
        ["removed", "removed"]
    ]
    const replacementArray = [mapArray[1], mapArray[0], ["added", "added"]]
    const map = mobx.observable.map(mapArray)
    let autorunInvocationCount = 0
    autorun(() => {
        map.get("swappedA")
        map.get("swappedB")
        autorunInvocationCount++
    })
    map.replace(replacementArray)
    expect(Array.from(map.entries())).toEqual(replacementArray)
    expect(autorunInvocationCount).toBe(1)
})

test("#1258 cannot replace maps anymore", () => {
    const items = mobx.observable.map()
    items.replace(mobx.observable.map())
})

test("can iterate maps", () => {
    const x = mobx.observable.map()
    const y = []
    const d = mobx.reaction(
        () => Array.from(x),
        items => y.push(items),
        { fireImmediately: true }
    )

    x.set("a", "A")
    x.set("b", "B")
    expect(y).toEqual([
        [],
        [["a", "A"]],
        [
            ["a", "A"],
            ["b", "B"]
        ]
    ])
    d()
})

function iteratorToArray(it) {
    const res = []
    while (true) {
        const r = it.next()
        if (!r.done) {
            res.push(r.value)
        } else {
            break
        }
    }
    return res
}

test("can iterate map - entries", () => {
    const x = mobx.observable.map()
    const y = []
    const d = mobx.reaction(
        () => iteratorToArray(x.entries()),
        items => y.push(items),
        {
            fireImmediately: true
        }
    )

    x.set("a", "A")
    x.set("b", "B")
    expect(y).toEqual([
        [],
        [["a", "A"]],
        [
            ["a", "A"],
            ["b", "B"]
        ]
    ])
    d()
})

test("can iterate map - keys", () => {
    const x = mobx.observable.map()
    const y = []
    const d = mobx.reaction(
        () => iteratorToArray(x.keys()),
        items => y.push(items),
        {
            fireImmediately: true
        }
    )

    x.set("a", "A")
    x.set("b", "B")
    expect(y).toEqual([[], ["a"], ["a", "b"]])
    d()
})

test("can iterate map - values", () => {
    const x = mobx.observable.map()
    const y = []
    const d = mobx.reaction(
        () => iteratorToArray(x.values()),
        items => y.push(items),
        {
            fireImmediately: true
        }
    )

    x.set("a", "A")
    x.set("b", "B")
    expect(y).toEqual([[], ["A"], ["A", "B"]])
    d()
})

test("NaN as map key", function () {
    const a = map(new Map([[NaN, 0]]))
    expect(a.has(NaN)).toBe(true)
    expect(a.get(NaN)).toBe(0)
    a.set(NaN, 1)
    a.merge(map(new Map([[NaN, 2]])))
    expect(a.get(NaN)).toBe(2)
    expect(a.size).toBe(1)
})

test("maps.values, keys and maps.entries are iterables", () => {
    const x = mobx.observable.map({ x: 1, y: 2 })
    expect(Array.from(x.entries())).toEqual([
        ["x", 1],
        ["y", 2]
    ])
    expect(Array.from(x.values())).toEqual([1, 2])
    expect(Array.from(x.keys())).toEqual(["x", "y"])
})

// Test support for [iterator-helpers](https://github.com/tc39/proposal-iterator-helpers)
test("esnext iterator helpers support", () => {
    const map = mobx.observable(
        new Map([
            ["x", [1, 2]],
            ["y", [3, 4]]
        ])
    )

    expect(Array.from(map.keys().map(value => value))).toEqual(["x", "y"])
    expect(Array.from(map.values().map(value => value))).toEqual([
        [1, 2],
        [3, 4]
    ])
    expect(Array.from(map.entries().map(([, value]) => value))).toEqual([
        [1, 2],
        [3, 4]
    ])

    expect(Array.from(map.entries().take(1))).toEqual([["x", [1, 2]]])
    expect(Array.from(map.entries().drop(1))).toEqual([["y", [3, 4]]])
    expect(Array.from(map.entries().filter(([key]) => key === "y"))).toEqual([["y", [3, 4]]])
    expect(Array.from(map.entries().find(([key]) => key === "y"))).toEqual(["y", [3, 4]])
    expect(map.entries().toArray()).toEqual(Array.from(map))

    expect(map.entries().toString()).toEqual("[object MapIterator]")
})

test("toStringTag", () => {
    const x = mobx.observable.map({ x: 1, y: 2 })
    expect(x[Symbol.toStringTag]).toBe("Map")
    expect(Object.prototype.toString.call(x)).toBe("[object Map]")
})

test("#1583 map.size not reactive", () => {
    const map = mobx.observable(new Map())
    const sizes = []

    const d = autorun(() => {
        sizes.push(map.size)
    })

    map.set(1, 1)
    map.set(2, 2)
    d()
    map.set(3, 3)
    expect(sizes).toEqual([0, 1, 2])
})

test("#1858 Map should not be inherited", () => {
    class MyMap extends Map {}

    const map = new MyMap()
    expect(() => {
        mobx.observable.map(map)
    }).toThrow("Cannot initialize from classes that inherit from Map: MyMap")
})

test("#2274", () => {
    const myMap = mobx.observable.map()
    myMap.set(1, 1)
    myMap.set(2, 1)
    myMap.set(3, 1)

    const newMap = mobx.observable.map()
    newMap.set(4, 1)
    newMap.set(5, 1)
    newMap.set(6, 1)

    myMap.replace(newMap)

    expect(Array.from(myMap.data_.keys())).toEqual([4, 5, 6])
    expect(myMap.has(2)).toBe(false)
})

test(".forEach() subscribes for key changes", () => {
    const map = mobx.observable.map()
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        map.forEach(_ => {})
    })

    map.set(1, 1)
    map.set(2, 2)
    map.delete(1)

    expect(autorunInvocationCount).toBe(4)
})

test(".keys() subscribes for key changes", () => {
    const map = mobx.observable.map()
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        for (const _ of map.keys()) {
            // empty
        }
    })

    map.set(1, 1)
    map.set(2, 2)
    map.delete(1)

    expect(autorunInvocationCount).toBe(4)
})

test(".values() subscribes for key changes", () => {
    const map = mobx.observable.map()
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        for (const _ of map.values()) {
            // empty
        }
    })

    map.set(1, 1)
    map.set(2, 2)
    map.delete(1)

    expect(autorunInvocationCount).toBe(4)
})

test(".entries() subscribes for key changes", () => {
    const map = mobx.observable.map()
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        for (const _ of map.entries()) {
            // empty
        }
    })

    map.set(1, 1)
    map.set(2, 2)
    map.delete(1)

    expect(autorunInvocationCount).toBe(4)
})

test(".toJSON() subscribes for key changes", () => {
    const map = mobx.observable.map()
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        map.toJSON()
    })

    map.set(1, 1)
    map.set(2, 2)
    map.delete(1)

    expect(autorunInvocationCount).toBe(4)
})

test(".entries() subscribes for value changes", () => {
    const map = mobx.observable.map([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        for (const _ of map.entries()) {
            // empty
        }
    })

    map.set(1, 11)
    map.set(2, 22)
    map.set(3, 33)

    expect(autorunInvocationCount).toBe(4)
})

test(".values() subscribes for value changes", () => {
    const map = mobx.observable.map([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        for (const _ of map.values()) {
            // empty
        }
    })

    map.set(1, 11)
    map.set(2, 22)
    map.set(3, 33)

    expect(autorunInvocationCount).toBe(4)
})

test(".forEach() subscribes for value changes", () => {
    const map = mobx.observable.map([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        map.forEach(_ => {})
    })

    map.set(1, 11)
    map.set(2, 22)
    map.set(3, 33)

    expect(autorunInvocationCount).toBe(4)
})

test(".toJSON() subscribes for value changes", () => {
    const map = mobx.observable.map([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        map.toJSON()
    })

    map.set(1, 11)
    map.set(2, 22)
    map.set(3, 33)

    expect(autorunInvocationCount).toBe(4)
})

test(".keys() does NOT subscribe for value changes", () => {
    const map = mobx.observable.map([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        for (const _ of map.keys()) {
            // empty
        }
    })

    map.set(1, 11)
    map.set(2, 22)
    map.set(3, 33)

    expect(autorunInvocationCount).toBe(1)
})

test("noop mutations do NOT reportChanges", () => {
    const map = mobx.observable.map([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    let autorunInvocationCount = 0

    autorun(() => {
        autorunInvocationCount++
        map.forEach(_ => {})
    })

    map.set(1, 1)
    map.set(2, 2)
    map.set(3, 3)
    map.delete("NOT IN MAP")
    map.merge([])
    map.merge([
        [1, 1],
        [3, 3]
    ])
    map.merge([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    map.replace([
        [1, 1],
        [2, 2],
        [3, 3]
    ])

    expect(autorunInvocationCount).toBe(1)
})

test(".replace() calls and respects interceptors", () => {
    const map = mobx.observable.map([
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    const replacementMap = [
        [3, 33],
        [4, 44],
        [5, 55],
        [0, 0]
    ]
    const expectedMap = [
        [2, 2],
        [3, 3],
        [5, 55],
        [0, 0]
    ]

    mobx.intercept(map, change => {
        // cancel delete 2
        if (change.type === "delete" && change.name === 2) {
            return null
        }
        // cancel update 3
        if (change.type === "update" && change.name === 3) {
            return null
        }
        // cancel add 4
        if (change.type === "add" && change.name === 4) {
            return null
        }
        return change
    })

    map.replace(replacementMap)

    expect(Array.from(map)).toEqual(expectedMap)
})

test(".replace() recognizes a stable NaN key and still reports reordering", () => {
    const m = map([[NaN, "unknown"]])
    m.set(0, "zero")
    const keys = []
    const dispose = autorun(() => keys.push(Array.from(m.keys())))

    m.replace(Array.from(m))
    m.replace(Array.from(m).reverse())
    dispose()

    expect(keys).toEqual([
        [NaN, 0],
        [0, NaN]
    ])
})

test(".replace() should reportChanged on key order change", () => {
    const map = mobx.observable.map([
        [1, 1],
        [2, 2],
        [3, 3]
    ])
    const replacementMap = [
        [4, 44],
        [3, 33],
        [2, 22]
    ]
    const expectedMap = [
        [1, 1],
        [3, 33],
        [2, 22]
    ]
    let autorunInvocationCount = 0

    mobx.intercept(map, change => {
        // cancel delete 1
        if (change.type === "delete" && change.name === 1) {
            return null
        }
        // cancel add 4
        if (change.type === "add" && change.name === 4) {
            return null
        }
        return change
    })

    autorun(() => {
        autorunInvocationCount++
        for (const _ of map.keys()) {
            // empty
        }
    })

    map.replace(replacementMap)

    expect(Array.from(map)).toEqual(expectedMap)
    expect(autorunInvocationCount).toBe(2)
})

test(".replace() keeps symbol keys of a plain object, like merge", () => {
    const s = Symbol("s")
    const map = mobx.observable.map({ a: 1, [s]: 2 })
    const events = []
    mobx.observe(map, change => {
        events.push([change.type, change.name])
    })

    map.replace({ a: 3, [s]: 4 })

    expect(Array.from(map)).toEqual([
        ["a", 3],
        [s, 4]
    ])
    expect(events).toEqual([
        ["update", "a"],
        ["update", s]
    ])
})

test("#2112 - iterators should be resilient to concurrent delete operation", () => {
    function testIterator(method) {
        const map = mobx.observable.map([
            [1, 1],
            [2, 2],
            [3, 3]
        ])
        const expectedMap = mobx.observable.map(map)
        for (const entry of map[method]()) {
            const key = Array.isArray(entry) ? entry[0] : entry
            const deleted1 = map.delete(key)
            const deleted2 = expectedMap.delete(key)
            expect(deleted1).toBe(true)
            expect(deleted2).toBe(true)
            expect(map.size).toBe(expectedMap.size)
            expect(Array.from(map)).toEqual(Array.from(expectedMap))
        }
    }

    testIterator("keys")
    testIterator("values")
    testIterator("entries")
})

test("2346 - subscribe to not yet existing map keys", async () => {
    const events = observable([])

    class Compute {
        values = observable.map()

        get get42() {
            return this.get(42)
        }

        constructor() {
            makeObservable(this, {
                get42: computed
            })
        }

        get(k) {
            if (this.values.has(k)) return this.values.get(k)
            this.fetchValue(k)
            return this.values.get(k)
        }

        fetchValue = action(k => {
            let v = k
            this.values.set(k, k)
            setImmediate(() =>
                runInAction(() => {
                    v *= 2
                    this.values.set(k, v)
                })
            )
        })
    }

    const c = new Compute()

    autorun(() => events.push(c.get42))

    await when(() => events.length > 1)
    expect(events).toEqual([42, 84])
})

test("key atoms are cleaned up after a computed is read in an action", function () {
    const x = map({ a: 1 })
    const key = mobx.observable.box("a")
    const value = mobx.computed(() => x.get(key.get()))

    // nothing observes the computed, it only caches its value until the action ends
    const values = []
    runInAction(() => {
        values.push(value.get())
        key.set("b")
        values.push(value.get())
        expect(Array.from(x.hasMap_.keys())).toEqual(["a", "b"])
        x.set("b", 2)
        values.push(value.get())
    })
    expect(values).toEqual([1, undefined, 2])
    expect(Array.from(x.hasMap_.keys())).toEqual([])

    // a key that a reaction still observes stays
    const events = []
    const disposer = autorun(function () {
        events.push(x.has("b"))
    })
    runInAction(() => value.get())
    expect(Array.from(x.hasMap_.keys())).toEqual(["b"])
    x.delete("b")
    expect(events).toEqual([true, false])
    disposer()
    expect(Array.from(x.hasMap_.keys())).toEqual([])
})

test("an outdated key atom doesn't remove its successor", function () {
    const x = map({})
    let disposer = autorun(function () {
        x.has("a")
    })
    const outdated = mobx.getAtom(x, "a")
    disposer()

    const events = []
    disposer = autorun(function () {
        events.push(x.has("a"))
    })
    const successor = mobx.getAtom(x, "a")
    expect(successor).not.toBe(outdated)

    // the outdated atom becomes observed and unobserved once more
    autorun(function () {
        outdated.reportObserved()
    })()
    expect(mobx.getAtom(x, "a")).toBe(successor)

    x.set("a", 1)
    expect(events).toEqual([false, true])
    disposer()
    expect(x.hasMap_.has("a")).toBe(false)
})

test("a key atom is removed before its onBecomeUnobserved listeners run", function () {
    const x = map({})
    const disposer = autorun(function () {
        x.has("a")
    })
    const events = []
    mobx.onBecomeUnobserved(x, "a", () => events.push(x.hasMap_.has("a")))
    disposer()
    expect(events).toEqual([false])
})

test('initialization should not violate `enforceActions: "always"` - discussion #3255', async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {
        throw new Error("console.warn called")
    })
    configure({ enforceActions: "always" })
    observable(new Map([["x", "x"]]))
})

describe("iterating does not track has() per key", () => {
    const iterate = {
        values: map => Array.from(map.values()),
        entries: map => Array.from(map.entries(), ([, value]) => value),
        "for..of": map => {
            const result = []
            for (const [, value] of map) {
                result.push(value)
            }
            return result
        },
        forEach: map => {
            const result = []
            map.forEach(value => result.push(value))
            return result
        }
    }

    test.each(Object.keys(iterate))("%s", name => {
        const map = mobx.observable.map({ a: 1, b: undefined })
        const seen = []
        const dispose = autorun(() => seen.push(iterate[name](map)))

        expect(map.hasMap_.size).toBe(0)
        expect(mobx.getDependencyTree(dispose).dependencies.map(dep => dep.name)).toEqual([
            map.keysAtom_.name_,
            map.data_.get("a").name_,
            map.data_.get("b").name_
        ])

        map.delete("b")
        map.set("b", undefined)
        runInAction(() => {
            map.delete("b")
            map.set("b", undefined)
        })
        map.replace({ b: undefined, a: 1 })
        map.clear()
        expect(seen).toEqual([
            [1, undefined],
            [1],
            [1, undefined],
            [1, undefined],
            [undefined, 1],
            []
        ])
        dispose()
    })
})

test("a derivation consuming an iterator created elsewhere reacts to the entries it has read", () => {
    const map = mobx.observable.map({ a: undefined, b: 2 })
    let runs = 0
    const dispose = autorun(() => {
        runs++
        Array.from(mobx.untracked(() => map.values()))
    })

    map.set("c", 3) // not read, and the keys are not observed
    expect(runs).toBe(1)
    map.delete("a")
    expect(runs).toBe(2)
    runInAction(() => {
        map.delete("b")
        map.set("b", 2)
    })
    expect(runs).toBe(3)
    dispose()
})

test("iterating calls get() and has() overridden in a subclass", () => {
    class PrefixedMap extends mobx.ObservableMap {
        get(key) {
            return `get ${super.get(key)}`
        }
    }
    class FilteredMap extends mobx.ObservableMap {
        has(key) {
            return key !== "a" && super.has(key)
        }
    }
    const data = { a: 1, b: 2 }

    expect(Array.from(new PrefixedMap(data).values())).toEqual(["get 1", "get 2"])
    expect(Array.from(new PrefixedMap(data))).toEqual([
        ["a", "get 1"],
        ["b", "get 2"]
    ])
    expect(Array.from(new FilteredMap(data).values())).toEqual([undefined, 2])
})

test("iterating calls get() and has() patched on the prototype", () => {
    const map = mobx.observable.map({ a: 1, b: 2 })
    const get = jest
        .spyOn(mobx.ObservableMap.prototype, "get")
        .mockImplementation(key => `get ${key}`)
    expect(Array.from(map.values())).toEqual(["get a", "get b"])
    get.mockRestore()

    const has = jest
        .spyOn(mobx.ObservableMap.prototype, "has")
        .mockImplementation(key => key !== "a")
    expect(Array.from(map.values())).toEqual([undefined, 2])
    has.mockRestore()

    expect(Array.from(map.values())).toEqual([1, 2])
})

test("iteration survives replace() and dehances values", () => {
    const map = mobx.observable.map({ a: 1, b: 2, c: 3 })
    mobx._interceptReads(map, value => value && value * 10)
    const values = map.values()

    expect(values.next().value).toBe(10)
    map.replace({ c: 3, a: 1, b: 4 })
    map.delete("b")
    // the iterator still walks the old keys
    expect(Array.from(values)).toEqual([undefined, 30])
})
