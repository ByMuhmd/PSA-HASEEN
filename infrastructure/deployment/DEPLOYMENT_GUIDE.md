# Production Deployment Guide (Full Stack)

## Option A: Cloud Hosting (Render + Vercel)

### 1. Deploy Backend (`FastAPI + ML`) on Render
1. Push this repository to GitHub (make sure `ml/models/exports/password_strength_model.joblib` and `leaked_passwords.txt.gz` are included).
2. On [Render](https://render.com), click **New + -> Blueprint** and select this repository (`render.yaml` is auto-detected).
3. After deployment, copy your backend URL (e.g., `https://psa-haseen-ml-api.onrender.com`).

### 2. Deploy Frontend (`React + Vite`) on Vercel
1. On [Vercel](https://vercel.com), import the GitHub repository.
2. Set **Root Directory** to `apps/frontend`.
3. Add Environment Variable:
   - `VITE_ML_API_URL` = `https://psa-haseen-ml-api.onrender.com/api/v1`
4. Deploy and copy your Vercel URL (e.g., `https://psa-haseen.vercel.app`).

### 3. Lock Down CORS on Render
1. In Render Dashboard -> `psa-haseen-ml-api` -> **Environment**, set:
   - `ALLOWED_ORIGINS` = `https://psa-haseen.vercel.app`
2. Trigger a quick redeploy/restart so CORS accepts your production frontend.

---

## Option B: Single-Command Docker Compose (VPS / Local Production)

From `infrastructure/docker/`:
```bash
docker compose up --build -d
```
- Serves the entire app (Nginx + SPA + `/api/v1` reverse proxy to FastAPI) on `http://localhost:8080`.
- Put TLS/HTTPS (Caddy, Nginx + Certbot, or Cloudflare Tunnel) in front of port `8080` when exposing to the public internet.
