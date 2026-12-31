---
"mobx": patch
---

perf: `at()` and `slice()` on an observable array with a read interceptor (such as every mobx-state-tree array) now run it only for the items they return, instead of for the whole array
