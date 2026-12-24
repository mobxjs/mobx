---
"mobx": patch
---

Fix a computed returning `undefined` on its next read after a `keepAlive` computed stopped depending on it. `onBecomeUnobserved` of a dropped dependency now also fires right after that `keepAlive` computed is read, instead of after the next unrelated batch.
