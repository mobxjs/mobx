---
"mobx": patch
---

Assigning `NaN` to an observable array item that is already `NaN` no longer triggers reactions, and assigning `-0` over `0` (or the reverse) is no longer ignored. Array items are now compared with `Object.is`, like observable values and maps
