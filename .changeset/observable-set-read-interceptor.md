---
"mobx": patch
---

`_interceptReads` now accepts observable sets. Iteration returns transformed values while membership checks and mutations use the original values.
