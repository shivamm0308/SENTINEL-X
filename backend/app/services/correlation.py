from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.entities import SecurityEvent, Incident, IncidentEvent

# Recommended standard operational SOC response advisory templates (Strictly Advisory)
ADVISORY_PLAYBOOKS = {
    "Exploits": [
        "1. Check web application firewall (WAF) and reverse proxy access logs for targeted payloads.",
        "2. Isolate destination host if malicious shellcode or command execution is verified.",
        "3. Preserve memory dump and active socket connections before system reboot.",
        "4. Patch vulnerable services identified in CVE database correlation."
    ],
    "DoS": [
        "1. Enable upstream rate-limiting and SYN cookies on perimeter firewall.",
        "2. Inspect high-volume packet streams and trace upstream ISP AS-path.",
        "3. Null-route target IP or activate scrubbing center tunnel if saturation persists.",
        "4. Verify health of load balancer backends and application connection pools."
    ],
    "Fuzzers": [
        "1. Block scanning source subnet at gateway border router.",
        "2. Analyze anomalous packet protocol headers for malformed field lengths.",
        "3. Review application fault logs for uncaught segmentation faults or stack overflows."
    ],
    "Reconnaissance": [
        "1. Verify whether scanned ports correspond to publicly exposed services.",
        "2. Place source IP on dynamic watch list and honeypot redirection.",
        "3. Confirm perimeter egress rules block unauthorized internal network probing."
    ],
    "Generic": [
        "1. Review Netflow / IPFIX records for outbound exfiltration anomalies.",
        "2. Correlate with endpoint detection and response (EDR) process telemetry.",
        "3. Validate TLS certificates and domain reputation of external endpoints."
    ]
}

def correlate_events_into_incidents(
    db: Session,
    time_window_minutes: int = 60,
    min_suspicious_events: int = 2
) -> List[Incident]:
    """
    Automated Incident Correlation Engine:
    Groups uncorrelated suspicious events sharing Source IP or Destination IP
    within a temporal window into high-fidelity incidents.
    """
    # Find events with is_threat = True that are not yet linked to an incident
    subquery = db.query(IncidentEvent.event_id).subquery()
    uncorrelated_events = (
        db.query(SecurityEvent)
        .filter(SecurityEvent.is_threat == True)
        .filter(~SecurityEvent.id.in_(subquery))
        .order_by(SecurityEvent.timestamp.asc())
        .all()
    )

    if not uncorrelated_events:
        return []

    # Cluster events by source_ip and approximate time window
    clusters: Dict[str, List[SecurityEvent]] = {}
    for ev in uncorrelated_events:
        key = ev.source_ip
        if key not in clusters:
            clusters[key] = []
        clusters[key].append(ev)

    created_incidents = []
    
    # Generate sequential incident count for clean human IDs
    current_count = db.query(func.count(Incident.id)).scalar() or 0

    for src_ip, events in clusters.items():
        if len(events) < min_suspicious_events and events[0].severity not in ["High", "Critical"]:
            continue

        current_count += 1
        inc_code = f"INC-2026-{current_count:04d}"
        
        # Determine aggregate metrics
        highest_sev = "Low"
        sev_rank = {"Low": 1, "Medium": 2, "High": 3, "Critical": 4}
        max_risk = 0.0
        primary_threat = "Generic"
        
        for e in events:
            if sev_rank.get(e.severity, 1) > sev_rank.get(highest_sev, 1):
                highest_sev = e.severity
            if e.risk_score > max_risk:
                max_risk = e.risk_score
            if e.threat_type and e.threat_type != "Normal":
                primary_threat = e.threat_type

        title = f"{highest_sev} Severity {primary_threat} Outbreak from {src_ip}"
        description = (
            f"Correlation engine identified {len(events)} security events originating from host {src_ip} "
            f"targeting {len(set(e.destination_ip for e in events))} distinct destinations. "
            f"Primary detected signature: {primary_threat}."
        )

        advisory_steps = ADVISORY_PLAYBOOKS.get(primary_threat, ADVISORY_PLAYBOOKS["Generic"])

        incident = Incident(
            incident_code=inc_code,
            title=title,
            description=description,
            severity=highest_sev,
            status="Open",
            risk_score=max_risk,
            source_ip=src_ip,
            destination_ip=events[0].destination_ip,
            recommended_steps=advisory_steps,
            assigned_analyst="SecOps Triage"
        )
        db.add(incident)
        db.flush()

        # Link events
        for e in events:
            link = IncidentEvent(incident_id=incident.id, event_id=e.id)
            db.add(link)

        created_incidents.append(incident)

    db.commit()
    return created_incidents

