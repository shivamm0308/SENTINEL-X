# SENTINEL-X System Architecture

**Tagline:** *Intelligent Threat Detection. Explainable Security. Digital Trust.*

## High-Level Topology

```
+---------------------------------------------------------------+
|                       SENTINEL-X Client                       |
|           React 19 + TypeScript + Vite + Tailwind CSS         |
|      (Recharts, Lucide-React, REST client with JWT Session)   |
+------------------------------+--------------------------------+
                               |
                        HTTP / JSON APIs
                               |
+------------------------------v--------------------------------+
|                   FastAPI Async Core Backend                  |
|               (Python 3.14 + Uvicorn ASGI Server)             |
|                                                               |
|  +--------------------+  +------------------+  +-----------+  |
|  |  Security / RBAC   |  | Event Ingestion  |  | Forensics |  |
|  |  JWT / OAuth2 / Bc |  | Correlation Pipe |  | SHA-256   |  |
|  +--------------------+  +------------------+  +-----------+  |
|                                                               |
|  +---------------------------------------------------------+  |
|  |          AI/ML Threat Engine & Explainable AI           |  |
|  |  - Random Forest Classifier (Non-linear boundaries)     |  |
|  |  - Regularized Logistic Regression (Linear baseline)    |  |
|  |  - Isolation Forest (Unsupervised zero-day anomalies)  |  |
|  |  - SHAP TreeExplainer (Feature attribution & narrative) |  |
|  +---------------------------------------------------------+  |
|                                                               |
|  +---------------------------------------------------------+  |
|  |       Cryptographic Audit Ledger (Hash-Chaining)        |  |
|  |       SHA-256(prev_hash | seq | user | action | data)   |  |
|  +---------------------------------------------------------+  |
+------------------------------+--------------------------------+
                               |
               SQLAlchemy ORM Data Mappings
                               |
+------------------------------v--------------------------------+
|                      Relational Database                      |
|            SQLite / PostgreSQL with Alembic Migrations        |
+---------------------------------------------------------------+
|                       Storage Volumes                         |
|     /storage/evidence (Forensic Raw Images, PCAP, EVTX)       |
|     /storage/models   (Trained Scikit-Learn Joblib Models)    |
|     /storage/datasets (Telemetry Benchmarks: UNSW-NB15)       |
+---------------------------------------------------------------+
```

## Modular Components

1. **AI Threat Detection Engine (`app/ml/engine.py`)**
   - Implements UNSW-NB15 standardized flow feature normalization via `StandardScaler`.
   - Trains and evaluates Random Forest, Logistic Regression, and Isolation Forest.
   - Computes weighted ensemble threat scoring: $S = w_{\text{rf}} P_{\text{rf}} + w_{\text{lr}} P_{\text{lr}} + w_{\text{if}} P_{\text{if}}$.
   - Calculates exact Shapley values using `shap.TreeExplainer` for local feature importance.

2. **Incident Correlation Engine (`app/services/correlation.py`)**
   - Automatically clusters temporal unhandled threat events by topological source and destination endpoints.
   - Groups multi-stage attacks and attaches non-automated advisory response playbooks.

3. **Digital Forensics Evidence Vault (`app/forensics/evidence_vault.py`)**
   - Computes SHA-256 digests on ingest and writes artifacts to secure storage volumes.
   - Verifies integrity on demand, comparing current checksums to initial seizure baselines.

4. **Cryptographic Audit Ledger (`app/security/audit_chain.py`)**
   - Sequential, tamper-evident chaining: every log entry hashes its predecessor's hash along with its sequence number and payload.

