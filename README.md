# SENTINEL-X

> **Intelligent Threat Detection. Explainable Security. Digital Trust.**

**SENTINEL-X** is a cyber threat intelligence, explainable anomaly detection, and digital forensics platform designed for Security Operations Centers (SOCs) and security researchers. It combines a hybrid machine learning detection pipeline, Shapley Additive Explanations (SHAP), incident correlation, and cryptographic evidence/audit integrity into a unified web console.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features and Modules](#key-features-and-modules)
- [Technology Stack](#technology-stack)
- [Project Architecture](#project-architecture)
- [Local Setup Instructions](#local-setup-instructions)
- [Demo Mode Explanation](#demo-mode-explanation)
- [Screenshots](#screenshots)
- [Security and Privacy Notes](#security-and-privacy-notes)
- [Future Enhancements](#future-enhancements)

---

## Project Overview

Modern SOC teams face high alert volumes, opaque black-box ML detections, and fragmented forensic workflows. SENTINEL-X addresses these challenges by uniting:

1. **Hybrid Threat Detection**: Combines supervised classification with unsupervised anomaly detection to identify both known attack patterns and anomalous baseline deviations.
2. **Explainable AI (XAI)**: Surfaces feature-level SHAP attributions and analyst-friendly narratives so operators understand *why* a flow or event was flagged.
3. **Forensic & Audit Integrity**: Tracks digital evidence with SHA-256 checksums and records operator actions in a tamper-evident, hash-chained audit ledger.
4. **Graceful Offline Demo Support**: Includes a built-in **Demo Preview Mode** so the full interface can be explored and demonstrated even when the backend API is offline.

---

## Key Features and Modules

| Module | Route | Description |
| :--- | :--- | :--- |
| **SOC Overview** | `/` | Real-time KPI cards, dynamic threat level indicator (`ELEVATED` / `GUARDED` / `NOMINAL`), threat timeline chart, severity breakdown, and live operational feeds. |
| **Threat Detection** | `/threat-detection` | Single-record network telemetry inference and batch CSV scoring using the hybrid ML ensemble, with risk scoring and SHAP explanations. |
| **Event Explorer** | `/events` | Searchable, filterable, and sortable security event table with severity triage, protocol inspection, and per-event SHAP modal view. |
| **Incidents** | `/incidents` | Automated temporal/topological incident correlation queue with severity/status filtering, detail previews, and advisory playbooks. |
| **Investigation Workspace** | `/investigation` | Dedicated case triage workspace for inspecting correlated events, updating incident status, and recording analyst case notes. |
| **Evidence Vault** | `/evidence` | Forensic artifact intake with drag-and-drop upload, local file preview, SHA-256 digest generation, chain-of-custody notes, and integrity verification. |
| **Explainable AI (SHAP)** | `/explainable-ai` | Interactive SHAP feature contribution bar/waterfall charts, expected base values, and human-readable threat vs. mitigating factor breakdowns. |
| **Research Lab** | `/research-lab` | Configurable ensemble voting weights, stratified train/test model evaluation, individual model benchmarks, and confusion matrix auditing (`TN`, `FP`, `FN`, `TP`, `FPR`, `ROC-AUC`, `PR-AUC`). |
| **Audit Logs** | `/audit-logs` | Tamper-evident, SHA-256 hash-chained audit ledger with summary metrics, search filtering, and full-chain integrity verification. |
| **Settings** | `/settings` | Authenticated operator profile, RBAC role overview, live backend health diagnostics, and system architecture summary. |

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Recharts 3, Lucide-React, Axios, React Router 7, `oxlint`
- **Backend**: Python, FastAPI, Pydantic 2, SQLAlchemy 2 ORM, Uvicorn ASGI Server
- **Machine Learning & XAI**: Scikit-Learn (Random Forest, Logistic Regression, Isolation Forest), SHAP (`TreeExplainer`), NumPy, Pandas, Joblib
- **Database**: SQLite (default local zero-config) / PostgreSQL-compatible via SQLAlchemy & Alembic
- **Security & Forensics**: JWT (`python-jose`), Bcrypt password hashing, SHA-256 evidence digests, SHA-256 hash-chained audit ledger

---

## Project Architecture

### High-Level Pipeline Flow

```text
Network Telemetry / CSV
        │
        ▼
┌───────────────────────────────┐
│   Hybrid ML Ensemble Engine   │
│  (RF + Logistic Reg. + IF)    │
└───────────────┬───────────────┘
                │
                ├──► Risk Score & Threat Classification ──► Event Explorer
                ├──► SHAP TreeExplainer Attributions    ──► Explainable AI
                └──► Temporal/Topological Correlation   ──► Incidents & Investigation
                                                                  │
                                                                  ▼
                                               Evidence Vault & Hash-Chained Audit Ledger
```

### Repository Structure

```text
SENTINEL-X/
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI & status components (banners, badges, loaders)
│   │   ├── context/          # AuthContext (JWT session & Demo Preview Mode state)
│   │   ├── data/             # Demo fallback datasets (demoData.ts)
│   │   ├── layouts/          # DashboardLayout (sidebar, top navbar, live clock)
│   │   ├── pages/            # 11 route views (Login + 10 SOC modules)
│   │   ├── services/         # Axios API client with JWT interceptor
│   │   ├── types/            # TypeScript interfaces
│   │   ├── App.tsx           # Route definitions & protected route guards
│   │   └── main.tsx          # Application entry point
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   ├── app/
│   │   ├── api/v1/           # FastAPI versioned REST endpoints
│   │   ├── core/             # Configuration & application settings
│   │   ├── database/         # SQLAlchemy engine & session management
│   │   ├── forensics/        # Evidence hashing & integrity verification
│   │   ├── ml/               # Hybrid ensemble training, inference & SHAP explainer
│   │   ├── models/           # ORM database models
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── security/         # JWT auth, password hashing & RBAC dependencies
│   │   ├── services/         # Business logic & incident correlation
│   │   └── main.py           # FastAPI app initialization
│   ├── tests/                # Pytest integration & core verification suite
│   ├── seed_data.py          # Database seeding & baseline model training script
│   └── requirements.txt
│
├── storage/                  # Local runtime storage (evidence, models, datasets - gitignored)
├── docs/                     # Supporting architecture, database, API & security docs
└── README.md
```

---

## Local Setup Instructions

### Prerequisites

- **Python** 3.10+
- **Node.js** 18+ and **npm**

### 1. Default Demo Credentials

- **Admin Operator**: `admin` / `Admin123!` (Role: `admin`)
- **Senior Analyst**: `analyst` / `Analyst123!` (Role: `analyst`)

### 2. Backend Setup & Startup

From the repository root:

```powershell
# Install Python dependencies
pip install -r backend/requirements.txt

# Set Python path to backend
$env:PYTHONPATH = "$PWD\backend"

# Seed default SQLite database and train baseline ML models
python backend/seed_data.py

# Start FastAPI backend server on port 8000
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend Setup & Startup

In a separate terminal:

```powershell
# Navigate into frontend directory
cd frontend

# Install Node dependencies
npm install

# Start Vite development server on port 5173
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Verification Commands

**Backend Test Suite:**
```powershell
$env:PYTHONPATH = "$PWD\backend"
python -m pytest backend/tests/
```

**Frontend Production Build & Lint:**
```powershell
cd frontend
npm run build
npm run lint
```

---

## Demo Mode Explanation

SENTINEL-X supports a built-in **Demo Preview Mode** for presentations, UI walkthroughs, and offline evaluation:

- **Entering Demo Mode**: Click **Enter Demo Preview Mode** on the `/login` page (or sign in normally when the backend is running).
- **Graceful Fallback**: If the FastAPI backend at `http://127.0.0.1:8000` is unreachable, pages automatically fall back to curated sample data in `frontend/src/data/demoData.ts` so no dashboard view renders blank.
- **Clear Data Distinction**: Whenever demo data is active, a visible **Demo Data Banner** is displayed at the top of the page (with a retry option when applicable) so sample telemetry is never confused with live server data.
- **Live Operations**: Real JWT authentication, live ML scoring, database persistence, file uploads to disk, and server-side SHA-256 verification require the local FastAPI backend to be running.

---

## Screenshots

> *Add captured UI screenshots to `docs/screenshots/` and update the image paths below before final publication.*

| View | Preview |
| :--- | :--- |
| **SOC Overview Console** | `![SOC Overview](docs/screenshots/soc-overview.png)` |
| **Threat Detection & SHAP** | `![Threat Detection](docs/screenshots/threat-detection-shap.png)` |
| **Event Explorer & Incidents** | `![Event Explorer](docs/screenshots/event-explorer-incidents.png)` |
| **Evidence Vault & Audit Ledger** | `![Evidence Vault](docs/screenshots/evidence-vault-audit.png)` |

---

## Security and Privacy Notes

- **Authorized Defensive Use**: SENTINEL-X is built strictly for defensive cybersecurity operations, telemetry analysis, and academic/research use.
- **Advisory Containment**: Incident response playbooks and containment recommendations are strictly advisory and require authenticated analyst review.
- **Access Control**: Backend endpoints enforce JWT authentication and Role-Based Access Control (`admin` and `analyst` roles).
- **Tamper-Evident Logging & Evidence**: Uploaded forensic artifacts are hashed with SHA-256 at intake and re-verified against stored digests; audit log entries are sequentially chained using SHA-256 hashes.
- **Local Data Hygiene**: Local SQLite databases (`sentinel_x.db`), uploaded evidence files, trained model binaries, and `.env` files are excluded from version control via `.gitignore`.

---

## Future Enhancements

- Live packet capture (PCAP) stream ingestion and Syslog/SIEM webhook connectors
- Automated multi-class attack family classification beyond binary/anomaly scoring
- Exportable PDF/JSON forensic case reports from the Investigation Workspace
- Multi-tenant workspace support and scheduled model drift monitorings
