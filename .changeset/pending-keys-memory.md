---
"mobx": patch
---

Use less memory for missing keys that a derivation reads on observable objects and maps: the cleanup no longer allocates a Set and a closure per key (#4845)
