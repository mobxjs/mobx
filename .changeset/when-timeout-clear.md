---
"mobx": patch
---

Clear the `timeout` timer of `when` when it is disposed early by its disposer, `cancel()` or an aborted `signal`, so the timer no longer keeps the process alive until it fires.
