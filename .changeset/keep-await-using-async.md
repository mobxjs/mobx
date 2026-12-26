---
"mobx-react-plugin": patch
---

Keep methods with `await using` declarations async. Converting them to generators produced invalid JavaScript. An explicit flow annotation on such a method now gives a build error.
