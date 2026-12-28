---
"mobx": patch
---

`fill()` and `copyWithin()` on an observable array no longer read the array through its tracked `length` and items, so they do not subscribe the running derivation to the array or warn with `observableRequiresReaction`, matching `splice()` and `push()`.
