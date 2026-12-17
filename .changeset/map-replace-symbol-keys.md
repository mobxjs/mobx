---
"mobx": patch
---

`ObservableMap.replace` keeps the symbol keys of a plain object. It read the object with `for...in`, which skips symbol keys, so `map.replace({ a: 1, [sym]: 2 })` deleted the `sym` entry instead of updating it. It now reads the same keys as `merge` and the `observable.map` constructor.
