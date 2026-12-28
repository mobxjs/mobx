---
"eslint-plugin-mobx": patch
---

`exhaustive-make-observable` skips TypeScript `declare` and `abstract` fields. They don't exist when the constructor runs, so the `field: true` that the autofix added made `makeObservable` throw "Field not found". Abstract getters and methods are still reported.
