import hashlib
from datetime import datetime, timezone
import json
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from app.models.entities import AuditEvent

GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000"

def compute_record_hash(prev_hash: str, seq: int, username: str, action: str, resource_type: str, details_json: str) -> str:
    raw = f"{prev_hash}|{seq}|{username}|{action}|{resource_type}|{details_json}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()

def log_audit_event(
    db: Session,
    action: str,
    resource_type: str,
    username: str = "system",
    user_id: Optional[str] = None,
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: str = "127.0.0.1"
) -> AuditEvent:
    last_event = db.query(AuditEvent).order_by(AuditEvent.sequence_number.desc()).first()
    prev_hash = last_event.record_hash if last_event else GENESIS_HASH
    seq = (last_event.sequence_number + 1) if last_event and last_event.sequence_number else 1

    details_str = json.dumps(details or {}, sort_keys=True)
    current_hash = compute_record_hash(prev_hash, seq, username, action, resource_type, details_str)
    
    audit_entry = AuditEvent(
        sequence_number=seq,
        user_id=user_id,
        username=username,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details or {},
        ip_address=ip_address,
        timestamp=datetime.now(timezone.utc),
        previous_hash=prev_hash,
        record_hash=current_hash
    )
    db.add(audit_entry)
    db.commit()
    db.refresh(audit_entry)
    return audit_entry

def verify_audit_chain(db: Session) -> Dict[str, Any]:
    events = db.query(AuditEvent).order_by(AuditEvent.sequence_number.asc()).all()
    if not events:
        return {"total_records": 0, "is_valid": True, "tampered_at": None, "message": "Audit chain empty, valid by definition."}

    expected_prev = GENESIS_HASH
    for event in events:
        if event.previous_hash != expected_prev:
            return {
                "total_records": len(events),
                "is_valid": False,
                "tampered_at": event.sequence_number,
                "message": f"Previous hash mismatch at sequence {event.sequence_number}."
            }
        
        details_str = json.dumps(event.details or {}, sort_keys=True)
        recalculated = compute_record_hash(event.previous_hash, event.sequence_number, event.username, event.action, event.resource_type, details_str)
        
        if recalculated != event.record_hash:
            return {
                "total_records": len(events),
                "is_valid": False,
                "tampered_at": event.sequence_number,
                "message": f"Record hash mismatch at sequence {event.sequence_number}. Data may have been tampered with."
            }
        expected_prev = event.record_hash

    return {
        "total_records": len(events),
        "is_valid": True,
        "tampered_at": None,
        "message": "Cryptographic hash chain intact. All sequence links verified."
    }
