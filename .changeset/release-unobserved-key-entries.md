---
"mobx": patch
---

Fix a memory leak when a computed that looks up keys of an observable map, or missing keys of an observable object, is read in an action and is not observed.
