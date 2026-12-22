import {
    ObservableObjectAdministration,
    observable,
    observableRef,
    Annotation,
    defineProperty,
    createAction,
    globalState,
    flow,
    flowBound,
    computed,
    autoAction,
    autoActionBound,
    isGenerator,
    isFlow,
    hasProp,
    MakeResult,
    isAction,
    CreateObservableOptions
} from "../internal"

const AUTO = "true"

export const autoAnnotation: Annotation = createAutoAnnotation()

function createAutoAnnotation(options?: object): Annotation {
    return {
        annotationType_: AUTO,
        options_: options,
        make_,
        extend_
    }
}

// The auto annotation only depends on `deep` and `autoBind`, so share one instance per combination
// instead of allocating one for every object created with options
const autoAnnotations: Annotation[] = [autoAnnotation]

export function getAutoAnnotation(options: CreateObservableOptions): Annotation {
    const deep = options.deep !== false
    const autoBind = !!options.autoBind
    const idx = (deep ? 0 : 1) | (autoBind ? 2 : 0)
    return (autoAnnotations[idx] ??= createAutoAnnotation({ deep, autoBind }))
}

function make_(
    adm: ObservableObjectAdministration,
    key: PropertyKey,
    descriptor: PropertyDescriptor,
    source: object
): MakeResult {
    // getter -> computed
    if (descriptor.get) {
        return computed.make_(adm, key, descriptor, source)
    }
    // lone setter -> action setter
    if (descriptor.set) {
        // TODO make action applicable to setter and delegate to action.make_
        const set = isAction(descriptor.set)
            ? descriptor.set // See #4553
            : (createAction(key.toString(), descriptor.set) as (v: any) => void)
        // own
        if (source === adm.target_) {
            return adm.defineProperty_(key, {
                configurable: globalState.safeDescriptors ? adm.isPlainObject_ : true,
                set
            }) === null
                ? MakeResult.Cancel
                : MakeResult.Continue
        }
        // proto
        defineProperty(source, key, {
            configurable: true,
            set
        })
        return MakeResult.Continue
    }
    // function on proto -> autoAction/flow
    if (source !== adm.target_ && typeof descriptor.value === "function") {
        if (isGenerator(descriptor.value) || isFlow(descriptor.value)) {
            const flowAnnotation = this.options_?.autoBind ? flowBound : flow
            const result = flowAnnotation.make_(adm, key, descriptor, source)
            // A manually wrapped flow does not imply that ancestors were annotated.
            return result === MakeResult.Break ? MakeResult.Continue : result
        }
        // An ancestor action must not replace an already bound subclass flow.
        const bind =
            this.options_?.autoBind && !(hasProp(adm.target_, key) && isFlow(adm.target_[key]))
        const actionAnnotation = bind ? autoActionBound : autoAction
        return actionAnnotation.make_(adm, key, descriptor, source)
    }
    // other -> observable
    // Copy props from proto as well, see test:
    // "decorate should work with Object.create"
    let observableAnnotation = this.options_?.deep === false ? observableRef : observable
    // if function respect autoBind option
    if (typeof descriptor.value === "function" && this.options_?.autoBind) {
        descriptor.value = descriptor.value.bind(adm.proxy_ ?? adm.target_)
    }
    return observableAnnotation.make_(adm, key, descriptor, source)
}

function extend_(
    adm: ObservableObjectAdministration,
    key: PropertyKey,
    descriptor: PropertyDescriptor,
    proxyTrap: boolean
): boolean | null {
    // getter -> computed
    if (descriptor.get) {
        return computed.extend_(adm, key, descriptor, proxyTrap)
    }
    // lone setter -> action setter
    if (descriptor.set) {
        // TODO make action applicable to setter and delegate to action.extend_
        return adm.defineProperty_(
            key,
            {
                configurable: globalState.safeDescriptors ? adm.isPlainObject_ : true,
                set: createAction(key.toString(), descriptor.set) as (v: any) => void
            },
            proxyTrap
        )
    }
    // other -> observable
    // if function respect autoBind option
    if (typeof descriptor.value === "function" && this.options_?.autoBind) {
        descriptor.value = descriptor.value.bind(adm.proxy_ ?? adm.target_)
    }
    let observableAnnotation = this.options_?.deep === false ? observableRef : observable
    return observableAnnotation.extend_(adm, key, descriptor, proxyTrap)
}
