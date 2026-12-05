# Releasing CoCode

A checklist for cutting a release. Versions follow
[Semantic Versioning](https://semver.org/).

## Before the first release

- [ ] Push the repository to GitHub and check that the **CI** workflow passes on
      `main`.
- [ ] In **Settings → General**, turn on **Discussions**, and upload
      `docs/brand/readme-hero.webp` as the **Social preview**.
- [ ] In **Settings → Code security**, turn on **Private vulnerability
      reporting** and **Dependabot alerts**.
- [ ] In **Settings → Actions → General**, allow GitHub Actions to read and
      write packages.
- [ ] After the first image is published, set the `cocode` package's visibility
      to **Public** in your GitHub profile's **Packages** tab.
- [ ] Add a description ("Write code together. Self-hosted, real-time, no
      accounts.") and topics such as `collaborative-editing`, `code-editor`,
      `self-hosted`, `rust`, `webassembly`, `monaco-editor`.

## Every release

1. Make sure `main` is green in CI.
2. Update the version in `cocode-server/Cargo.toml`, `cocode-wasm/Cargo.toml`
   and `package.json`.
3. In `CHANGELOG.md`, replace "Unreleased" with today's date and add a link for
   the version.
4. Update `v0.1.0` examples in the README and `docs/DEPLOYMENT.md` if the
   version changed.
5. Commit: `git commit -am "Release v0.1.0"`.
6. Tag and push:

   ```bash
   git tag -a v0.1.0 -m "CoCode v0.1.0"
   git push origin main --tags
   ```

7. The **Publish image** workflow builds `linux/amd64` and `linux/arm64` and
   pushes `ghcr.io/<owner>/cocode` tagged `v0.1.0`, `0.1.0`, `0.1` and `latest`.
   The ARM build runs under emulation and can take a while.
8. Create a GitHub release from the tag, pasting the changelog section as the
   notes.
9. Smoke test the published image:

   ```bash
   COCODE_VERSION=v0.1.0 docker compose -f docker-compose.release.yml up -d
   curl http://localhost:3030/api/health
   ```
