# NEON//WAVE

Desktop audio-player UI built with Tauri 2, React, and TypeScript. The native
Rust backend exposes Tauri commands; the responsive interface lives in `src/`.

## Development

Install frontend dependencies with pnpm, then run the desktop app:

```sh
pnpm install
pnpm tauri dev
```

`pnpm dev` runs the frontend in a browser preview. `pnpm build` type-checks and
builds the frontend; `pnpm tauri build` packages the desktop application.

On Linux, Tauri requires WebKitGTK and librsvg development packages. See the
[Tauri Linux prerequisites](https://v2.tauri.app/start/prerequisites/).
