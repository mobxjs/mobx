import { transform, expectTransform, code } from "./utils/transform"

describe("wrapping components in observer", () => {
    test("function declarations", () => {
        expectTransform(
            code`
function Counter() { return <h1>{store.count}</h1> }
export function Exported() { return <>{store.count}</> }`,
            code`
import { observer } from "mobx-react-lite";
const Counter = observer(function Counter() {
  "use no memo";

  return <h1>{store.count}</h1>;
});
export const Exported = observer(function Exported() {
  "use no memo";

  return <>{store.count}</>;
});`
        )
    })

    test("default exported function declaration", () => {
        expectTransform(
            code`
export default function Page() { return <h1 /> }`,
            code`
import { observer } from "mobx-react-lite";
export default observer(function Page() {
  "use no memo";

  return <h1 />;
});`
        )
    })

    test("default exported function declaration that is referenced elsewhere keeps its binding", () => {
        expectTransform(
            code`
export default function Page() { return <h1 /> }
Page.displayName = "P"`,
            code`
import { observer } from "mobx-react-lite";
const Page = observer(function Page() {
  "use no memo";

  return <h1 />;
});
export default Page;
Page.displayName = "P";`
        )
    })

    test("anonymous default export gets its name from the file name", () => {
        expectTransform(
            code`
export default function () { return <h1 /> }`,
            code`
import { observer } from "mobx-react-lite";
export default observer(function TodoList() {
  "use no memo";

  return <h1 />;
});`,
            { filename: "/project/src/TodoList.tsx" }
        )
        expectTransform(
            code`
export default () => <h1 />`,
            code`
import { observer } from "mobx-react-lite";
export default observer(function TodoList() {
  "use no memo";

  return <h1 />;
});`,
            { filename: "/project/src/todo-list/index.tsx" }
        )
    })

    test("anonymous default export stays anonymous when the inferred name is taken", () => {
        expectTransform(
            code`
import Page from "./Page"
export default () => <Page />`,
            code`
import Page from "./Page";
import { observer } from "mobx-react-lite";
export default observer(() => {
  "use no memo";

  return <Page />;
});`,
            { filename: "/project/src/page.tsx" }
        )
    })

    test("arrow function components become named function expressions (keeps the DevTools name)", () => {
        expectTransform(
            code`
const Counter = () => <h1>{store.count}</h1>
export const Hooked = () => { const s = useStore(); return s.count }`,
            code`
import { observer } from "mobx-react-lite";
const Counter = observer(function Counter() {
  "use no memo";

  return <h1>{store.count}</h1>;
});
export const Hooked = observer(function Hooked() {
  "use no memo";

  const s = useStore();
  return s.count;
});`
        )
    })

    test("arrow functions using `this` are kept as arrow functions", () => {
        expectTransform(
            code`
const A = () => { return <a onClick={() => this.x} /> }`,
            code`
import { observer } from "mobx-react-lite";
const A = observer(() => {
  "use no memo";

  return <a onClick={() => this.x} />;
});`
        )
    })

    test("arrow functions using `arguments` are kept, unless it is a property or in a nested function", () => {
        expectTransform(
            code`
const B = () => { return <a>{arguments[0]}</a> }`,
            code`
import { observer } from "mobx-react-lite";
const B = observer(() => {
  "use no memo";

  return <a>{arguments[0]}</a>;
});`
        )
        expectTransform(
            code`
const C = () => { const f = function () { return arguments[0] }; return <a title={x.arguments} onClick={f} /> }`,
            code`
import { observer } from "mobx-react-lite";
const C = observer(function C() {
  "use no memo";

  const f = function () {
    return arguments[0];
  };
  return <a title={x.arguments} onClick={f} />;
});`
        )
    })

    test("function expressions", () => {
        expectTransform(
            code`
const A = function () { return <a /> }
const B = function Inner() { return <b /> }`,
            code`
import { observer } from "mobx-react-lite";
const A = observer(function A() {
  "use no memo";

  return <a />;
});
const B = observer(function Inner() {
  "use no memo";

  return <b />;
});`
        )
    })

    test("TypeScript annotations and generics are preserved", () => {
        expectTransform(
            code`
function List<T>(props: Props<T>): JSX.Element { return <ul /> }
const Grid = <T,>(props: Props<T>) => <table />
const X: FC<P> = (p) => <div />`,
            code`
import { observer } from "mobx-react-lite";
const List = observer(function List<T>(props: Props<T>): JSX.Element {
  "use no memo";

  return <ul />;
});
const Grid = observer(function Grid<T>(props: Props<T>) {
  "use no memo";

  return <table />;
});
const X: FC<P> = observer(function X(p) {
  "use no memo";

  return <div />;
});`
        )
    })

    // Vite's dev server rejects `function Card(...): Element` next to `const Card`
    test("TypeScript overload signatures of wrapped components are removed", () => {
        expectTransform(
            code`
export function Card(props: LinkProps): Element
export function Card(props: ButtonProps): Element
export function Card(props: any) { return <div /> }
function Row(props: { id: string }): Element
function Row(props: { index: number }): Element
function Row(props: any) { return <Row /> }
export default function (props: LinkProps): Element
export default function (props: any) { return <Card /> }`,
            code`
import { observer } from "mobx-react-lite";
export const Card = observer(function Card(props: any) {
  "use no memo";

  return <div />;
});
const Row = observer(function Row(props: any) {
  "use no memo";

  return <_Row />;
});
const _Row = Row;
export default observer(function Component(props: any) {
  "use no memo";

  return <Card />;
});`
        )
    })

    test("overload signatures of functions that stay function declarations are kept", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function format(value: string): string
function format(value: any) { return String(value) }
function Card(props: LinkProps): Element
function Card(props: any) { return <div>{format(props.id)}</div> }
export default observer(Card)`,
            code`
import { observer } from "mobx-react-lite";
function format(value: string): string;
function format(value: any) {
  return String(value);
}
function Card(props: LinkProps): Element;
function Card(props: any) {
  "use no memo";

  return <div>{format(props.id)}</div>;
}
export default observer(Card);`
        )
    })
})

describe("TypeScript casts", () => {
    test("components behind `as` and `satisfies` are wrapped", () => {
        expectTransform(
            code`
import { forwardRef, memo } from "react"
const Card = ((props) => <div />) as CardType
const Grid = ((props) => <table />) satisfies FC
export const Select = forwardRef((props, ref) => <select ref={ref} />) as unknown as SelectType
export default memo((() => <ul />) as FC) as FC`,
            code`
import { forwardRef, memo } from "react";
import { observer } from "mobx-react-lite";
const Card = observer(function Card(props) {
  "use no memo";

  return <div />;
}) as CardType;
const Grid = observer(function Grid(props) {
  "use no memo";

  return <table />;
}) satisfies FC;
export const Select = observer(forwardRef(function Select(props, ref) {
  "use no memo";

  return <select ref={ref} />;
})) as unknown as SelectType;
export default observer(function Component() {
  "use no memo";

  return <ul />;
} as FC) as FC;`
        )
    })

    test("a component that is already observed is not wrapped again", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function Todo() { return <li /> }
const Inline = observer((() => <p />) as FC)
export const ObservedTodo = observer(Todo as FC) as TodoType`,
            code`
import { observer } from "mobx-react-lite";
function Todo() {
  "use no memo";

  return <li />;
}
const Inline = observer((() => {
  "use no memo";

  return <p />;
}) as FC);
export const ObservedTodo = observer(Todo as FC) as TodoType;`
        )
    })

    test("forwardRef applied by reference: the call sites are wrapped", () => {
        expectTransform(
            code`
import { forwardRef } from "react"
import { observer } from "mobx-react-lite"
function Input(props, ref) { return <input ref={ref} /> }
function Area(props, ref) { return <textarea ref={ref} /> }
export const ForwardedInput = forwardRef(Input as any) as InputType
export const ForwardedArea = observer(forwardRef(Area) as AreaType)`,
            code`
import { forwardRef } from "react";
import { observer } from "mobx-react-lite";
function Input(props, ref) {
  "use no memo";

  return <input ref={ref} />;
}
function Area(props, ref) {
  "use no memo";

  return <textarea ref={ref} />;
}
export const ForwardedInput = observer(forwardRef(Input as any)) as InputType;
export const ForwardedArea = observer(forwardRef(Area) as AreaType);`
        )
    })
})

describe("self references", () => {
    test("recursive function declaration renders the observed component, not the raw function", () => {
        expectTransform(
            code`
export function Tree({ node }) { return <ul>{node.children.map(c => <Tree key={c.id} node={c} />)}</ul> }`,
            code`
import { observer } from "mobx-react-lite";
export const Tree = observer(function Tree({
  node
}) {
  "use no memo";

  return <ul>{node.children.map(c => <_Tree key={c.id} node={c} />)}</ul>;
});
const _Tree = Tree;`
        )
    })

    test("recursive arrow function", () => {
        expectTransform(
            code`
const Tree = ({ node }) => <ul>{node.children.map(c => <Tree node={c} />)}</ul>
export { Tree }`,
            code`
import { observer } from "mobx-react-lite";
const Tree = observer(function Tree({
  node
}) {
  "use no memo";

  return <ul>{node.children.map(c => <_Tree node={c} />)}</ul>;
});
const _Tree = Tree;
export { Tree };`
        )
    })

    test("recursive default export", () => {
        expectTransform(
            code`
export default function Tree({ node }) { return <Tree.Item node={node} /> }`,
            code`
import { observer } from "mobx-react-lite";
const Tree = observer(function Tree({
  node
}) {
  "use no memo";

  return <_Tree.Item node={node} />;
});
const _Tree = Tree;
export default Tree;`
        )
    })
})

describe("self references of components that are already observed (mobxjs/mobx#3836)", () => {
    test("observer(function Name() {}) assigned to a variable", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
export const TodoItem = observer(function TodoItem({ item }) {
    return <div>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</div>
})`,
            code`
import { observer } from "mobx-react-lite";
export const TodoItem = observer(function TodoItem({
  item
}) {
  "use no memo";

  return <div>{item.children.map(child => <_TodoItem key={child.id} item={child} />)}</div>;
});
const _TodoItem = TodoItem;`
        )
    })

    test("observer(function Name() {}) as default export", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
export default observer(function Tree({ node }) { return <Tree.Item node={node} /> })`,
            code`
import { observer } from "mobx-react-lite";
const Tree = observer(function Tree({
  node
}) {
  "use no memo";

  return <_Tree.Item node={node} />;
});
const _Tree = Tree;
export default Tree;`
        )
    })

    test("function declaration observed by reference", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function TodoItem({ item }) {
    return <ul>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</ul>
}
export default observer(TodoItem)`,
            code`
import { observer } from "mobx-react-lite";
function TodoItem({
  item
}) {
  "use no memo";

  return <ul>{item.children.map(child => <TodoItemObserver key={child.id} item={child} />)}</ul>;
}
const TodoItemObserver = observer(TodoItem);
export default TodoItemObserver;`
        )
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function TodoItem({ item }) {
    return <ul>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</ul>
}
export const ObservedTodoItem = observer(TodoItem)`,
            code`
import { observer } from "mobx-react-lite";
function TodoItem({
  item
}) {
  "use no memo";

  return <ul>{item.children.map(child => <ObservedTodoItem key={child.id} item={child} />)}</ul>;
}
export const ObservedTodoItem = observer(TodoItem);`
        )
    })

    test("arrow function and function expression observed by reference", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
const TodoItem = ({ item }) => <ul>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</ul>
export default observer(TodoItem)`,
            code`
import { observer } from "mobx-react-lite";
const TodoItem = ({
  item
}) => {
  "use no memo";

  return <ul>{item.children.map(child => <TodoItemObserver key={child.id} item={child} />)}</ul>;
};
const TodoItemObserver = observer(TodoItem);
export default TodoItemObserver;`
        )
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
const TodoItem = function TodoItem({ item }) {
    return <ul>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</ul>
}
export const ObservedTodoItem = observer(TodoItem)`,
            code`
import { observer } from "mobx-react-lite";
const TodoItem = function TodoItem({
  item
}) {
  "use no memo";

  return <ul>{item.children.map(child => <ObservedTodoItem key={child.id} item={child} />)}</ul>;
};
export const ObservedTodoItem = observer(TodoItem);`
        )
    })

    test("component observed by reference through a TypeScript cast", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function TodoItem({ item }) {
    return <ul>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</ul>
}
export default observer(TodoItem as React.FC<Props>)`,
            code`
import { observer } from "mobx-react-lite";
function TodoItem({
  item
}) {
  "use no memo";

  return <ul>{item.children.map(child => <TodoItemObserver key={child.id} item={child} />)}</ul>;
}
const TodoItemObserver = observer(TodoItem as React.FC<Props>);
export default TodoItemObserver;`
        )
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function TodoItem({ item }) {
    return <ul>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</ul>
}
export default observer(TodoItem) as React.FC<Props>`,
            code`
import { observer } from "mobx-react-lite";
function TodoItem({
  item
}) {
  "use no memo";

  return <ul>{item.children.map(child => <TodoItemObserver key={child.id} item={child} />)}</ul>;
}
const TodoItemObserver = observer(TodoItem) as React.FC<Props>;
export default TodoItemObserver;`
        )
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function TodoItem({ item }) {
    return <ul>{item.children.map(child => <TodoItem key={child.id} item={child} />)}</ul>
}
export const ObservedTodoItem = observer(TodoItem) satisfies React.FC<Props>`,
            code`
import { observer } from "mobx-react-lite";
function TodoItem({
  item
}) {
  "use no memo";

  return <ul>{item.children.map(child => <ObservedTodoItem key={child.id} item={child} />)}</ul>;
}
export const ObservedTodoItem = observer(TodoItem) satisfies React.FC<Props>;`
        )
    })
})

describe("components that are already observed", () => {
    test("inline observer: only the directive is added", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
const X = observer(() => <div />)
const Y = observer(function Y() { return <div /> })`,
            code`
import { observer } from "mobx-react-lite";
const X = observer(() => {
  "use no memo";

  return <div />;
});
const Y = observer(function Y() {
  "use no memo";

  return <div />;
});`
        )
    })

    test("observer applied by reference elsewhere in the file", () => {
        expectTransform(
            code`
import { observer } from "mobx-react-lite"
function X() { return <div /> }
export default observer(X)`,
            code`
import { observer } from "mobx-react-lite";
function X() {
  "use no memo";

  return <div />;
}
export default observer(X);`
        )
    })

    test("aliased observer import", () => {
        expectTransform(
            code`
import { observer as obs } from "mobx-react-lite"
const X = obs(() => <div />)
function Y() { return <div /> }
export default obs(Y)`,
            code`
import { observer as obs } from "mobx-react-lite";
const X = obs(() => {
  "use no memo";

  return <div />;
});
function Y() {
  "use no memo";

  return <div />;
}
export default obs(Y);`
        )
    })
})

describe("forwardRef and memo", () => {
    test("inline forwardRef is wrapped on the outside (forwardRef needs a plain render function)", () => {
        expectTransform(
            code`
import { forwardRef } from "react"
const Input = forwardRef((props, ref) => <input ref={ref} />)
export default forwardRef(function Area(props, ref) { return <textarea ref={ref} /> })`,
            code`
import { forwardRef } from "react";
import { observer } from "mobx-react-lite";
const Input = observer(forwardRef(function Input(props, ref) {
  "use no memo";

  return <input ref={ref} />;
}));
export default observer(forwardRef(function Area(props, ref) {
  "use no memo";

  return <textarea ref={ref} />;
}));`
        )
    })

    test("forwardRef applied by reference: the call sites are wrapped", () => {
        expectTransform(
            code`
import { forwardRef } from "react"
function Input(props, ref) { return <input ref={ref} /> }
export default forwardRef(Input)`,
            code`
import { forwardRef } from "react";
import { observer } from "mobx-react-lite";
function Input(props, ref) {
  "use no memo";

  return <input ref={ref} />;
}
export default observer(forwardRef(Input));`
        )
    })

    test("forwardRef result that is observed by reference is not wrapped again", () => {
        expectTransform(
            code`
import { forwardRef } from "react"
import { observer } from "mobx-react-lite"
function Input(props, ref) { return <input ref={ref} /> }
const ForwardedInput = forwardRef(Input)
export default observer(ForwardedInput)`,
            code`
import { forwardRef } from "react";
import { observer } from "mobx-react-lite";
function Input(props, ref) {
  "use no memo";

  return <input ref={ref} />;
}
const ForwardedInput = forwardRef(Input);
export default observer(ForwardedInput);`
        )
    })

    test("memo(Component) becomes observer(Component), which already memoizes", () => {
        expectTransform(
            code`
import { memo } from "react"
const X = memo(() => <div />)
export default memo(function Y() { return <div /> })`,
            code`
import { memo } from "react";
import { observer } from "mobx-react-lite";
const X = observer(function X() {
  "use no memo";

  return <div />;
});
export default observer(function Y() {
  "use no memo";

  return <div />;
});`
        )
    })

    test("memo with a custom comparator keeps memo", () => {
        expectTransform(
            code`
import { memo } from "react"
const X = memo((p) => <div />, areEqual)`,
            code`
import { memo } from "react";
import { observer } from "mobx-react-lite";
const X = memo(observer(function X(p) {
  "use no memo";

  return <div />;
}), areEqual);`
        )
    })

    test("memo(forwardRef(...))", () => {
        expectTransform(
            code`
import { memo, forwardRef } from "react"
const X = memo(forwardRef((p, ref) => <div ref={ref} />))
const Y = memo(forwardRef((p, ref) => <div ref={ref} />), eq)`,
            code`
import { memo, forwardRef } from "react";
import { observer } from "mobx-react-lite";
const X = observer(forwardRef(function X(p, ref) {
  "use no memo";

  return <div ref={ref} />;
}));
const Y = memo(observer(forwardRef(function Y(p, ref) {
  "use no memo";

  return <div ref={ref} />;
})), eq);`
        )
    })

    test("React.memo / React.forwardRef", () => {
        expectTransform(
            code`
import React from "react"
const X = React.memo(() => <div />)
const Y = React.forwardRef((p, ref) => <div />)`,
            code`
import React from "react";
import { observer } from "mobx-react-lite";
const X = observer(function X() {
  "use no memo";

  return <div />;
});
const Y = observer(React.forwardRef(function Y(p, ref) {
  "use no memo";

  return <div />;
}));`
        )
    })
})

describe("hooks", () => {
    test("custom hooks only get the directive", () => {
        expectTransform(
            code`
function useTodos() { const s = useStore(); return s.todos.filter(t => t.done) }
const useCount = () => useStore().count
export const useNothing = () => 1`,
            code`
function useTodos() {
  "use no memo";

  const s = useStore();
  return s.todos.filter(t => t.done);
}
const useCount = () => {
  "use no memo";

  return useStore().count;
};
export const useNothing = () => 1;`
        )
    })

    test("useNoMemoHooks: false", () => {
        expectTransform(
            code`
function A() { return <div /> }
function useA() { return useB() }`,
            code`
import { observer } from "mobx-react-lite";
const A = observer(function A() {
  "use no memo";

  return <div />;
});
function useA() {
  return useB();
}`,
            { options: { observer: { useNoMemoHooks: false } } }
        )
    })
})

describe("functions that are not components", () => {
    test("are left alone", () => {
        const input = code`
function counter() { return <h1 /> }
function Util() { return 1 }
function Obj() { return { a: <div /> } }
function Three(a, b, c) { return <div /> }
class A extends React.Component { render() { return <div /> } }
const Styled = styled(() => <div />)
export default connect(mapState)(function B() { return <div /> })`
        expectTransform(
            input,
            code`
function counter() {
  return <h1 />;
}
function Util() {
  return 1;
}
function Obj() {
  return {
    a: <div />
  };
}
function Three(a, b, c) {
  return <div />;
}
class A extends React.Component {
  render() {
    return <div />;
  }
}
const Styled = styled(() => <div />);
export default connect(mapState)(function B() {
  return <div />;
});`
        )
    })

    test("components React Compiler would compile but that cannot be wrapped only get the directive", () => {
        expectTransform(
            code`
function createPage(store) { function Page() { return <div>{store.x}</div> } return Page }
const routes = { Home: () => <div /> }`,
            code`
function createPage(store) {
  function Page() {
    "use no memo";

    return <div>{store.x}</div>;
  }
  return Page;
}
const routes = {
  Home: () => {
    "use no memo";

    return <div />;
  }
};`
        )
    })
})

describe("directives", () => {
    test("existing opt-out directives are respected and not duplicated", () => {
        expectTransform(
            code`
function A() { "use no memo"; return <div /> }
function B() { "use no forget"; return <div /> }
function C() { "use strict"; return <div /> }`,
            code`
import { observer } from "mobx-react-lite";
const A = observer(function A() {
  "use no memo";

  return <div />;
});
const B = observer(function B() {
  "use no forget";

  return <div />;
});
const C = observer(function C() {
  "use strict";
  "use no memo";

  return <div />;
});`
        )
    })

    test('"use memo" means React Compiler owns the component: it is not wrapped', () => {
        expectTransform(
            code`
function X() { "use memo"; return <div /> }`,
            code`
function X() {
  "use memo";

  return <div />;
}`
        )
    })

    test('"use memo" inside an observer is an error', () => {
        expect(() =>
            transform(code`
import { observer } from "mobx-react-lite"
const X = observer(function X() { "use memo"; return <div /> })`)
        ).toThrow(
            /Component `X` is wrapped in `observer` but also contains the "use memo" directive/
        )
        expect(() =>
            transform(code`
import { observer } from "mobx-react-lite"
function X() { "use memo"; return <div /> }
export default observer(X)`)
        ).toThrow(/Component `X` is wrapped in `observer`/)
    })

    test('module level "use no memo" disables the function level directives', () => {
        expectTransform(
            code`
"use no memo"
function A() { return <div /> }
function useA() { return useB() }`,
            code`
"use no memo";

import { observer } from "mobx-react-lite";
const A = observer(function A() {
  return <div />;
});
function useA() {
  return useB();
}`
        )
    })

    test("useNoMemo: false", () => {
        expectTransform(
            code`
function A() { return <div /> }
function useA() { return useB() }`,
            code`
import { observer } from "mobx-react-lite";
const A = observer(function A() {
  return <div />;
});
function useA() {
  return useB();
}`,
            { options: { observer: { useNoMemo: false } } }
        )
    })
})

describe("observer import", () => {
    test("reuses an existing import, also from mobx-react and under an alias", () => {
        expectTransform(
            code`
import { observer } from "mobx-react"
function A() { return <div /> }`,
            code`
import { observer } from "mobx-react";
const A = observer(function A() {
  "use no memo";

  return <div />;
});`
        )
        expectTransform(
            code`
import { observer as obs } from "mobx-react-lite"
function A() { return <div /> }`,
            code`
import { observer as obs } from "mobx-react-lite";
const A = obs(function A() {
  "use no memo";

  return <div />;
});`
        )
    })

    test("uses a unique name when `observer` is taken", () => {
        expectTransform(
            code`
const observer = new IntersectionObserver(() => {})
function A() { return <div /> }`,
            code`
import { observer as _observer } from "mobx-react-lite";
const observer = new IntersectionObserver(() => {});
const A = _observer(function A() {
  "use no memo";

  return <div />;
});`
        )
    })

    test("adds observer to an existing mobx-react-lite import", () => {
        expectTransform(
            code`
import { Observer } from "mobx-react-lite"
function A() { return <div /> }`,
            code`
import { Observer, observer } from "mobx-react-lite";
const A = observer(function A() {
  "use no memo";

  return <div />;
});`
        )
    })

    test("CommonJS modules use require", () => {
        expectTransform(
            code`
const React = require("react")
function A() { return <div /> }
module.exports = A`,
            code`
const {
  observer
} = require("mobx-react-lite");
const React = require("react");
const A = observer(function A() {
  "use no memo";

  return <div />;
});
module.exports = A;`,
            { sourceType: "script" }
        )
    })

    test("survives TypeScript import elision", () => {
        expectTransform(
            code`
import type { Props } from "./types"
function A(props: Props) { return <div /> }`,
            code`
import { observer } from "mobx-react-lite";
const A = observer(function A(props) {
  "use no memo";

  return <div />;
});`,
            {
                presets: [
                    [
                        require.resolve("@babel/preset-typescript"),
                        { isTSX: true, allExtensions: true }
                    ]
                ]
            }
        )
    })
})

describe("file filtering", () => {
    const input = code`
function A() { return <div /> }`
    const untouched = code`
function A() {
  return <div />;
}`

    test("node_modules are never transformed", () => {
        expectTransform(input, untouched, { filename: "/project/node_modules/lib/A.tsx" })
    })

    test("exclude globs are matched relative to the root", () => {
        expectTransform(input, untouched, {
            options: { exclude: ["src/ui/**"] },
            filename: "/project/src/ui/A.tsx"
        })
        expect(
            transform(input, {
                options: { exclude: ["src/ui/**"] },
                filename: "/project/src/app/A.tsx"
            })
        ).toContain("observer(")
    })

    test("include restricts the transform", () => {
        expectTransform(input, untouched, {
            options: { include: [/src\/components/] },
            filename: "/project/src/ui/A.tsx"
        })
        expect(
            transform(input, {
                options: { include: ["src/ui/**"] },
                filename: "/project/src/ui/A.tsx"
            })
        ).toContain("observer(")
    })

    test("predicates", () => {
        expectTransform(input, untouched, {
            options: { exclude: (filename: string) => filename.endsWith("A.tsx") },
            filename: "/project/src/A.tsx"
        })
    })
})

describe("options", () => {
    test("unknown options are rejected", () => {
        expect(() => transform("const a = 1", { options: { foo: 1 } as any })).toThrow(
            /Unknown option "foo"/
        )
        expect(() =>
            transform("const a = 1", { options: { observer: { foo: 1 } } as any })
        ).toThrow(/Unknown observer option "foo"/)
    })
})

describe("files are only analyzed when they can contain components or hooks", () => {
    test(".ts files with hook calls", () => {
        expectTransform(
            code`
export function useCount(store) { return useSyncExternalStore(store.subscribe, store.get) }`,
            code`
export function useCount(store) {
  "use no memo";

  return useSyncExternalStore(store.subscribe, store.get);
}`,
            { filename: "/project/src/useCount.ts" }
        )
    })

    test("JSX with whitespace after the angle bracket", () => {
        expectTransform(
            code`
export function App() { return < div /> }`,
            code`
import { observer } from "mobx-react-lite";
export const App = observer(function App() {
  "use no memo";

  return <div />;
});`
        )
    })
})

describe("scope information stays correct for later plugins", () => {
    const commonjs = require.resolve("@babel/plugin-transform-modules-commonjs")

    test("the observer import and the wrapped component", () => {
        const output = transform(
            code`
export function App() { return <div>{store.count}</div> }
export function useStore() { return useContext(StoreContext) }`,
            { plugins: [commonjs] }
        )
        expect(output).toContain(
            "const App = exports.App = (0, _mobxReactLite.observer)(function App()"
        )
        expect(output).toContain("exports.useStore = useStore")
    })

    test("the flow import", () => {
        const output = transform(
            code`
import { makeObservable, action } from "mobx"
export class Store {
    constructor() { makeObservable(this, { load: action }) }
    async load() { await api.load() }
}`,
            { plugins: [commonjs] }
        )
        expect(output).toContain("load: _mobx.flow")
        expect(output).toContain("*load()")
    })

    test("observer applied to a shadowing binding does not count for the module level component", () => {
        expectTransform(
            code`
function App() { return <div /> }
function wrap() { const App = () => null; return observer(App) }`,
            code`
import { observer as _observer } from "mobx-react-lite";
const App = _observer(function App() {
  "use no memo";

  return <div />;
});
function wrap() {
  const App = () => null;
  return observer(App);
}`
        )
    })
})
