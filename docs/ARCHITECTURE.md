# Architecture

CoCode is one Rust server and one React app. The server holds each pad in
memory, merges everyone's edits with operational transformation (OT), and
optionally saves pads to SQLite. Browsers talk to it over a WebSocket per pad.

```text
Browser (React + Monaco)
  src/cocode.ts       sync client: local edits -> operations, remote ops -> editor
  cocode-wasm         OT operations compiled from Rust to WebAssembly
        |  WebSocket  /api/socket/<pad>   (JSON messages)
        v
Rust server (warp + tokio)
  cocode-server/src/pad.rs       one Pad per open pad: text, history, presence
  cocode-server/src/lib.rs       routes, pad registry, cleanup, retention
  cocode-server/src/auth.rs      argon2 password hashing and rate limits
  cocode-server/src/database.rs  SQLite persistence (optional)
```

## Pads and revisions

Each pad has a text and a **revision**: the number of operations applied since
it was created. The server keeps recent operations so clients that fall slightly
behind can catch up. Older operations are compacted away (`max_history_ops` and
`max_history_bytes`), and clients behind that point get a full snapshot instead.

## Connection lifecycle

```text
client                                   server
  |----------- WebSocket open ------------>|
  |<---------- Identity(id) ---------------|
  |<---------- Config { limits } ----------|
  |<---------- AuthRequired ---------------|  only if the pad is locked
  |----------- Auth(password) ------------>|  until correct
  |<---------- Snapshot { revision, text }-|
  |<---------- Language, UserInfo, UserCursor, Locked
  |                                        |
  |----------- Edit { revision, op } ----->|  local change
  |<---------- History { start, ops } -----|  everyone's changes, including our ack
```

Every connection starts from a **snapshot**, not a replay of history. The client
reconciles the snapshot with any edits it hadn't had acknowledged:

| Situation                                 | What the client does                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------- |
| Snapshot equals local text                | Nothing to do                                                             |
| Server has the text we last saw           | Resend pending edits                                                      |
| Server already applied our in-flight edit | Send only what came after it                                              |
| Server never saw the pad (revision 0)     | Restore it with a `restore` edit, accepted only if the pad is still empty |
| Anything else                             | Take the server's copy, and offer the local copy to the user              |

This is what makes server restarts and dropped connections safe without a page
refresh.

## Messages

Client to server:

| Message                                  | Meaning                             |
| ---------------------------------------- | ----------------------------------- |
| `Edit { revision, operation, restore? }` | An OT operation based on `revision` |
| `SetLanguage(name)`                      | Syntax highlighting for everyone    |
| `ClientInfo { name, hue }`               | Display name and cursor colour      |
| `CursorData { cursors, selections }`     | Positions in Unicode code points    |
| `Auth(password)`                         | Answer to `AuthRequired`            |
| `SetPassword(password or null)`          | Lock, change or unlock the pad      |

Server to client:

| Message                                                         | Meaning                                                              |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| `Identity(id)`                                                  | This connection's user id                                            |
| `Config { max_doc_chars, passwords, persistent, keep_days }`    | Limits and features                                                  |
| `AuthRequired`, `AuthFailed(reason)`                            | Password prompt and failures                                         |
| `Snapshot { revision, text }`                                   | Full text; later `History` starts at `revision`                      |
| `History { start, operations }`                                 | Operations in order, tagged with their author                        |
| `Reject(reason)`                                                | The last edit was dropped (too large, invalid); a `Snapshot` follows |
| `Language`, `UserInfo`, `UserCursor`, `Locked`, `PasswordError` | Presence and settings                                                |

Positions and lengths are Unicode code points, not UTF-16 units, so emoji work
identically in Rust and JavaScript.

## Passwords

A pad's password is stored as a salted argon2 hash in SQLite, and only takes
effect once saved, so it survives restarts. That's why passwords need
`SQLITE_URI`. Setting a new password bumps the pad's **auth epoch**: every other
connection is asked to authenticate again before it sees anything more. Wrong
guesses are slowed by a pause, capped per pad per minute, and capped per
connection, and at most four argon2 hashes run at once to bound memory.

## Persistence and cleanup

With `SQLITE_URI` set, each open pad is saved every few seconds when it changes,
and every pad is saved on shutdown. An hourly cleaner removes pads from memory
once nobody is connected and they've been idle for `EXPIRY_DAYS`, and, if
`RETENTION_DAYS` is set, deletes saved pads that haven't been edited for that
long. Pads currently open are never deleted.

## The web app

- `src/App.tsx` shows the welcome page (`src/Home.tsx`) at `/`, and a pad at
  `/#<id>`. The pad screen, Monaco and the WebAssembly load lazily.
- `src/cocode.ts` is the sync client. It is UI-independent and tested in
  `src/cocode.test.ts` against fake sockets and a fake editor.
- `src/mascot/coco.ts` renders Coco from a signed distance field; `Mascot.tsx`
  animates it on a canvas.
- Colours, type and components come from `src/theme.ts`. See the
  [brand kit](brand/BRAND.md).
