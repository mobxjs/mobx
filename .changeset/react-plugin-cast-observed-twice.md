---
"mobx-react-plugin": patch
---

Don't wrap `const Select = forwardRef(Input) as SelectType` in `observer` when `Select` is passed to `observer` later. It was wrapped twice, which `observer` rejects with an error.
