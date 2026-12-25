import {
    isES6Map,
    isObservableArray,
    isObservableMap,
    isES6Set,
    isObservableSet,
    hasProp,
    isFunction,
    objectPrototype,
    arrayFrom
} from "../internal"

declare const Symbol
const toString = objectPrototype.toString

export function deepEqual(a: any, b: any, depth: number = -1): boolean {
    return eq(a, b, depth)
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
    if (a.byteLength !== b.byteLength) {
        return false
    }
    for (let i = 0; i < a.byteLength; i++) {
        if (a[i] !== b[i]) {
            return false
        }
    }
    return true
}

// Native brand checks via prototype getters: a spoofed Symbol.toStringTag
// cannot fake these, own properties shadowing buffer/byteOffset/byteLength
// are bypassed, and checking the brand runs no user code (no iterator or
// getter traps on the compared values).
const arrayBufferByteLength =
    typeof ArrayBuffer !== "undefined"
        ? Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength")!.get!
        : undefined
const sharedArrayBufferByteLength =
    typeof SharedArrayBuffer !== "undefined"
        ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, "byteLength")!.get!
        : undefined
const dataViewBuffer =
    typeof DataView !== "undefined"
        ? Object.getOwnPropertyDescriptor(DataView.prototype, "buffer")!.get!
        : undefined
const dataViewByteOffset =
    typeof DataView !== "undefined"
        ? Object.getOwnPropertyDescriptor(DataView.prototype, "byteOffset")!.get!
        : undefined
const dataViewByteLength =
    typeof DataView !== "undefined"
        ? Object.getOwnPropertyDescriptor(DataView.prototype, "byteLength")!.get!
        : undefined

function isNativeBuffer(value: any): boolean {
    try {
        if (arrayBufferByteLength) {
            arrayBufferByteLength.call(value)
            return true
        }
    } catch (e) {
        // Not an ArrayBuffer; fall through to the SharedArrayBuffer check
    }
    try {
        if (sharedArrayBufferByteLength) {
            sharedArrayBufferByteLength.call(value)
            return true
        }
    } catch (e) {
        // Not a SharedArrayBuffer either
    }
    return false
}

// Returns undefined for values that only carry a buffer's Symbol.toStringTag:
// those are ordinary objects and fall through to the key comparison below.
function equalBuffers(a: any, b: any): boolean | undefined {
    if (!isNativeBuffer(a) || !isNativeBuffer(b)) {
        return undefined
    }
    try {
        return equalBytes(new Uint8Array(a), new Uint8Array(b))
    } catch (e) {
        // A detached buffer cannot be read, so distinct values are unequal
        return false
    }
}

// Same contract as equalBuffers: undefined means "not both native DataViews"
// (a typed array can spoof the DataView tag), so compare keys instead.
function equalDataViews(a: any, b: any): boolean | undefined {
    if (!dataViewBuffer || !dataViewByteOffset || !dataViewByteLength) {
        return undefined
    }
    let aBuffer: ArrayBufferLike
    let bBuffer: ArrayBufferLike
    try {
        aBuffer = dataViewBuffer.call(a)
        bBuffer = dataViewBuffer.call(b)
    } catch (e) {
        return undefined
    }
    try {
        return equalBytes(
            new Uint8Array(aBuffer, dataViewByteOffset.call(a), dataViewByteLength.call(a)),
            new Uint8Array(bBuffer, dataViewByteOffset.call(b), dataViewByteLength.call(b))
        )
    } catch (e) {
        // A view over a detached buffer cannot be read
        return false
    }
}

// Copied from https://github.com/jashkenas/underscore/blob/5c237a7c682fb68fd5378203f0bf22dce1624854/underscore.js#L1186-L1289
// Modified: "Deep compare objects" part to iterate over keys in forward order instead of reverse order.
//
// Internal recursive comparison function for `isEqual`.
function eq(a: any, b: any, depth: number, aStack?: any[], bStack?: any[]) {
    // Identical objects are equal. `0 === -0`, but they aren't identical.
    // See the [Harmony `egal` proposal](http://wiki.ecmascript.org/doku.php?id=harmony:egal).
    if (a === b) {
        return a !== 0 || 1 / a === 1 / b
    }
    // `null` or `undefined` only equal to itself (strict comparison).
    if (a == null || b == null) {
        return false
    }
    // `NaN`s are equivalent, but non-reflexive.
    if (a !== a) {
        return b !== b
    }
    // Exhaust primitive checks
    const type = typeof a
    if (type !== "function" && type !== "object" && typeof b != "object") {
        return false
    }

    // Compare `[[Class]]` names.
    const className = toString.call(a)
    if (className !== toString.call(b)) {
        return false
    }
    switch (className) {
        // Strings, numbers, regular expressions, dates, and booleans are compared by value.
        case "[object RegExp]":
        // RegExps are coerced to strings for comparison (Note: '' + /a/i === '/a/i')
        case "[object String]":
            // Primitives and their corresponding object wrappers are equivalent; thus, `"5"` is
            // equivalent to `new String("5")`.
            return "" + a === "" + b
        case "[object Number]":
            // `NaN`s are equivalent, but non-reflexive.
            // Object(NaN) is equivalent to NaN.
            if (+a !== +a) {
                return +b !== +b
            }
            // An `egal` comparison is performed for other numeric values.
            return +a === 0 ? 1 / +a === 1 / b : +a === +b
        case "[object Date]":
        case "[object Boolean]":
            // Coerce dates and booleans to numeric primitive values. Dates are compared by their
            // millisecond representations. Note that invalid dates with millisecond representations
            // of `NaN` are not equivalent.
            return +a === +b
        case "[object ArrayBuffer]":
        case "[object SharedArrayBuffer]": {
            // Buffers have no enumerable keys, so compare their bytes
            const result = equalBuffers(a, b)
            if (result !== undefined) {
                return result
            }
            break
        }
        case "[object DataView]": {
            const result = equalDataViews(a, b)
            if (result !== undefined) {
                return result
            }
            break
        }
        case "[object Symbol]":
            return (
                typeof Symbol !== "undefined" && Symbol.valueOf.call(a) === Symbol.valueOf.call(b)
            )
        case "[object Map]":
        case "[object Set]":
            // Maps and Sets are unwrapped to arrays of entry-pairs, adding an incidental level.
            // Hide this extra level by increasing the depth.
            if (depth >= 0) {
                depth++
            }
            break
    }
    // Unwrap any wrapped objects.
    a = unwrap(a)
    b = unwrap(b)

    const areArrays = className === "[object Array]"
    if (!areArrays) {
        if (typeof a != "object" || typeof b != "object") {
            return false
        }

        // Objects with different constructors are not equivalent, but `Object`s or `Array`s
        // from different frames are.
        const aCtor = a.constructor,
            bCtor = b.constructor
        if (
            aCtor !== bCtor &&
            !(
                isFunction(aCtor) &&
                aCtor instanceof aCtor &&
                isFunction(bCtor) &&
                bCtor instanceof bCtor
            ) &&
            "constructor" in a &&
            "constructor" in b
        ) {
            return false
        }
    }

    if (depth === 0) {
        return false
    } else if (depth < 0) {
        depth = -1
    }

    // Assume equality for cyclic structures. The algorithm for detecting cyclic
    // structures is adapted from ES 5.1 section 15.12.3, abstract operation `JO`.

    // Initializing stack of traversed objects.
    // It's done here since we only need them for objects and arrays comparison.
    aStack = aStack || []
    bStack = bStack || []
    let length = aStack.length
    while (length--) {
        // Linear search. Performance is inversely proportional to the number of
        // unique nested structures.
        if (aStack[length] === a) {
            return bStack[length] === b
        }
    }

    // Add the first object to the stack of traversed objects.
    aStack.push(a)
    bStack.push(b)

    // Recursively compare objects and arrays.
    if (areArrays) {
        // Compare array lengths to determine if a deep comparison is necessary.
        length = a.length
        if (length !== b.length) {
            return false
        }
        // Deep compare the contents, ignoring non-numeric properties.
        while (length--) {
            if (!eq(a[length], b[length], depth - 1, aStack, bStack)) {
                return false
            }
        }
    } else {
        // Deep compare objects.
        const keys = Object.keys(a)
        const length = keys.length
        // Ensure that both objects contain the same number of properties before comparing deep equality.
        if (Object.keys(b).length !== length) {
            return false
        }
        for (let i = 0; i < length; i++) {
            // Deep compare each member
            const key = keys[i]
            if (!(hasProp(b, key) && eq(a[key], b[key], depth - 1, aStack, bStack))) {
                return false
            }
        }
    }
    // Remove the first object from the stack of traversed objects.
    aStack.pop()
    bStack.pop()
    return true
}

function unwrap(a: any) {
    if (isObservableArray(a)) {
        return a.slice()
    }
    if (isES6Map(a) || isObservableMap(a)) {
        return arrayFrom(a.entries())
    }
    if (isES6Set(a) || isObservableSet(a)) {
        return arrayFrom(a.entries())
    }
    return a
}
