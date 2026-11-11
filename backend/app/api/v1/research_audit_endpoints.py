from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.database.session import get_db
from app.models.entities import ModelRun, AuditEvent, Dataset, User
from app.schemas.all_schemas import (
    TrainRequest, EvaluationMetricsOut, AuditEventOut, AuditVerificationOut
)
from app.security.auth import get_current_user, require_admin
from app.security.audit_chain import log_audit_event, verify_audit_chain
from app.ml.engine import threat_engine
import pandas as pd
import io

router = APIRouter()

# ----------------- Research Lab -----------------

@router.post("/research/train", response_model=EvaluationMetricsOut)
def run_model_experiment(
    train_req: TrainRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    weights = {
        "rf": train_req.rf_weight,
        "lr": train_req.lr_weight,
        "if": train_req.if_weight
    }

    # Generate synthetic training benchmark or load UNSW data
    df = threat_engine.generate_synthetic_unsw_dataset(n_samples=train_req.n_samples)
    metrics = threat_engine.train_models(df, weights=weights)

    # Persist experiment run
    run = ModelRun(
        model_name="Hybrid Defense Ensemble (RF + LR + IF)",
        version="v1.2-eval",
        dataset_name=train_req.dataset_name,
        hyperparameters={
            "n_samples": train_req.n_samples,
            "rf_n_estimators": 100,
            "if_contamination": 0.15,
            "split_ratio": 0.20
        },
        metrics=metrics,
        train_size=metrics["train_size"],
        test_size=metrics["test_size"],
        weights=weights,
        is_active=True
    )
    db.add(run)
    db.commit()

    log_audit_event(
        db=db,
        action="MODEL_TRAINED",
        resource_type="MODEL",
        username=current_user.username,
        user_id=current_user.id,
        resource_id=run.id,
        details={"dataset": train_req.dataset_name, "f1_score": metrics["f1_score"], "roc_auc": metrics["roc_auc"]}
    )

    return EvaluationMetricsOut(**metrics)

@router.get("/research/current-metrics", response_model=EvaluationMetricsOut)
def get_current_model_metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if threat_engine.last_metrics:
        return EvaluationMetricsOut(**threat_engine.last_metrics)
    
    # Check database for latest run
    latest_run = db.query(ModelRun).order_by(desc(ModelRun.created_at)).first()
    if latest_run and latest_run.metrics:
        return EvaluationMetricsOut(**latest_run.metrics)
        
    # Auto-train baseline
    df = threat_engine.generate_synthetic_unsw_dataset(n_samples=1000)
    metrics = threat_engine.train_models(df)
    return EvaluationMetricsOut(**metrics)

@router.get("/research/experiments")
def list_experiment_runs(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    runs = db.query(ModelRun).order_by(desc(ModelRun.created_at)).limit(20).all()
    return runs

# ----------------- Audit Logs & Cryptographic Integrity -----------------

@router.get("/audit/logs", response_model=List[AuditEventOut])
def get_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, le=200),
    action: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(AuditEvent)
    if action:
        query = query.filter(AuditEvent.action == action)
    return query.order_by(desc(AuditEvent.sequence_number)).offset(skip).limit(limit).all()

@router.get("/audit/verify-chain", response_model=AuditVerificationOut)
def verify_tamper_evidence_chain(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = verify_audit_chain(db)
    return AuditVerificationOut(**result)

