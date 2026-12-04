---
"mobx": patch
---

Preserve inferred flows when constructing additional instances or overriding subclasses after a shared prototype has already been annotated. Continue inferring ancestor methods when a subclass method has been wrapped with `flow`, without replacing a bound subclass flow with an ancestor action.
