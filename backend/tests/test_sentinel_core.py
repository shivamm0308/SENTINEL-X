import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.models.entities import User
from app.security.auth import get_password_hash
from app.ml.engine import threat_engine
from app.security.audit_chain import verify_audit_chain
from app.forensics.evidence_vault import calculate_sha256
import tempfile
import os

client = TestClient(app)

def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"

def test_login_and_jwt():
    res = client.post("/api/v1/auth/login", data={"username": "admin", "password": "Admin123!"})
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["role"] == "admin"
    token = data["access_token"]

    # Test me endpoint
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["username"] == "admin"

def test_ml_threat_detection_and_shap():
    telemetry = {
        "dur": 4.5, "spkts": 250, "dpkts": 10, "sbytes": 45000, "dbytes": 400,
        "rate": 800.0, "sttl": 62, "dttl": 60, "sload": 250000.0, "dload": 2000.0,
        "sloss": 8, "dloss": 2, "sinpkt": 1.2, "dinpkt": 1.0, "sjit": 55.0, "djit": 35.0,
        "swin": 255, "dwin": 0, "tcprtt": 0.25, "synack": 0.12, "ackdat": 0.10,
        "ct_state_ttl": 2, "ct_srv_src": 25
    }
    pred = threat_engine.predict_sample(telemetry)
    assert "is_threat" in pred
    assert "risk_score" in pred
    assert "shap_explanation" in pred
    assert pred["shap_explanation"]["available"] is True
    assert "feature_contributions" in pred["shap_explanation"]

def test_audit_hash_chain_integrity():
    db = SessionLocal()
    try:
        report = verify_audit_chain(db)
        assert report["is_valid"] is True
        assert report["total_records"] > 0
    finally:
        db.close()

def test_evidence_sha256_verification():
    with tempfile.NamedTemporaryFile(delete=False) as tf:
        tf.write(b"SENTINEL-X FORENSIC EVIDENCE PACKET 2026")
        temp_path = tf.name

    try:
        digest1 = calculate_sha256(temp_path)
        digest2 = calculate_sha256(temp_path)
        assert digest1 == digest2
        assert len(digest1) == 64
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

