---
"mobx-react-plugin": patch
---

Skip TypeScript casts (`as`, `satisfies` and `!`) when looking for `observer`, `memo` and `forwardRef`. `observer(App as React.FC)` was wrapped twice, which `observer` rejects with an error. `forwardRef(Input as any)` got an observed component instead of a render function. `forwardRef(...) as SelectType` and `(props => ...) as React.FC` were not wrapped, so they did not update.
