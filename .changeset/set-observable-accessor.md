---
"mobx": patch
---

`set(object, key, value)` and `set(object, values)` now update `@observable accessor` fields and use the setter of a decorated `@computed`, instead of adding a new property that hides the field and leaves its observers stale.
