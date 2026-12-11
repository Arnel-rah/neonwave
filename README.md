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

## API service

The Axum API is a separate Rust service in `backend/`; the existing `src-tauri/`
backend remains responsible for native desktop commands.

Copy `backend/.env.example` to `backend/.env`, then start PostgreSQL and the API:

```sh
cp backend/.env.example backend/.env
docker compose -f backend/docker-compose.yml up -d
cargo run --manifest-path backend/Cargo.toml
```

The API listens on `127.0.0.1:8080`. `GET /healthz` checks the database
connection and returns the service status.

The API currently provides the database-backed `/healthz` route. Authentication
and application routes for tracks and listening history remain to be implemented.
