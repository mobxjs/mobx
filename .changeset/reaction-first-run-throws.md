---
"mobx": patch
---

Fix `reaction` when its first run throws: the effect is no longer called with `undefined` if the expression throws, a custom `equals` is no longer called without a previous value, and an effect that throws no longer runs again for an unchanged value or skips `delay` / `scheduler`.
