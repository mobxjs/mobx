---
"mobx": patch
---

A reaction whose `onError` handler (or an `onReactionError` handler) throws no longer leaves the batch open. Before, every reaction stopped running after that error.
