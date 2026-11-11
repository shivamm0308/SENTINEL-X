# SENTINEL-X REST API Reference

All endpoints are versioned under `/api/v1`. Interactive Swagger documentation is accessible live at `http://localhost:8000/docs`.

## 1. Authentication & RBAC (`/auth`)
- `POST /api/v1/auth/register` - Register a new user (first user receives `admin` role).
- `POST /api/v1/auth/login` - Authenticate via username & password, returns JWT token with role claim.
- `GET /api/v1/auth/me` - Retrieve current session user profile.

## 2. Security Events & Detection (`/events`)
- `GET /api/v1/events` - Query security events with filters (`severity`, `is_threat`, `search`).
- `POST /api/v1/events/ingest` - Ingest real-time flow telemetry, invokes hybrid ML ensemble, stores predictions & triggers correlation.
- `GET /api/v1/events/{event_id}/explanation` - Retrieve exact SHAP feature contributions and analyst narrative.

## 3. Incident Correlation & Workspace (`/incidents`)
- `GET /api/v1/incidents` - List correlated security incidents.
- `GET /api/v1/incidents/{incident_id}` - Retrieve incident details and recommended advisory steps.
- `PATCH /api/v1/incidents/{incident_id}/status` - Update incident lifecycle status (`Open`, `In Progress`, `Contained`, `Resolved`, `Closed`).
- `GET /api/v1/incidents/{incident_id}/events` - Retrieve all security events correlated with this incident.
- `POST /api/v1/incidents/{incident_id}/notes` - Add investigation notes to the case.
- `GET /api/v1/incidents/{incident_id}/notes` - Fetch all chronological case notes.
- `POST /api/v1/incidents/correlate-now` - Manually trigger an event correlation sweep.

## 4. Digital Forensics Evidence Vault (`/evidence`)
- `GET /api/v1/evidence` - List registered forensic evidence artifacts.
- `POST /api/v1/evidence/upload` - Securely upload evidence file (`.pcap`, `.log`, `.raw`, `.evtx`, `.csv`, `.json`), computes SHA-256 digest, enforces custody notes.
- `POST /api/v1/evidence/{evidence_id}/verify` - Re-compute cryptographic digest against disk and compare with initial intake baseline.

## 5. Research Lab & Auditing (`/research`, `/audit`)
- `POST /api/v1/research/train` - Train hybrid models with customized weights (`rf`, `lr`, `if`) and stratified test split.
- `GET /api/v1/research/current-metrics` - Retrieve latest precision, recall, F1-score, ROC-AUC, and confusion matrix.
- `GET /api/v1/audit/logs` - Fetch chronological audit records.
- `GET /api/v1/audit/verify-chain` - Verify cryptographic hash chain across the entire audit database to detect any database tampering.

## 6. SOC Overview (`/overview`)
- `GET /api/v1/overview/metrics` - Retrieve high-level operational metrics, trend lines, and severity distribution.

