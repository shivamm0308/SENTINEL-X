from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from app.database.session import get_db
from app.models.entities import SecurityEvent, PredictionDetail, User
from app.schemas.all_schemas import SecurityEventOut, SecurityEventCreate, SHAPExplanationOut
from app.security.auth import get_current_user
from app.ml.engine import threat_engine
from app.security.audit_chain import log_audit_event
from app.services.correlation import correlate_events_into_incidents

router = APIRouter()

@router.get("", response_model=List[SecurityEventOut])
def list_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, le=200),
    severity: Optional[str] = None,
    is_threat: Optional[bool] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(SecurityEvent)
    if severity:
        query = query.filter(SecurityEvent.severity == severity)
    if is_threat is not None:
        query = query.filter(SecurityEvent.is_threat == is_threat)
    if search:
        query = query.filter(
            (SecurityEvent.source_ip.contains(search)) |
            (SecurityEvent.destination_ip.contains(search)) |
            (SecurityEvent.threat_type.contains(search))
        )
    
    events = query.order_by(desc(SecurityEvent.timestamp)).offset(skip).limit(limit).all()
    
    # Enrich with shap availability flag
    out = []
    for ev in events:
        out.append(
            SecurityEventOut(
                id=ev.id,
                timestamp=ev.timestamp,
                source_ip=ev.source_ip,
                destination_ip=ev.destination_ip,
                source_port=ev.source_port,
                destination_port=ev.destination_port,
                protocol=ev.protocol,
                event_type=ev.event_type,
                is_threat=ev.is_threat,
                threat_type=ev.threat_type,
                risk_score=ev.risk_score,
                severity=ev.severity,
                confidence=ev.confidence,
                rf_score=ev.rf_score,
                lr_score=ev.lr_score,
                if_score=ev.if_score,
                shap_available=bool(ev.prediction and ev.prediction.has_shap)
            )
        )
    return out

@router.post("/ingest", response_model=SecurityEventOut)
def ingest_event(
    event_in: SecurityEventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Run ML prediction pipeline
    prediction_result = threat_engine.predict_sample(event_in.telemetry)
    shap_info = prediction_result.get("shap_explanation", {})

    now = datetime.now(timezone.utc)
    ev = SecurityEvent(
        source_ip=event_in.source_ip,
        destination_ip=event_in.destination_ip,
        source_port=event_in.source_port,
        destination_port=event_in.destination_port,
        protocol=event_in.protocol,
        event_type=event_in.event_type,
        raw_payload=event_in.telemetry,
        timestamp=now,
        is_threat=prediction_result["is_threat"],
        threat_type=event_in.telemetry.get("attack_cat", "Suspicious" if prediction_result["is_threat"] else "Normal"),
        risk_score=prediction_result["risk_score"],
        severity=prediction_result["severity"],
        confidence=prediction_result["confidence"],
        rf_score=prediction_result["rf_score"],
        lr_score=prediction_result["lr_score"],
        if_score=prediction_result["if_score"],
    )
    db.add(ev)
    db.flush()

    # Store Prediction Detail & SHAP explanation
    pred_detail = PredictionDetail(
        event_id=ev.id,
        model_version="ensemble_v1.0",
        features_used=event_in.telemetry,
        has_shap=shap_info.get("available", False),
        shap_base_value=shap_info.get("base_value"),
        shap_values=shap_info.get("feature_contributions"),
        top_positive_features=shap_info.get("top_positive"),
        top_negative_features=shap_info.get("top_negative"),
        analyst_summary=shap_info.get("analyst_narrative")
    )
    db.add(pred_detail)
    db.commit()
    db.refresh(ev)

    # Trigger correlation engine if threat detected
    if ev.is_threat:
        correlate_events_into_incidents(db)

    return SecurityEventOut(
        id=ev.id,
        timestamp=ev.timestamp,
        source_ip=ev.source_ip,
        destination_ip=ev.destination_ip,
        source_port=ev.source_port,
        destination_port=ev.destination_port,
        protocol=ev.protocol,
        event_type=ev.event_type,
        is_threat=ev.is_threat,
        threat_type=ev.threat_type,
        risk_score=ev.risk_score,
        severity=ev.severity,
        confidence=ev.confidence,
        rf_score=ev.rf_score,
        lr_score=ev.lr_score,
        if_score=ev.if_score,
        shap_available=pred_detail.has_shap
    )

@router.get("/{event_id}/explanation", response_model=SHAPExplanationOut)
def get_event_explanation(
    event_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ev = db.query(SecurityEvent).filter(SecurityEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
        
    pred = db.query(PredictionDetail).filter(PredictionDetail.event_id == event_id).first()
    if not pred or not pred.has_shap:
        return SHAPExplanationOut(
            available=False,
            reason="SHAP explanation unavailable for this event record or was not generated during ingestion."
        )

    return SHAPExplanationOut(
        available=True,
        base_value=pred.shap_base_value,
        feature_contributions=pred.shap_values,
        top_positive=pred.top_positive_features,
        top_negative=pred.top_negative_features,
        analyst_narrative=pred.analyst_summary
    )

