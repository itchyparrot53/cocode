# Contributing to CoCode

Thanks for helping. CoCode is small on purpose, so the best contributions are
focused: a bug fix, a clear improvement, or a feature that fits "open a pad,
share the link, code together".

## Before you start

- **Bugs:** open an
  [issue](https://github.com/itchyparrot53/cocode/issues/new/choose) with steps
  to reproduce.
- **Features:** open an issue or a
  [discussion](https://github.com/itchyparrot53/cocode/discussions) first, so we
  can agree on the approach before you write code.
- **Security problems:** don't open an issue. Follow [SECURITY.md](SECURITY.md).

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up

You need [Rust](https://rustup.rs) (stable),
[wasm-pack](https://rustwasm.github.io/wasm-pack/installer/) and
[Node.js](https://nodejs.org) 24 or newer.

```bash
git clone https://github.com/itchyparrot53/cocode.git
cd cocode
make setup   # builds the WebAssembly packages and installs npm dependencies
```

Then run the server and the web app in two terminals:

```bash
make server  # Rust server on http://localhost:3030
make web     # Vite dev server on http://localhost:5173, proxying /api
```

Open http://localhost:5173.

## How the code is laid out

| Path             | What lives there                                                           |
| ---------------- | -------------------------------------------------------------------------- |
| `cocode-server/` | Rust server: WebSocket sync, operational transformation, passwords, SQLite |
| `cocode-wasm/`   | Rust text-operation logic compiled to WebAssembly for the browser          |
| `src/`           | React app: welcome page, editor, sync client (`cocode.ts`), Coco           |
| `docs/`          | Architecture, deployment and the brand kit                                 |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains the sync protocol. Read it
before changing `pad.rs` or `cocode.ts`.

## Checks

`make check` runs everything CI runs:

| Command      | What it does                                      |
| ------------ | ------------------------------------------------- |
| `make fmt`   | Format Rust and TypeScript                        |
| `make lint`  | `cargo clippy` with warnings as errors, and `tsc` |
| `make test`  | Rust tests and the Vitest suite                   |
| `make build` | Production web build                              |
| `make check` | All of the above, without changing files          |

Changes to the sync protocol need tests on both sides: integration tests in
`cocode-server/tests/` and client tests in `src/cocode.test.ts`.

## Pull requests

- Keep each pull request to one change.
- Add or update tests for behaviour changes.
- Update the README, docs or [CHANGELOG.md](CHANGELOG.md) if users will notice.
- Include a screenshot for visible UI changes, in light and dark mode.
- Write commit messages that say what changed and why.

## Style

- Rust: `rustfmt` and `clippy` defaults.
- TypeScript: Prettier, with the theme tokens in `src/theme.ts` instead of
  hard-coded colours.
- UI copy: sentence case, plain words, no exclamation marks.
- Brand: follow [docs/brand/BRAND.md](docs/brand/BRAND.md) for colour, type and
  Coco.

Maintainers cut releases with [docs/RELEASING.md](docs/RELEASING.md).

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
