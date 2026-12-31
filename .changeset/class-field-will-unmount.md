---
"mobx-react": patch
---

`observer` class components with `componentWillUnmount` written as a class field (`componentWillUnmount = () => {}`) now stop observing when they unmount. Before, the field hid the cleanup that `observer` adds, so observables kept a reference to the unmounted component.
