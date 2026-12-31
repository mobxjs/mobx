---
"mobx": patch
---

perf: iterating an observable map (`values()`, `entries()`, `forEach`, `for...of`) in a derivation no longer creates and tracks an extra `has(key)` observable for every entry
