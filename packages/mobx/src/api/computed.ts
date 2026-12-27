import {
    ComputedValue,
    IComputedValueOptions,
    Annotation,
    isPlainObject,
    isFunction,
    die,
    IComputedValue,
    IWritableComputedValue,
    createComputedAnnotation,
    compareShallow,
    compareStructural,
    decorateComputed20223_,
    assign
} from "../internal"
import { createDecoratorAnnotation, type DecoratorAnnotation } from "./decoratorannotation"
import type { ClassGetterDecorator } from "../types/decorator_fills"

const COMPUTED = "computed"
const COMPUTED_SHALLOW = "computedShallow"
const COMPUTED_STRUCT = "computedStruct"

function createComputedDecoratorAnnotation(
    annotation: Annotation
): DecoratorAnnotation<ClassGetterDecorator> {
    return createDecoratorAnnotation(annotation, decorateComputed20223_)
}

export interface IComputedFactory extends Annotation, ClassGetterDecorator {
    // computed annotation with options
    <T>(options: IComputedValueOptions<T>): DecoratorAnnotation<ClassGetterDecorator>
    // computed(fn, { set }) -> writable
    <T>(
        func: () => T,
        options: IComputedValueOptions<T> & { set: (value: T) => void }
    ): IWritableComputedValue<T>
    // computed(fn, opts)
    <T>(func: () => T, options?: IComputedValueOptions<T>): IComputedValue<T>
}

const computedAnnotation = createComputedAnnotation(COMPUTED)
const computedShallowAnnotation = createComputedAnnotation(COMPUTED_SHALLOW, {
    equals: compareShallow
})
const computedStructAnnotation = createComputedAnnotation(COMPUTED_STRUCT, {
    equals: compareStructural
})
export const computedShallow = createComputedDecoratorAnnotation(computedShallowAnnotation)
export const computedStruct = createComputedDecoratorAnnotation(computedStructAnnotation)

export const computed: IComputedFactory = function computed(arg1, arg2) {
    if (arg2 && typeof arg2.kind === "string") {
        return decorateComputed20223_(computedAnnotation, arg1, arg2)
    }

    if (isPlainObject(arg1)) {
        // computed annotation with options
        return createComputedDecoratorAnnotation(createComputedAnnotation(COMPUTED, arg1))
    }

    // computed(expr, options?)
    if (__DEV__) {
        if (!isFunction(arg1)) {
            die("First argument to `computed` should be an expression.")
        }
        if (isFunction(arg2)) {
            die(
                "A setter as second argument is no longer supported, use `{ set: fn }` option instead"
            )
        }
    }
    const opts: IComputedValueOptions<any> = isPlainObject(arg2) ? arg2 : {}
    opts.get = arg1
    opts.name ||= arg1.name || "" /* for generated name */

    return new ComputedValue(opts)
} as any

assign(computed, computedAnnotation)
