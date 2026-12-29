# eslint-plugin-mobx

## 1.0.2

### Patch Changes

-   [`5068808eca020a7c3ed9a329da206865b0ac6c27`](https://github.com/mobxjs/mobx/commit/5068808eca020a7c3ed9a329da206865b0ac6c27) [#4838](https://github.com/mobxjs/mobx/pull/4838) Thanks [@garvit-pandia](https://github.com/garvit-pandia)! - `exhaustive-make-observable` skips TypeScript `declare` and `abstract` fields. They don't exist when the constructor runs, so the `field: true` that the autofix added made `makeObservable` throw "Field not found". Abstract getters and methods are still reported.

## 1.0.1

### Patch Changes

-   [`22a52452ee90f950e5df5d52fb93a08d7b7685ba`](https://github.com/mobxjs/mobx/commit/22a52452ee90f950e5df5d52fb93a08d7b7685ba) [#4805](https://github.com/mobxjs/mobx/pull/4805) Thanks [@sikhunit10](https://github.com/sikhunit10)! - `exhaustive-make-observable` skips members that have no name to annotate. Before, a class `static {}` block, a TypeScript index signature or a spread in `makeObservable({ ...base }, {})` was reported with the whole file as its name, and the autofix pasted the whole file into the annotations object. ES private members (`#field`, `#method()`) are skipped too: `makeObservable` can't annotate them, and the autofix inserted `#field: true`, which is a syntax error.

-   [`378cd8e11cb6fe7f019019a8bac54f91957a30d6`](https://github.com/mobxjs/mobx/commit/378cd8e11cb6fe7f019019a8bac54f91957a30d6) [#4812](https://github.com/mobxjs/mobx/pull/4812) Thanks [@imharjot](https://github.com/imharjot)! - `exhaustive-make-observable` matches members and annotations by property name, so `count`, `"count"` and `["count"]` count as the same key. Before, a quoted or computed literal key on one side was reported as missing, and the autofix added a duplicate key to the annotations object.

-   [`228fd35fa3a0e7359843016af0b9700078ba31f3`](https://github.com/mobxjs/mobx/commit/228fd35fa3a0e7359843016af0b9700078ba31f3) [#4833](https://github.com/mobxjs/mobx/pull/4833) Thanks [@loaff123](https://github.com/loaff123)! - `exhaustive-make-observable` now skips calls that pass annotations through a variable or another expression instead of an object literal. Running `eslint --fix` no longer replaces those annotations with defaults.

## 1.0.0

### Major Changes

-   [`3826b97e5e9dea4284a12a06145b2b022d9840fa`](https://github.com/mobxjs/mobx/commit/3826b97e5e9dea4284a12a06145b2b022d9840fa) [#4790](https://github.com/mobxjs/mobx/pull/4790) Thanks [@kubk](https://github.com/kubk)! - Support only ESLint 9.10+ and 10, with flat config only. The `eslint` peer dependency is now `^9.10.0 || ^10.0.0`, and `@types/eslint` is no longer a dependency, since ESLint ships its own types. `configs.recommended` is now the flat config, and the eslintrc config and `flatConfigs` are removed: replace `pluginMobx.flatConfigs.recommended` with `pluginMobx.configs.recommended`. The `missing-observer` rule is removed: wrap components in `observer` yourself, or use `mobx-react-plugin` to wrap them all at build time. The deprecated `no-anonymous-observer` rule is removed too; use `react/display-name` with `componentWrapperFunctions: ["observer"]` instead. Projects on ESLint 8 or older, or on eslintrc, should stay on `eslint-plugin-mobx` 0.2.x.

## 0.2.2

### Patch Changes

-   [`efbff0be0157cd8b962e88ba04109aedc11b73d9`](https://github.com/mobxjs/mobx/commit/efbff0be0157cd8b962e88ba04109aedc11b73d9) [#4776](https://github.com/mobxjs/mobx/pull/4776) Thanks [@kubk](https://github.com/kubk)! - Remove dead code and stop exporting internal helpers that nothing outside their own module uses

-   [`a0b06e6dbe9f9813b5ccca9a9e723ad4e27e325c`](https://github.com/mobxjs/mobx/commit/a0b06e6dbe9f9813b5ccca9a9e723ad4e27e325c) [#4778](https://github.com/mobxjs/mobx/pull/4778) Thanks [@kubk](https://github.com/kubk)! - Remove unused dependencies

## 0.2.1

### Patch Changes

-   [`95d5a28adfac4e8851c85a388b1c4a39695627c6`](https://github.com/mobxjs/mobx/commit/95d5a28adfac4e8851c85a388b1c4a39695627c6) [#4762](https://github.com/mobxjs/mobx/pull/4762) Thanks [@kubk](https://github.com/kubk)! - `exhaustive-make-observable` recognizes the MobX 7 decorators `@observableRef`, `@observableShallow`, `@observableDeep`, `@observableStruct`, `@computedStruct`, `@actionBound` and `@flowBound`. Before, a class decorated only with them was reported as missing annotations.

-   [`91f2bb288e40c135d4c3ddd90f676abbf516717b`](https://github.com/mobxjs/mobx/commit/91f2bb288e40c135d4c3ddd90f676abbf516717b) [#4764](https://github.com/mobxjs/mobx/pull/4764) Thanks [@kubk](https://github.com/kubk)! - `exhaustive-make-observable` checks undecorated members even when the class has decorated ones, and reports `makeObservable` called without annotations, which throws in MobX 7.

## 0.2.0

### Minor Changes

-   [`d33f8db15b1f16d2e3a92df0750c9ee2f7cd36f1`](https://github.com/mobxjs/mobx/commit/d33f8db15b1f16d2e3a92df0750c9ee2f7cd36f1) [#4750](https://github.com/mobxjs/mobx/pull/4750) Thanks [@APX403](https://github.com/APX403)! - Remove the `missing-make-observable` rule and add `mobx@^7.0.0` as a peer dependency. MobX 7 only supports 2022.3 decorators, which don't need `makeObservable(this)`, and `makeObservable` requires the annotations argument, so the rule no longer applies. MobX 6 users with legacy decorators should stay on `eslint-plugin-mobx` 0.1.x.

## 0.1.1

### Patch Changes

-   [`c7038b905f3d41a5de41b88dc82432b7b0796059`](https://github.com/mobxjs/mobx/commit/c7038b905f3d41a5de41b88dc82432b7b0796059) [#4740](https://github.com/mobxjs/mobx/pull/4740) Thanks [@sviat-barbutsa](https://github.com/sviat-barbutsa)! - Prevent `missing-make-observable` from generating an invalid constructor for derived classes that do not already define one.

-   [`29ef68a5acbeeb8cec776b082cb47bf2b0a8610e`](https://github.com/mobxjs/mobx/commit/29ef68a5acbeeb8cec776b082cb47bf2b0a8610e) [#4729](https://github.com/mobxjs/mobx/pull/4729) Thanks [@kubk](https://github.com/kubk)! - `missing-observer` no longer reports components that are wrapped with `observer` elsewhere in the file, e.g. `export default observer(Cmp)`

## 0.1.0

### Minor Changes

-   [`f7af259df425280aebeb0ccdb13350ba6d24270a`](https://github.com/mobxjs/mobx/commit/f7af259df425280aebeb0ccdb13350ba6d24270a) [#4699](https://github.com/mobxjs/mobx/pull/4699) Thanks [@rakleed](https://github.com/rakleed)! - Add TypeScript types for `configs.recommended` and `flatConfigs.recommended`, so they're typed when used from a TypeScript `eslint.config.ts`.

## 0.0.14

### Patch Changes

-   [`f65bc0700461846b05294f857beb211f45eead6f`](https://github.com/mobxjs/mobx/commit/f65bc0700461846b05294f857beb211f45eead6f) [#4613](https://github.com/mobxjs/mobx/pull/4613) Thanks [@roli-lpci](https://github.com/roli-lpci)! - Replace deprecated context.getSourceCode() with context.sourceCode for ESLint 10 compatibility

## 0.0.13

### Patch Changes

-   [`88aa10828eabdf9edf2d0e523e0388c854c79dea`](https://github.com/mobxjs/mobx/commit/88aa10828eabdf9edf2d0e523e0388c854c79dea) [#3947](https://github.com/mobxjs/mobx/pull/3947) Thanks [@dartess](https://github.com/dartess)! - fix config name for recommended flat config

## 0.0.12

### Patch Changes

-   [`218ebde877712775054e027cfda812210d2aa7d6`](https://github.com/mobxjs/mobx/commit/218ebde877712775054e027cfda812210d2aa7d6) [#3942](https://github.com/mobxjs/mobx/pull/3942) Thanks [@dartess](https://github.com/dartess)! - add eslint@9 support and flat config

## 0.0.11

### Patch Changes

-   [`638533e592f4fda7663fa351447380f9d0917d14`](https://github.com/mobxjs/mobx/commit/638533e592f4fda7663fa351447380f9d0917d14) [#3909](https://github.com/mobxjs/mobx/pull/3909) Thanks [@urugator](https://github.com/urugator)! - mobx/missing-observer rule false positive with forwardRef #3908

## 0.0.10

### Patch Changes

-   [`44a5fe07`](https://github.com/mobxjs/mobx/commit/44a5fe07fb95c2ba24d8df19f18b57ee92abb1a9) [#3881](https://github.com/mobxjs/mobx/pull/3881) Thanks [@kade-robertson](https://github.com/kade-robertson)! - Adds an option for the `mobx/exhaustive-make-observable` eslint rule to configure whether fields are annotated with `true` or `false` with the autofixer.

    This option defaults to `true` if not present or an invalid value is received to maintain existing behavior.

## 0.0.9

### Patch Changes

-   [`e63c2df0`](https://github.com/mobxjs/mobx/commit/e63c2df0ef166868675bce21892cd686a46db953) [#3443](https://github.com/mobxjs/mobx/pull/3443) Thanks [@urugator](https://github.com/urugator)! - changeset for PR #3423: deprecate no-anonymous-observer

## 0.0.8

### Patch Changes

-   [`aafda613`](https://github.com/mobxjs/mobx/commit/aafda6136afd107c6cbdd73d9bab57e45a2eb9f5) [#3256](https://github.com/mobxjs/mobx/pull/3256) Thanks [@urugator](https://github.com/urugator)! - fix `no-anonymous-observer` autofix for arrow functions without BlockStatement body

## 0.0.7

### Patch Changes

-   [`0aaf1831`](https://github.com/mobxjs/mobx/commit/0aaf183131f3eadd40c05ccc94139282bd8d7d56) [#3231](https://github.com/mobxjs/mobx/pull/3231) Thanks [@ahoisl](https://github.com/ahoisl)! - fix(lint): fix 'missing-make-observable' rule with constructor overloads

## 0.0.6

### Patch Changes

-   [`4b1337ec`](https://github.com/mobxjs/mobx/commit/4b1337ecd64c7bfc904a04063bd1b07e62e392f1) [#3228](https://github.com/mobxjs/mobx/pull/3228) Thanks [@ahoisl](https://github.com/ahoisl)! - fix name for missing-observer rule in recommended

## 0.0.5

### Patch Changes

-   [`021f34ec`](https://github.com/mobxjs/mobx/commit/021f34ec81daed9e5b5ed8425b2f3e0fa85dfe5b) [#3219](https://github.com/mobxjs/mobx/pull/3219) Thanks [@urugator](https://github.com/urugator)! - Add [`mobx/missing-observer`](https://github.com/mobxjs/mobx/tree/main/packages/eslint-plugin-mobx#mobxmissing-observer),
    [`mobx/no-anonymous-observer`](https://github.com/mobxjs/mobx/tree/main/packages/eslint-plugin-mobx#mobxno-anonymous-observer) rules,

## 0.0.4

### Patch Changes

-   [`5b6f3001`](https://github.com/mobxjs/mobx/commit/5b6f30017939a2082f7d767a857e0189210a91a7) [#3204](https://github.com/mobxjs/mobx/pull/3204) Thanks [@urugator](https://github.com/urugator)! - changed build process

## 0.0.3

### Patch Changes

-   [`cd6a6a68`](https://github.com/mobxjs/mobx/commit/cd6a6a68245f082bdc35a3109214a5449ef9818d) [#3200](https://github.com/mobxjs/mobx/pull/3200) Thanks [@urugator](https://github.com/urugator)! - fix package.json
