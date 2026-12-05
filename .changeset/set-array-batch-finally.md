---
"mobx": patch
---

`set(array, index, value)` now ends its batch when an `intercept` handler or an `observe` listener throws. Before, the batch stayed open and no reaction ran again.
