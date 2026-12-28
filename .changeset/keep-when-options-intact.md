---
"mobx": patch
---

Fix `when(predicate, effect, options)` modifying the caller's options and throwing when they are frozen.
