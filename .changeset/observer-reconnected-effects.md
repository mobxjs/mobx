---
"mobx-react-lite": patch
---

`observer` components keep updating after React hides them and shows them again without a re-render, for example inside `<Activity>`.
