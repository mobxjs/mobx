---
"mobx": patch
---

`compareStructural` no longer overflows the stack on cycles through maps, sets or observable arrays. `compareShallow` respects the depth limit for nested maps and sets.
