---
"mobx": minor
---

`Object.keys`, `Object.values`, `Object.entries`, object spread and `for...in` on an observable array are now tracked, like on an observable object. Reactions and observer components that read an empty array this way did not run when items were added.
