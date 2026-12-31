# mobx-react-plugin

## 1.0.6

### Patch Changes

-   [`b7af71f67cfd5bc843b0377cb690fe0fe68282e5`](https://github.com/mobxjs/mobx/commit/b7af71f67cfd5bc843b0377cb690fe0fe68282e5) [#4867](https://github.com/mobxjs/mobx/pull/4867) Thanks [@manisharai01](https://github.com/manisharai01)! - Turn `async` methods into flows when the arguments of `makeAutoObservable` or `makeObservable` have a TypeScript cast (`as`, `satisfies` or `!`). With `makeAutoObservable({ ... } satisfies Store)` or `makeAutoObservable(this as any)` the methods stayed `async`, so state changes after `await` ran outside an action.

-   [`4691f9f0618b73c2c6c766271d44e23460cdf9f0`](https://github.com/mobxjs/mobx/commit/4691f9f0618b73c2c6c766271d44e23460cdf9f0) [#4866](https://github.com/mobxjs/mobx/pull/4866) Thanks [@manisharai01](https://github.com/manisharai01)! - Support components with TypeScript overload signatures. `function Card(props: LinkProps): JSX.Element` was left next to the generated `const Card`, and the Vite dev server failed with "Identifier `Card` has already been declared".

## 1.0.5

### Patch Changes

-   [`740cbfb8439a132c42d777c3b14673ac8b928046`](https://github.com/mobxjs/mobx/commit/740cbfb8439a132c42d777c3b14673ac8b928046) [#4835](https://github.com/mobxjs/mobx/pull/4835) Thanks [@Bembaby](https://github.com/Bembaby)! - Keep methods with `await using` declarations async. Converting them to generators produced invalid JavaScript. An explicit flow annotation on such a method now gives a build error.

-   [`51db7b8f4ed14a770af0b9a441979ef73f0309e0`](https://github.com/mobxjs/mobx/commit/51db7b8f4ed14a770af0b9a441979ef73f0309e0) [#4839](https://github.com/mobxjs/mobx/pull/4839) Thanks [@garvit-pandia](https://github.com/garvit-pandia)! - Skip TypeScript casts (`as`, `satisfies` and `!`) when looking for `observer`, `memo` and `forwardRef`. `observer(App as React.FC)` was wrapped twice, which `observer` rejects with an error. `forwardRef(Input as any)` got an observed component instead of a render function. `forwardRef(...) as SelectType` and `(props => ...) as React.FC` were not wrapped, so they did not update.

## 1.0.4

### Patch Changes

-   [`42d387b4dd1b90269b01c6024d92891b0d2f402a`](https://github.com/mobxjs/mobx/commit/42d387b4dd1b90269b01c6024d92891b0d2f402a) [#4830](https://github.com/mobxjs/mobx/pull/4830) Thanks [@kubk](https://github.com/kubk)! - The Vite plugin throws when `react({ compiler })` is listed before it.

## 1.0.3

### Patch Changes

-   [`efbff0be0157cd8b962e88ba04109aedc11b73d9`](https://github.com/mobxjs/mobx/commit/efbff0be0157cd8b962e88ba04109aedc11b73d9) [#4776](https://github.com/mobxjs/mobx/pull/4776) Thanks [@kubk](https://github.com/kubk)! - Remove dead code and stop exporting internal helpers that nothing outside their own module uses

## 1.0.2

### Patch Changes

-   [`b433c95720ced6f987d2379913933d49517cb48f`](https://github.com/mobxjs/mobx/commit/b433c95720ced6f987d2379913933d49517cb48f) [#4770](https://github.com/mobxjs/mobx/pull/4770) Thanks [@kubk](https://github.com/kubk)! - Faster transforms: files that cannot contain components, hooks or flows are skipped without being parsed, and the Vite plugin only generates code when something changed. Code generation options for the Vite plugin now go in `babel.generatorOpts`.

## 1.0.1

### Patch Changes

-   [`99ff7cefd3fa1bc7724705b89ebcf3bfcc0a0821`](https://github.com/mobxjs/mobx/commit/99ff7cefd3fa1bc7724705b89ebcf3bfcc0a0821) [#4767](https://github.com/mobxjs/mobx/pull/4767) Thanks [@kubk](https://github.com/kubk)! - Vite plugin: fix "Invalid hook call" and a page reload on the first dev-server start. Vite's dependency scanner does not see the `observer` import the plugin adds to components, so it discovered `mobx-react-lite` late and re-optimized while the page was loading. The plugin now adds `mobx-react-lite` to `optimizeDeps.include`.

## 1.0.0

### Major Changes

-   [`920f93f2aecc843523f7b598e5f808021b5e2933`](https://github.com/mobxjs/mobx/commit/920f93f2aecc843523f7b598e5f808021b5e2933) [#4735](https://github.com/mobxjs/mobx/pull/4735) Thanks [@kubk](https://github.com/kubk)! - Add `mobx-react-plugin`, which wraps React components in `observer`, adds the `"use no memo"` directive so React Compiler leaves observed components to MobX, and turns `async` methods of observable classes and objects into MobX flows. Each feature can be switched off.
