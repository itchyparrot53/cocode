# Deployment

CoCode is a single small container (about 22 MB) with no external services. Pads
are kept in memory and, if you set `SQLITE_URI`, saved to one SQLite file.

## Docker Compose (recommended)

```bash
git clone https://github.com/itchyparrot53/cocode.git
cd cocode
cp .env.example .env      # optional
docker compose up -d --build
```

Open http://localhost:3030. Pads are saved to the `cocode-data` volume at
`/data/cocode.db`.

To run a published image instead of building, pin a version:

```bash
COCODE_VERSION=v0.1.0 docker compose -f docker-compose.release.yml up -d
```

Images are published to `ghcr.io/itchyparrot53/cocode` for `linux/amd64` and
`linux/arm64`. `latest` follows the newest release and `edge` follows `main`.

## Plain Docker

```bash
docker run -d --name cocode -p 3030:3030 \
  -v cocode-data:/data -e SQLITE_URI=sqlite:///data/cocode.db \
  ghcr.io/itchyparrot53/cocode:edge
```

Swap `edge` for a pinned release tag such as `v0.1.0` in production. Without
`SQLITE_URI`, pads live only in memory and passwords are unavailable.

## Configuration

| Variable         | Default   | What it does                                                          |
| ---------------- | --------- | --------------------------------------------------------------------- |
| `PORT`           | `3030`    | Port the server listens on                                            |
| `SQLITE_URI`     | unset     | Save pads to SQLite and enable passwords                              |
| `EXPIRY_DAYS`    | `1`       | Days an idle pad stays in memory after everyone leaves                |
| `RETENTION_DAYS` | `0`       | Delete saved pads unedited for this many days; `0` keeps them forever |
| `MAX_DOC_CHARS`  | `1048576` | Largest pad, in characters                                            |
| `MAX_DOCUMENTS`  | `10000`   | Most pads in memory at once                                           |
| `RUST_LOG`       | unset     | Log level, e.g. `info`                                                |

## HTTPS

Put CoCode behind a reverse proxy that terminates TLS and passes WebSocket
upgrades. Passwords and pad text travel over the connection, so always use HTTPS
in production.

**Caddy** gets certificates automatically:

```caddyfile
cocode.example.com {
    reverse_proxy localhost:3030
}
```

**nginx:**

```nginx
server {
    listen 443 ssl;
    server_name cocode.example.com;
    # ssl_certificate and ssl_certificate_key here

    location / {
        proxy_pass http://127.0.0.1:3030;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 1h;
    }
}
```

The server pings each browser every 25 seconds, so idle connections survive
proxies with short timeouts.

## Health checks

`GET /api/health` returns `200` with the version and database status, or `503`
if the database stops answering. Point your load balancer, Fly.io or Kubernetes
probe at it.

## Backups

All saved data is one SQLite file in WAL mode. For a consistent copy while
CoCode runs, use SQLite's backup command from the host:

```bash
docker run --rm -v cocode-data:/data alpine \
  sh -c "apk add -q sqlite && sqlite3 /data/cocode.db '.backup /data/backup.db'"
```

Or stop the container (`docker compose stop`) and copy the volume. Shutdown
saves every open pad first.

## Upgrades

```bash
git pull
docker compose up -d --build
```

Database migrations run automatically on start. Read
[CHANGELOG.md](../CHANGELOG.md) before upgrading across versions, and back up
first.
