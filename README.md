<div align="center">

<img src="docs/brand/readme-hero.webp" width="100%" alt="CoCode: Coco standing on a code editor where two people are typing, above the headline Write code together. Just share the link." />

![Status](https://img.shields.io/badge/status-public%20beta-c6f36b?style=for-the-badge&labelColor=141417)
![CI](https://img.shields.io/github/actions/workflow/status/itchyparrot53/cocode/ci.yml?branch=main&style=for-the-badge&label=CI&color=c6f36b&labelColor=141417)
![Stars](https://img.shields.io/github/stars/itchyparrot53/cocode?style=for-the-badge&color=c6f36b&labelColor=141417)
![Issues](https://img.shields.io/github/issues/itchyparrot53/cocode?style=for-the-badge&color=c6f36b&labelColor=141417)
![Docker](https://img.shields.io/badge/Docker-ready-c6f36b?style=for-the-badge&labelColor=141417&logo=docker&logoColor=e6e6e6)
![Rust](https://img.shields.io/badge/Rust-server-c6f36b?style=for-the-badge&labelColor=141417&logo=rust&logoColor=e6e6e6)
![Licence](https://img.shields.io/badge/Licence-MIT-c6f36b?style=for-the-badge&labelColor=141417)

</div>

> [!IMPORTANT]
>
> 0.1.0 is a public beta. Pin a release tag for production, and turn on
> `SQLITE_URI` if you want pads to survive restarts.

<a name="what-is-cocode"></a>

## What is CoCode?

This is my take on a shared code pad. Open a pad, send the link, and everyone
edits the same code in real time, with live cursors and names. There are no
accounts and nothing to install.

It's one small Docker container (about 22 MB) and, if you want pads saved, one
SQLite file. There's no Postgres, Redis or third-party service, and the browser
never loads anything from another site.

CoCode is built on Eric Zhang's [Rustpad](https://github.com/ekzhang/rustpad). I
built it with **Opus 5.5** in Claude Code.

<div align="center">
  <a href="docs/video/cocode-explainer.mp4">
    <img src="docs/video/cocode-tour.gif" width="100%" alt="The 34-second CoCode tour: Coco assembles from code glyphs around two cursors, two people type together, and the pad opens on Write code together. Just share the link. Click to watch with sound." />
  </a>
  <p><a href="docs/video/cocode-explainer.mp4">Watch the 34-second tour with sound</a> (MP4, 8.8 MB)</p>
</div>

<a name="why-cocode"></a>

## Why CoCode?

- It runs on your server. Pads, passwords and cursors never touch anyone else's.
- It survives the real world: huge pastes, flaky Wi-Fi, server restarts and
  deploys reconnect without losing work.
- Lock any pad with a password. Only salted hashes are stored, and guessing is
  rate-limited.
- It's fast and small: a Rust server, operational transformation in WebAssembly,
  and the same editor as VS Code.
- It has Coco.

---

<a name="whats-inside"></a>

## What's inside

<div align="center">
  <img src="docs/screenshots/editor-dark.jpg" alt="A pad with two people editing Rust, a collaborator's name tag on their cursor, and the people list" width="100%" />
</div>

- **Real-time pads.** Operational transformation keeps everyone's edits
  consistent, with live cursors, selections and name tags for each person.
- **Resilient sync.** Every reconnect starts from a snapshot, so dropped
  connections and server restarts heal themselves. Oversized pastes are undone
  with a message instead of breaking the session.
- **Passwords.** Lock, change or remove a pad's password from the top bar.
  People already inside are asked for a new password straight away.
- **Collaboration tools.** Follow a collaborator's cursor, download the pad with
  the right file extension, and language detection when you paste code.
- **The editor.** Monaco, the engine behind VS Code, with syntax highlighting
  for 80 languages, served by CoCode itself.
- **Light, dark and mobile.** Dark by default, a matching light theme, and a pad
  menu for phones.
- **Self-hosting.** Docker Compose, published images, health checks, retention,
  security headers and a clean shutdown that saves every pad.

<details>
<summary>More screenshots</summary>

<img src="docs/screenshots/welcome-dark.jpg" alt="The welcome page with Coco, New pad and Join a pad" width="100%" />

<img src="docs/screenshots/editor-light.jpg" alt="The editor in light mode" width="100%" />

<img src="docs/screenshots/lock-dark.jpg" alt="A locked pad asking for its password, with Coco on guard" width="100%" />

<div align="center">
  <img src="docs/screenshots/mobile-welcome.jpg" alt="CoCode on a phone" width="300" />
  <img src="docs/screenshots/mobile-menu.jpg" alt="The pad menu on a phone" width="300" />
</div>

</details>

<a name="meet-coco"></a>

## Meet Coco

<div align="center">
  <img src="docs/brand/coco-moods.svg" alt="Coco's four moods: idle, happy, guard and sleepy" width="100%" />
</div>

Coco is CoCode's mascot, a terminal creature drawn entirely in text: cursor
eyes, a prompt for a mouth, and a live light on his antenna. In the app he
follows your pointer, hops when you click him, guards locked pads and naps while
pads connect. See the [brand kit](docs/brand/BRAND.md).

---

<a name="quick-start"></a>

## Quick start

You need Docker Engine 24+ with Compose. Rust, wasm-pack and Node 24+ are only
needed for development.

### Run the published image

One command, no checkout, with pads saved to a Docker volume:

```bash
docker run -d --name cocode --restart unless-stopped \
  -p 3030:3030 \
  -v cocode-data:/data \
  -e SQLITE_URI=sqlite:///data/cocode.db \
  ghcr.io/itchyparrot53/cocode:edge
```

Open http://localhost:3030 and click **New pad**. The `cocode-data` volume keeps
the SQLite database across restarts and upgrades: `docker rm -f cocode`, then
run the command again with a newer tag.

`edge` follows `main`, `latest` follows the newest release, and a pinned version
such as `:v0.1.0` is what you want in production — a release publishes `v0.1.0`,
`0.1.0`, `0.1` and `latest`. To use Compose instead:

```bash
COCODE_VERSION=v0.1.0 docker compose -f docker-compose.release.yml up -d
```

### Build from source

```bash
git clone https://github.com/itchyparrot53/cocode.git
cd cocode
cp .env.example .env   # optional
docker compose up -d --build
```

Pads are saved to the `cocode-data` volume. For production, put CoCode behind
HTTPS and see the [deployment guide](docs/DEPLOYMENT.md).

---

<a name="configuration"></a>

<details id="configuration">
<summary><strong>Configuration</strong></summary>

Every setting is optional. Start from `.env.example`:

| Variable         | Default                            | Why it matters                                                         |
| ---------------- | ---------------------------------- | ---------------------------------------------------------------------- |
| `SQLITE_URI`     | unset (Compose: `/data/cocode.db`) | Saves pads across restarts and enables passwords.                      |
| `PORT`           | `3030`                             | Port the server listens on.                                            |
| `EXPIRY_DAYS`    | `1`                                | Days an idle pad stays in memory after everyone leaves.                |
| `RETENTION_DAYS` | `0`                                | Delete saved pads unedited for this many days. `0` keeps them forever. |
| `MAX_DOC_CHARS`  | `1048576`                          | Largest pad, in characters. Bigger pastes are undone with a message.   |
| `MAX_DOCUMENTS`  | `10000`                            | Most pads in memory at once. New pads are refused beyond this.         |
| `RUST_LOG`       | `info`                             | Log level: `error`, `warn`, `info`, `debug` or `trace`.                |

Reverse proxies, backups, health checks and upgrades are in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

</details>

<a name="architecture"></a>

<details id="architecture">
<summary><strong>Architecture</strong></summary>

```text
Browser
  React 18 · Vite · Chakra UI · Monaco · WebAssembly OT
        │  WebSocket per pad (JSON)
        ▼
Rust server
  warp · tokio · operational transformation · argon2
        │
        ├── in-memory pads       text, history, cursors, presence
        └── /data/cocode.db      optional SQLite (WAL): pads and password hashes
```

| Path             | What lives there                                                          |
| ---------------- | ------------------------------------------------------------------------- |
| `cocode-server/` | Rust server: sync, operational transformation, passwords, SQLite, cleanup |
| `cocode-wasm/`   | Text-operation logic compiled to WebAssembly for the browser              |
| `src/`           | React app: welcome page, editor, sync client and Coco                     |
| `scripts/`       | Brand asset generator                                                     |
| `docs/`          | Architecture, deployment, brand kit and screenshots                       |

Each pad keeps its text and recent history in memory. Clients send operations
tagged with the revision they're based on, and the server transforms them
against anything newer before broadcasting. Every connection starts from a full
snapshot, which is what makes reconnects and restarts safe.

The full protocol is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

</details>

<details id="development">
<summary><strong>Development and testing</strong></summary>

```bash
git clone https://github.com/itchyparrot53/cocode.git
cd cocode
make setup
```

Then run `make server` and `make web` in two terminals, and open
http://localhost:5173. Vite proxies `/api` to the Rust server on port 3030.

| Command         | What it does                                                    |
| --------------- | --------------------------------------------------------------- |
| `make setup`    | Build the WebAssembly packages and install npm dependencies     |
| `make server`   | Run the Rust server                                             |
| `make web`      | Run the Vite dev server                                         |
| `make test`     | Rust integration tests and the Vitest suite                     |
| `make lint`     | `clippy` with warnings as errors, and the TypeScript type-check |
| `make fmt`      | Format Rust and TypeScript                                      |
| `make check`    | Everything CI runs                                              |
| `npm run brand` | Regenerate the brand SVGs from Coco's renderer                  |

CI runs formatting, lint, tests, dependency audits and a Docker build on every
pull request.

</details>

<a name="self-hosting"></a>

<details id="self-hosting">
<summary><strong>Self-hosting and upgrades</strong></summary>

- HTTPS with Caddy or nginx, backups, health checks and upgrades are in the
  [deployment guide](docs/DEPLOYMENT.md).
- `GET /api/health` returns the version and database status for load balancers
  and orchestrators.
- Every response carries a strict Content Security Policy and hardening headers.
- Shutdown (`docker compose stop`) saves every open pad first.

The published image is `ghcr.io/itchyparrot53/cocode` for `linux/amd64` and
`linux/arm64`. Pin a version in production; `latest` follows the newest release
and `edge` follows `main`.

```bash
COCODE_VERSION=v0.1.0 docker compose -f docker-compose.release.yml up -d
```

To upgrade from source:

```bash
git fetch --tags
git checkout v0.1.0
docker compose up -d --build
```

</details>

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Brand kit](docs/brand/BRAND.md)
- [Releasing](docs/RELEASING.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Changelog](CHANGELOG.md)

---

<a name="support"></a>

## Support

Questions and setup help go to
[GitHub Discussions](https://github.com/itchyparrot53/cocode/discussions). Bugs
and feature requests go to
[GitHub Issues](https://github.com/itchyparrot53/cocode/issues). Vulnerabilities
go through the private advisory in [SECURITY.md](SECURITY.md).

CoCode is maintained on a best-effort basis. There is no SLA, hosted support or
guaranteed response time for the public beta.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and
follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Licence

MIT. See [LICENSE](LICENSE).

CoCode is built on [Rustpad](https://github.com/ekzhang/rustpad) by Eric Zhang,
also MIT licensed.
