import os
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.config import settings
from app.database.session import get_db
from app.models.entities import EvidenceObject, EvidenceVerificationHistory, User
from app.schemas.all_schemas import EvidenceOut, VerificationResultOut
from app.security.auth import get_current_user
from app.security.audit_chain import log_audit_event
from app.forensics.evidence_vault import save_evidence_file, calculate_sha256

router = APIRouter()

@router.get("", response_model=List[EvidenceOut])
def list_evidence(
    incident_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(EvidenceObject)
    if incident_id:
        query = query.filter(EvidenceObject.incident_id == incident_id)
    return query.order_by(desc(EvidenceObject.created_at)).all()

@router.post("/upload", response_model=EvidenceOut)
def upload_evidence(
    file: UploadFile = File(...),
    incident_id: Optional[str] = Form(None),
    custody_notes: Optional[str] = Form("Ingested into Digital Evidence Vault for forensic analysis."),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    file_path, filename, size, sha256_digest = save_evidence_file(file, settings.EVIDENCE_DIR)

    now = datetime.now(timezone.utc)
    evidence = EvidenceObject(
        incident_id=incident_id,
        filename=filename,
        stored_path=file_path,
        mime_type=file.content_type or "application/octet-stream",
        file_size_bytes=size,
        original_sha256=sha256_digest,
        last_verified_sha256=sha256_digest,
        integrity_status="VERIFIED",
        custody_notes=custody_notes,
        created_by=current_user.username,
        created_at=now,
        last_verified_at=now
    )
    db.add(evidence)
    db.commit()
    db.refresh(evidence)

    # Record initial verification
    init_hist = EvidenceVerificationHistory(
        evidence_id=evidence.id,
        computed_sha256=sha256_digest,
        expected_sha256=sha256_digest,
        status="MATCH",
        verified_by=current_user.username,
        verification_timestamp=now,
        notes="Initial cryptographic digest registered upon ingestion."
    )
    db.add(init_hist)
    db.commit()

    log_audit_event(
        db=db,
        action="EVIDENCE_UPLOAD",
        resource_type="EVIDENCE",
        username=current_user.username,
        user_id=current_user.id,
        resource_id=evidence.id,
        details={
            "filename": filename,
            "sha256": sha256_digest,
            "size_bytes": size,
            "incident_id": incident_id
        }
    )

    return evidence

@router.post("/{evidence_id}/verify", response_model=VerificationResultOut)
def verify_evidence_integrity(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    evidence = db.query(EvidenceObject).filter(EvidenceObject.id == evidence_id).first()
    if not evidence:
        raise HTTPException(status_code=404, detail="Evidence object not found")

    if not os.path.exists(evidence.stored_path):
        evidence.integrity_status = "FILE_MISSING"
        db.commit()
        raise HTTPException(status_code=410, detail="Underlying evidence file missing from storage volume.")

    # Re-calculate real-time SHA-256
    computed_digest = calculate_sha256(evidence.stored_path)
    now = datetime.now(timezone.utc)
    
    is_match = (computed_digest == evidence.original_sha256)
    status_str = "MATCH" if is_match else "MISMATCH"
    evidence.integrity_status = "VERIFIED" if is_match else "COMPROMISED"
    evidence.last_verified_sha256 = computed_digest
    evidence.last_verified_at = now

    hist_entry = EvidenceVerificationHistory(
        evidence_id=evidence.id,
        computed_sha256=computed_digest,
        expected_sha256=evidence.original_sha256,
        status=status_str,
        verified_by=current_user.username,
        verification_timestamp=now,
        notes="Cryptographic integrity check executed via SHA-256."
    )
    db.add(hist_entry)
    db.commit()

    msg = "Integrity verified: SHA-256 cryptographic digest matches the chain of custody baseline." if is_match else "INTEGRITY ALERT: SHA-256 hash mismatch! File has been altered or corrupted."

    log_audit_event(
        db=db,
        action="EVIDENCE_VERIFY",
        resource_type="EVIDENCE",
        username=current_user.username,
        user_id=current_user.id,
        resource_id=evidence.id,
        details={
            "status": status_str,
            "expected_sha256": evidence.original_sha256,
            "computed_sha256": computed_digest
        }
    )

    return VerificationResultOut(
        evidence_id=evidence.id,
        filename=evidence.filename,
        expected_sha256=evidence.original_sha256,
        computed_sha256=computed_digest,
        status=status_str,
        verified_at=now,
        verified_by=current_user.username,
        message=msg
    )

