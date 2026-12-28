import { getRuleTester } from "./utils/get-rule-tester"

import rule from "../src/exhaustive-make-observable"

const tester = getRuleTester()

const decoratedFields = [
    "@observable accessor o = 5",
    "@observableRef accessor or = []",
    "@observableShallow accessor os = []",
    "@observableDeep accessor od = {}",
    "@observableStruct accessor ost = {}",
    "@computed get c() {}",
    "@computedStruct get cs() {}",
    "@computed({ equals }) get co() {}",
    "@action a() {}",
    "@actionBound ab() {}",
    "@flow *f() {}",
    "@flowBound *fb() {}"
]

const valid1 = decoratedFields
    .map(
        field => `
class C {
  ${field}
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`
    )
    .map(code => ({ code }))

const valid2 = {
    code: `
class C {     
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, {
      o: true,
      a: true,
      c: true,
      f: true,
    }) 
  }  
}
`
}

const valid3 = {
    code: `
class C {     
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable({}, {})
  }  
}
`
}

const invalid1 = {
    code: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, {
      a: true,
      c: true,
      f: true,
    })
  }
}
`,
    errors: [{ messageId: "missingAnnotation" }],
    output: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, { o: true, 
      a: true,
      c: true,
      f: true,
    })
  }
}
`
}

const invalid2 = {
    code: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, {
      o: true,
      c: true,
      f: true,
    })
  }
}
`,
    errors: [{ messageId: "missingAnnotation" }],
    output: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, { a: true, 
      o: true,
      c: true,
      f: true,
    })
  }
}
`
}

const invalid3 = {
    code: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, {
      o: true,
      a: true,
      f: true,
    })
  }
}
`,
    errors: [{ messageId: "missingAnnotation" }],
    output: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, { c: true, 
      o: true,
      a: true,
      f: true,
    })
  }
}
`
}

const invalid4 = {
    code: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, {
      o: true,
      a: true,
      c: true,
    })
  }
}
`,
    errors: [{ messageId: "missingAnnotation" }],
    output: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, { f: true, 
      o: true,
      a: true,
      c: true,
    })
  }
}
`
}

const invalid5 = {
    code: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this)
  }
}
`,
    errors: [{ messageId: "missingAnnotation" }],
    output: `
class C {
  o = 5
  get c() {}
  a() {}
  *f() {}
  
  constructor() {
    makeObservable(this, { o: true, c: true, a: true, f: true, })
  }
}
`
}

const invalid6 = {
    code: `
class C {
  @observableRef accessor ref = []
  count = 0

  constructor() {
    makeObservable(this, {})
  }
}
`,
    errors: [{ messageId: "missingAnnotation" }],
    output: `
class C {
  @observableRef accessor ref = []
  count = 0

  constructor() {
    makeObservable(this, { count: true, })
  }
}
`
}

const invalid7 = {
    code: `
class C {
  @observable accessor o = 5

  constructor() {
    makeObservable(this)
  }
}
`,
    errors: [{ messageId: "missingAnnotationsArg" }],
    output: null
}

const invalid8 = {
    code: `makeObservable({})`,
    errors: [{ messageId: "missingAnnotationsArg" }],
    output: null
}

// Members without a plain key: ES private members can't be annotated,
// and static blocks, index signatures and spreads have no key at all
const validKeyless = [
    `
class C {
  #count = 0
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`,
    `
class C {
  #bump() {}
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`,
    `
class C {
  static {}
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`,
    `
class C {
  [key: string]: unknown
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`,
    `makeObservable({ ...base, plain: 1 }, { plain: true })`
].map(code => ({ code }))

const invalidPrivate = {
    code: `
class C {
  #count = 0
  #bump() {}
  other = 1
  total = 2

  constructor() {
    makeObservable(this, { total: true })
  }
}
`,
    errors: [{ messageId: "missingAnnotation", data: { keyList: "`other`" } }],
    output: `
class C {
  #count = 0
  #bump() {}
  other = 1
  total = 2

  constructor() {
    makeObservable(this, { other: true,  total: true })
  }
}
`
}

// Quoted and computed literal keys name the same member as a bare identifier
const validQuotedKeys = [
    `
class C {
  count = 0
  'label' = ""
  get total() {}

  constructor() {
    makeObservable(this, { "count": true, label: true, ["total"]: true })
  }
}
`,
    `makeObservable({ "count": 0, 1: "one" }, { count: true, "1": true })`
].map(code => ({ code }))

const invalidQuotedKey = {
    code: `
class C {
  count = 0
  'my-label' = ""

  constructor() {
    makeObservable(this, { "count": true })
  }
}
`,
    errors: [{ messageId: "missingAnnotation", data: { keyList: "`'my-label'`" } }],
    output: `
class C {
  count = 0
  'my-label' = ""

  constructor() {
    makeObservable(this, { 'my-label': true,  "count": true })
  }
}
`
}

// `[KEY]` is not the same member as a literal "[KEY]"
const invalidComputedKey = {
    code: `
class C {
  [KEY] = 0
  "[KEY]" = 1

  constructor() {
    makeObservable(this, { "[KEY]": false })
  }
}
`,
    errors: [{ messageId: "missingAnnotation", data: { keyList: "`[KEY]`" } }],
    output: `
class C {
  [KEY] = 0
  "[KEY]" = 1

  constructor() {
    makeObservable(this, { [KEY]: true,  "[KEY]": false })
  }
}
`
}

// `__proto__: x` and `"__proto__": x` set the prototype, they don't annotate a `["__proto__"]` field
const invalidProtoKeys = ["__proto__", '"__proto__"'].map(key => ({
    code: `
class C {
  ["__proto__"] = 0

  constructor() {
    makeObservable(this, { ${key}: true })
  }
}
`,
    errors: [{ messageId: "missingAnnotation", data: { keyList: '`["__proto__"]`' } }],
    output: `
class C {
  ["__proto__"] = 0

  constructor() {
    makeObservable(this, { ["__proto__"]: true,  ${key}: true })
  }
}
`
}))

// A getter and setter for the same name are reported once, however the names are written
const invalidMixedKeyAccessors = {
    code: `
class C {
  get count() { return 0 }
  set "count"(value) {}

  constructor() {
    makeObservable(this, {})
  }
}
`,
    errors: [{ messageId: "missingAnnotation", data: { keyList: "`count`" } }],
    output: `
class C {
  get count() { return 0 }
  set "count"(value) {}

  constructor() {
    makeObservable(this, { count: true, })
  }
}
`
}

// TypeScript private members can be annotated (or excluded with `false`), so they are still reported
const invalidTsPrivate = {
    code: `
class C {
  private count = 0

  constructor() {
    makeObservable(this, {})
  }
}
`,
    errors: [{ messageId: "missingAnnotation", data: { keyList: "`count`" } }],
    output: `
class C {
  private count = 0

  constructor() {
    makeObservable(this, { count: true, })
  }
}
`
}

// `declare` and `abstract` fields are not emitted, so `makeObservable` can't find them
const validTypeOnlyFields = [
    `
class C {
  declare declared: number
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`,
    `
abstract class C {
  abstract field: number
  protected abstract readonly other: string
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`
].map(code => ({ code }))

// Abstract getters and methods are on the prototype of the subclass, so they can be annotated
const invalidAbstract = {
    code: `
abstract class C {
  abstract field: number
  abstract get double(): number
  abstract reset(): void
  plain = 1

  constructor() {
    makeObservable(this, { plain: true })
  }
}
`,
    errors: [{ messageId: "missingAnnotation", data: { keyList: "`double`, `reset`" } }],
    output: `
abstract class C {
  abstract field: number
  abstract get double(): number
  abstract reset(): void
  plain = 1

  constructor() {
    makeObservable(this, { double: true, reset: true,  plain: true })
  }
}
`
}

tester.run("exhaustive-make-observable", rule, {
    valid: [
        ...valid1,
        valid2,
        valid3,
        ...validKeyless,
        ...validQuotedKeys,
        ...validTypeOnlyFields,
        "const annotations = { cache: false }; makeObservable({ cache: [] }, annotations)",
        "makeObservable({ cache: [] }, getAnnotations())"
    ],
    invalid: [
        invalid1,
        invalid2,
        invalid3,
        invalid4,
        invalid5,
        invalid6,
        invalid7,
        invalid8,
        invalidPrivate,
        invalidTsPrivate,
        invalidQuotedKey,
        invalidComputedKey,
        ...invalidProtoKeys,
        invalidMixedKeyAccessors,
        invalidAbstract
    ]
})
