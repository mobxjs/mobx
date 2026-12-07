---
"mobx": patch
---

`set(array, index, value)` no longer reads the array through its tracked `length`, so it does not subscribe the running derivation to the array or warn with `observableRequiresReaction`, matching `array[index] = value`.
