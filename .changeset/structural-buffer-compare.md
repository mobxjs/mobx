---
"mobx": patch
---

`compareStructural` (and `compareShallow`) now compare the contents of `ArrayBuffer`, `SharedArrayBuffer` and `DataView` values instead of treating any two of them as equal.
