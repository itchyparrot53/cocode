FROM rust:alpine AS backend
WORKDIR /home/rust/src
RUN apk --no-cache add musl-dev openssl-dev
COPY . .
RUN cargo test --release
RUN cargo build --release

# The WebAssembly and frontend output is the same for every platform, so build
# them natively on the build machine instead of under emulation. Debian 13
# provides the glibc that recent wasm-bindgen releases need.
FROM --platform=$BUILDPLATFORM rust:1-trixie AS wasm
WORKDIR /home/rust/src
RUN rustup target add wasm32-unknown-unknown
RUN curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh
COPY . .
RUN wasm-pack build cocode-wasm

FROM --platform=$BUILDPLATFORM node:lts-alpine AS frontend
WORKDIR /usr/src/app
COPY package.json package-lock.json ./
COPY --from=wasm /home/rust/src/cocode-wasm/pkg cocode-wasm/pkg
RUN npm ci
COPY . .
ARG GITHUB_SHA
ENV VITE_SHA=${GITHUB_SHA}
RUN npm run check
RUN npm run build

FROM scratch
COPY --from=frontend /usr/src/app/dist dist
COPY --from=backend /home/rust/src/target/release/cocode-server .
USER 1000:1000
CMD [ "./cocode-server" ]
