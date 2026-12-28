---
"mobx-react-plugin": patch
---

Look through TypeScript casts (`as`, `satisfies` and `!`) around components. `observer(App as React.FC)` was wrapped twice, which `observer` rejects with an error. `forwardRef(Input as any)` got an observed component instead of a render function. `forwardRef(...) as SelectType` and `(props => ...) as React.FC` were not wrapped at all, so they did not update. A default-exported function expression that renders itself, such as `export default memo(function Tree() { ... })`, now renders the observed component instead of the raw function. A component that calls itself as a function, `Tree(...)`, keeps calling the raw function, because an observed component can't be called.
