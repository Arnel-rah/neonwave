# Auralus

Auralus is a music player and social listening app with a React/TypeScript
frontend and a Rust/Axum API. The frontend runs in the browser or inside a
Tauri 2 desktop shell; the API handles accounts, profiles, scrobbles, playlists,
discover feeds, favorites, and music-service integrations.

## Project layout

- `src/` — React interface (player, library, profiles, social features).
- `src-tauri/` — Tauri 2 native desktop shell and commands.
- `backend/` — Axum API service backed by PostgreSQL.

## Frontend development

Copy `.env.example` to `.env` and point `VITE_API_URL` at the API service
(`http://localhost:8080` by default), then install dependencies and start Vite:

```sh
pnpm install
pnpm dev
```

`pnpm dev` serves the browser preview on `http://localhost:1420`. To run the
desktop shell instead, use `pnpm tauri dev`.

`pnpm build` type-checks and builds the frontend, while `pnpm tauri build`
packages installers for the current operating system. On Linux, Tauri requires
WebKitGTK and librsvg development packages; see the
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

Tagged versions are built on Linux, Windows, and macOS by
`.github/workflows/desktop-release.yml`. Push a version tag such as `v0.1.0`
to create a draft GitHub release containing each platform's installers. Keep
the versions in `package.json`, `src-tauri/tauri.conf.json`, and
`src-tauri/Cargo.toml` in sync before tagging. These initial builds are
unsigned and include Linux `.deb`/AppImage, Windows `.msi`/NSIS, and macOS
universal `.dmg` packages for Intel and Apple Silicon. Signing and notarization
can be configured later with platform certificates and repository secrets.
To retry a failed build for an existing tag, run the workflow manually from
`main` and provide that tag as `release_tag`.

## API service

Copy `backend/.env.example` to `backend/.env`, start PostgreSQL, and run the API:

```sh
cp backend/.env.example backend/.env
docker compose -f backend/docker-compose.yml up -d
cargo run --manifest-path backend/Cargo.toml
```

The API listens on `127.0.0.1:8080` and applies SQLx migrations from
`backend/migrations/` automatically at startup. `GET /healthz` checks the
database connection and `GET /livez` returns `ok`.

Application routes live under `/api/v1` and cover authentication (email/password
and GitHub OAuth), profiles and social features, scrobbles, favorites,
playlists, discover/trends, and Last.fm import/sync. ListenBrainz-compatible
endpoints are exposed at `/1/submit-listens` and `/1/validate-token`. When
`EMAIL_VERIFICATION_ENABLED=true`, email/password registrations must confirm
their address through the link sent by Resend before signing in.

Required configuration: `DATABASE_URL`, `ALLOWED_ORIGIN`, `GITHUB_CLIENT_ID`,
and `GITHUB_CLIENT_SECRET`. Set `LASTFM_API_KEY` to enable Last.fm imports and
sync; without it the frontend shows that Last.fm is not configured.
`LASTFM_API_URL`, `JAMENDO_CLIENT_ID`, `API_BASE_URL`, `COOKIE_SECURE`, `HOST`,
`PORT`, and `RUST_LOG` are optional. See `backend/.env.example` for defaults.

Email verification is disabled by default. Enable it with
`EMAIL_VERIFICATION_ENABLED=true`, which also requires `RESEND_API_KEY` and
`EMAIL_FROM`; `RESEND_API_URL` defaults to `https://api.resend.com/emails`.
Existing email accounts are treated as verified, and GitHub OAuth accounts are
unaffected.

YouTube discovery and audio proxying are disabled by default. Set
`YTDLP_ENABLED=true` to enable them; the backend then runs `yt-dlp` (configurable
with `YTDLP_PATH`, `YTDLP_TIMEOUT_SECONDS`, and `YTDLP_MAX_CONCURRENCY`) and
needs `ffmpeg` plus a JavaScript runtime on `PATH`. The API Docker image
installs those tools only with `--build-arg WITH_YTDLP=true`.

## Checks

Frontend:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Backend, with PostgreSQL available and `DATABASE_URL` set:

```sh
cd backend
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

The workflows in `.github/workflows/` run the same checks in CI.
