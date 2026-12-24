---
"mobx": patch
---

`compareStructural` and `compareShallow` (and so `observableStruct` and `computedStruct`) no longer treat errors with a different `name` or `message` as equal, so replacing one error with another is no longer ignored
