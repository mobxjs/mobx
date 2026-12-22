---
"mobx": patch
---

The promise form of `when` now stops observing a predicate that throws, so later state changes no longer run it after rejection.
