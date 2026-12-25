import { execFileSync } from "child_process"
import { expectTransform, code, transform } from "./utils/transform"

const reactCompiler = [
    require.resolve("babel-plugin-react-compiler"),
    { environment: { enableResetCacheOnSourceFileChanges: false } }
]

// oxc-transform-react is ESM-only and Jest runs the tests as CommonJS, so it runs in its own process.
const OXC_SCRIPT = `
import { readFileSync } from "node:fs"
import { transformSync } from "oxc-transform-react"
const result = transformSync(process.argv[1], readFileSync(0, "utf8"), { jsx: "preserve" })
if (result.errors.length > 0) throw new Error(JSON.stringify(result.errors))
process.stdout.write(result.code)`

function compileWithOxc(filename: string, source: string): string {
    return execFileSync(process.execPath, ["--input-type=module", "-e", OXC_SCRIPT, filename], {
        input: source,
        encoding: "utf8",
        cwd: __dirname
    })
}

test("React Compiler listed after the plugin skips observed components and compiles the rest", () => {
    expectTransform(
        code`
export function Counter() { return <div>{store.count}</div> }
export function Pure({ value }) { "use memo"; return <div>{value}</div> }`,
        code`
import { c as _c } from "react/compiler-runtime";
import { observer } from "mobx-react-lite";
export const Counter = observer(function Counter() {
  "use no memo";

  return <div>{store.count}</div>;
});
export function Pure(t0) {
  "use memo";

  const $ = _c(2);
  const {
    value
  } = t0;
  let t1;
  if ($[0] !== value) {
    t1 = <div>{value}</div>;
    $[0] = value;
    $[1] = t1;
  } else {
    t1 = $[1];
  }
  return t1;
}`,
        { plugins: [reactCompiler] }
    )
})

test("the Rust port of React Compiler (oxc-transform-react) skips observed components and hooks and compiles the rest", () => {
    const filename = "/project/src/Component.tsx"
    const observed = transform(
        code`
export function Counter() { return <div>{store.count}</div> }
export function useCounts() { const [offset] = useState(0); return [store.count, offset] }
export function Pure({ value }) { "use memo"; return <div>{value}</div> }`,
        { filename }
    )
    expect(compileWithOxc(filename, observed).replace(/\t/g, "  ").trimEnd()).toBe(code`
import { c as _c } from "react/compiler-runtime";
import { observer } from "mobx-react-lite";
export const Counter = observer(function Counter() {
  "use no memo";
  return <div>{store.count}</div>;
});
export function useCounts() {
  "use no memo";
  const [offset] = useState(0);
  return [store.count, offset];
}
export function Pure(t0) {
  "use memo";
  const $ = _c(2);
  const { value } = t0;
  let t1;
  if ($[0] !== value) {
    t1 = <div>{value}</div>;
    $[0] = value;
    $[1] = t1;
  } else {
    t1 = $[1];
  }
  return t1;
}`)
})
