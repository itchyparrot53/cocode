# Changelog

All notable changes to CoCode are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-06

The first CoCode release.

### Added

- Welcome page with New pad, opening a pad by name or link (it says whether the
  pad is new, in use or locked), and recent pads. New pad shows the link it will
  open, and pad links read like `20261206sun-async-kernel`.
- A command palette on ⌘K / Ctrl K, on the welcome page and in a pad: copy the
  link, switch language, follow someone, download, recent pads and more.
- Password-protected pads: salted argon2 hashes, a lock screen,
  re-authentication when the password changes, rate-limited guesses, and
  protection on `/api/text`.
- Coco, the ASCII mascot: lit, animated and interactive, with moods for the
  welcome page, lock screen, loading and empty pads, and a live field of code
  glyphs behind him. In a pad he sits in the sidebar and says what's happening:
  who joined, reconnecting, locked.
- Name labels on collaborators' cursors, Follow mode, file download, language
  detection on paste, and a "saves automatically" hint for Cmd/Ctrl+S.
- Mobile pad menu with every sidebar control.
- `RETENTION_DAYS` for deleting saved pads that haven't been edited.
- `/api/health` for load balancers and orchestrators.
- Docker Compose files, `.env.example`, multi-architecture images on GitHub
  Container Registry, and a Makefile.
- Frontend test suite (Vitest) for the sync client, and CI for formatting, lint,
  tests, audits and builds.
- Contributing guide, Code of Conduct, security policy, architecture and
  deployment docs, and a brand kit.
- A landing site at https://itchyparrot53.github.io/cocode/, with an interactive
  Coco.
- A 34-second explainer video built with Remotion from the brand kit, in
  `docs/video`, with its source in `video/`.

### Changed

- New name, design and dark-by-default theme, with Geist type and a lime accent.
- Large pastes are undone with a message instead of dropping the connection.
- Every connection starts from a full snapshot, so clients recover from server
  restarts and restore pads the server lost.
- Operation history is compacted, keeping memory bounded and joins fast.
- The editor (Monaco) is bundled and served by CoCode instead of a third-party
  CDN, and loads only when a pad opens.
- Pads with someone connected never expire; shutdown saves every pad first.
- Dependencies upgraded (warp 0.4, sqlx 0.9, dashmap 6) with no known
  vulnerabilities.

### Security

- Content Security Policy and hardening headers on every response.
- Fixed RUSTSEC-2026-0258 (h2) and RUSTSEC-2026-0459 (SQLite) by upgrading.

[0.1.0]: https://github.com/itchyparrot53/cocode/releases/tag/v0.1.0
