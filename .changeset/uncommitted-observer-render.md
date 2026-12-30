---
"mobx-react-lite": patch
---

Fix `observer` components that stopped reacting to observables after React discarded one of their renders, for example when a transition was suspended or replaced by another update. The component stayed subscribed to what the discarded render had read, not to what was on the screen.
