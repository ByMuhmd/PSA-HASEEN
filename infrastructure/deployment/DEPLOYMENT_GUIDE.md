# Production Deployment Guide (Client-Only)

The production app is a static, client-only React + Vite SPA. There is no
backend service: strength analysis runs locally in the browser (zxcvbn +
pattern detectors) and breach lookup uses the HIBP k-anonymity range API
(only the first 5 SHA-1 hex characters leave the browser).

## Option A: Vercel (recommended)

1. On [Vercel](https://vercel.com), import the GitHub repository.
2. Set **Root Directory** to `apps/frontend`.
3. Deploy. No environment variables are required.

## Option B: Single-Command Docker Compose (VPS / Local Production)

From `infrastructure/docker/`:
```bash
docker compose up --build -d
```
- Serves the static app (Nginx + SPA) on `http://localhost:8080`.
- Put TLS/HTTPS (Caddy, Nginx + Certbot, or Cloudflare Tunnel) in front of port `8080` when exposing to the public internet.

## Research (not deployed)

The ML classifier (HistGradientBoosting) lives only under
`research/ml-baseline/` for offline benchmarking. It is not imported by the
app, not built into any image, and not run by CI on the production path. See
`research/ml-baseline/README.md`.
