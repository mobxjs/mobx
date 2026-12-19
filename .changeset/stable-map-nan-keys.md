---
"mobx": patch
---

Prevent `ObservableMap.replace` from triggering key observers when an unchanged key is `NaN`.
