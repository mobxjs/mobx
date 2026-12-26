---
"mobx": patch
---

A `reaction` whose effect throws and whose `onError` handler also throws now calls the handler once and rethrows the handler's error as is, like the other reaction paths, instead of calling it again with its own error.
