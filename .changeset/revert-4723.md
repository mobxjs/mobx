---
"mobx": patch
---

Revert #4723: tracking missing keys of observable objects no longer allocates a cleanup listener per key, which doubled memory in 7.1 (#4845)
