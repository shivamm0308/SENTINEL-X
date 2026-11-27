from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# Auth Schemas
class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    username: str

class UserCreate(BaseModel):
    email: EmailStr
    username: str
    full_name: Optional[str] = None
    password: str
    role: str = "analyst"

class UserLogin(BaseModel):
    username: str
    password: str

class UserOut(BaseModel):
    id: str
    email: str
    username: str
    full_name: Optional[str]
    role: str
    auth_provider: Optional[str] = "local"
    is_active: bool
    created_at: datetime
    last_login: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)


class GoogleTokenRequest(BaseModel):
    id_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordVerifyRequest(BaseModel):
    token: str


class ResetPasswordConfirmRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

# Event & Prediction Schemas
class SecurityEventCreate(BaseModel):
    source_ip: str
    destination_ip: str
    source_port: Optional[int] = None
    destination_port: Optional[int] = None
    protocol: str = "TCP"
    event_type: str = "network_traffic"
    telemetry: Dict[str, Any] = Field(default_factory=dict)

class SHAPExplanationOut(BaseModel):
    available: bool
    base_value: Optional[float] = None
    feature_contributions: Optional[Dict[str, float]] = None
    top_positive: Optional[List[Dict[str, Any]]] = None
    top_negative: Optional[List[Dict[str, Any]]] = None
    analyst_narrative: Optional[str] = None
    reason: Optional[str] = None

class SecurityEventOut(BaseModel):
    id: str
    timestamp: datetime
    source_ip: str
    destination_ip: str
    source_port: Optional[int]
    destination_port: Optional[int]
    protocol: str
    event_type: str
    is_threat: bool
    threat_type: str
    risk_score: float
    severity: str
    confidence: float
    rf_score: float
    lr_score: float
    if_score: float
    shap_available: bool = False

    class Config:
        from_attributes = True

# Incident Schemas
class IncidentOut(BaseModel):
    id: str
    incident_code: str
    title: str
    description: Optional[str]
    severity: str
    status: str
    risk_score: float
    assigned_analyst: Optional[str]
    source_ip: Optional[str]
    destination_ip: Optional[str]
    recommended_steps: Optional[List[str]]
    created_at: datetime
    updated_at: datetime
    event_count: int = 0

    class Config:
        from_attributes = True

class IncidentStatusUpdate(BaseModel):
    status: str
    assigned_analyst: Optional[str] = None

class AnalystNoteCreate(BaseModel):
    note: str

class AnalystNoteOut(BaseModel):
    id: str
    incident_id: str
    author_name: str
    note: str
    created_at: datetime

    class Config:
        from_attributes = True

# Evidence Schemas
class EvidenceOut(BaseModel):
    id: str
    incident_id: Optional[str]
    filename: str
    file_size_bytes: int
    mime_type: str
    original_sha256: str
    last_verified_sha256: str
    integrity_status: str
    custody_notes: Optional[str]
    created_by: str
    created_at: datetime
    last_verified_at: datetime

    class Config:
        from_attributes = True

class VerificationResultOut(BaseModel):
    evidence_id: str
    filename: str
    expected_sha256: str
    computed_sha256: str
    status: str # MATCH or MISMATCH
    verified_at: datetime
    verified_by: str
    message: str

# Audit Schemas
class AuditEventOut(BaseModel):
    id: str
    sequence_number: int
    username: str
    action: str
    resource_type: str
    resource_id: Optional[str]
    details: Optional[Dict[str, Any]]
    ip_address: str
    timestamp: datetime
    previous_hash: str
    record_hash: str

    class Config:
        from_attributes = True

class AuditVerificationOut(BaseModel):
    total_records: int
    is_valid: bool
    tampered_at: Optional[int]
    message: str

# Research & Evaluation Schemas
class TrainRequest(BaseModel):
    dataset_name: str = "UNSW-NB15"
    n_samples: int = 1200
    rf_weight: float = 0.50
    lr_weight: float = 0.25
    if_weight: float = 0.25

class EvaluationMetricsOut(BaseModel):
    precision: float
    recall: float
    f1_score: float
    roc_auc: float
    pr_auc: float
    fpr: float
    confusion_matrix: Dict[str, int]
    train_size: int
    test_size: int
    weights: Dict[str, float]
    individual_models: Dict[str, float]

class SOCDashboardMetricsOut(BaseModel):
    total_events: int
    processed_events: int
    detected_threats: int
    critical_incidents: int
    severity_distribution: Dict[str, int]
    threat_trends: List[Dict[str, Any]]
    model_performance: Dict[str, Any]
    is_demo_data: bool

