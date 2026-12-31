---
"mobx": patch
---

`compareStructural` compares `Temporal` and `URL` objects by value. It treated all objects of the same `Temporal` type as equal, so `observableStruct`, `computedStruct` and reactions with `equals: compareStructural` ignored a new date.
