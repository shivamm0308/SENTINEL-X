# SENTINEL-X Database Schema

The database supports relational persistence using **SQLAlchemy ORM** and is compatible with both PostgreSQL and SQLite.

## Entity Relationship Overview

### 1. `users`
- `id` (VARCHAR(36), PK): UUID
- `email` (VARCHAR(255), UNIQUE, INDEX)
- `username` (VARCHAR(100), UNIQUE, INDEX)
- `full_name` (VARCHAR(255))
- `hashed_password` (VARCHAR(255))
- `role` (VARCHAR(50)): `admin` or `analyst`
- `is_active` (BOOLEAN): Default True
- `created_at` (DATETIME)
- `last_login` (DATETIME)

### 2. `security_events`
- `id` (VARCHAR(36), PK): UUID
- `dataset_id` (VARCHAR(36), FK -> `datasets.id`)
- `timestamp` (DATETIME, INDEX)
- `source_ip` (VARCHAR(64), INDEX)
- `destination_ip` (VARCHAR(64), INDEX)
- `source_port` (INTEGER)
- `destination_port` (INTEGER)
- `protocol` (VARCHAR(32))
- `event_type` (VARCHAR(64), INDEX)
- `raw_payload` (JSON)
- `is_threat` (BOOLEAN, INDEX)
- `threat_type` (VARCHAR(64))
- `risk_score` (FLOAT, INDEX)
- `severity` (VARCHAR(32), INDEX)
- `confidence` (FLOAT)
- `rf_score` (FLOAT)
- `lr_score` (FLOAT)
- `if_score` (FLOAT)

### 3. `prediction_details`
- `id` (VARCHAR(36), PK): UUID
- `event_id` (VARCHAR(36), FK -> `security_events.id`, UNIQUE)
- `model_version` (VARCHAR(64))
- `features_used` (JSON)
- `has_shap` (BOOLEAN)
- `shap_base_value` (FLOAT)
- `shap_values` (JSON)
- `top_positive_features` (JSON)
- `top_negative_features` (JSON)
- `analyst_summary` (TEXT)

### 4. `incidents`
- `id` (VARCHAR(36), PK): UUID
- `incident_code` (VARCHAR(32), UNIQUE, INDEX): e.g. `INC-2026-0001`
- `title` (VARCHAR(255))
- `description` (TEXT)
- `severity` (VARCHAR(32), INDEX)
- `status` (VARCHAR(32), INDEX)
- `risk_score` (FLOAT)
- `assigned_analyst` (VARCHAR(100))
- `source_ip` (VARCHAR(64))
- `destination_ip` (VARCHAR(64))
- `recommended_steps` (JSON)
- `created_at` (DATETIME, INDEX)
- `updated_at` (DATETIME)

### 5. `incident_events`
- `id` (VARCHAR(36), PK): UUID
- `incident_id` (VARCHAR(36), FK -> `incidents.id`)
- `event_id` (VARCHAR(36), FK -> `security_events.id`)
- `added_at` (DATETIME)

### 6. `evidence_objects`
- `id` (VARCHAR(36), PK): UUID
- `incident_id` (VARCHAR(36), FK -> `incidents.id`, NULLABLE)
- `filename` (VARCHAR(255))
- `stored_path` (VARCHAR(500))
- `mime_type` (VARCHAR(128))
- `file_size_bytes` (INTEGER)
- `original_sha256` (VARCHAR(64), INDEX)
- `last_verified_sha256` (VARCHAR(64))
- `integrity_status` (VARCHAR(32)): `VERIFIED`, `COMPROMISED`
- `custody_notes` (TEXT)
- `created_by` (VARCHAR(100))
- `created_at` (DATETIME)
- `last_verified_at` (DATETIME)

### 7. `evidence_verification_history`
- `id` (VARCHAR(36), PK): UUID
- `evidence_id` (VARCHAR(36), FK -> `evidence_objects.id`)
- `computed_sha256` (VARCHAR(64))
- `expected_sha256` (VARCHAR(64))
- `status` (VARCHAR(32)): `MATCH`, `MISMATCH`
- `verified_by` (VARCHAR(100))
- `verification_timestamp` (DATETIME)
- `notes` (TEXT)

### 8. `audit_events`
- `id` (VARCHAR(36), PK): UUID
- `sequence_number` (INTEGER, UNIQUE, INDEX)
- `user_id` (VARCHAR(36), FK -> `users.id`, NULLABLE)
- `username` (VARCHAR(100))
- `action` (VARCHAR(100))
- `resource_type` (VARCHAR(100))
- `resource_id` (VARCHAR(100), NULLABLE)
- `details` (JSON)
- `ip_address` (VARCHAR(64))
- `timestamp` (DATETIME, INDEX)
- `previous_hash` (VARCHAR(64))
- `record_hash` (VARCHAR(64), INDEX)

### 9. `model_runs`
- `id` (VARCHAR(36), PK): UUID
- `model_name` (VARCHAR(100))
- `version` (VARCHAR(32))
- `dataset_name` (VARCHAR(100))
- `hyperparameters` (JSON)
- `metrics` (JSON)
- `train_size` (INTEGER)
- `test_size` (INTEGER)
- `weights` (JSON)
- `is_active` (BOOLEAN)
- `created_at` (DATETIME)

### 10. `analyst_notes`
- `id` (VARCHAR(36), PK): UUID
- `incident_id` (VARCHAR(36), FK -> `incidents.id`)
- `user_id` (VARCHAR(36), FK -> `users.id`)
- `author_name` (VARCHAR(100))
- `note` (TEXT)
- `created_at` (DATETIME)

