# SENTINEL-X Security Architecture & Digital Trust

## 1. Authentication & Session Management
- **Stateless Bearer Tokens**: JWTs signed using `HS256` with configurable expiration (`ACCESS_TOKEN_EXPIRE_MINUTES`).
- **Cryptographic Password Hashing**: Native `bcrypt` implementation with randomized work factor salt.
- **Role-Based Access Control (RBAC)**: Backend endpoint enforcement (`require_admin`, `require_analyst`). Administrative permissions are validated at the API controller layer, preventing client-side bypass.

## 2. Digital Forensics Evidence Custody
- **Cryptographic Immutability**: All evidence uploaded to the Evidence Vault has its `SHA-256` digest computed in real-time stream buffers before metadata registration.
- **Integrity Auditing**: Any file modification on disk is detected via the `/verify` endpoint by matching the recalculation with the intake record.
- **Path Traversal Protection**: Uploaded filenames are sanitized and isolated inside dedicated storage directories outside the web server's public document root.
- **File Validation**: Strict whitelist enforcement on allowed extensions (`.pcap`, `.pcapng`, `.log`, `.txt`, `.json`, `.csv`, `.raw`, `.bin`, `.evtx`, `.mem`, `.dump`, `.pdf`) and a 50MB size threshold.

## 3. Tamper-Evident Audit Ledger
- **Cryptographic Hash Chaining**: Inspired by blockchain blockheaders, each log entry satisfies:
  $$\text{Hash}_n = \text{SHA256}(\text{Hash}_{n-1} \parallel \text{Seq}_n \parallel \text{Username} \parallel \text{Action} \parallel \text{ResourceType} \parallel \text{Details})$$
- **Tampering Detection**: The `/api/v1/audit/verify-chain` endpoint iterates across the entire ledger from Genesis (`0000...0000`), verifying that no sequence item was altered, deleted, or inserted out of order.

## 4. Explainable AI & Scientific Rigor
- **Zero Hallucination Policy**: Predictions, confidence metrics, and SHAP feature importance values are computed directly using `scikit-learn` estimators and `shap.TreeExplainer`.
- **Advisory Operational Boundary**: The correlation engine surfaces incident containment recommendations strictly as human-advisory playbooks; the system will never execute irreversible infrastructure modifications autonomously.

