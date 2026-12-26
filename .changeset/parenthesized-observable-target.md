---
"eslint-plugin-mobx": patch
---

`exhaustive-make-observable` now adds missing annotations as a separate argument when the target of `makeObservable` is wrapped in parentheses. Previously, `eslint --fix` could replace the target with the annotations object.
