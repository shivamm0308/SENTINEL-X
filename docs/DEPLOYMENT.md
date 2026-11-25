# SENTINEL-X Production Deployment Guide

This guide covers deploying **SENTINEL-X** with:
- **Backend (FastAPI + ML/SHAP):** Render Web Service
- **Database (PostgreSQL):** Render Managed PostgreSQL
- **Frontend (React + Vite):** Vercel

---

## 1. Database Setup (Render PostgreSQL)

1. In the Render Dashboard, create a new **PostgreSQL** instance.
2. Copy the **Internal Database URL** (for Render Web Services in the same region) or **External Database URL**.
3. Note: `backend/app/core/config.py` automatically normalizes `postgres://` URLs to `postgresql://` for SQLAlchemy 2.0 compatibility, and `backend/app/database/session.py` enables `pool_pre_ping=True`.

---

## 2. Backend Deployment (Render Web Service)

You can deploy via the root `render.yaml` Blueprint or configure a Web Service manually:

- **Repository:** `https://github.com/shivamm0308/SENTINEL-X`
- **Root Directory:** `backend`
- **Runtime:** Python 3.11+
- **Build Command:**
  ```bash
  pip install -r requirements.txt
  ```
- **Pre-Deploy / Migration Command (or appended to Build Command):**
  ```bash
  alembic upgrade head
  ```
- **Start Command:**
  ```bash
  uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```
- **Health Check Path:** `/health`

### Required Backend Environment Variables

| Variable | Description | Example |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string from Render | `postgresql://user:pass@host:5432/sentinel_x` |
| `SECRET_KEY` | Strong random 64-char JWT signing secret | *(Generate in Render or `openssl rand -hex 32`)* |
| `BACKEND_CORS_ORIGINS` | Comma-separated allowed frontend origins | `https://frontend-seven-black-64.vercel.app,http://localhost:5173` |

### Optional Initial Seeding

To populate initial demo users (`admin` / `analyst`), synthetic UNSW-NB15 events, correlated incidents, and trained ML models on a fresh database, run once in the Render Shell:

```bash
python seed_data.py
```

> **Note on Render Ephemeral Filesystem:** On Render's free tier, local disk (`./storage/evidence/` and `./storage/models/`) resets on service restarts or redeploys. For persistent evidence files in production, attach a Render Persistent Disk mounted at `/opt/render/project/src/backend/storage` or integrate object storage (S3/R2).

---

## 3. Frontend Deployment (Vercel)

- **Deployed URL:** `https://frontend-seven-black-64.vercel.app`
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** Configured via `frontend/vercel.json` (`rewrites` to `/index.html`).

### Required Frontend Environment Variables (Vercel)

| Variable | Value |
| :--- | :--- |
| `VITE_API_BASE_URL` | `https://<your-render-backend>.onrender.com/api/v1` |

After adding `VITE_API_BASE_URL` in Vercel Project Settings → Environment Variables, trigger a **Redeploy** so Vite bakes the variable into the production bundle.

---

## 4. Local Development Verification

### Backend
```powershell
cd backend
python -m pytest tests/ -v
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend
```powershell
cd frontend
npm.cmd install
npm.cmd run build
npm.cmd run dev
```

