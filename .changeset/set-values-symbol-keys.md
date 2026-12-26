---
"mobx": patch
---

`set(obj, values)` keeps the symbol keys of `values`. It read the object with `for...in`, which skips symbol keys, so `set(obj, { a: 1, [sym]: 2 })` silently dropped the `sym` entry for observable objects and maps alike. It now reads the same keys as `ObservableMap.merge` and `replace`.
