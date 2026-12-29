---
"mobx": patch
---

Observable objects release the keys that a derivation looked up once nothing observes them anymore, as in #4723, without the Set and closure per key that got that fix reverted (#4845). Observable maps no longer allocate those either, which halves the memory of their looked up keys. Keys that only a computed read in an action looked up are released as well.
