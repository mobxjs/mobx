---
"mobx-react-plugin": patch
---

The Vite plugin skips JSON and style files when `include` matches them. With `include: ["src/**"]` it parsed them as JavaScript, so a translation file with `"Hello <b>world</b>"` failed the build.
