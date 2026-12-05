# CoCode

```
                        *  :*
                      . *:. *:.
                        *@@*:**
                      :*.**::.
                         . :
                        .:
                        =
             : =-=:..-...=--=--.
            =-;%x%%%%%x%x%xxx%xx*}-
         + =>%#%%%xxxxx#@%xx)(xxx%x}: +
          :(##%x/    .xxxx.    .x%xx==:
          :/#@%x:    -x%%;.    .*<%x/=
          .{%##x:    .>%x<.    ={>%>*.
          -(x%%{:    (xxxx=    =;{%<{.
          :(%##x>-..[;(]xx;[=.(+}%x*[:.
         +->x%##%%x<-      :)}<x%xx+>-
           -[]%%%#x>/.[==:=]][%xxx<{:
           :+:=<>(xx*;x)[<(>+/>{=]-
              .;xx+/-:    :->}=<>-
              :[x(x*.     +:*;)(;-
               ..-= ........ .::
            ......:::::::::: :......
```

Meet **Coco**, our mascot: a little terminal creature with cursor eyes and a
prompt for a mouth. On the site, Coco blinks, breathes and watches your pointer.

**CoCode** is a collaborative code editor for the browser. Open a pad, share the
link, and everyone edits the same code in real time, with no account needed.

CoCode is built on [Rustpad](https://github.com/ekzhang/rustpad) by Eric Zhang
(MIT licensed). The server is written in Rust using
[warp](https://github.com/seanmonstar/warp) and the
[operational-transform](https://github.com/spebern/operational-transform-rs)
library. Text operation logic is compiled to WebAssembly with
[wasm-bindgen](https://github.com/rustwasm/wasm-bindgen) and runs in the
browser. The frontend is TypeScript and React, using
[Monaco](https://github.com/microsoft/monaco-editor), the editor that powers VS
Code.

Clients talk to a central server over WebSocket. Documents are kept in memory
and, if `SQLITE_URI` is set, saved to SQLite so they survive restarts.

## Development setup

To run this application, you need to install Rust, `wasm-pack`, and Node.js.
Then, build the WebAssembly portion of the app:

```
wasm-pack build cocode-wasm
```

When that is complete, you can install dependencies for the frontend React
application:

```
npm install
```

Next, compile and run the backend web server:

```
cargo run
```

While the backend is running, open another shell and run the following command
to start the frontend portion.

```
npm run dev
```

This command will open a browser window to `http://localhost:5173`, with hot
reloading on changes.

## Testing

To run integration tests for the server, use the standard `cargo test` command.
For the WebAssembly component, you can run tests in a headless browser with

```
wasm-pack test --chrome --headless cocode-wasm
```

The frontend tests (the sync client, language detection, pad links and Coco)
run in Node, so they use a Node build of the WebAssembly module:

```
wasm-pack build cocode-wasm --target nodejs --out-dir pkg-node
npm test
```

## Configuration

Although the default behavior of CoCode is to store documents solely in memory
and collect garbage after 24 hours of inactivity (counted from when the last
user leaves), this can be configured by
setting the appropriate variables. The application server looks for the
following environment variables on startup:

- `EXPIRY_DAYS`: An integer corresponding to the number of days that inactive
  documents are kept in memory before being garbage collected by the server
  (default 1 day).
- `SQLITE_URI`: A SQLite connection string used for persistence. If provided,
  CoCode will snapshot document contents to a local file, which enables them to
  be retained between server restarts and after their in-memory data structures
  expire. (When deploying a Docker container, this should point to the path of a
  mounted volume.)
- `MAX_DOC_CHARS`: Maximum document length in characters (default 1048576).
  Larger pastes are undone in the editor with a message instead of being sent.
- `MAX_DOCUMENTS`: Maximum number of documents held in memory at once (default
  10000). New documents are refused beyond this; existing ones still open.
- `RETENTION_DAYS`: With `SQLITE_URI` set, delete saved pads that haven't been
  edited for this many days (default 0, which keeps them forever). Pads open
  in the server are never deleted.
- Password protection: anyone in a pad can lock it with a password from the
  top bar. Passwords are stored as salted argon2 hashes and need `SQLITE_URI`
  to be set (otherwise the option explains it is unavailable). Locked pads'
  raw text at `/api/text/<id>` needs the password in an `X-CoCode-Password`
  header.
- `PORT`: Which local port to listen for HTTP connections on (defaults to 3030).
- `RUST_LOG`: Directives that control application logging, see the
  [env_logger](https://docs.rs/env_logger/#enabling-logging) docs for more
  information.

## Deployment

CoCode ships as a single small Docker image built from the `Dockerfile` in
this repository:

```
docker build -t cocode .
docker run --rm -dp 3030:3030 cocode
```

Then open `http://localhost:3030`. To keep documents across restarts, mount a
volume and set `SQLITE_URI`, for example
`-v cocode-data:/data -e SQLITE_URI=sqlite:///data/cocode.db`.

<sup>
All code is licensed under the <a href="LICENSE">MIT license</a>.
</sup>
