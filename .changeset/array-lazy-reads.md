---
"mobx": patch
---

perf: `find`, `some`, `every`, `findIndex` and iterating an observable array with a read interceptor (such as every mobx-state-tree array) run it only for the items they reach
