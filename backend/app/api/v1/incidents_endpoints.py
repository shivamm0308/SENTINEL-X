from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.database.session import get_db
from app.models.entities import Incident, IncidentEvent, SecurityEvent, AnalystNote, User
from app.schemas.all_schemas import (
    IncidentOut, IncidentStatusUpdate, AnalystNoteCreate, AnalystNoteOut, SecurityEventOut
)
from app.security.auth import get_current_user
from app.security.audit_chain import log_audit_event
from app.services.correlation import correlate_events_into_incidents

router = APIRouter()

@router.get("", response_model=List[IncidentOut])
def list_incidents(
    status: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Incident)
    if status:
        query = query.filter(Incident.status == status)
    if severity:
        query = query.filter(Incident.severity == severity)
        
    incidents = query.order_by(desc(Incident.created_at)).all()
    
    out = []
    for inc in incidents:
        count = db.query(IncidentEvent).filter(IncidentEvent.incident_id == inc.id).count()
        out.append(
            IncidentOut(
                id=inc.id,
                incident_code=inc.incident_code,
                title=inc.title,
                description=inc.description,
                severity=inc.severity,
                status=inc.status,
                risk_score=inc.risk_score,
                assigned_analyst=inc.assigned_analyst,
                source_ip=inc.source_ip,
                destination_ip=inc.destination_ip,
                recommended_steps=inc.recommended_steps,
                created_at=inc.created_at,
                updated_at=inc.updated_at,
                event_count=count
            )
        )
    return out

@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident(
    incident_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
        
    count = db.query(IncidentEvent).filter(IncidentEvent.incident_id == inc.id).count()
    return IncidentOut(
        id=inc.id,
        incident_code=inc.incident_code,
        title=inc.title,
        description=inc.description,
        severity=inc.severity,
        status=inc.status,
        risk_score=inc.risk_score,
        assigned_analyst=inc.assigned_analyst,
        source_ip=inc.source_ip,
        destination_ip=inc.destination_ip,
        recommended_steps=inc.recommended_steps,
        created_at=inc.created_at,
        updated_at=inc.updated_at,
        event_count=count
    )

@router.patch("/{incident_id}/status", response_model=IncidentOut)
def update_incident_status(
    incident_id: str,
    update_data: IncidentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    old_status = inc.status
    inc.status = update_data.status
    if update_data.assigned_analyst:
        inc.assigned_analyst = update_data.assigned_analyst
        
    db.commit()
    db.refresh(inc)

    log_audit_event(
        db=db,
        action="INCIDENT_STATUS_UPDATE",
        resource_type="INCIDENT",
        username=current_user.username,
        user_id=current_user.id,
        resource_id=inc.id,
        details={"old_status": old_status, "new_status": inc.status, "code": inc.incident_code}
    )

    count = db.query(IncidentEvent).filter(IncidentEvent.incident_id == inc.id).count()
    return IncidentOut(
        id=inc.id,
        incident_code=inc.incident_code,
        title=inc.title,
        description=inc.description,
        severity=inc.severity,
        status=inc.status,
        risk_score=inc.risk_score,
        assigned_analyst=inc.assigned_analyst,
        source_ip=inc.source_ip,
        destination_ip=inc.destination_ip,
        recommended_steps=inc.recommended_steps,
        created_at=inc.created_at,
        updated_at=inc.updated_at,
        event_count=count
    )

@router.get("/{incident_id}/events", response_model=List[SecurityEventOut])
def get_incident_events(
    incident_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    events = (
        db.query(SecurityEvent)
        .join(IncidentEvent, IncidentEvent.event_id == SecurityEvent.id)
        .filter(IncidentEvent.incident_id == incident_id)
        .order_by(SecurityEvent.timestamp.asc())
        .all()
    )

    return [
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
        for ev in events
    ]

@router.post("/{incident_id}/notes", response_model=AnalystNoteOut)
def add_incident_note(
    incident_id: str,
    note_in: AnalystNoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    note = AnalystNote(
        incident_id=incident_id,
        user_id=current_user.id,
        author_name=current_user.full_name or current_user.username,
        note=note_in.note
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    log_audit_event(
        db=db,
        action="INCIDENT_NOTE_ADDED",
        resource_type="INCIDENT_NOTE",
        username=current_user.username,
        user_id=current_user.id,
        resource_id=incident_id,
        details={"note_id": note.id}
    )
    return note

@router.get("/{incident_id}/notes", response_model=List[AnalystNoteOut])
def get_incident_notes(
    incident_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return (
        db.query(AnalystNote)
        .filter(AnalystNote.incident_id == incident_id)
        .order_by(desc(AnalystNote.created_at))
        .all()
    )

@router.post("/correlate-now")
def trigger_correlation_job(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    created = correlate_events_into_incidents(db)
    return {
        "status": "success",
        "incidents_created": len(created),
        "incident_codes": [inc.incident_code for inc in created]
    }

