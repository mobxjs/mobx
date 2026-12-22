---
"eslint-plugin-mobx": patch
---

`exhaustive-make-observable` skips members that have no name to annotate. Before, a class `static {}` block, a TypeScript index signature or a spread in `makeObservable({ ...base }, {})` was reported with the whole file as its name, and the autofix pasted the whole file into the annotations object. ES private members (`#field`, `#method()`) are skipped too: `makeObservable` can't annotate them, and the autofix inserted `#field: true`, which is a syntax error.
