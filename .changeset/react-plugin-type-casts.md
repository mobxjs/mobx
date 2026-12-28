---
"mobx-react-plugin": patch
---

Look through TypeScript casts (`as`, `satisfies` and `!`) around components. `observer(App as React.FC)` was wrapped twice, which `observer` rejects with an error. `forwardRef(Input as any)` got an observed component instead of a render function. `forwardRef(...) as SelectType` and `(props => ...) as React.FC` were not wrapped at all, so they did not update.
