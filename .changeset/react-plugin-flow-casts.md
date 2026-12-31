---
"mobx-react-plugin": patch
---

Turn `async` methods into flows when the arguments of `makeAutoObservable` or `makeObservable` have a TypeScript cast (`as`, `satisfies` or `!`). With `makeAutoObservable({ ... } satisfies Store)` or `makeAutoObservable(this as any)` the methods stayed `async`, so state changes after `await` ran outside an action.
