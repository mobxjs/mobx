---
"mobx-react-plugin": patch
---

Recursive components in a default exported expression, like `export default memo(function Tree() { ... })`, now render their observed version inside themselves.
