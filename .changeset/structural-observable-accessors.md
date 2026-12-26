---
"mobx": patch
---

`compareStructural` and `compareShallow` now compare fields declared with `@observable accessor`. These fields live on the prototype, so two instances of a class that only has such fields were always equal, and a `computedStruct` or a reaction with `equals: compareStructural` did not notify when it returned a different instance.
