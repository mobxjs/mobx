---
"mobx-react-plugin": patch
---

Recursive components observed by reference through a TypeScript cast, like `export default observer(Tree as React.FC<Props>)`, now render their observed version inside themselves.
