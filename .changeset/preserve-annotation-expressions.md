---
"eslint-plugin-mobx": patch
---

`exhaustive-make-observable` now skips calls that pass annotations through a variable or another expression instead of an object literal. Running `eslint --fix` no longer replaces those annotations with defaults.
