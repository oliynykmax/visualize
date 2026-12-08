# Deploy the Visualize API

The Cloudflare Worker owns the public hostname. It serves discovery, docs, and validation, and forwards image requests over HTTPS to the Bun origin. The origin listens on loopback and accepts the Worker's bearer token.

## Set up the origin

Run these commands from `cli/`. Build on a machine that matches the origin's OS and architecture.

```sh
bun install --frozen-lockfile
bun run build:origin
```

Install `dist/visualize-origin` at `/opt/visualize/visualize-origin` on the host. Install [the systemd unit](visualize-origin.service) in `/etc/systemd/system/`. Save the SHA-256 digest of the token, without a trailing newline in the input to the hash, to `/etc/visualize/render-token-sha256` with root-only permissions. Enable and start `visualize-origin.service`.

Import [the Caddy snippet](caddy-render.caddyfile) inside an HTTPS site block on the origin. Validate and reload Caddy. A request to `/visualize/render` without the token should return HTTP 401.

## Deploy the Worker

Store the same token in the Worker's `RENDER_TOKEN` secret. Set `RENDER_ORIGIN` to the origin's HTTPS URL including `/visualize/render`. Use `wrangler secret put` with the values piped from the secret store. Use an authenticated Wrangler session in the account that owns `oliinyk.dev`.

```sh
bun run deploy:worker
bun run smoke:worker https://vis.oliinyk.dev
```

For renderer updates, build `dist/visualize-origin` again, replace the binary on the origin, and restart the service. When a change touches shared templates or validation, deploy the Worker and origin from the same commit.
