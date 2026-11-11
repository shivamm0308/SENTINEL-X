# SENTINEL-X

> **Intelligent Threat Detection. Explainable Security. Digital Trust.**

SENTINEL-X is a cyber threat intelligence, explainable anomaly detection, and digital forensics platform designed for enterprise Security Operations Centers (SOCs) and security researchers.

---

## Key Capabilities

1. **Enterprise SOC Overview Console**: Real-time KPI cards, severity distribution donut charts, and live security event stream visualizations.
2. **AI/ML Threat Detection Engine**: Hybrid ensemble pipeline featuring:
   - **Random Forest**: Non-linear decision boundaries for complex multi-stage attacks.
   - **Regularized Logistic Regression**: Robust linear probabilistic baseline.
   - **Isolation Forest**: Unsupervised anomaly detection trained exclusively on normal telemetry to catch zero-day attacks.
3. **Explainable AI (SHAP)**: Integration with `shap.TreeExplainer` providing local Shapley value attributions, waterfall feature contributions, and automated analyst narratives.
4. **Security Event Explorer**: Interactive event filtering, severity triage, protocol breakdown, and detail inspection.
5. **Automated Incident Correlation**: Temporal and topological correlation engine clustering disparate alerts into high-fidelity incidents with advisory investigation playbooks.
6. **Digital Forensics Evidence Vault**: Forensics storage with SHA-256 cryptographic checksum calculation, chain-of-custody tracking, and anti-tampering verification.
7. **Research Lab & Model Evaluation Studio**: Configurable ensemble voting weights, stratified train/test validation, and confusion matrix auditing (TN, FP, FN, TP, FPR, ROC-AUC).
8. **Cryptographic Hash-Chained Audit Ledger**: Tamper-evident sequential logging chaining consecutive audit entries with SHA-256 hashes.
9. **Role-Based Access Control (RBAC)**: Secure JWT authentication with administrative and analyst permissions enforced at the backend controller level.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide-React, Axios, React Router 7.
- **Backend**: Python 3.14, FastAPI, Pydantic 2, SQLAlchemy ORM, Uvicorn ASGI Server.
- **Machine Learning**: Scikit-Learn, SHAP, NumPy, Pandas, Joblib.
- **Database**: SQLite (default local zero-config) / PostgreSQL production-ready.
- **Security & Forensics**: SHA-256 cryptographic digests, Hash-chained audit ledger, Bcrypt, PyJWT.

---

## Project Structure

```
SENTINEL-X/
|-- frontend/
|   |-- src/
|   |   |-- components/
|   |   |-- context/
|   |   |-- layouts/
|   |   |-- pages/
|   |   |-- services/
|   |   |-- types/
|   |   |-- App.tsx
|   |   |-- main.tsx
|   |-- package.json
|   |-- vite.config.ts
|
|-- backend/
|   |-- app/
|   |   |-- api/v1/
|   |   |-- core/
|   |   |-- database/
|   |   |-- forensics/
|   |   |-- ml/
|   |   |-- models/
|   |   |-- schemas/
|   |   |-- security/
|   |   |-- services/
|   |   |-- main.py
|   |-- tests/
|   |-- seed_data.py
|   |-- requirements.txt
|
|-- storage/
|   |-- evidence/
|   |-- models/
|   |-- datasets/
|
|-- docs/
|   |-- ARCHITECTURE.md
|   |-- DATABASE.md
|   |-- API.md
|   |-- SECURITY.md
|
|-- README.md
```

---

## Getting Started

### 1. Default Demo Credentials
- **Admin Operator**: `admin` / `Admin123!` (Role: `admin`)
- **Senior Analyst**: `analyst` / `Analyst123!` (Role: `analyst`)

### 2. Backend Setup & Startup
```powershell
# Set Python path to backend
$env:PYTHONPATH = "$PWD\backend"

# Seed default database and train baseline models
python backend/seed_data.py

# Run FastAPI backend server (port 8000)
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend Setup & Startup
```powershell
# Navigate into frontend
cd frontend

# Run development server (port 5173)
npm run dev
```
Open your browser at `http://localhost:5173`.

### 4. Running Test Suite
Execute the verified test suite validating authentication, JWT RBAC, ML inference, SHAP generation, audit hash chains, and evidence verification:
```powershell
$env:PYTHONPATH = "$PWD\backend"
python -m pytest backend/tests/
```
Output:
```
backend\tests\test_sentinel_core.py ..... [100%]
5 passed in 18.84s
```

---

## Security Notice
SENTINEL-X is an authorized defensive cybersecurity operations and research platform. Incident containment recommendations remain strictly advisory and require authenticated analyst validation.

