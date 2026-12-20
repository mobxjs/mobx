---
"eslint-plugin-mobx": patch
---

`exhaustive-make-observable` matches members and annotations by property name, so `count`, `"count"` and `["count"]` count as the same key. Before, a quoted or computed literal key on one side was reported as missing, and the autofix added a duplicate key to the annotations object.
