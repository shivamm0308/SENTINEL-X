import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey, JSON, Index
)
from sqlalchemy.orm import relationship
from app.database.session import Base

def gen_uuid():
    return str(uuid.uuid4())

def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(100), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="analyst", nullable=False) # admin, analyst
    auth_provider = Column(String(50), default="local", nullable=False) # local, google
    google_sub = Column(String(255), unique=True, index=True, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utc_now)
    last_login = Column(DateTime, nullable=True)

    notes = relationship("AnalystNote", back_populates="author")
    audit_logs = relationship("AuditEvent", back_populates="user")
    reset_tokens = relationship("PasswordResetToken", back_populates="user", cascade="all, delete-orphan")


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String(64), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, default=False, nullable=False)
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now)

    user = relationship("User", back_populates="reset_tokens")

class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    dataset_type = Column(String(50), default="UNSW-NB15") # UNSW-NB15, CIC-IDS2017, ToN-IoT, SYNTHETIC
    file_path = Column(String(500), nullable=False)
    row_count = Column(Integer, default=0)
    features_list = Column(JSON, nullable=True)
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    events = relationship("SecurityEvent", back_populates="dataset", cascade="all, delete-orphan")
    ingestion_jobs = relationship("IngestionJob", back_populates="dataset", cascade="all, delete-orphan")

class IngestionJob(Base):
    __tablename__ = "ingestion_jobs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    dataset_id = Column(String(36), ForeignKey("datasets.id"), nullable=True)
    filename = Column(String(255), nullable=False)
    status = Column(String(50), default="PENDING") # PENDING, PROCESSING, COMPLETED, FAILED
    total_records = Column(Integer, default=0)
    processed_records = Column(Integer, default=0)
    threats_detected = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    dataset = relationship("Dataset", back_populates="ingestion_jobs")

class SecurityEvent(Base):
    __tablename__ = "security_events"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    dataset_id = Column(String(36), ForeignKey("datasets.id"), nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    source_ip = Column(String(64), index=True, nullable=False)
    destination_ip = Column(String(64), index=True, nullable=False)
    source_port = Column(Integer, nullable=True)
    destination_port = Column(Integer, nullable=True)
    protocol = Column(String(32), default="TCP")
    event_type = Column(String(64), default="network_traffic", index=True)
    raw_payload = Column(JSON, nullable=True)
    
    # ML & Risk predictions
    is_threat = Column(Boolean, default=False, index=True)
    threat_type = Column(String(64), default="Normal") # Normal, Generic, Exploits, Fuzzers, DoS, Reconnaissance, etc.
    risk_score = Column(Float, default=0.0, index=True) # 0.0 - 100.0
    severity = Column(String(32), default="Low", index=True) # Low, Medium, High, Critical
    confidence = Column(Float, default=0.0) # 0.0 - 1.0
    
    # Individual model votes
    rf_score = Column(Float, default=0.0)
    lr_score = Column(Float, default=0.0)
    if_score = Column(Float, default=0.0) # Isolation Forest anomaly score

    created_at = Column(DateTime, default=datetime.utcnow)

    dataset = relationship("Dataset", back_populates="events")
    prediction = relationship("PredictionDetail", uselist=False, back_populates="event", cascade="all, delete-orphan")
    incident_link = relationship("IncidentEvent", back_populates="event", uselist=False)

    __table_args__ = (
        Index("idx_events_severity_time", "severity", "timestamp"),
        Index("idx_events_threat_time", "is_threat", "timestamp"),
    )

class PredictionDetail(Base):
    __tablename__ = "prediction_details"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    event_id = Column(String(36), ForeignKey("security_events.id"), unique=True, nullable=False)
    model_version = Column(String(64), default="v1.0")
    features_used = Column(JSON, nullable=True)
    has_shap = Column(Boolean, default=False)
    shap_base_value = Column(Float, nullable=True)
    shap_values = Column(JSON, nullable=True) # Dict of {feature: shap_value}
    top_positive_features = Column(JSON, nullable=True)
    top_negative_features = Column(JSON, nullable=True)
    analyst_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    event = relationship("SecurityEvent", back_populates="prediction")

class Incident(Base):
    __tablename__ = "incidents"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    incident_code = Column(String(32), unique=True, index=True, nullable=False) # e.g. INC-2026-001
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    severity = Column(String(32), default="Medium", index=True) # Low, Medium, High, Critical
    status = Column(String(32), default="Open", index=True) # Open, In Progress, Contained, Resolved, Closed
    risk_score = Column(Float, default=50.0)
    assigned_analyst = Column(String(100), nullable=True)
    source_ip = Column(String(64), nullable=True)
    destination_ip = Column(String(64), nullable=True)
    recommended_steps = Column(JSON, nullable=True) # Advisory steps
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    incident_events = relationship("IncidentEvent", back_populates="incident", cascade="all, delete-orphan")
    evidence_objects = relationship("EvidenceObject", back_populates="incident")
    notes = relationship("AnalystNote", back_populates="incident", cascade="all, delete-orphan")

class IncidentEvent(Base):
    __tablename__ = "incident_events"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    incident_id = Column(String(36), ForeignKey("incidents.id"), nullable=False)
    event_id = Column(String(36), ForeignKey("security_events.id"), nullable=False)
    added_at = Column(DateTime, default=datetime.utcnow)

    incident = relationship("Incident", back_populates="incident_events")
    event = relationship("SecurityEvent", back_populates="incident_link")

class EvidenceObject(Base):
    __tablename__ = "evidence_objects"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    incident_id = Column(String(36), ForeignKey("incidents.id"), nullable=True)
    filename = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=False)
    mime_type = Column(String(128), default="application/octet-stream")
    file_size_bytes = Column(Integer, default=0)
    original_sha256 = Column(String(64), nullable=False, index=True)
    last_verified_sha256 = Column(String(64), nullable=False)
    integrity_status = Column(String(32), default="VERIFIED") # VERIFIED, COMPROMISED, PENDING
    custody_notes = Column(Text, nullable=True)
    created_by = Column(String(100), default="analyst")
    created_at = Column(DateTime, default=datetime.utcnow)
    last_verified_at = Column(DateTime, default=datetime.utcnow)

    incident = relationship("Incident", back_populates="evidence_objects")
    verification_history = relationship("EvidenceVerificationHistory", back_populates="evidence", cascade="all, delete-orphan")

class EvidenceVerificationHistory(Base):
    __tablename__ = "evidence_verification_history"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    evidence_id = Column(String(36), ForeignKey("evidence_objects.id"), nullable=False)
    computed_sha256 = Column(String(64), nullable=False)
    expected_sha256 = Column(String(64), nullable=False)
    status = Column(String(32), nullable=False) # MATCH, MISMATCH
    verified_by = Column(String(100), nullable=False)
    verification_timestamp = Column(DateTime, default=datetime.utcnow)
    notes = Column(Text, nullable=True)

    evidence = relationship("EvidenceObject", back_populates="verification_history")

class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    sequence_number = Column(Integer, unique=True, autoincrement=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    username = Column(String(100), default="system")
    action = Column(String(100), nullable=False) # LOGIN, LOGOUT, INGEST_DATA, TRAIN_MODEL, VERIFY_EVIDENCE, etc.
    resource_type = Column(String(100), nullable=False)
    resource_id = Column(String(100), nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(64), default="127.0.0.1")
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    previous_hash = Column(String(64), nullable=False)
    record_hash = Column(String(64), nullable=False, index=True)

    user = relationship("User", back_populates="audit_logs")

class ModelRun(Base):
    __tablename__ = "model_runs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    model_name = Column(String(100), nullable=False) # Random Forest, Logistic Regression, Isolation Forest, Hybrid Ensemble
    version = Column(String(32), default="v1.0")
    dataset_name = Column(String(100), default="UNSW-NB15")
    hyperparameters = Column(JSON, nullable=True)
    metrics = Column(JSON, nullable=True) # precision, recall, f1, roc_auc, pr_auc, fpr, confusion_matrix
    train_size = Column(Integer, default=0)
    test_size = Column(Integer, default=0)
    weights = Column(JSON, nullable=True) # {"rf": 0.5, "lr": 0.25, "if": 0.25}
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class AnalystNote(Base):
    __tablename__ = "analyst_notes"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    incident_id = Column(String(36), ForeignKey("incidents.id"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    author_name = Column(String(100), default="Analyst")
    note = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    incident = relationship("Incident", back_populates="notes")
    author = relationship("User", back_populates="notes")

