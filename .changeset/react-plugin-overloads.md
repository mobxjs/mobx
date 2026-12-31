---
"mobx-react-plugin": patch
---

Support components with TypeScript overload signatures. `function Card(props: LinkProps): JSX.Element` was left next to the generated `const Card`, and the Vite dev server failed with "Identifier `Card` has already been declared".
