<div align="center">

<img src="docs/brand/readme-hero.webp" width="100%" alt="CoCode: Coco standing on a code editor where two people are typing, above the headline Write code together. Just share the link." />

![Status](https://img.shields.io/badge/status-public%20beta-c6f36b?style=for-the-badge&labelColor=141417)
![CI](https://img.shields.io/github/actions/workflow/status/itchyparrot53/cocode/ci.yml?branch=main&style=for-the-badge&label=CI&color=c6f36b&labelColor=141417)
![Stars](https://img.shields.io/github/stars/itchyparrot53/cocode?style=for-the-badge&color=c6f36b&labelColor=141417)
![Docker](https://img.shields.io/badge/Docker-ready-c6f36b?style=for-the-badge&labelColor=141417&logo=docker&logoColor=e6e6e6)
![Licence](https://img.shields.io/badge/Licence-MIT-c6f36b?style=for-the-badge&labelColor=141417)

**[Website](https://itchyparrot53.github.io/cocode/)** ·
**[Quick start](#quick-start)** · **[Deployment guide](docs/DEPLOYMENT.md)**

</div>

## What is CoCode?

A code pad you run on your own server. Open a pad, send the link, and you're
coding together in seconds. No accounts, nothing to install, and your code stays
on your server.

<div align="center">
  <a href="docs/video/cocode-explainer.mp4">
    <img src="docs/video/cocode-tour.gif" width="100%" alt="The 34-second CoCode tour: Coco assembles from code glyphs, two people type together, and the pad opens on Write code together. Just share the link. Click to watch with sound." />
  </a>
  <p><a href="docs/video/cocode-explainer.mp4">Watch the 34-second tour with sound</a></p>
</div>

## Quick start

```bash
docker run -d --name cocode -p 3030:3030 \
  -v cocode-data:/data -e SQLITE_URI=sqlite:///data/cocode.db \
  ghcr.io/itchyparrot53/cocode:edge
```

Open http://localhost:3030 and click **New pad**. That's it.

## Why CoCode?

- **Live.** Every cursor, selection and keystroke, as it happens.
- **Private.** Your server, your pads. No analytics, no third parties.
- **Resilient.** Flaky Wi-Fi, restarts and huge pastes don't lose work.
- **Lockable.** Add a password to any pad in one click.
- **Familiar.** The editor from VS Code, with 80 languages.
- **Tiny.** One 22 MB container and an optional SQLite file.

<div align="center">
  <img src="docs/screenshots/editor-dark.jpg" alt="A pad with two people editing Rust, a collaborator's name tag on their cursor, and the people list" width="100%" />
</div>

<details>
<summary><strong>More screenshots</strong></summary>

<img src="docs/screenshots/welcome-dark.jpg" alt="The welcome page with Coco, New pad and Join a pad" width="100%" />
<img src="docs/screenshots/editor-light.jpg" alt="The editor in light mode" width="100%" />
<img src="docs/screenshots/lock-dark.jpg" alt="A locked pad asking for its password, with Coco on guard" width="100%" />

<div align="center">
  <img src="docs/screenshots/mobile-welcome.jpg" alt="CoCode on a phone" width="300" />
  <img src="docs/screenshots/mobile-menu.jpg" alt="The pad menu on a phone" width="300" />
</div>

</details>

## Meet Coco

<div align="center">
  <img src="docs/brand/coco-moods.svg" alt="Coco's four moods: idle, happy, guard and sleepy" width="100%" />
</div>

CoCode's mascot, drawn entirely in text. He follows your pointer, guards locked
pads and naps while they connect.

---

<details>
<summary><strong>Running it properly</strong></summary>

Pin a version in production (`:v0.1.0`). `edge` follows `main` and `latest`
follows the newest release. Images are built for amd64 and arm64.

With Compose:

```bash
COCODE_VERSION=v0.1.0 docker compose -f docker-compose.release.yml up -d
```

From source:

```bash
git clone https://github.com/itchyparrot53/cocode.git && cd cocode
docker compose up -d --build
```

Put it behind HTTPS before sharing links. The
[deployment guide](docs/DEPLOYMENT.md) covers Caddy, nginx, backups and
upgrades.

</details>

<details>
<summary><strong>Settings</strong></summary>

All optional. Copy `.env.example` to `.env`.

| Variable         | Default   | What it does                                       |
| ---------------- | --------- | -------------------------------------------------- |
| `SQLITE_URI`     | unset     | Saves pads across restarts. Needed for passwords.  |
| `PORT`           | `3030`    | Port to listen on.                                 |
| `EXPIRY_DAYS`    | `1`       | Days an idle pad stays in memory.                  |
| `RETENTION_DAYS` | `0`       | Delete saved pads unedited this long. `0` = never. |
| `MAX_DOC_CHARS`  | `1048576` | Largest pad, in characters.                        |
| `MAX_DOCUMENTS`  | `10000`   | Most pads in memory at once.                       |
| `RUST_LOG`       | `info`    | Log level.                                         |

</details>

<details id="development">
<summary><strong>Development</strong></summary>

```bash
make setup    # WebAssembly packages and npm dependencies
make server   # Rust server on :3030
make web      # Vite on :5173, proxying /api to the server
make check    # everything CI runs
```

A Rust server (warp, tokio) and a React app (Monaco), kept in sync by
operational transformation compiled to WebAssembly. How it works is in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

</details>

---

**Help:** [Discussions](https://github.com/itchyparrot53/cocode/discussions) ·
**Bugs:** [Issues](https://github.com/itchyparrot53/cocode/issues) ·
**Security:** [SECURITY.md](SECURITY.md) · **Contributing:**
[CONTRIBUTING.md](CONTRIBUTING.md) · **Changes:** [CHANGELOG.md](CHANGELOG.md)

Built with **Opus 5.5** in Claude Code. A public beta, maintained on a
best-effort basis.

## Licence

MIT. See [LICENSE](LICENSE). CoCode began as a fork of
[Rustpad](https://github.com/ekzhang/rustpad) by Eric Zhang, whose copyright
notice is kept there.
