---
"mobx-react-plugin": patch
---

The Vite plugin now throws when `react({ compiler })` from `@vitejs/plugin-react` is listed before it. In that order React Compiler memoized components before they were wrapped in `observer`, and they silently stopped reacting to observables.
