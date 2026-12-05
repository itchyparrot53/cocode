# Security policy

## Supported versions

CoCode is in public beta. Security fixes go into the latest release and `main`.

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |
| Older   | No        |

## Reporting a vulnerability

Please **don't** open a public issue. Report privately through
[GitHub's private vulnerability reporting](https://github.com/itchyparrot53/cocode/security/advisories/new).

Include what you found, how to reproduce it, and the impact you expect. You'll
get an acknowledgement within a week. This is a best-effort project, so fixes
ship as soon as they reasonably can, and you'll be credited in the advisory
unless you'd rather not be.

## What's in scope

- Getting into a password-protected pad, or reading its text, without the
  password
- Bypassing the password rate limits
- Cross-site scripting, or running code in someone else's browser through a pad
- Crashing the server, or exhausting its memory, from a single client
- Anything that leaks one pad's content into another

## How CoCode protects pads

- **Pad links are the key.** Anyone with a pad's link can edit it unless it has
  a password. Random pad codes are six characters, so lock anything sensitive.
- **Passwords** are stored only as salted argon2 hashes and need `SQLITE_URI`,
  so they survive restarts. Wrong guesses are slowed and capped per pad.
- **Transport:** run CoCode behind HTTPS (see
  [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)) so passwords and pad content are
  encrypted in transit.
- **Browser hardening:** responses carry a strict Content Security Policy, plus
  `nosniff`, frame and referrer protections.
- **No third parties:** the web app loads nothing from other origins.
